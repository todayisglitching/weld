import test, { type TestContext } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"
import { mapGeneratedLocation } from "../packages/compiler/error-map.ts"
import { splitBundle } from "../packages/compiler/split.ts"

const MODULES = 12

function fixture(t: TestContext, type: "addon" | "gamemode") {
    const dir = mkdtempSync(join(tmpdir(), "weld split "))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    mkdirSync(join(dir, "src/client"), { recursive: true })
    writeFileSync(
        join(dir, "Weld.toml"),
        `[package]\nname = "big"\nversion = "0.1.0"\ntype = "${type}"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
    )
    const imports: string[] = []
    const sum: string[] = []
    for (let i = 0; i < MODULES; i++) {
        const rows = Array.from({ length: 160 }, (_, j) => `    "module-${i}-row-${j}-padding-padding-padding",`).join("\n")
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

const probe = (root: string, entry: string) => `
local root = ${JSON.stringify(root + "/")}
local sent, commands, printed = {}, {}, {}
SERVER, CLIENT = false, true
function print(...) printed[#printed + 1] = table.concat({ ... }, " ") end
function ErrorNoHalt(m) error(m) end
hook = { Add = function() end, Remove = function() end }
concommand = { Add = function(id, fn) commands[id] = fn end, Remove = function() end, GetTable = function() return {} end }
timer = { Simple = function(_, fn) fn() end, Create = function() end, Remove = function() end }
function AddCSLuaFile(name) if name then sent[name] = true end end
function include(path) return assert(loadfile(root .. path))() end
include(${JSON.stringify(entry)})
commands.big_sum()
assert(printed[1] == "SUM ${MODULES * 160}", tostring(printed[1]))
io.write("ok")
`

function lua(script: string) {
    const interpreters = process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]
    for (const bin of interpreters) {
        const result = spawnSync(bin, ["-e", script], { encoding: "utf8" })
        if (result.error) continue
        assert.equal(result.status, 0, result.stderr + result.stdout)
        return result.stdout
    }
    assert.fail("Install lua5.1 or luajit, or set WELD_LUA")
}

test("an oversized client bundle is split into files that each fit the engine limit", t => {
    const dir = fixture(t, "addon")
    const project = resolveProject(dir, { offline: true })[0]
    const { dir: out } = build(project, { release: true })
    const folder = join(out, "lua/weld_big")
    const files = readdirSync(folder).sort()
    const parts = files.filter(name => /^client_\d+\.lua$/.test(name))
    assert.ok(parts.length >= 1, "expected extra client files, got " + files.join(", "))
    for (const name of ["client.lua", "server.lua", ...parts])
        assert.ok(readFileSync(join(folder, name)).length <= 64000, name + " exceeds 64000 bytes")
    const autorun = readFileSync(join(out, "lua/autorun/weld_big.lua"), "utf8")
    for (const name of parts) assert.ok(autorun.includes(`AddCSLuaFile("weld_big/${name}")`), "autorun must send " + name)
    // The split client behaves exactly like the unsplit one.
    assert.equal(lua(probe(join(out, "lua"), "autorun/weld_big.lua")), "ok")
})

test("gamemodes send split client files too", t => {
    const dir = fixture(t, "gamemode")
    const project = resolveProject(dir, { offline: true })[0]
    const { dir: out } = build(project, { release: true })
    const gm = join(out, "gamemodes/big/gamemode")
    assert.ok(readdirSync(join(gm, "weld_big")).some(name => /^client_\d+\.lua$/.test(name)))
    assert.match(readFileSync(join(gm, "init.lua"), "utf8"), /AddCSLuaFile\("weld_big\/client_2\.lua"\)/)
})

test("map-error resolves lines in split client files to TypeScript", t => {
    const dir = fixture(t, "addon")
    const project = resolveProject(dir, { offline: true })[0]
    const { dir: out } = build(project)
    const folder = join(out, "lua/weld_big")
    let checked = 0
    let inParts = 0
    for (const name of readdirSync(folder).filter(n => /^client(_\d+)?\.lua$/.test(n))) {
        const lines = readFileSync(join(folder, name), "utf8").split("\n")
        for (let i = 0; i < MODULES; i++) {
            const at = lines.findIndex(line => line.includes(`function ____exports.total${i}(`))
            if (at < 0) continue
            const mapped = mapGeneratedLocation(project, join(folder, name), at + 1)
            assert.ok(mapped.file.endsWith(`data${i}.ts`), `${name}:${at + 1} mapped to ${mapped.file}`)
            checked++
            if (name !== "client.lua") inParts++
        }
    }
    assert.equal(checked, MODULES, "every data module must be found in exactly one client file")
    assert.ok(inParts > 0, "at least one module must live in an extra client file")
})

test("a single module larger than the file limit is reported by name", () => {
    const huge = "x".repeat(200)
    const bundle = ["____modules = {", '["big"] = function(...) ', `local s = "${huge}"`, " end,", "}", 'local ____entry = require("main", ...)', "return ____entry"].join("\n")
    assert.throws(() => splitBundle(bundle, { budget: 300, firstLine: 1, limit: 250, fileName: n => `c${n}.lua` }), /"big" alone exceeds/)
})
