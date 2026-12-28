import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  collectDeclaredSurface,
  computeCoverage,
  formatReport,
  normalizeSnapshot,
  type Snapshot,
} from "../scripts/gmod-coverage.ts"

type Cleanup = { after(fn: () => void): void }

const script = resolve("scripts/gmod-coverage.ts")

const native = `declare namespace team {
  function DeclaredFn(this: void): void
}
declare namespace team {
  function MergedFn(this: void): void
}
declare namespace team {
  const NotAFunction: number
}
`

const sdk = `export type Accessor<T> = T & (() => T)
export interface Entity {
  readonly GetPos: Accessor<number>
  __weld_GetPos(): number
  readonly GetModel: Accessor<string>
  __weld_IsValid(): boolean
}
export interface Entity {
  MergedMethod(): void
  DeprecatedMethod(): void
  ExcludedMethod(): void
}
export interface MaterialHandle {
  __weld_GetName(): string
}
`

const snapshot: Snapshot = {
  source: "fixture",
  fetched: "2026-12-26",
  libraries: {
    team: {
      members: ["DeclaredFn", "MergedFn", "NotAFunction", "DeprecatedFn", "ExcludedFn", "MissingFn"],
      deprecated: ["DeprecatedFn"],
    },
  },
  classes: {
    Entity: {
      members: [
        "GetPos",
        "GetModel",
        "IsValid",
        "MergedMethod",
        "DeprecatedMethod",
        "ExcludedMethod",
        "MissingMethod",
      ],
      deprecated: ["DeprecatedMethod"],
    },
    IMaterial: {
      members: ["GetName", "MissingMat"],
      deprecated: [],
      declaredAs: "MaterialHandle",
    },
  },
  excluded: {
    "library:ExcludedFn": "fixture: not part of the surface",
    "class:ExcludedMethod": "fixture: covered by a replacement",
  },
}

function writeFixture(t: Cleanup) {
  const dir = mkdtempSync(join(tmpdir(), "weld coverage "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const coreDir = join(dir, "core")
  mkdirSync(coreDir)
  writeFileSync(join(coreDir, "native.d.ts"), native)
  writeFileSync(join(coreDir, "index.ts"), sdk)
  const snapshotPath = join(dir, "snapshot.json")
  writeFileSync(snapshotPath, JSON.stringify(snapshot))
  return { dir, coreDir, snapshotPath }
}

function writeCleanFixture(t: Cleanup) {
  const dir = mkdtempSync(join(tmpdir(), "weld coverage clean "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const coreDir = join(dir, "core")
  mkdirSync(coreDir)
  writeFileSync(join(coreDir, "native.d.ts"), "declare namespace lib { function A(this: void): void }\n")
  writeFileSync(join(coreDir, "index.ts"), "export interface Thing { A(): void }\n")
  const snapshotPath = join(dir, "snapshot.json")
  writeFileSync(
    snapshotPath,
    JSON.stringify({
      source: "fixture",
      fetched: "2026-12-26",
      libraries: { lib: { members: ["A"], deprecated: [] } },
      classes: { Thing: { members: ["A"], deprecated: [] } },
      excluded: {},
    }),
  )
  return { dir, coreDir, snapshotPath }
}

function run(args: string[]) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" })
}

test("diff logic handles accessors, declaration merging, deprecated and excluded names", (t) => {
  const fixture = writeFixture(t)
  const parsed = normalizeSnapshot(JSON.parse(readFileSync(fixture.snapshotPath, "utf8")))
  const report = computeCoverage(parsed, collectDeclaredSurface(fixture.coreDir), {
    snapshotPath: fixture.snapshotPath,
    coreDir: fixture.coreDir,
  })

  const team = report.libraries.find((entry) => entry.name === "team")
  assert.ok(team)
  assert.equal(team.members, 6)
  assert.equal(team.checked, 4)
  assert.equal(team.deprecated, 1)
  assert.equal(team.excluded, 1)
  // Only functions count: the unused const with the same name as a wiki function does not cover it.
  assert.equal(team.declared, 2)
  assert.deepEqual(team.missing, ["MissingFn", "NotAFunction"])

  const entity = report.classes.find((entry) => entry.name === "Entity")
  assert.ok(entity)
  assert.equal(entity.members, 7)
  assert.equal(entity.checked, 5)
  assert.equal(entity.deprecated, 1)
  assert.equal(entity.excluded, 1)
  assert.equal(entity.declared, 6)
  // GetPos (property + hidden method), GetModel (property only), IsValid (hidden only) and
  // MergedMethod (second declaration block) are all covered.
  assert.deepEqual(entity.missing, ["MissingMethod"])

  const material = report.classes.find((entry) => entry.name === "IMaterial")
  assert.ok(material)
  assert.equal(material.declaredAs, "MaterialHandle")
  assert.equal(material.members, 2)
  assert.equal(material.declared, 1)
  assert.deepEqual(material.missing, ["MissingMat"])

  assert.equal(report.totals.members, 15)
  assert.equal(report.totals.checked, 11)
  assert.equal(report.totals.missing, 4)
  assert.equal(report.totals.deprecated, 2)
  assert.equal(report.totals.excluded, 2)
  assert.equal(report.passed, false)

  const text = formatReport(report)
  assert.match(text, /fixture: not part of the surface/)
  assert.match(text, /fixture: covered by a replacement/)
  assert.match(text, /Entity\s+7 members, 1 missing/)
  assert.match(text, /IMaterial -> MaterialHandle/)
})

test("CLI exits 1 for missing names and 0 with --allow-missing or a complete surface", (t) => {
  const fixture = writeFixture(t)
  const missing = run(["--snapshot", fixture.snapshotPath, "--core", fixture.coreDir, "--json"])
  assert.equal(missing.status, 1)
  const report = JSON.parse(missing.stdout)
  assert.equal(report.totals.missing, 4)
  assert.equal(report.passed, false)
  assert.deepEqual(report.excluded, snapshot.excluded)
  assert.deepEqual(report.libraries.find((entry: { name: string }) => entry.name === "team").missing, [
    "MissingFn",
    "NotAFunction",
  ])
  assert.deepEqual(report.classes.find((entry: { name: string }) => entry.name === "Entity").missing, [
    "MissingMethod",
  ])

  const allowed = run(["--snapshot", fixture.snapshotPath, "--core", fixture.coreDir, "--allow-missing"])
  assert.equal(allowed.status, 0)
  assert.match(allowed.stdout, /allowed by --allow-missing/)
  assert.match(allowed.stdout, /fixture: not part of the surface/)

  const clean = writeCleanFixture(t)
  const passing = run(["--snapshot", clean.snapshotPath, "--core", clean.coreDir, "--json"])
  assert.equal(passing.status, 0)
  const cleanReport = JSON.parse(passing.stdout)
  assert.equal(cleanReport.totals.missing, 0)
  assert.equal(cleanReport.passed, true)
})

test("CLI reports usage and read errors with exit code 2", (t) => {
  const fixture = writeFixture(t)
  const missingSnapshot = run([
    "--snapshot",
    join(fixture.dir, "does-not-exist.json"),
    "--core",
    fixture.coreDir,
  ])
  assert.equal(missingSnapshot.status, 2)
  assert.match(missingSnapshot.stderr, /cannot read snapshot/)

  const unknown = run(["--unknown"])
  assert.equal(unknown.status, 2)
  assert.match(unknown.stderr, /Usage:/)
})

test("nested namespaces and interface inheritance count as declared", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld coverage nested "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const coreDir = join(dir, "core")
  mkdirSync(coreDir)
  writeFileSync(
    join(coreDir, "native.d.ts"),
    "declare namespace math { namespace ease { function InBack(this: void): number } }\n",
  )
  writeFileSync(
    join(coreDir, "index.ts"),
    "export interface Base { BaseMethod(): void }\nexport interface Derived extends Base { Own(): void }\n",
  )
  const snapshotPath = join(dir, "snapshot.json")
  writeFileSync(
    snapshotPath,
    JSON.stringify({
      source: "fixture",
      fetched: "2026-12-26",
      libraries: { math: { members: ["ease.InBack"], deprecated: [] } },
      classes: { Derived: { members: ["BaseMethod", "Own"], deprecated: [] } },
      excluded: {},
    }),
  )
  const report = computeCoverage(
    normalizeSnapshot(JSON.parse(readFileSync(snapshotPath, "utf8"))),
    collectDeclaredSurface(coreDir),
    {
      snapshotPath,
      coreDir,
    },
  )
  assert.equal(report.totals.missing, 0)
  assert.equal(report.passed, true)
  assert.equal(report.libraries[0].missingCount, 0)
  assert.equal(report.classes[0].missingCount, 0)
})

test("the checked-in wiki snapshot is fully covered by packages/core", () => {
  const result = run([])
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`)
  assert.match(result.stdout, /Coverage gate: PASSED/)
  assert.match(result.stdout, /Totals: \d+ members, 0 missing/)
})
