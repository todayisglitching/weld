import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

const source = `import {Gamemode,GameMethod,type GameBase,Server,type Player} from "@weld/core"
@Gamemode({name:"override"}) export class Game {
 @Server() @GameMethod("PlayerLoadout") loadout(base:GameBase<"PlayerLoadout">,ply:Player){
   const result=base(ply);print("OVERRIDE");return result
 }
}`
function fixture(text: string, type = "gamemode") {
  const dir = mkdtempSync(join(tmpdir(), "weld gm override "))
  mkdirSync(join(dir, "src"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname="override"\nversion="0.1.0"\ntype="${type}"\nentry="src/index.ts"\n\n[dependencies]\nweld-core="0.1"\n`,
  )
  writeFileSync(join(dir, "src/index.ts"), text)
  return dir
}

test("GM method overrides call their defining base, leave hooks independent and restore only owned methods", (t) => {
  const dir = fixture(source)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const out = build(p, { release: true }).dir
  const root = join(out, "gamemodes/override/gamemode")
  assert.match(
    readFileSync(join(root, "weld_override/server.lua"), "utf8"),
    /local __weldGame = GM or GAMEMODE/,
  )
  assert.doesNotMatch(readFileSync(join(root, "weld_override/client.lua"), "utf8"), /__weldGameMethod/)
  const probe = `
local root=${JSON.stringify(root + "/")}
SERVER, CLIENT = true,false
local calls, hooks = {},{}
function print(s) calls[#calls+1]=s end
function ErrorNoHalt(s) error(s) end
local base={PlayerLoadout=function(self,ply) assert(self==GM or self.derived);assert(ply.id==1);calls[#calls+1]="BASE";return true end}
local previous=function() calls[#calls+1]="PREVIOUS" end
GM={BaseClass=base,PlayerLoadout=previous};GAMEMODE=GM
gmod={GetGamemode=function() return GAMEMODE end}
hook={Add=function(event,id,fn) hooks[event]=hooks[event] or {};hooks[event][id]=fn end,Remove=function(event,id) if hooks[event] then hooks[event][id]=nil end end}
function hook.Call(event,gm,...)
 for _,fn in pairs(hooks[event] or {}) do local value=fn(...);if value~=nil then return value end end
 if gm[event] then return gm[event](gm,...) end
end
concommand={Add=function() end,Remove=function() end};timer={Simple=function(_,fn) fn() end}
function include(p) return assert(loadfile(root .. p))() end
function AddCSLuaFile(p) assert(loadfile(root .. p)) end
function DeriveGamemode(name) assert(name=="sandbox") end
local ply={id=1}
include("init.lua")
assert(GM.PlayerLoadout~=previous and not hooks.PlayerLoadout)
hook.Add("PlayerLoadout","thirdparty",function() calls[#calls+1]="HOOK";return true end)
assert(hook.Call("PlayerLoadout",GM,ply)==true and #calls==1 and calls[1]=="HOOK")
hook.Remove("PlayerLoadout","thirdparty")
assert(hook.Call("PlayerLoadout",GM,ply)==true and calls[2]=="BASE" and calls[3]=="OVERRIDE")
local derived={derived=true,BaseClass=GM,PlayerLoadout=GM.PlayerLoadout}
assert(hook.Call("PlayerLoadout",derived,ply)==true and calls[4]=="BASE" and calls[5]=="OVERRIDE")
include("init.lua");assert(hook.Call("PlayerLoadout",GM,ply)==true and calls[6]=="BASE")
WELD_ABI_2.stop.override();assert(GM.PlayerLoadout==previous)
include("init.lua");local third=function() return false end;GM.PlayerLoadout=third
WELD_ABI_2.stop.override();assert(GM.PlayerLoadout==third)
io.write("ok")`
  for (const vm of process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]) {
    const r = spawnSync(vm, ["-e", probe], { encoding: "utf8" })
    assert.ifError(r.error)
    assert.equal(r.status, 0, r.stderr + r.stdout)
    assert.equal(r.stdout, "ok")
  }
})

test("GM overrides reject wrong package, duplicate, realm-ambiguous and deferred registration", () => {
  const cases: [string, string, RegExp][] = [
    [source, "addon", /@GameMethod requires/],
    [source.replace("@Server() @GameMethod", "@GameMethod"), "gamemode", /requires @Server/],
    [
      source.replace(
        "return result\n }",
        'return result\n }\n @Server() @GameMethod("PlayerLoadout") second(_base:GameBase<"PlayerLoadout">,_ply:Player){return true}',
      ),
      "gamemode",
      /Duplicate @GameMethod/,
    ],
    [
      source
        .replace("Gamemode,GameMethod,", "Gamemode,GameMethod,Inject,")
        .replace(
          "export class Game {",
          'export class Game {\n constructor(@Inject("external","1.0.0") private readonly x:{value:number}){}',
        ),
      "gamemode",
      /deferred external service/,
    ],
  ]
  for (const [text, type, expected] of cases) {
    const dir = fixture(text, type)
    try {
      const p = resolveProject(dir, { offline: true })[0]
      assert.throws(() => build(p, { check: true }), expected)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})
