import test, { type TestContext } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build, selectRuntime } from "../packages/compiler/index.ts"
import { analyze } from "../packages/compiler/graph.ts"
import { spawnSync } from "node:child_process"

const core = 'import { Addon, Hook, Server, Service, Inject, Command, Sent, Logger, WeldEntity, type Player } from "@weld/core";\n'

function fixture(t: TestContext, source: string) {
    const dir = mkdtempSync(join(tmpdir(), "weld sections "))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    mkdirSync(join(dir, "src"))
    writeFileSync(
        join(dir, "Weld.toml"),
        `[package]\nname = "sections"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
    )
    writeFileSync(join(dir, "src/index.ts"), core + source)
    return dir
}

const sizes = (dir: string) => {
    const p = resolveProject(dir, { offline: true })[0]
    const { dir: out } = build(p, { release: true })
    const client = readFileSync(join(out, "lua/weld_sections/client.lua"), "utf8")
    const server = readFileSync(join(out, "lua/weld_sections/server.lua"), "utf8")
    return { client, server }
}

test("selectRuntime drops unused sections and keeps used ones", () => {
    const all = selectRuntime({ sections: ["di", "scheduler", "construct"] })
    assert.match(all, /local function publish\(/)
    assert.match(all, /local function construct\(/)
    assert.match(all, /local function runScheduler\(/)
    // Markers themselves never reach the output.
    assert.doesNotMatch(all, /@weld:section/)

    const trimmed = selectRuntime({ sections: [] })
    assert.doesNotMatch(trimmed, /local function publish\(/)
    assert.doesNotMatch(trimmed, /local function runScheduler\(/)
    assert.doesNotMatch(trimmed, /local function construct\(/)
    // The always-present core stays.
    assert.match(trimmed, /local function listen\(/)
    assert.match(trimmed, /local function command\(/)
    assert.match(trimmed, /local function launch\(/)
    assert.ok(trimmed.length < all.length, "trimmed runtime must be smaller")
})

test("a plain addon omits the ABI scheduler from both bundles", t => {
    const dir = fixture(t, `@Addon({name:"sections"}) export class P { onStart(){ Logger.info("hi") } }`)
    const { client, server } = sizes(dir)
    for (const bundle of [client, server]) {
        assert.doesNotMatch(bundle, /local function runScheduler\(/)
        assert.doesNotMatch(bundle, /local function unmet\(/)
        assert.doesNotMatch(bundle, /local function doomed\(/)
        // The class is still constructed, so the DI registry and construct stay.
        assert.match(bundle, /local function construct\(/)
        assert.match(bundle, /local function launch\(/)
        assert.match(bundle, /hi/)
    }
})

test("an addon with only entities and no registered class drops DI and construct", t => {
    const dir = fixture(t, `
    @Sent({ name: "sections_crate", type: "anim" })
    export class Crate extends WeldEntity {
      @Server() Use(activator: Player) { return true }
    }`)
    const { server } = sizes(dir)
    assert.doesNotMatch(server, /local function publish\(/)
    assert.doesNotMatch(server, /local function construct\(/)
    assert.doesNotMatch(server, /local function runScheduler\(/)
    assert.match(server, /__weldEntityRegister/)
})

test("an addon with a command and hooks still trims DI but keeps the core", t => {
    const dir = fixture(t, `@Addon({name:"sections"}) export class P {
      @Server() @Hook("PlayerInitialSpawn") join(p: Player) { p.chat("joined") }
      @Command("sections_go") go() {}
    }`)
    const { server } = sizes(dir)
    assert.doesNotMatch(server, /local function runScheduler\(/)
    assert.match(server, /PlayerInitialSpawn/)
    assert.match(server, /sections_go/)
})

test("an addon with external injection keeps the scheduler and DI", t => {
    const dir = fixture(t, `@Addon({name:"sections"}) export class P {
      constructor(@Inject("other_svc", "^1.0.0") readonly other: object) {}
    }`)
    const { server } = sizes(dir)
    assert.match(server, /local function runScheduler\(/)
    assert.match(server, /local function publish\(/)
    assert.match(server, /timer.Simple/)
})

test("a bundled-service addon keeps DI and construct", t => {
    const dir = fixture(t, `@Service() export class S { value(){ return 1 } }
    @Addon({name:"sections"}) export class P { constructor(private s: S) {} }`)
    const { client } = sizes(dir)
    assert.match(client, /local function construct\(/)
    assert.match(client, /local function publish\(/)
})

test("trimmed bundles still execute under Lua 5.1 and LuaJIT", t => {
    const dir = fixture(t, `@Addon({name:"sections"}) export class P {
      @Server() @Hook("PlayerInitialSpawn") join(p: Player) { p.chat("trimmed_ok") }
    }`)
    const p = resolveProject(dir, { offline: true })[0]
    const { dir: out } = build(p, { release: true })
    const server = join(out, "lua/weld_sections/server.lua")
    const text = readFileSync(server, "utf8")
    assert.match(text, /trimmed_ok/)
    let ran = 0
    for (const lua of ["lua5.1", "luajit"]) {
        // Load the bundle in a mock engine that satisfies the runtime surface.
        const program = `
local hooks, commands, timers = {}, {}, {}
function ErrorNoHalt(m) errors = errors or {}; errors[#errors+1] = m end
hook = { Add=function(e,id,fn) hooks[e]=hooks[e] or {}; hooks[e][id]=fn end,
         Remove=function(e,id) if hooks[e] then hooks[e][id]=nil end end }
concommand = { GetTable=function() return commands end, Add=function(id,fn) commands[id]=fn end,
               Remove=function(id) commands[id]=nil end }
timer = { Simple=function(_,fn) timers[#timers+1]=fn end, Create=function() end, Remove=function() end }
function Player() return nil end
local seen
_G.__probe = function(v) seen = v end
local chunk = assert(loadfile(${JSON.stringify(server)}))
chunk()
while #timers > 0 do local q=timers; timers={}; for _,f in ipairs(q) do f() end end
local ran = false
for _,fn in pairs(hooks.PlayerInitialSpawn or {}) do
  fn(setmetatable({}, { __index = { ChatPrint = function(self, msg) _G.__probe(msg) end } }))
  ran = true
end
assert(ran, "hook was not registered")
assert(seen == "trimmed_ok", tostring(seen))
assert(not errors, table.concat(errors or {}, "\\n"))
`
        const file = join(dir, "probe-" + lua + ".lua")
        writeFileSync(file, program)
        const r = spawnSync(lua, [file], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
        if (r.error && (r.error as NodeJS.ErrnoException).code === "ENOENT") continue
        assert.equal(r.status, 0, `${lua}: ${r.stderr}`)
        ran++
    }
    assert.ok(ran, "Install lua5.1 or luajit to run the trimmed-runtime test")
})

test("malformed runtime section markers fail instead of silently leaking code", () => {
    assert.throws(() => selectRuntime({ sections: [] }, "-- @weld:section di begin\nlocal x = 1\n"), /unterminated section di/)
    assert.throws(
        () => selectRuntime({ sections: [] }, "-- @weld:section di begin\n-- @weld:section scheduler begin\n-- @weld:section scheduler end\n-- @weld:section di end\n"),
        /nested section scheduler/,
    )
    assert.throws(() => selectRuntime({ sections: [] }, "-- @weld:section di end\n"), /mismatched section end di/)
})

test("analyze reports the sections a bundle uses", t => {
    const plain = fixture(t, `@Addon({name:"sections"}) export class P {}`)
    const p1 = resolveProject(plain, { offline: true })[0]
    assert.deepEqual(analyze(p1).server.sections, ["construct", "di"])
    const injected = fixture(t, `@Addon({name:"sections"}) export class P {
      constructor(@Inject("x_svc", "^1.0.0") readonly x: object) {}
    }`)
    const p2 = resolveProject(injected, { offline: true })[0]
    assert.ok(analyze(p2).server.sections.includes("scheduler"), JSON.stringify(analyze(p2).server.sections))
})
