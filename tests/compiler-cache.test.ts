import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  readdirSync,
  utimesSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build, clean } from "../packages/compiler/index.ts"

const source = `
    import { Addon, Hook, Server } from "@weld/core";
    @Addon({ name: "cache-probe" })
    export class CacheProbe {
      @Server() @Hook("PlayerInitialSpawn")
      join() { print("CACHE_PROBE_TOKEN") }
    }
`
function fixture(text = source) {
  const dir = mkdtempSync(join(tmpdir(), "weld cache "))
  mkdirSync(join(dir, "src"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname = "cache-probe"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
  )
  writeFileSync(join(dir, "src/index.ts"), text)
  return dir
}
const dummy = (i: number) => i.toString(16).padStart(64, "0")
const cacheEntries = (dir: string) => readdirSync(join(dir, ".weld", "lua-cache"))
const recordPath = (p: { dir: string; outDir: string; name: string }) =>
  join(p.dir, ".weld", "build-" + createHash("sha256").update(join(p.outDir, p.name)).digest("hex"))

test("Cache retention keeps the newest eight entries and removes orphan maps", (t) => {
  const dir = fixture()
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const cache = join(dir, ".weld", "lua-cache")
  mkdirSync(cache, { recursive: true })
  const old = Date.now() - 100000
  for (let i = 0; i < 12; i++) {
    const key = dummy(i)
    writeFileSync(join(cache, key + ".lua"), "-- old " + i)
    writeFileSync(join(cache, key + ".lua.map"), "{}")
    const time = new Date(old + i * 1000)
    utimesSync(join(cache, key + ".lua"), time, time)
    utimesSync(join(cache, key + ".lua.map"), time, time)
  }
  writeFileSync(join(cache, dummy(99) + ".lua.map"), "orphan")
  const first = build(p)
  assert.equal(first.cached, false)
  const server = JSON.parse(readFileSync(join(dir, ".weld", "server.json"), "utf8"))
  const serverKey = /lua-cache\/([a-f0-9]{64})\.lua\.map/.exec(server.map)![1]
  const names = cacheEntries(dir)
  const lua = names.filter((name) => /^[a-f0-9]{64}\.lua$/.test(name))
  assert.equal(lua.length, 8)
  assert.ok(lua.includes(serverKey + ".lua"))
  assert.ok(existsSync(join(cache, serverKey + ".lua.map")))
  assert.ok(!existsSync(join(cache, dummy(99) + ".lua.map")))
  for (const name of names) {
    if (!name.endsWith(".lua.map")) continue
    assert.ok(existsSync(join(cache, name.slice(0, -4))), "orphan map " + name)
  }
  assert.ok(!names.some((name) => /\.tmp-|^compile-/.test(name)))
  const second = build(p)
  assert.equal(second.cached, true)
  assert.ok(!cacheEntries(dir).some((name) => /\.tmp-|^compile-/.test(name)))
})

test("Release builds clear stale metadata and clean removes records, cache tmp and compile dirs", (t) => {
  const dir = fixture()
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  build(p)
  assert.ok(existsSync(join(dir, ".weld", "client.json")))
  assert.ok(existsSync(join(dir, ".weld", "server.json")))
  build(p, { release: true })
  assert.ok(!existsSync(join(dir, ".weld", "client.json")))
  assert.ok(!existsSync(join(dir, ".weld", "server.json")))

  const cache = join(dir, ".weld", "lua-cache")
  const record = recordPath(p)
  const stale = join(cache, "compile-stale")
  mkdirSync(stale, { recursive: true })
  writeFileSync(join(stale, "partial.lua"), "partial")
  writeFileSync(join(cache, dummy(5) + ".lua.tmp-dead"), "partial")
  writeFileSync(join(cache, dummy(6) + ".lua.map"), "orphan")
  writeFileSync(record + ".next", "stale")
  clean(p)
  assert.ok(!existsSync(join(p.outDir, p.name)))
  assert.ok(!existsSync(record))
  assert.ok(!existsSync(record + ".next"))
  assert.ok(!existsSync(join(dir, ".weld", "client.json")))
  assert.ok(!existsSync(join(dir, ".weld", "server.json")))
  assert.ok(!existsSync(stale))
  const names = cacheEntries(dir)
  assert.ok(!names.some((name) => /\.tmp-|^compile-/.test(name)))
  assert.ok(!names.some((name) => /^[a-f0-9]{64}\.lua(\.map)?$/.test(name)))
})

test("Check and release fail without a Lua validator while dev warns once", (t) => {
  const dir = fixture()
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const original = process.env.PATH
  try {
    process.env.PATH = ""
    assert.throws(() => build(p, { check: true }), /Cannot verify generated Lua/)
    assert.throws(() => build(p, { release: true }), /Cannot verify generated Lua/)
    const result = build(p)
    const warnings = result.warnings.filter((warning) => warning.code === "W-LUA-VERIFY")
    assert.equal(warnings.length, 1)
    assert.equal(warnings[0].file, p.entry)
    assert.ok(warnings[0].line === 1 && warnings[0].column === 1)
  } finally {
    if (original === undefined) delete process.env.PATH
    else process.env.PATH = original
  }
  assert.doesNotThrow(() => build(p, { check: true }))
})

test("A record left in the .next crash window keeps new output managed", (t) => {
  const dir = fixture()
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  build(p)
  const record = recordPath(p)
  const before = readFileSync(record, "utf8")
  writeFileSync(join(dir, "src/index.ts"), source.replace("CACHE_PROBE_TOKEN", "CACHE_PROBE_AFTER_CRASH"))
  build(p)
  const after = readFileSync(record, "utf8")
  assert.notEqual(after, before)
  // Simulate a crash after dist was renamed but before record was replaced:
  // old digest in record, new digest in record.next, new files in dist.
  writeFileSync(record, before)
  writeFileSync(record + ".next", after)
  const result = build(p)
  assert.equal(result.cached, true)
  assert.equal(readFileSync(record, "utf8"), after)
  assert.ok(!existsSync(record + ".next"))
  // A genuinely unknown output tree is still refused.
  writeFileSync(join(p.outDir, p.name, "manual.txt"), "unmanaged")
  assert.throws(() => build(p), /Refusing to overwrite unmanaged or edited output/)
})
