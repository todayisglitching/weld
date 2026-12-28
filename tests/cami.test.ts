import test from "node:test"
import assert from "node:assert/strict"
import { cpSync, mkdtempSync, readFileSync, rmSync, appendFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

test("CAMI registers in both realms and checks permissions only for live player sessions", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld cami "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const app = join(dir, "examples/cami-probe")
  for (const name of ["cami", "examples/cami-probe"]) {
    for (const file of ["Weld.toml", "src"]) {
      cpSync(join("libraries", name, file), join(dir, name, file), { recursive: true })
    }
  }
  appendFileSync(
    join(app, "src/index.ts"),
    `
declare function capture(this: void, value: Privilege): void
capture(inspect)
`,
  )
  const out = build(resolveProject(app, { offline: true })[0], { release: true })
  const realm = (name: string) => readFileSync(join(out.dir, "lua/weld_cami-probe", name + ".lua"), "utf8")
  assert.doesNotMatch(realm("client"), /weld_cami_probe|:IsAdmin\(/)
  assert.match(realm("server"), /:IsAdmin\(\)/)
  for (const vm of process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]) {
    const run = spawnSync(vm, ["tests/cami.lua", out.dir], { encoding: "utf8" })
    assert.ifError(run.error)
    assert.equal(run.status, 0, vm + ": " + run.stderr + run.stdout)
    assert.match(run.stdout, /CAMI_LUA_OK/)
  }
})
