import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { spawnSync } from "node:child_process"
import ts from "typescript"
import { updateSdk } from "../scripts/gmod-sdk-update.ts"
import { discoverLua } from "../scripts/sdk-update/lua.ts"
import { normalizeDocs, type DocEntry } from "../scripts/sdk-update/docs.ts"

function fixture(t: { after: (fn: () => void) => void }) {
  const dir = mkdtempSync(join(tmpdir(), "weld-sdk-update-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const core = join(dir, "core"), lua = join(dir, "lua"), docs = join(dir, "docs.json"), previousDocs = join(dir, "previous.json"), snapshot = join(dir, "snapshot.json")
  mkdirSync(core); mkdirSync(lua)
  const native = `declare namespace team {
    function Existing(this: void, value: number): number
    const Collision: number
  }
  /** @client */
  declare function ScreenFn(this: void): number
  declare const occupied: number
`
  const index = `export interface Entity { Existing(): number; __weld_GetPos(): Vector }
export interface Player extends Entity {}
export interface Vector {}
export interface MaterialHandle { GetName(): string }
`
  writeFileSync(join(core, "native.d.ts"), native)
  writeFileSync(join(core, "index.ts"), index)
  writeFileSync(snapshot, JSON.stringify({
    source: "fixture", fetched: "2026-01-01",
    libraries: { team: { members: ["Existing", "Removed"] } },
    classes: { Entity: { members: ["Existing", "GetPos"] }, Player: { members: [] }, IMaterial: { members: ["GetName"], declaredAs: "MaterialHandle" } },
  }))
  const entry = (kind: DocEntry["kind"], owner: string, name: string, options: Partial<DocEntry> = {}): DocEntry => ({
    kind, owner, name, realm: "shared", parameters: [], returns: ["number"], source: "https://wiki.facepunch.com/gmod/" + name, ...options,
  })
  const save = (items: DocEntry[], complete = false, file = docs) => writeFileSync(file, JSON.stringify({ format: 1, revision: "fixture-v1", complete, entries: items }))
  return { dir, core, lua, docs, previousDocs, snapshot, native, index, entry, save }
}

test("Lua discovery skips comments and strings, tracks metatable aliases, args and realm hints", () => {
  const text = `
-- function team.Fake() end
--[=[ function team.Fake2() end ]=]
/* function team.Fake3() end */
local x = "function team.Fake4() end"
local y = [==[ function team.Fake5() end ]==]
local meta = FindMetaTable("Entity")
function meta:NewMethod(x, ...) end
team.NewFn = function(a,b) end
function team.Real() end
local function hidden() end
function Visible(a) end
`
  const found = discoverLua(text, "includes/extensions/client/test.lua", new Set(["team"]), new Set(["Entity"]))
  assert.deepEqual(found.map(x => [x.kind, x.owner, x.name, x.args, x.realmHint]), [
    ["class", "Entity", "NewMethod", ["x", "..."], "client"],
    ["library", "team", "NewFn", ["a", "b"], "client"],
    ["library", "team", "Real", [], "client"],
    ["global", "", "Visible", ["a"], "client"],
  ])
})

test("documented additions are typed, existing changes are review-only, aliases and inheritance remain intact", t => {
  const f = fixture(t), e = f.entry
  f.save([
    e("library", "team", "Fresh", { realm: "server", parameters: [{ name: "target", type: "Player" }], returns: ["boolean"] }),
    e("library", "team", "Existing", { parameters: [{ name: "value", type: "string" }] }),
    e("class", "Player", "Existing"), e("class", "Entity", "GetPos", { returns: ["Vector"] }),
    e("class", "IMaterial", "NewColor", { returns: ["Vector"] }),
    e("global", "", "ScreenFn", { realm: "client" }),
  ])
  writeFileSync(join(f.lua, "sv_fixture.lua"), "function team.Fresh(target) end\nfunction team.Unverified(param) end\n")
  const result = updateSdk({ ...f, previousDocs: undefined })
  assert.deepEqual({ ...result.report.counts }, { addition: 2, changed: 1, "lua-only": 1 })
  assert.match(result.native, /@server[\s\S]*Fresh\(this: void, target: import\("\.\/index"\).Player\): boolean/)
  assert.match(result.classes, /export interface MaterialHandle[\s\S]*NewColor\(\): Vector/)
  assert.doesNotMatch(result.native, /Unverified|function Existing/)
  assert.equal(result.report.candidates.find(c => c.key === "library:team:Fresh")?.lua?.[0].realmHint, "server")
  assert.equal(readFileSync(join(f.core, "native.d.ts"), "utf8"), f.native)
  assert.equal(readFileSync(join(f.core, "index.ts"), "utf8"), f.index)
  assert.deepEqual(updateSdk({ ...f, previousDocs: undefined }), result)
  // Compile exactly how a reviewer merges the candidates, without touching real SDK.
  writeFileSync(join(f.core, "native.d.ts"), f.native + result.native)
  writeFileSync(join(f.core, "index.ts"), f.index + result.classes)
  const program = ts.createProgram([join(f.core, "native.d.ts"), join(f.core, "index.ts")], { noEmit: true, strict: true, types: [] })
  assert.deepEqual(ts.getPreEmitDiagnostics(program).map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")), [])
})

test("conflicts, invalid/complex signatures, inherited aliases and namespace collisions don't generate declarations", t => {
  const f = fixture(t), e = f.entry
  f.save([
    e("library", "team", "Conflict"), e("library", "team", "Conflict", { returns: ["string"] }),
    e("library", "team", "Collision"),
    e("library", "occupied", "New"),
    e("class", "IMaterial", "Same"), e("class", "MaterialHandle", "Same"),
    e("global", "", "Injected", { returns: ["number; declare function Evil(): void"] }),
    e("global", "", "Multi", { returns: ["number", "string"] }),
    e("global", "", "UnknownRealm", { realm: "unknown" }),
  ])
  const r = updateSdk({ ...f, previousDocs: undefined })
  assert.equal(r.report.counts.conflict, 3)
  assert.equal(r.report.counts.changed, 1)
  assert.equal(r.report.counts["manual-review"], 4)
  assert.equal(r.report.counts.addition, undefined)
  assert.doesNotMatch(r.native, /Injected|Evil|Multi|Collision|Conflict|UnknownRealm/)
  assert.doesNotMatch(r.classes, /Same/)
})

test("removal requires explicitly complete docs; never auto-deletes; symlinks are skipped", t => {
  const f = fixture(t), e = f.entry
  f.save([e("library", "team", "Removed")], false, f.previousDocs)
  f.save([])
  symlinkSync(join(f.core, "index.ts"), join(f.lua, "ignored.lua"))
  let r = updateSdk(f)
  assert.equal(r.report.counts["removal-candidate"], undefined)
  assert.deepEqual(r.report.inputs.lua?.skippedLinks, ["ignored.lua"])
  f.save([], true)
  r = updateSdk(f)
  assert.equal(r.report.counts["removal-candidate"], 1)
  assert.equal(r.report.candidates[0].key, "library:team:Removed")
  assert.equal(readFileSync(join(f.core, "native.d.ts"), "utf8"), f.native)
})

test("malformed docs, source URLs and symlinked docs are rejected; output is explicit and check exits 1", t => {
  const f = fixture(t), e = f.entry
  assert.throws(() => normalizeDocs({ format: 1, revision: "x", entries: [e("global", "", "Wrong", { source: "file:///etc/passwd" })] }), /HTTPS/)
  assert.throws(() => normalizeDocs({ format: 1, revision: "x", entries: [e("global", "", "a;evil")] }), /identity/)
  f.save([e("global", "", "Fresh")])
  const link = join(f.dir, "link.json")
  symlinkSync(f.docs, link)
  assert.throws(() => updateSdk({ ...f, docs: link }), /regular JSON/)
  const script = new URL("../scripts/gmod-sdk-update.ts", import.meta.url)
  const args = [script.pathname, "--docs", f.docs, "--core", f.core, "--snapshot", f.snapshot, "--check"]
  const run = (...extra: string[]) => spawnSync(process.execPath, [...args, ...extra], { encoding: "utf8" })
  const out = join(f.dir, "review")
  assert.equal(run().status, 1)
  assert.equal(run("--out", out).status, 1)
  assert.match(readFileSync(join(out, "native.additions.d.ts"), "utf8"), /declare function Fresh/)
  assert.equal(run("--out", out).status, 2)
})

test("Lua module declarations identify unlisted and nested namespaces without inventing globals", () => {
  const namespaces = new Set(["math"]), classes = new Set<string>()
  assert.deepEqual(
    discoverLua('module("math.ease", package.seeall)\nfunction InSine(fraction) end', "ease.lua", namespaces, classes)
      .map(e => [e.kind, e.owner, e.name]),
    [["library", "math.ease", "InSine"]],
  )
  assert.deepEqual(
    discoverLua('module("new_library")\nfunction Public(x) end\nlocal function hidden() end', "library.lua", namespaces, classes)
      .map(e => [e.kind, e.owner, e.name]),
    [["library", "new_library", "Public"]],
  )
})

test("nested native namespaces compare unions without spurious changes and generate valid additions", t => {
  const f = fixture(t), e = f.entry
  writeFileSync(join(f.core, "native.d.ts"), f.native + `
declare namespace team.inner {
  function Existing(this: void, value: string | import("./index").Player): boolean
}
declare namespace team { const blocked: number }
/** @client */
declare namespace drawing { namespace helpers {} }
`)
  // A module-local SDK export is not a native Lua global.
  writeFileSync(join(f.core, "index.ts"), f.index + "export namespace LocalOnly {}\n")
  f.save([
    e("library", "team.inner", "Existing", { parameters: [{ name: "value", type: "Player | string" }], returns: ["boolean"] }),
    e("library", "team.inner", "NewMethod", { returns: ["Player | nil"] }),
    e("library", "team.blocked", "Forbidden"),
    e("library", "drawing.helpers", "ServerFn", { realm: "server" }),
    e("global", "", "LocalOnly"),
  ])
  const result = updateSdk({ ...f, previousDocs: undefined })
  assert.equal(result.report.counts.changed, undefined)
  assert.equal(result.report.counts.addition, 2)
  assert.equal(result.report.counts["manual-review"], 2)
  assert.match(result.native, /declare namespace team\.inner[\s\S]*function NewMethod\(this: void\): import\("\.\/index"\).Player \| undefined/)
  assert.match(result.native, /declare function LocalOnly/)
  assert.deepEqual(result.report.candidates.filter(c => c.status === "manual-review").map(c => c.reason).sort(),
    ["namespace-collision", "namespace-realm-conflict"])
  writeFileSync(join(f.core, "native.d.ts"), readFileSync(join(f.core, "native.d.ts"), "utf8") + result.native)
  const program = ts.createProgram([join(f.core, "native.d.ts"), join(f.core, "index.ts")], { noEmit: true, strict: true, types: [] })
  assert.deepEqual(ts.getPreEmitDiagnostics(program).map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")), [])
})

test("existing inherited methods agree across docs; ambiguous new inherited methods do not generate", t => {
  const f = fixture(t), e = f.entry
  f.save([
    e("class", "Entity", "Existing"), e("class", "Player", "Existing"),
    e("class", "Entity", "Fresh"), e("class", "Player", "Fresh", { returns: ["string"] }),
  ])
  const r = updateSdk({ ...f, previousDocs: undefined })
  assert.deepEqual(r.report.candidates.map(c => [c.key, c.status]), [
    ["class:Entity:Fresh", "conflict"], ["class:Player:Fresh", "conflict"],
  ])
  assert.doesNotMatch(r.classes, /Fresh/)
})

test("deprecated, internal and menu observations have explicit reasons rather than actionable additions", t => {
  const f = fixture(t), e = f.entry
  const snapshot = JSON.parse(readFileSync(f.snapshot, "utf8"))
  snapshot.libraries.team.deprecated = ["Removed"]
  snapshot.libraries.team.internal = ["Hidden"]
  writeFileSync(f.snapshot, JSON.stringify(snapshot))
  mkdirSync(join(f.lua, "menu"))
  writeFileSync(join(f.lua, "menu", "probe.lua"), "function OpenMenu() end")
  writeFileSync(join(f.lua, "probe.lua"), "function team.Removed() end\nfunction team.Hidden() end")
  f.save([e("library", "team", "InternalDoc", { internal: true })])
  const r = updateSdk({ ...f, previousDocs: undefined })
  assert.equal(r.report.counts.excluded, 4)
  assert.deepEqual(r.report.candidates.map(c => c.reason).sort(),
    ["deprecated in snapshot", "documented internal API", "internal in snapshot", "menu-only path evidence"])
  assert.doesNotMatch(r.native, /OpenMenu|Removed|Hidden|InternalDoc/)
})
