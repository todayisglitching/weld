import test, { type TestContext } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"
import { join, relative } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { inspectType } from "../packages/compiler/graph.ts"
import { build } from "../packages/compiler/index.ts"
import { mapGeneratedLocation } from "../packages/compiler/error-map.ts"

const cli = fileURLToPath(new URL("../bin/weld.mjs", import.meta.url))
const cliEnv = { ...process.env, NO_COLOR: "1", WELD_ADDONS_DIR: "" }
const inspectCli = (cwd: string, ...args: string[]) =>
  spawnSync(process.execPath, [cli, "inspect", ...args], {
    cwd,
    env: cliEnv,
    encoding: "utf8",
    timeout: 30000,
  })
const lineOf = (text: string, token: string) => {
  const index = text.split("\n").findIndex((line) => line.includes(token))
  assert.notEqual(index, -1, `missing generated token ${token}`)
  return index + 1
}

const generatedSource = [
  'import { Addon, Client, Hook, Server, Logger } from "@weld/core";',
  '@Addon({ name: "Inspect" })',
  "export class Inspect {",
  '  @Server() @Hook("PlayerInitialSpawn")',
  "  join() {",
  '    Logger.info("SERVER_INSPECT_TOKEN");',
  "  }",
  '  @Client() @Hook("HUDPaint")',
  "  paint() {",
  '    Logger.info("CLIENT_INSPECT_TOKEN");',
  "  }",
  "}",
  "",
].join("\n")

function fixture(t: TestContext, text: string, name = "inspect") {
  const dir = mkdtempSync(join(tmpdir(), "weld inspect "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, "src"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname = "${name}"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
  )
  writeFileSync(join(dir, "src/index.ts"), text)
  return dir
}

const SPLIT_MODULES = 12
function splitFixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "weld inspect split "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname = "big"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
  )
  mkdirSync(join(dir, "src/client"), { recursive: true })
  const imports: string[] = [],
    sum: string[] = []
  for (let i = 0; i < SPLIT_MODULES; i++) {
    const rows = Array.from(
      { length: 160 },
      (_, j) => `    "module-${i}-row-${j}-padding-padding-padding",`,
    ).join("\n")
    writeFileSync(
      join(dir, `src/client/data${i}.ts`),
      `export const rows${i}: string[] = [\n${rows}\n]\nexport function total${i}(): number { return rows${i}.length }\n`,
    )
    imports.push(`import { total${i} } from "./data${i}"`)
    sum.push(`total${i}()`)
  }
  writeFileSync(
    join(dir, "src/client/main.ts"),
    `import { Addon, Client, Command } from "@weld/core"\n${imports.join("\n")}\n` +
      `@Client()\n@Addon({ name: "big" })\nexport class Big {\n  @Command("big_sum")\n  sum() { print("SUM " + (${sum.join(" + ")})) }\n}\n`,
  )
  writeFileSync(join(dir, "src/index.ts"), `import "./client/main"\n`)
  return dir
}

test("inspectType reports the inferred type and SDK lowering tags at a position", () => {
  const dir = mkdtempSync(join(tmpdir(), "weld inspect "))
  try {
    mkdirSync(join(dir, "src"), { recursive: true })
    writeFileSync(
      join(dir, "Weld.toml"),
      `[package]
name = "inspect"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
`,
    )
    const source = `import type { Player } from "@weld/core";\nexport function probe(player: Player) {\n  return player.Nick;\n}\n`
    const entry = join(dir, "src/index.ts")
    writeFileSync(entry, source)
    const p = resolveProject(dir, { offline: true })[0]
    const offset = source.indexOf("player.Nick") + "player.".length
    const before = source.slice(0, offset)
    const line = before.split("\n").length
    const column = offset - before.lastIndexOf("\n")
    const info = inspectType(p, entry, line, column)
    assert.match(info.type, /Accessor<string>|string & \(\(\) => string\)/)
    assert.ok(
      info.tags.some((t) => t.startsWith("@weldAccessor")),
      info.tags.join(","),
    )
    assert.ok(info.declaration?.includes("packages/core/index.ts"))
    assert.equal(info.realm, "shared")

    // The existing TypeScript-position CLI path still requires a column and
    // reports the same type information.
    const result = inspectCli(dir, `src/index.ts:${line}:${column}`)
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /type: .*Accessor<string>/)
    const missingColumn = inspectCli(dir, `src/index.ts:${line}`)
    assert.equal(missingColumn.status, 1)
    assert.match(missingColumn.stderr, /Usage: weld inspect <file>:<line>:<column>/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("inspect maps development client.lua and server.lua positions to TypeScript", (t) => {
  const dir = fixture(t, generatedSource)
  const p = resolveProject(dir, { offline: true })[0]
  const { dir: out } = build(p)
  const folder = join(out, "lua", "weld_" + p.name)
  const cases = [
    { realm: "client", token: "CLIENT_INSPECT_TOKEN", relativePath: true, column: false },
    { realm: "server", token: "SERVER_INSPECT_TOKEN", relativePath: false, column: true },
  ] as const
  for (const { realm, token, relativePath, column } of cases) {
    const generated = join(folder, realm + ".lua")
    const line = lineOf(readFileSync(generated, "utf8"), token)
    const mapped = mapGeneratedLocation(p, generated, line)
    assert.equal(mapped.kind, "source")
    const inputFile = relativePath ? relative(dir, generated) : generated
    const position = `${inputFile}:${line}${column ? ":1" : ""}`
    const result = inspectCli(dir, position)
    assert.equal(result.status, 0, result.stderr)
    assert.ok(result.stdout.startsWith(`generated: ${inputFile}:${line}:1\n`), result.stdout)
    assert.ok(
      result.stdout.includes(`mapped: ${mapped.file}:${mapped.line}:${mapped.column}\n`),
      result.stdout,
    )
    assert.match(result.stdout, /node: Identifier Logger/)
    assert.match(result.stdout, /type: typeof Logger/)
    assert.match(result.stdout, new RegExp(`realm: ${realm} \\(MethodDeclaration decorator\\)`))
  }
})

test("inspect maps split client_N.lua positions to TypeScript", (t) => {
  const dir = splitFixture(t)
  const p = resolveProject(dir, { offline: true })[0]
  const { dir: out } = build(p)
  const folder = join(out, "lua", "weld_big")
  const extra = readdirSync(folder)
    .filter((name) => /^client_\d+\.lua$/.test(name))
    .sort()[0]
  assert.ok(extra, "expected a split client file")
  const generated = join(folder, extra)
  const line = lineOf(readFileSync(generated, "utf8"), '"module-')
  const mapped = mapGeneratedLocation(p, generated, line)
  assert.equal(mapped.kind, "source")
  assert.match(mapped.file, /data\d+\.ts$/)
  const result = inspectCli(dir, `${generated}:${line}`)
  assert.equal(result.status, 0, result.stderr)
  assert.ok(result.stdout.startsWith(`generated: ${generated}:${line}:1\n`), result.stdout)
  assert.ok(result.stdout.includes(`mapped: ${mapped.file}:${mapped.line}:${mapped.column}\n`), result.stdout)
  assert.match(result.stdout, /node: StringLiteral/)
  assert.match(result.stdout, /type: "module-\d+-row-\d+-padding-padding-padding"/)
  assert.match(result.stdout, /realm: client \(file\)/)
})

test("inspect reports runtime and generated wrapper lines instead of TypeScript", (t) => {
  const dir = fixture(t, generatedSource)
  const p = resolveProject(dir, { offline: true })[0]
  const { dir: out } = build(p)
  const generated = join(out, "lua", "weld_" + p.name, "client.lua")
  const runtime = inspectCli(dir, `${generated}:1`)
  assert.equal(runtime.status, 0, runtime.stderr)
  assert.ok(runtime.stdout.startsWith(`client: ${generated}:1:1 `), runtime.stdout)
  assert.match(runtime.stdout, /is Weld runtime\/bootstrap or generated wrapper code, not TypeScript\./)
  assert.doesNotMatch(runtime.stdout, /^type:/m)

  const wrapperLine = readFileSync(generated, "utf8").split("\n").length + 5
  const wrapper = inspectCli(dir, `${generated}:${wrapperLine}`)
  assert.equal(wrapper.status, 1)
  assert.match(wrapper.stderr, /outside the source-mapped client Lua bundle/)
  assert.match(wrapper.stderr, /generated wrapper\/registration code/)
})

test("inspect requires development metadata for generated Lua positions", (t) => {
  const dir = fixture(t, generatedSource)
  const p = resolveProject(dir, { offline: true })[0]
  const { dir: out } = build(p, { release: true })
  const generated = join(out, "lua", "weld_" + p.name, "client.lua")
  const result = inspectCli(dir, `${generated}:1`)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /No development metadata at .*\.weld[\\/]client\.json/)
  assert.match(result.stderr, /Build without --release/)
})
