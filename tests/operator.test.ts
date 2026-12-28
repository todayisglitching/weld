import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

function fixture(source: string) {
  const dir = mkdtempSync(join(tmpdir(), "weld operator "))
  mkdirSync(join(dir, "src"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname="operator"\nversion="0.1.0"\ntype="addon"\nentry="src/index.ts"\n\n[dependencies]\nweld-core="0.1"\nweld-config="0.1"\nweld-i18n="0.1"\n`,
  )
  writeFileSync(join(dir, "src/index.ts"), source)
  return dir
}
test("operator configuration fails closed and localization uses correct RU/EN plurals in both Lua VMs", (t) => {
  const dir = fixture(`import {Addon,Server} from "@weld/core"
import {Config} from "@weld/config"
import {Locale} from "@weld/i18n"
declare function capture(this:void, config: typeof Config, locale: Locale<"items"|"hello">):void
@Server() @Addon({name:"operator"}) export class Operator {
 onStart(){capture(Config,new Locale("en",{items:{one:"{count} item",other:"{count} items"},hello:"Hello, {name}"},
  {ru:{items:{one:"{count} предмет",few:"{count} предмета",many:"{count} предметов",other:"{count} предмета"}}}))}
}`)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const out = build(p, { release: true }).dir
  assert.doesNotMatch(
    readFileSync(join(out, "lua/weld_operator/client.lua"), "utf8"),
    /Weld Config|JSONToTable/,
  )
  const probe = `
local root=${JSON.stringify(join(out, "lua") + "/")};SERVER,CLIENT=true,false
local C,L;function capture(c,l) C,L=c,l end
function ErrorNoHalt(s) error(s) end
hook={Add=function()end,Remove=function()end};concommand={Add=function()end,Remove=function()end};timer={Simple=function(_,fn)fn()end}
function include(p)return assert(loadfile(root .. p))()end;function AddCSLuaFile()end
local raw,exists,decoded;file={Read=function(p,where)assert(p=="weld/config.json" and where=="DATA");return raw end,Exists=function()return exists end}
util={JSONToTable=function()return decoded end}
include("autorun/weld_operator.lua")
local schema={name=C.string("default",10,1),price=C.number(50,0,100,true),enabled=C.bool(false),difficulty=C.choice("easy",{"easy","hard"})}
local v=C.read("weld/config.json",schema);assert(v.price==50 and v.enabled==false and v.difficulty=="easy")
raw,exists,decoded="{}",true,{price=60,enabled=true,difficulty="hard"};v=C.read("weld/config.json",schema);assert(v.price==60 and v.enabled and v.name=="default")
for _,bad in ipairs({{price=1.5},{name=""},{enabled=1},{typo=true},{difficulty="other"},{price=101}}) do assert(not pcall(C.parse,schema,bad)) end
assert(not pcall(C.read,"../config.json",schema));assert(not pcall(C.read,"/weld/config.json",schema))
decoded=nil;assert(not pcall(C.read,"weld/config.json",schema));raw=nil;assert(not pcall(C.read,"weld/config.json",schema))
assert(L:text("ru","items",{},1)=="1 предмет");assert(L:text("ru-RU","items",{},2)=="2 предмета")
assert(L:text("ru","items",{},5)=="5 предметов");assert(L:text("ru","items",{},11)=="11 предметов")
assert(L:text("ru","items",{},21)=="21 предмет");assert(L:text("ru","items",{},1.5)=="1.5 предмета")
assert(L:text("fr","items",{},2)=="2 items");assert(L:text("ru","hello",{name="Алексей"})=="Hello, Алексей")
assert(not pcall(function()L:text("ru","items")end));assert(not pcall(function()L:text("ru","hello")end))
io.write("ok")`
  for (const vm of process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]) {
    const r = spawnSync(vm, ["-e", probe], { encoding: "utf8" })
    assert.ifError(r.error)
    assert.equal(r.status, 0, r.stderr + r.stdout)
    assert.equal(r.stdout, "ok")
  }
})
test("operator config cannot be used from a client or shared runtime", () => {
  const dir = fixture(
    `import {Addon,Client} from "@weld/core"\nimport {Config} from "@weld/config"\n@Client() @Addon({name:"bad"}) export class Bad { onStart(){Config.read("x.json",{n:Config.number(1,0,2)})} }`,
  )
  try {
    assert.throws(
      () => build(resolveProject(dir, { offline: true })[0], { check: true }),
      /Forbidden client access/,
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
