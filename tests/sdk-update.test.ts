import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { spawnSync } from "node:child_process"
import ts from "typescript"
import { updateSdk } from "../scripts/gmod-sdk-update.ts"
import { pathToFileURL } from "node:url"
import { expandAccessors, generateCore, writeCore } from "../scripts/gmod-core.ts"
import { parseMethod } from "../scripts/sdk-update/wiki.ts"
import { classReport } from "../scripts/sdk-update/report.ts"
import { discoverLua } from "../scripts/sdk-update/lua.ts"
import { normalizeDocs, type DocEntry } from "../scripts/sdk-update/docs.ts"

function fixture(t: { after: (fn: () => void) => void }) {
  const dir = mkdtempSync(join(tmpdir(), "weld-sdk-update-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const core = join(dir, "core"),
    lua = join(dir, "lua"),
    docs = join(dir, "docs.json"),
    previousDocs = join(dir, "previous.json"),
    snapshot = join(dir, "snapshot.json")
  mkdirSync(core)
  mkdirSync(lua)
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
  writeFileSync(
    snapshot,
    JSON.stringify({
      source: "fixture",
      fetched: "2026-01-01",
      libraries: { team: { members: ["Existing", "Removed"] } },
      classes: {
        Entity: { members: ["Existing", "GetPos"] },
        Player: { members: [] },
        IMaterial: { members: ["GetName"], declaredAs: "MaterialHandle" },
      },
    }),
  )
  const entry = (
    kind: DocEntry["kind"],
    owner: string,
    name: string,
    options: Partial<DocEntry> = {},
  ): DocEntry => ({
    kind,
    owner,
    name,
    realm: "shared",
    parameters: [],
    returns: ["number"],
    source: "https://wiki.facepunch.com/gmod/" + name,
    ...options,
  })
  const save = (items: DocEntry[], complete = false, file = docs) =>
    writeFileSync(file, JSON.stringify({ format: 1, revision: "fixture-v1", complete, entries: items }))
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
  const found = discoverLua(
    text,
    "includes/extensions/client/test.lua",
    new Set(["team"]),
    new Set(["Entity"]),
  )
  assert.deepEqual(
    found.map((x) => [x.kind, x.owner, x.name, x.args, x.realmHint]),
    [
      ["class", "Entity", "NewMethod", ["x", "..."], "client"],
      ["library", "team", "NewFn", ["a", "b"], "client"],
      ["library", "team", "Real", [], "client"],
      ["global", "", "Visible", ["a"], "client"],
    ],
  )
})

test("documented additions are typed, existing changes are review-only, aliases and inheritance remain intact", (t) => {
  const f = fixture(t),
    e = f.entry
  f.save([
    e("library", "team", "Fresh", {
      realm: "server",
      parameters: [{ name: "target", type: "Player" }],
      returns: ["boolean"],
    }),
    e("library", "team", "Existing", { parameters: [{ name: "value", type: "string" }] }),
    e("class", "Player", "Existing"),
    e("class", "Entity", "GetPos", { returns: ["Vector"] }),
    e("class", "IMaterial", "NewColor", { returns: ["Vector"] }),
    e("global", "", "ScreenFn", { realm: "client" }),
  ])
  writeFileSync(
    join(f.lua, "sv_fixture.lua"),
    "function team.Fresh(target) end\nfunction team.Unverified(param) end\n",
  )
  const result = updateSdk({ ...f, previousDocs: undefined })
  assert.deepEqual({ ...result.report.counts }, { addition: 2, changed: 1, "lua-only": 1 })
  assert.match(
    result.native,
    /@server[\s\S]*Fresh\(this: void, target: import\("\.\/index"\).Player\): boolean/,
  )
  assert.match(result.classes, /export interface MaterialHandle[\s\S]*NewColor\(\): Vector/)
  assert.doesNotMatch(result.native, /Unverified|function Existing/)
  assert.equal(
    result.report.candidates.find((c) => c.key === "library:team:Fresh")?.lua?.[0].realmHint,
    "server",
  )
  assert.equal(readFileSync(join(f.core, "native.d.ts"), "utf8"), f.native)
  assert.equal(readFileSync(join(f.core, "index.ts"), "utf8"), f.index)
  assert.deepEqual(updateSdk({ ...f, previousDocs: undefined }), result)
  // Compile exactly how a reviewer merges the candidates, without touching real SDK.
  writeFileSync(join(f.core, "native.d.ts"), f.native + result.native)
  writeFileSync(join(f.core, "index.ts"), f.index + result.classes)
  const program = ts.createProgram([join(f.core, "native.d.ts"), join(f.core, "index.ts")], {
    noEmit: true,
    strict: true,
    types: [],
  })
  assert.deepEqual(
    ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n")),
    [],
  )
})

test("conflicts, invalid/complex signatures, inherited aliases and namespace collisions don't generate declarations", (t) => {
  const f = fixture(t),
    e = f.entry
  f.save([
    e("library", "team", "Conflict"),
    e("library", "team", "Conflict", { returns: ["string"] }),
    e("library", "team", "Collision"),
    e("library", "occupied", "New"),
    e("class", "IMaterial", "Same"),
    e("class", "MaterialHandle", "Same"),
    e("global", "", "Injected", { returns: ["number; declare function Evil(): void"] }),
    e("global", "", "Multi", { returns: ["number", "string"] }),
    e("global", "", "Unresolved", { returns: ["unknown"] }),
    e("global", "", "UnknownRealm", { realm: "unknown" }),
  ])
  const r = updateSdk({ ...f, previousDocs: undefined })
  assert.equal(r.report.counts.conflict, 3)
  assert.equal(r.report.counts.changed, 1)
  assert.equal(r.report.counts["manual-review"], 5)
  assert.equal(r.report.counts.addition, undefined)
  assert.doesNotMatch(r.native, /Injected|Evil|Multi|Collision|Conflict|UnknownRealm/)
  assert.doesNotMatch(r.classes, /Same/)
})

test("removal requires explicitly complete docs; never auto-deletes; symlinks are skipped", (t) => {
  const f = fixture(t),
    e = f.entry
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

test("malformed docs, source URLs and symlinked docs are rejected; output is explicit and check exits 1", (t) => {
  const f = fixture(t),
    e = f.entry
  assert.throws(
    () =>
      normalizeDocs({
        format: 1,
        revision: "x",
        entries: [e("global", "", "Wrong", { source: "file:///etc/passwd" })],
      }),
    /HTTPS/,
  )
  assert.throws(
    () => normalizeDocs({ format: 1, revision: "x", entries: [e("global", "", "a;evil")] }),
    /identity/,
  )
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
  const namespaces = new Set(["math"]),
    classes = new Set<string>()
  assert.deepEqual(
    discoverLua(
      'module("math.ease", package.seeall)\nfunction InSine(fraction) end',
      "ease.lua",
      namespaces,
      classes,
    ).map((e) => [e.kind, e.owner, e.name]),
    [["library", "math.ease", "InSine"]],
  )
  assert.deepEqual(
    discoverLua(
      'module("new_library")\nfunction Public(x) end\nlocal function hidden() end',
      "library.lua",
      namespaces,
      classes,
    ).map((e) => [e.kind, e.owner, e.name]),
    [["library", "new_library", "Public"]],
  )
})

test("nested native namespaces compare unions without spurious changes and generate valid additions", (t) => {
  const f = fixture(t),
    e = f.entry
  writeFileSync(
    join(f.core, "native.d.ts"),
    f.native +
      `
declare namespace team.inner {
  function Existing(this: void, value: string | import("./index").Player): boolean
}
declare namespace team { const blocked: number }
/** @client */
declare namespace drawing { namespace helpers {} }
`,
  )
  // A module-local SDK export is not a native Lua global.
  writeFileSync(join(f.core, "index.ts"), f.index + "export namespace LocalOnly {}\n")
  f.save([
    e("library", "team.inner", "Existing", {
      parameters: [{ name: "value", type: "Player | string" }],
      returns: ["boolean"],
    }),
    e("library", "team.inner", "NewMethod", { returns: ["Player | nil"] }),
    e("library", "team.blocked", "Forbidden"),
    e("library", "drawing.helpers", "ServerFn", { realm: "server" }),
    e("global", "", "LocalOnly"),
  ])
  const result = updateSdk({ ...f, previousDocs: undefined })
  assert.equal(result.report.counts.changed, undefined)
  assert.equal(result.report.counts.addition, 2)
  assert.equal(result.report.counts["manual-review"], 2)
  assert.match(
    result.native,
    /declare namespace team\.inner[\s\S]*function NewMethod\(this: void\): import\("\.\/index"\).Player \| undefined/,
  )
  assert.match(result.native, /declare function LocalOnly/)
  assert.deepEqual(
    result.report.candidates
      .filter((c) => c.status === "manual-review")
      .map((c) => c.reason)
      .sort(),
    ["namespace-collision", "namespace-realm-conflict"],
  )
  writeFileSync(
    join(f.core, "native.d.ts"),
    readFileSync(join(f.core, "native.d.ts"), "utf8") + result.native,
  )
  const program = ts.createProgram([join(f.core, "native.d.ts"), join(f.core, "index.ts")], {
    noEmit: true,
    strict: true,
    types: [],
  })
  assert.deepEqual(
    ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n")),
    [],
  )
})

test("existing inherited methods agree across docs; ambiguous new inherited methods do not generate", (t) => {
  const f = fixture(t),
    e = f.entry
  f.save([
    e("class", "Entity", "Existing"),
    e("class", "Player", "Existing"),
    e("class", "Entity", "Fresh"),
    e("class", "Player", "Fresh", { returns: ["string"] }),
  ])
  const r = updateSdk({ ...f, previousDocs: undefined })
  assert.deepEqual(
    r.report.candidates.map((c) => [c.key, c.status]),
    [
      ["class:Entity:Fresh", "conflict"],
      ["class:Player:Fresh", "conflict"],
    ],
  )
  assert.doesNotMatch(r.classes, /Fresh/)
})

test("deprecated, internal and menu observations have explicit reasons rather than actionable additions", (t) => {
  const f = fixture(t),
    e = f.entry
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
  assert.deepEqual(r.report.candidates.map((c) => c.reason).sort(), [
    "deprecated in snapshot",
    "documented internal API",
    "internal in snapshot",
    "menu-only path evidence",
  ])
  assert.doesNotMatch(r.native, /OpenMenu|Removed|Hidden|InternalDoc/)
})

test("core accessors match their Lua method names, realms and return types", () => {
  const source = ts.createSourceFile(
    "index.ts",
    readFileSync("packages/core/index.ts", "utf8"),
    ts.ScriptTarget.Latest,
    true,
  )
  const tag = (node: ts.Node, name: string) => ts.getJSDocTags(node).find((t) => t.tagName.text === name)
  const realms = (node: ts.Node) => ["client", "server"].filter((side) => tag(node, side))
  let checked = 0
  for (const owner of source.statements.filter(ts.isInterfaceDeclaration)) {
    const methods = new Map(owner.members.filter(ts.isMethodSignature).map((m) => [m.name.getText(), m]))
    for (const prop of owner.members.filter(ts.isPropertySignature)) {
      if (!prop.type || !ts.isTypeReferenceNode(prop.type) || prop.type.typeName.getText() !== "Accessor")
        continue
      const label = owner.name.text + "." + prop.name.getText()
      const target = tag(prop, "weldAccessor")?.comment
      assert.equal(typeof target, "string", label)
      const method = methods.get(String(target))
      assert.ok(method, label)
      assert.equal(tag(method, "customName")?.comment, prop.name.getText(), label)
      assert.deepEqual(realms(method), realms(prop), label)
      assert.equal(method.type?.getText(), prop.type.typeArguments?.[0].getText(), label)
      checked++
    }
  }
  assert.ok(checked > 0)
})

test("core generation reproduces the checked-in module and expands only accessor properties", () => {
  const expected = readFileSync("packages/core/index.ts", "utf8").replaceAll("\r\n", "\n")
  assert.equal(generateCore(), expected)
  for (const file of ["packages/core/index.ts", "packages/core/native.d.ts"]) {
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest)
    function check(node: ts.Node) {
      if (node.kind === ts.SyntaxKind.UnknownKeyword) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source))
        assert.fail(`${file}:${line + 1} needs a reviewed GLua type`)
      }
      ts.forEachChild(node, check)
    }
    check(source)
  }
  const text = `export interface Sample {
  /** @server */
  readonly Count: Accessor<number | undefined>
  CountItems(): number
}`
  const expanded = expandAccessors(text, "sample.ts.in")
  assert.equal(expanded.match(/@server/g)?.length, 2)
  assert.match(expanded, /@weldAccessor __weld_Count\b/)
  assert.match(expanded, /@customName Count\b/)
  assert.ok(expanded.includes("__weld_Count(): number | undefined"))
  assert.ok(!expanded.includes("__weld_CountItems"))
  assert.throws(() => expandAccessors(text.replace("readonly ", ""), "sample"), /Sample.Count/)
  assert.throws(() => expandAccessors(text.replace("@server", "@unexpected"), "sample"), /Sample.Count/)
})

function wikiForm(body: string) {
  const markup = '<function name="Read" parent="Sample" type="classfunc">' + body + "</function>"
  return (
    '<textarea id="edit_value" disabled>' +
    markup.replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;") +
    "</textarea>"
  )
}

test("Wiki import preserves defaults and multiple returns without trusting unknown realms", () => {
  const form = wikiForm(`<realm>Client</realm>
  <args><arg type="number" name="index"/><arg name="quiet" type="boolean" default="false"/></args>
  <rets><ret type="string"/><ret type="number"/></rets>`)
  const doc = parseMethod("Sample:Read", form)
  assert.equal(doc.realm, "client")
  assert.deepEqual(doc.returns, ["string", "number"])
  assert.deepEqual(
    doc.parameters.map((p) => [p.name, p.type, p.optional]),
    [
      ["index", "number", false],
      ["quiet", "boolean", true],
    ],
  )
  assert.equal(parseMethod("Sample:Read", form.replace("Client", "Unspecified")).realm, "unknown")
  assert.throws(() => parseMethod("Sample:Other", form), /Unexpected Wiki method/)
  assert.throws(() => parseMethod("Sample:Read", wikiForm('<arg name="oops" type="number"/>')), /arg block/)
  assert.throws(() => parseMethod("Sample:Read", "<html>bad response</html>"), /Missing Wiki/)
  assert.throws(() => parseMethod("https://example.org", form), /Class:Method/)
})

test("core can be generated without a previous module and invalid edits preserve the last build", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld-clean-core-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const target = pathToFileURL(join(dir, "index.ts"))
  writeFileSync(join(dir, "native.d.ts"), 'declare const entity: import("./index").Entity')
  const good = '/// <reference path="./native.d.ts" />\nexport interface Entity {}'
  writeCore(target, good)
  assert.equal(readFileSync(target, "utf8"), good)
  assert.throws(() => writeCore(target, good + "\nexport type Invalid = MissingType"), /MissingType/)
  assert.equal(readFileSync(target, "utf8"), good)
})

test("class report counts inherited names and accessor pairs once and explains skips", (t) => {
  const { core } = fixture(t)
  const report = classReport(core, {
    classes: { Player: { members: ["GetPos", "Existing", "Absent", "Old", "Hidden"], deprecated: ["Old"] } },
    excluded: { "class:Hidden": "menu only" },
  })
  assert.ok(report.includes("| Player | 0 | 0 | 2 | 0 | 1 | 2 |"))
  assert.ok(report.includes("Player:Hidden` — menu only"))
  assert.ok(report.includes("Player:Old` — deprecated"))
  assert.ok(report.includes("Player:Absent` — missing"))
})

test("core bindings preserve concrete results and narrow dynamic values", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld-core-types-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, "consumer.ts")
  writeFileSync(file, `
    import type { Angle, DComboBox, Entity, Vector } from "@weld/core"
    import type { DComboBox as UiCombo } from "@weld/ui"
    declare const ui: UiCombo<number>
    ui.onSelect = (index, label, data) => {
      const selected: number | undefined = data
      // @ts-expect-error data comes from the same type as AddChoice
      const text: string = data
    }
    declare const ent: Entity
    const location: Vector = ent.GetNW2Vector("pos")
    const rotation: Angle = ent.GetNW2Angle("rot")
    const facing: Angle = ent.GetNWAngle("rot")
    const target: Entity = ent.GetNW2Entity("owner")
    const score: number | false = ent.GetNW2Int("score", false)
    // @ts-expect-error a false sentinel needs narrowing
    const unsafe: number = ent.GetNW2Int("score", false)
    ent.SetNW2VarProxy("score", (owner, key, previous, current) => {
      if (typeof current === "number") owner.SetNW2Int(key, current + 1)
      // @ts-expect-error previous can be absent or a different network type
      const old: number = previous
    })
    ent.CallOnRemove("cleanup", (owner, id) => owner.SetNWInt("id", id), 42)
    const keys: ("a" | "b")[] = table.GetKeys({ a: true, b: false })
    const ids: number[] = table.SortByKey(["x", "y"])
    const names: string[] = table.MemberValuesFromKey([{ name: "test" }], "name")
    const removed: "name" | false = table.RemoveByValue({ name: "test" }, "test")
    const vec: Vector | undefined = util.StringToType("1 2 3", "Vector")
    const areaID: number = navmesh.GetNearestNavArea(location).GetID()
    saverestore.AddRestoreHook("load", reader => {
      const n: number = reader.ReadInt()
      // @ts-expect-error restore handles cannot be used to write
      saverestore.WriteVar(n, reader)
    })
    declare const combo: DComboBox<number>
    combo.AddChoice("A", 10)
    // @ts-expect-error data must match the declared choice type
    combo.AddChoice("B", "wrong")
    const choice: number | undefined = combo.GetOptionData(1)
    // @ts-expect-error missing data needs a check
    const absent: number = combo.GetSelected()[1]
  `)
  const program = ts.createProgram([file], {
    strict: true,
    noEmit: true,
    types: [],
    lib: ["lib.es2020.d.ts"],
    target: ts.ScriptTarget.ES2020,
    paths: {
      "@weld/core": [join(process.cwd(), "packages/core/index.ts")],
      "@weld/ui": [join(process.cwd(), "packages/ui/index.ts")],
    },
  })
  assert.deepEqual(
    ts.getPreEmitDiagnostics(program).map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")),
    [],
  )
})
