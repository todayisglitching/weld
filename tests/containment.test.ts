import test, { type TestContext } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

const source = `
import { Addon, Logger } from "@weld/core";
@Addon({ name: "probe" })
export class Probe { onStart() { Logger.info("probe ready") } }
`

function project(t: TestContext, manifest = "") {
  const dir = mkdtempSync(join(tmpdir(), "weld symlink "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, "src"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname = "probe"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n${manifest}`,
  )
  writeFileSync(join(dir, "src/index.ts"), source)
  return dir
}

// A committed `dist -> outside` symlink must not let `weld build` write
// generated files outside the project directory.
test("out-dir that is a symlink outside the package is rejected", (t) => {
  const dir = project(t)
  const outside = mkdtempSync(join(tmpdir(), "weld outside "))
  t.after(() => rmSync(outside, { recursive: true, force: true }))
  symlinkSync(outside, join(dir, "dist"))
  assert.throws(() => resolveProject(dir, { offline: true }), /out-dir|symlink|link/i)
  assert.ok(!existsSync(join(outside, "probe")), "nothing may be created through the symlink")
})

// A symlinked ancestor of the output directory is the same escape.
test("symlinked ancestor of out-dir is rejected", (t) => {
  const dir = project(t, '\n[build]\nout-dir = "out/dist"\n')
  const outside = mkdtempSync(join(tmpdir(), "weld ancestor "))
  t.after(() => rmSync(outside, { recursive: true, force: true }))
  symlinkSync(outside, join(dir, "out"))
  assert.throws(() => resolveProject(dir, { offline: true }), /out-dir|symlink|link/i)
  assert.ok(!existsSync(join(outside, "probe")), "nothing may be created through the symlink")
})

test("a symlinked .weld directory is rejected too", (t) => {
  const dir = project(t)
  const outside = mkdtempSync(join(tmpdir(), "weld weldmeta "))
  t.after(() => rmSync(outside, { recursive: true, force: true }))
  symlinkSync(outside, join(dir, ".weld"))
  assert.throws(() => resolveProject(dir, { offline: true }), /symlink/i)
  assert.ok(!existsSync(join(outside, "server.json")), "metadata must not be written through the link")
})

test("a normal nested out-dir still builds and cleans", (t) => {
  const dir = project(t, '\n[build]\nout-dir = "out/dist"\n')
  const p = resolveProject(dir, { offline: true })[0]
  const { dir: out } = build(p, { release: true })
  assert.ok(existsSync(join(out, "addon.json")))
  assert.ok(readFileSync(join(out, "lua/weld_probe/server.lua"), "utf8").includes("probe ready"))
})
