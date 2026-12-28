import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

test("GMod getters work as properties and as calls", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld accessors ")),
    fixture = join(dir, "accessors")
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(fixture, "src"), { recursive: true })
  writeFileSync(
    join(fixture, "Weld.toml"),
    `[package]\nname = "accessors"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
  )
  writeFileSync(
    join(fixture, "src/index.ts"),
    `
    import { Addon, Hook, Server, type Player } from "@weld/core";
    @Addon({ name: "accessors" })
    export class Main {
      @Server() @Hook("PlayerInitialSpawn")
      join(player: Player) {
        player.chat("Hello, " + player.Nick + "!");
        player.chat("Again, " + player.Nick() + ".");
        player.chat("HP=" + player.health);
      }
    }
  `,
  )
  const p = resolveProject(fixture, { offline: true })[0]
  const { dir: out } = build(p, { release: true })
  const server = readFileSync(join(out, "lua/weld_accessors/server.lua"), "utf8")
  assert.match(server, /player:Nick\(\)/)
  assert.match(server, /player:Health\(\)/)
  assert.doesNotMatch(server, /tostring\(player\.Nick\)|player\.Nick/)
  let ran = 0
  for (const lua of ["lua5.1", "luajit"]) {
    const r = spawnSync(lua, ["tests/accessors.lua", out], {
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
  assert.ok(ran, "Install lua5.1 or luajit to run the accessor test")
})
