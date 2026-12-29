import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { spawnSync } from "node:child_process"
import { build } from "../packages/compiler/index.ts"
import { resolveProject } from "../packages/package-manager/index.ts"

function fixture(t: { after: (fn: () => void) => void }, files: Record<string, string>, sdk = false) {
  const dir = mkdtempSync(join(tmpdir(), "weld-public-api-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, "src"))
  writeFileSync(join(dir, "Weld.toml"), `[package]
name = "public-api"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"
[build]
sdk-dependencies = "explicit"
${sdk ? '[dependencies]\nweld-core="2.1"' : ""}
`)
  for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, "src", file), text)
  return dir
}

const nativeShared = `
const target = { enabled: true }
AccessorFunc(target, "enabled", "Enabled")
print("LERP", Lerp(0.5, 2, 6))
const angle = Angle(0, 92, 0)
const snapped = angle.SnapTo("yaw", 90)
print("SNAP", snapped === angle, snapped.y)
const color = Vector(1, 0, 0).ToColor()
print("COLOR", color.r)
net.WriteTable({ score: 7 })
net.WriteTable([1, 2, 3], true)
const entity = net.ReadEntity()
if (entity && IsValid(entity)) {
  net.WriteEntity(entity)
  const score: number = entity.GetNW2Int("score")
  const missing: number | false = entity.GetNW2Float("missing", false)
  const ready: boolean = entity.GetNW2Bool("ready")
  const name: string = entity.GetNW2String("name")
  print("NW2", score, missing, ready, name)
}
cvars.AddChangeCallback("weld_probe", (name, oldValue, newValue) => {
  print("CHANGE", name, oldValue, newValue)
}, "weld_probe")
const [len, invalidByte] = utf8.len("bad", 1, -1)
if (len === false) {
  const pos: number = invalidByte
  print("INVALID", pos)
} else {
  const count: number = len
  print("VALID", count)
}
const [count, offset] = utf8.len("ok")
print("UTF8", count, offset)
`
const nativeClient = `
const size = ScreenScale(10)
const color = Color(255, 0, 0)
draw.RoundedBoxEx(4, 1, 2, size, size, color, true, false)
const [w, h] = draw.SimpleTextOutlined("Weld", undefined, 1, 2, color, undefined, undefined, 1)
print("DRAW", size, w, h)
`

// A deliberately small fake engine validates generated call conventions and
// Lua multiple returns. Rendering, engine transport and actual UTF-8 decoding
// are outside the scope of this mock.
const mock = `
local realm = assert(os.getenv("WELD_REALM"))
SERVER = realm == "server"
CLIENT = not SERVER
local entity = {}
function entity:GetNW2Int(key) assert(self == entity and key == "score"); return 17 end
function entity:GetNW2Float(key, fallback) assert(key == "missing"); return fallback end
function entity:GetNW2Bool(key) assert(key == "ready"); return true end
function entity:GetNW2String(key) assert(key == "name"); return "weld" end
function IsValid(value) return value == entity end
function AccessorFunc(target, key, name, force)
  assert(target.enabled == true and key == "enabled" and name == "Enabled" and force == nil)
end
function Lerp(f, a, b) assert(f == 0.5 and a == 2 and b == 6); return a + (b-a)*f end
function Angle(p, y, r)
  assert(p == 0 and y == 92 and r == 0)
  return { y = y, SnapTo = function(self, axis, degrees)
    assert(self.y == 92 and axis == "yaw" and degrees == 90)
    self.y = 90
    return self
  end }
end
function Vector(x, y, z)
  assert(x == 1 and y == 0 and z == 0)
  return { x = x, ToColor = function(self)
    assert(self.x == 1)
    return { r = 255 }
  end }
end
local seen = 0
net = {
  WriteTable = function(value, sequential)
    seen = seen + 1
    if seen == 1 then assert(value.score == 7 and sequential == nil)
    else assert(value[1] == 1 and value[3] == 3 and sequential == true) end
  end,
  ReadEntity = function(...) assert(select("#", ...) == 0); return entity end,
  WriteEntity = function(value) assert(value == entity) end,
}
cvars = {
  AddChangeCallback = function(name, callback, identifier)
    assert(name == "weld_probe" and identifier == "weld_probe")
    callback(name, "before", "after")
  end,
}
utf8 = {
  len = function(text, startPos, endPos)
    if text == "bad" then assert(startPos == 1 and endPos == -1); return false, 2 end
    assert(text == "ok" and startPos == nil and endPos == nil)
    return 2
  end,
}
if CLIENT then
  function ScreenScale(size) assert(size == 10); return 20 end
  function Color(r,g,b) assert(r == 255 and g == 0 and b == 0); return {r = r} end
  draw = {
    RoundedBoxEx = function(radius,x,y,w,h,color,tl,tr,bl,br)
      assert(radius == 4 and x == 1 and y == 2 and w == 20 and h == 20)
      assert(color.r == 255 and tl == true and tr == false and bl == nil and br == nil)
    end,
    SimpleTextOutlined = function(text,font,x,y,color,ax,ay,width,outline)
      assert(text == "Weld" and font == nil and x == 1 and y == 2 and color.r == 255)
      assert(ax == nil and ay == nil and width == 1 and outline == nil)
      return 31, 12
    end,
  }
end
dofile(assert(os.getenv("WELD_BUNDLE")))
assert(seen == 2)
`

test("public GLua bindings emit native calls, preserve multi-return ABI and run in both Lua realms", t => {
  const dir = fixture(t, {
    "index.ts": 'import "./shared"\nimport "./ui.client"\n',
    "shared.ts": nativeShared,
    "ui.client.ts": nativeClient,
  })
  const result = build(resolveProject(dir)[0], { release: true })
  const paths = Object.fromEntries(["server", "client"].map(realm => [
    realm, join(result.dir, "lua", "weld_public-api", realm + ".lua"),
  ]))
  const server = readFileSync(paths.server, "utf8")
  const client = readFileSync(paths.client, "utf8")
  for (const lua of [server, client]) {
    assert.match(lua, /:SnapTo\(/)
    assert.match(lua, /:ToColor\(/)
    assert.match(lua, /net\.WriteTable\(/)
    assert.match(lua, /local len, invalidByte = utf8\.len\(/)
    assert.doesNotMatch(lua, /WELD_ABI_2|____AccessorFunc|____Lerp/)
  }
  assert.match(client, /local w, h = draw\.SimpleTextOutlined\(/)
  assert.doesNotMatch(server, /ScreenScale|RoundedBoxEx|SimpleTextOutlined/)
  const runner = join(dir, "mock.lua")
  writeFileSync(runner, mock)
  const interpreters = ["lua5.1", "lua51", "luajit"].filter(name => spawnSync(name, ["-e", 'assert(_VERSION == "Lua 5.1")']).status === 0)
  assert.ok(interpreters.length, "A Lua 5.1 interpreter is required")
  for (const lua of interpreters) for (const realm of ["server", "client"]) {
    const run = spawnSync(lua, [runner], { encoding: "utf8", env: { ...process.env, WELD_REALM: realm, WELD_BUNDLE: paths[realm] } })
    assert.equal(run.status, 0, run.stderr)
    assert.match(run.stdout, /NW2\s+17\s+false\s+true\s+weld/)
    assert.match(run.stdout, /LERP\s+4/)
    assert.match(run.stdout, /SNAP\s+true\s+90/)
    assert.match(run.stdout, /COLOR\s+255/)
    assert.match(run.stdout, /CHANGE\s+weld_probe\s+before\s+after/)
    assert.match(run.stdout, /INVALID\s+2/)
    assert.match(run.stdout, /UTF8\s+2\s+nil/)
    if (realm === "client") assert.match(run.stdout, /DRAW\s+20\s+31\s+12/)
  }
})

test("client native APIs are rejected from server-only code", t => {
  for (const source of [
    'ScreenScale(10)',
    'draw.RoundedBoxEx(1, 0, 0, 10, 10, Color(1, 2, 3))',
    'draw.SimpleTextOutlined("x", undefined, 0, 0, undefined, undefined, undefined, 1)',
  ]) {
    const dir = fixture(t, { "index.ts": 'import "./bad.server"\n', "bad.server.ts": source })
    assert.throws(() => build(resolveProject(dir)[0], { check: true }), /client|realm/i)
  }
})

test("native signatures reject invalid inputs and unsafe nil assumptions", t => {
  for (const source of [
    'const n: number = Entity(1).GetNW2Int("missing", false)',
    'const flag: boolean = Entity(1).GetNW2String("name")',
    'const key: number = table.GetKeys({ name: "value" })[0]',
    'const n: number = Entity(1).GetVar("dynamic")',
    'Angle().SnapTo("x", 90)',
    'net.WriteTable("not a table")',
    'net.ReadEntity().GetClass()',
    'cvars.AddChangeCallback("x", (_name: number) => {})',
    'draw.SimpleTextOutlined("x", undefined, 0, 0, undefined, undefined, undefined)',
    'const [count] = utf8.len("x"); const value: number = count',
  ]) {
    const dir = fixture(t, { "index.ts": 'import "./bad.client"\n', "bad.client.ts": source })
    assert.throws(() => build(resolveProject(dir)[0], { check: true }))
  }
})

test("player classes register shared methods and spawn through base without Sandbox resetting the class", t => {
  const dir = fixture(t, {
    "index.ts": `import "./spawn.server"
player_manager.RegisterClass("player_rp", {
  DisplayName: "Citizen", WalkSpeed: 175,
  Loadout() { print(this.Player.Nick()) },
  CalcView(view) { view.fov = 80; return true },
}, "player_sandbox")`,
    "spawn.server.ts": `import { spawnPlayerClass, type Player } from "@weld/core"
declare const citizen: Player
declare function onSpawn(this:void, callback:(this:void)=>void):void
onSpawn(() => spawnPlayerClass(citizen, "player_rp", true))`,
  }, true)
  const result = build(resolveProject(dir)[0], { release: true })
  for (const realm of ["server", "client"]) {
    const path = join(result.dir, "lua", "weld_public-api", realm + ".lua")
    if (realm === "client") assert.doesNotMatch(readFileSync(path, "utf8"), /SetPlayerClass/)
    const probe = `
local def, spawn, selected, done
hook = {Add = function() end, Remove = function() end}
function ErrorNoHalt(msg) error(msg) end
GAMEMODE = {}
citizen = { Nick = function(self) assert(self == citizen); done = true; return "citizen" end }
function onSpawn(fn) spawn = fn end
player_manager = {
  RegisterClass = function(name, tbl, base)
    assert(name == "player_rp" and base == "player_sandbox" and tbl.WalkSpeed == 175)
    def = tbl
  end,
  SetPlayerClass = function(p, name) assert(p == citizen); selected = name end
}
gamemode = {Get = function(name)
  assert(name == "base")
  return {PlayerSpawn = function(gm, p, transition)
    assert(gm == GAMEMODE and p == citizen and transition and selected == "player_rp")
    def.Player = p
    def:Loadout()
  end}
end}
dofile(${JSON.stringify(path)})
local view = {}
assert(def:CalcView(view) and view.fov == 80)
if ${realm === "server"} then spawn(); assert(done) else assert(not spawn) end`
    for (const vm of ["lua5.1", "luajit"]) {
      const r = spawnSync(vm, ["-e", probe], {encoding: "utf8"})
      assert.equal(r.status, 0, r.stderr)
    }
  }
})

test("player class selection is server-only", t => {
  for (const call of ['player_manager.SetPlayerClass(p, "rp")', 'spawnPlayerClass(p, "rp")']) {
    const dir = fixture(t, {
      "index.ts": 'import "./bad.client"',
      "bad.client.ts": `import {spawnPlayerClass, type Player} from "@weld/core"
declare const p: Player
${call}`,
    }, true)
    assert.throws(() => build(resolveProject(dir)[0], { check: true }), /Forbidden client access to server/)
  }
})
