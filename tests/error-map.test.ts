import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { isAbsolute, join } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"
import { mapGeneratedLocation, parseGeneratedLocation } from "../packages/compiler/error-map.ts"

const source = [
  'import { Addon, Client, Hook, Server, Logger } from "@weld/core";',
  '@Addon({ name: "ErrorMap" })',
  "export class ErrorMap {",
  '  @Server() @Hook("PlayerInitialSpawn")',
  "  join() {",
  '    Logger.info("SERVER_MAP_TOKEN_7c1d");',
  '    Logger.info("SERVER_MAP_TOKEN_7c2e");',
  "  }",
  '  @Client() @Hook("HUDPaint")',
  "  paint() {",
  '    Logger.info("CLIENT_MAP_TOKEN_9a3f");',
  "  }",
  "}",
  "",
].join("\n")

function fixture(text: string) {
  const dir = mkdtempSync(join(tmpdir(), "weld error-map "))
  mkdirSync(join(dir, "src"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname = "error-map"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
  )
  writeFileSync(join(dir, "src/index.ts"), text)
  return dir
}

const lineOf = (lines: string[], token: string) => {
  const index = lines.findIndex((line) => line.includes(token))
  assert.notEqual(index, -1, `missing generated token ${token}`)
  return index + 1
}
const sourceLineOf = (text: string, token: string) => lineOf(text.split("\n"), token)

test("parseGeneratedLocation parses file:line[:column] and rejects malformed input", () => {
  assert.deepEqual(parseGeneratedLocation("lua/weld_error_map/client.lua:12"), {
    file: "lua/weld_error_map/client.lua",
    line: 12,
    column: 1,
  })
  assert.deepEqual(parseGeneratedLocation("C:\\addons\\weld\\lua\\weld_error_map\\server.lua:34:56"), {
    file: "C:\\addons\\weld\\lua\\weld_error_map\\server.lua",
    line: 34,
    column: 56,
  })
  assert.deepEqual(parseGeneratedLocation("  client.lua:7:2  "), { file: "client.lua", line: 7, column: 2 })
  for (const input of [
    "",
    "client.lua",
    "client.lua:abc",
    "client.lua:0",
    "client.lua:12:0",
    "client.lua:12:3:4",
    ":12",
  ]) {
    assert.throws(() => parseGeneratedLocation(input), /Expected|positive/i, input)
  }
})

test("development builds map generated lines to sources, runtime lines and clear errors", (t) => {
  const dir = fixture(source)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const { dir: out } = build(p)
  const clientPath = join(out, "lua", "weld_" + p.name, "client.lua")
  const serverPath = join(out, "lua", "weld_" + p.name, "server.lua")
  const clientText = readFileSync(clientPath, "utf8")
  const serverText = readFileSync(serverPath, "utf8")
  const client = clientText.split("\n")
  const server = serverText.split("\n")

  // Both realms, with an absolute generated path for server and a bare file
  // name for client (the realm must come from the file name).
  const serverGenerated = lineOf(server, "SERVER_MAP_TOKEN_7c1d")
  const serverMapped = mapGeneratedLocation(p, serverPath, serverGenerated)
  assert.equal(serverMapped.realm, "server")
  assert.equal(serverMapped.kind, "source")
  assert.equal(serverMapped.file, p.entry)
  assert.equal(serverMapped.line, sourceLineOf(source, "SERVER_MAP_TOKEN_7c1d"))
  assert.ok(serverMapped.column >= 1)
  assert.equal(serverMapped.generatedLine, serverGenerated)
  assert.ok(isAbsolute(serverMapped.file))

  const clientGenerated = lineOf(client, "CLIENT_MAP_TOKEN_9a3f")
  const clientMapped = mapGeneratedLocation(p, "client.lua", clientGenerated)
  assert.equal(clientMapped.realm, "client")
  assert.equal(clientMapped.kind, "source")
  assert.equal(clientMapped.file, p.entry)
  assert.equal(clientMapped.line, sourceLineOf(source, "CLIENT_MAP_TOKEN_9a3f"))
  assert.equal(clientMapped.generatedLine, clientGenerated)

  // A generated column selects the matching mapped segment on the line.
  const columnHint = client[clientGenerated - 1].indexOf("Logger") + 1
  assert.ok(columnHint > 1)
  const withColumn = mapGeneratedLocation(p, "client.lua", clientGenerated, columnHint)
  assert.equal(withColumn.file, p.entry)
  assert.equal(withColumn.line, sourceLineOf(source, "CLIENT_MAP_TOKEN_9a3f"))
  assert.ok(withColumn.column >= 1)

  // Lines in the bootstrap/wrapper prefix are runtime, not user source.
  const serverMeta = JSON.parse(readFileSync(join(dir, ".weld", "server.json"), "utf8"))
  const first = mapGeneratedLocation(p, serverPath, 1)
  assert.equal(first.kind, "runtime")
  assert.equal(first.realm, "server")
  assert.equal(first.file, serverPath)
  assert.equal(first.generatedLine, 1)
  const atOffset = mapGeneratedLocation(p, "server.lua", serverMeta.offset)
  assert.equal(atOffset.kind, "runtime")
  assert.equal(atOffset.generatedLine, serverMeta.offset)

  // The generated main entry resolves through metadata to the project entry.
  const mainGenerated = lineOf(server, 'require("m0")')
  assert.ok(mainGenerated > serverMeta.offset)
  const mainMapped = mapGeneratedLocation(p, "server.lua", mainGenerated)
  assert.equal(mainMapped.file, p.entry)
  assert.equal(mainMapped.kind, "source")
  assert.ok(isAbsolute(mainMapped.file))

  // Unmapped lines inside the bundle and lines outside it throw helpful errors.
  const serverMap = JSON.parse(readFileSync(join(dir, ".weld", serverMeta.map), "utf8"))
  const bundleLines = serverMap.mappings.split(";").length
  let unmapped = -1
  for (let line = serverMeta.offset + 1; line <= serverMeta.offset + bundleLines; line++) {
    if (!server[line - 1].trim()) {
      unmapped = line
      break
    }
  }
  assert.ok(unmapped > serverMeta.offset, "fixture should have an unmapped bundle line")
  assert.throws(
    () => mapGeneratedLocation(p, "server.lua", unmapped),
    (error) => {
      assert.match(String(error), /no .*mapping|has no source/i)
      assert.ok(String(error).includes(String(unmapped)))
      return true
    },
  )
  const beyond = server.length + 5
  assert.throws(
    () => mapGeneratedLocation(p, "server.lua", beyond),
    (error) => {
      assert.match(String(error), /outside|source-mapped/i)
      assert.ok(String(error).includes(String(beyond)))
      return true
    },
  )
  assert.throws(() => mapGeneratedLocation(p, "server.lua", 0), /positive/i)
  assert.throws(() => mapGeneratedLocation(p, "server.lua", 10, 0), /positive/i)
  assert.throws(() => mapGeneratedLocation(p, "other.lua", 10), /client\.lua|server\.lua|realm/i)
})

test("private release maps preserve exact release bytes and survive cache cleanup", async (t) => {
  const dir = fixture(source)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const baseline = build(p, { release: true })
  const cpath = join(baseline.dir, "lua/weld_error-map/client.lua")
  const spath = join(baseline.dir, "lua/weld_error-map/server.lua")
  const client = readFileSync(cpath),
    server = readFileSync(spath)
  const archived = build(p, { release: true, keepMaps: true })
  assert.ok(archived.buildId && /^[a-f0-9]{64}$/.test(archived.buildId))
  const id = archived.buildId
  assert.deepEqual(readFileSync(cpath), client)
  assert.deepEqual(readFileSync(spath), server)
  assert.equal(archived.cached, true)
  assert.equal(build(p, { release: true, keepMaps: true }).buildId, id)
  const { existsSync, readdirSync, statSync } = await import("node:fs")
  const archive = join(dir, ".weld", "release-maps", id)
  assert.deepEqual(readdirSync(archive).sort(), [
    "client.json",
    "client.lua.map",
    "manifest.json",
    "server.json",
    "server.lua.map",
  ])
  if (process.platform !== "win32")
    assert.equal(statSync(join(archive, "client.lua.map")).mode & 0o777, 0o600)
  assert.equal(existsSync(join(archived.dir, "client.lua.map")), false)
  assert.equal(existsSync(join(dir, ".weld/client.json")), false)
  const generated = lineOf(client.toString().split("\n"), "CLIENT_MAP_TOKEN_9a3f")
  const location = mapGeneratedLocation(p, cpath, generated, undefined, id)
  assert.equal(location.line, sourceLineOf(source, "CLIENT_MAP_TOKEN_9a3f"))
  assert.throws(
    () => mapGeneratedLocation(p, cpath, generated, undefined, "../escape"),
    /hexadecimal release build ID/,
  )
  assert.throws(
    () => mapGeneratedLocation(p, cpath, generated, undefined, "0".repeat(64)),
    /No private release map/,
  )
  // Another source revision can have identical Lua bytes and different line maps.
  writeFileSync(join(dir, "src/index.ts"), "// changed source positions\n" + source)
  const other = build(p, { release: true, keepMaps: true })
  assert.notEqual(other.buildId, id)
  assert.deepEqual(readFileSync(cpath), client)
  assert.equal(mapGeneratedLocation(p, cpath, generated, undefined, other.buildId).line, location.line + 1)
  const { spawnSync } = await import("node:child_process")
  const { fileURLToPath } = await import("node:url")
  const cli = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("../bin/weld.mjs", import.meta.url)),
      "map-error",
      `${cpath}:${generated}`,
      "--build-id",
      id,
    ],
    { cwd: dir, encoding: "utf8" },
  )
  assert.equal(cli.status, 0, cli.stderr)
  assert.match(cli.stdout, new RegExp(`:${location.line}:`))
  const { clean } = await import("../packages/compiler/index.ts")
  clean(p)
  assert.equal(mapGeneratedLocation(p, cpath, generated, undefined, id).line, location.line)
})
