import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

test("Hooks.add and Timers.create are owned, survive reload once and are removed on shutdown", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld ownership ")),
    fixture = join(dir, "owned")
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(fixture, "src"), { recursive: true })
  writeFileSync(
    join(fixture, "Weld.toml"),
    `[package]\nname = "owned"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
  )
  writeFileSync(
    join(fixture, "src/index.ts"),
    `
    import { Addon, Hooks, Timers } from "@weld/core";
    @Addon({ name: "owned" })
    export class Owned {
      onStart() {
        Hooks.add("Think", "manual", () => {});
        Timers.create("tick", 1, 0, () => {});
      }
    }
  `,
  )
  const p = resolveProject(fixture, { offline: true })[0]
  const { dir: out } = build(p, { release: true })
  let ran = 0
  for (const lua of ["lua5.1", "luajit"]) {
    const r = spawnSync(lua, ["tests/ownership.lua", out], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    })
    if (r.error) {
      if ((r.error as NodeJS.ErrnoException).code === "ENOENT") continue
      throw r.error
    }
    assert.equal(r.status, 0, `${lua}: ${r.stderr}`)
    ran++
  }
  assert.ok(ran, "Install lua5.1 or luajit to run generated ownership tests")
})
