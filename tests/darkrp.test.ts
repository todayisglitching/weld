import test from "node:test"
import assert from "node:assert/strict"
import { cpSync, mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

test("DarkRP jobs register once in both realms and reject conflicting batches", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld darkrp "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const app = join(dir, "examples/darkrp-jobs")
  for (const file of ["Weld.toml", "src"]) {
    cpSync(join("libraries", "darkrp", file), join(dir, "darkrp", file), { recursive: true })
  }
  mkdirSync(join(app, "src"), { recursive: true })
  writeFileSync(
    join(app, "Weld.toml"),
    `[package]
name = "darkrp-jobs"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
weld-darkrp = { path = "../../darkrp", version = "^0.1" }
`,
  )
  writeFileSync(
    join(app, "src/index.ts"),
    `import { Addon } from "@weld/core"
import { registerJobs } from "weld-darkrp"

@Addon({ name: "Weld DarkRP jobs" })
export class Jobs {
    onStart() {
        registerJobs([{
            name: "Курьер",
            command: "weldcourier",
            color: Color(27, 161, 133),
            model: "models/player/Group01/male_07.mdl",
            description: "Доставляйте заказы жителям города.",
            weapons: [],
            max: 4,
            salary: 60,
            admin: 0,
            vote: false,
            hasLicense: false,
            category: "Other",
        }])
    }
}

declare function capture(this: void, value: typeof registerJobs): void
capture(registerJobs)
`,
  )
  const out = build(resolveProject(app, { offline: true })[0], { release: true })
  const realm = (name: string) => readFileSync(join(out.dir, "lua/weld_darkrp-jobs", name + ".lua"), "utf8")
  for (const side of ["client", "server"]) assert.match(realm(side), /createJob/)
  for (const vm of process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]) {
    const run = spawnSync(vm, ["tests/darkrp.lua", out.dir], { encoding: "utf8" })
    assert.ifError(run.error)
    assert.equal(run.status, 0, vm + ": " + run.stderr + run.stdout)
    assert.match(run.stdout, /DARKRP_LUA_OK/)
  }
})
