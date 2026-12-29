import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { spawnSync } from "node:child_process"

const cli = resolve("bin/weld.mjs")
function call(cwd: string, ...args: string[]) {
  const r = spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, WELD_ADDONS_DIR: "", NO_COLOR: "1" },
  })
  assert.ifError(r.error)
  return r
}
function run(cwd: string, ...args: string[]) {
  const r = call(cwd, ...args)
  assert.equal(r.status, 0, r.stdout + r.stderr)
  return r.stdout + r.stderr
}
function execute(root: string, id: string, realm: "server" | "client", expected: string) {
  const lua = `
local root=${JSON.stringify(join(root, "dist", id, "lua") + "/")}
SERVER,CLIENT=${realm === "server"},${realm === "client"}
local out,commands={},{}
function print(s) out[#out+1]=s end
function include(name) return assert(loadfile(root..name))() end
function AddCSLuaFile(name) assert(loadfile(root..name)) end
concommand={Add=function(id,fn) commands[id]=fn end}
include("autorun/weld_${id}.lua")
if commands["native_probe"] then commands["native_probe"]() end
assert(WELD_ABI_2==nil,"raw project instantiated the managed runtime")
assert(out[#out]==${JSON.stringify(expected)},out[#out])
`
  for (const vm of process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]) {
    const r = spawnSync(vm, ["-e", lua], { encoding: "utf8" })
    assert.ifError(r.error)
    assert.equal(r.status, 0, r.stderr + r.stdout)
  }
}
test("native addon is the CLI default, zero SDK/ABI, and ordinary Lua runs in both realms", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "weld native "))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  run(temp, "new", "native_probe")
  const dir = join(temp, "native_probe")
  assert.doesNotMatch(readFileSync(join(dir, "Weld.toml"), "utf8"), /weld-core/)
  const output = run(dir, "build", "--release", "--locked", "--offline", "--analyze", "--warnings-as-errors")
  assert.equal((output.match(/runtime 0 B \| registration 0 B/g) || []).length, 2)
  for (const realm of ["server", "client"] as const) {
    const code = readFileSync(join(dir, "dist/native_probe/lua/weld_native_probe", realm + ".lua"), "utf8")
    assert.doesNotMatch(code, /WELD_ABI_2|__weldCleanup|DarkRP|darkrp/)
    assert.ok(Buffer.byteLength(code) < 2000)
    execute(dir, "native_probe", realm, "Hello from native_probe!")
  }
  run(temp, "new", "managed", "--sdk")
  const managed = join(temp, "managed")
  assert.match(readFileSync(join(managed, "Weld.toml"), "utf8"), /weld-core = "2\.1"/)
  run(managed, "build", "--release", "--locked", "--offline")
  assert.match(readFileSync(join(managed, "dist/managed/lua/weld_managed/server.lua"), "utf8"), /WELD_ABI_2/)
})
test("optional SDKs are explicit, removable and do not pull unrelated runtime", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "weld opt "))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  run(temp, "new", "optional")
  const dir = join(temp, "optional")
  writeFileSync(
    join(dir, "src/index.ts"),
    'import {Locale} from "@weld/i18n"; const l=new Locale("en",{msg:"Optional"}); print(l.text("en","msg"));',
  )
  const missing = call(dir, "build", "--release", "--offline")
  assert.notEqual(missing.status, 0)
  assert.match(missing.stderr, /Declare a direct SDK dependency on weld-i18n/)
  run(dir, "add", "weld-i18n", "--offline")
  const version = run(dir, "--version").trim()
  const range = version.split(".").slice(0, 2).join(".")
  assert.ok(run(dir, "tree", "--locked", "--offline").includes(`weld-i18n ${version} (SDK, requires ${range})`))
  run(dir, "build", "--release", "--locked", "--offline")
  const lock = readFileSync(join(dir, "Weld.lock"), "utf8")
  assert.match(lock, /"weld-i18n"/)
  assert.doesNotMatch(lock, /"weld-core"|"weld-network"|"weld-ui"/)
  for (const realm of ["server", "client"] as const) {
    const code = readFileSync(join(dir, "dist/optional/lua/weld_optional", realm + ".lua"), "utf8")
    assert.doesNotMatch(code, /WELD_ABI_2|Network|vgui|DarkRP|darkrp/)
    execute(dir, "optional", realm, "Optional")
  }
  run(dir, "remove", "weld-i18n", "--offline")
  assert.notEqual(call(dir, "build", "--release", "--offline").status, 0)
})
test("plain independent path library can be bundled without Weld SDK", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "weld lib "))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  run(temp, "new", "arith", "--type", "library")
  run(temp, "new", "consumer")
  const dir = join(temp, "consumer")
  run(dir, "add", "../arith", "--offline")
  writeFileSync(join(dir, "src/index.ts"), 'import {double} from "arith"; print("Value "+double(21));')
  run(dir, "build", "--release", "--locked", "--offline")
  for (const realm of ["server", "client"] as const) execute(dir, "consumer", realm, "Value 42")
})

test("raw large client splits, maps and preserves physical realm isolation", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "weld native split "))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  run(temp, "new", "native_split")
  const dir = join(temp, "native_split")
  const root = join(dir, "src")
  mkdirSync(join(root, "client"))
  mkdirSync(join(root, "server"))
  writeFileSync(join(root, "index.ts"), 'import "./client/main"; import "./server/main";')
  writeFileSync(join(root, "server/main.ts"), 'print("SERVER ONLY");')
  const imports: string[] = [],
    terms: string[] = []
  for (let i = 0; i < 22; i++) {
    writeFileSync(
      join(root, `client/data${i}.ts`),
      `export function value${i}(){const text="${"x".repeat(5000)}";return text.length}`,
    )
    imports.push(`import {value${i}} from "./data${i}";`)
    terms.push(`value${i}()`)
  }
  writeFileSync(
    join(root, "client/main.ts"),
    imports.join("\n") + '\nprint("CLIENT ONLY "+(' + terms.join("+") + "));",
  )
  run(dir, "build", "--offline", "--locked")
  const folder = join(dir, "dist/native_split/lua/weld_native_split")
  const files = readdirSync(folder).filter((n) => /^client(_\d+)?\.lua$/.test(n))
  assert.ok(files.length > 1)
  const joined = files.map((name) => readFileSync(join(folder, name), "utf8")).join("\n")
  assert.doesNotMatch(joined, /SERVER ONLY|WELD_ABI_2/)
  assert.doesNotMatch(readFileSync(join(folder, "server.lua"), "utf8"), /CLIENT ONLY|WELD_ABI_2/)
  let mapped = 0
  for (const file of files) {
    const text = readFileSync(join(folder, file), "utf8")
    assert.ok(Buffer.byteLength(text) <= 64000)
    const lines = text.split("\n")
    for (let i = 0; i < 22; i++) {
      const line = lines.findIndex((text) => text.includes(`function ____exports.value${i}(`))
      if (line < 0) continue
      const result = run(dir, "map-error", `${join(folder, file)}:${line + 1}`)
      assert.match(result, new RegExp(`data${i}\\.ts`))
      mapped++
    }
  }
  assert.equal(mapped, 22)
  execute(dir, "native_split", "client", "CLIENT ONLY 110000")
  execute(dir, "native_split", "server", "SERVER ONLY")
})

test("plain native timer and console functions need no SDK or managed runtime", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "weld native timer "))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  run(temp, "new", "native_timer")
  const dir = join(temp, "native_timer")
  writeFileSync(
    join(dir, "src/index.ts"),
    'timer.Simple(0.5,()=>RunConsoleCommand("weld_sample","one","two"));',
  )
  run(dir, "build", "--release", "--locked", "--offline", "--warnings-as-errors")
  for (const realm of ["server", "client"] as const) {
    const path = join(dir, "dist/native_timer/lua/weld_native_timer", realm + ".lua")
    assert.doesNotMatch(readFileSync(path, "utf8"), /WELD_ABI_2|__weldCleanup/)
    const probe = `timer={Simple=function(delay,callback) assert(delay==0.5); callback() end}
function RunConsoleCommand(name,a,b) assert(name=="weld_sample" and a=="one" and b=="two"); io.write("ok") end
assert(loadfile(${JSON.stringify(path)}))()`
    for (const vm of ["lua5.1", "luajit"]) {
      const r = spawnSync(vm, ["-e", probe], { encoding: "utf8" })
      assert.ifError(r.error)
      assert.equal(r.status, 0, r.stderr)
      assert.equal(r.stdout, "ok")
    }
  }
})

test("returning to bare autorun releases prior commands and ignores helper names in literals", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "weld switch "))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  run(temp, "new", "switcher", "--sdk")
  const dir = join(temp, "switcher")
  const src = join(dir, "src/index.ts")
  const output = join(dir, "dist/switcher/lua")
  writeFileSync(
    src,
    `import {Addon,Command} from "@weld/core"
      @Addon({name:"old"}) export class Old {
        @Command("old_command") run(){ print("old") }
      }`,
  )
  run(dir, "build", "--offline", "--release")
  const old = join(temp, "old.lua")
  writeFileSync(old, readFileSync(join(output, "weld_switcher/server.lua")))
  writeFileSync(src, '// __weldCleanup\nprint("__weldCleanup __weldId")')
  const report = run(dir, "build", "--offline", "--analyze")
  assert.equal(report.match(/runtime 0 B \| registration 0 B/g)?.length, 2)
  const probe = `
      SERVER=true CLIENT=false
      local commands={}
      concommand={Add=function(k,v) commands[k]=v end,Remove=function(k) commands[k]=nil end}
      hook={Add=function() end,Remove=function() end}
      function AddCSLuaFile() end
      function include(path) dofile(${JSON.stringify(output + "/")}..path) end
      dofile(${JSON.stringify(old)})
      assert(commands.old_command)
      include("autorun/weld_switcher.lua")
      assert(not commands.old_command and not WELD_ABI_2.stop.switcher)
    `
  for (const vm of process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]) {
    const result = spawnSync(vm, ["-e", probe], { encoding: "utf8" })
    assert.ifError(result.error)
    assert.equal(result.status, 0, result.stderr)
  }
})
