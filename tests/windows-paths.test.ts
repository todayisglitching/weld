import test, { type TestContext } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build, clean } from "../packages/compiler/index.ts"

const source = `
import "./only.server"
import { Addon, Hook, Logger, Server, type Player } from "@weld/core";
@Addon({ name: "path-probe" })
export class Probe {
  onStart() { Logger.info("path probe ready") }
  @Server() @Hook("PlayerInitialSpawn")
  join(player: Player) { player.chat("path probe joined") }
}
`

function temporary(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "weld windows path "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

// On Windows CI the checkout and TEMP are on different drives. Keep the
// project under TEMP so SDK declarations cross the drive boundary.
test("Windows/mixed-separator paths build a deterministic addon and clean it", (t) => {
  const dir = temporary(t)
  const project = join(dir, "project with spaces")
  mkdirSync(join(project, "src"), { recursive: true })
  writeFileSync(
    join(project, "Weld.toml"),
    `[package]\nname = "path-probe"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
  )
  writeFileSync(join(project, "src", "index.ts"), source)
  writeFileSync(join(project, "src", "only.server.ts"), 'print("server-only marker")')
  const p = resolveProject(project, { offline: true })[0]
  const first = build(p)
  assert.equal(first.cached, false)
  const output = first.dir
  assert.ok(existsSync(join(output, "addon.json")))
  const server = readFileSync(join(output, "lua", "weld_path-probe", "server.lua"), "utf8")
  const client = readFileSync(join(output, "lua", "weld_path-probe", "client.lua"), "utf8")
  assert.match(server, /server-only marker/)
  assert.doesNotMatch(client, /server-only marker|path probe joined/)
  assert.match(server, /path probe ready/)
  assert.match(server, /path probe joined/)
  assert.doesNotMatch(server, /[/\\]src[/\\]index\.ts/) // no absolute source path leaked
  assert.equal(build(p).cached, true)
  if (first.warnings.some((warning) => warning.code === "W-LUA-VERIFY")) {
    // A missing validator must not let a release overwrite a working dev build.
    assert.throws(() => build(p, { release: true }), /Cannot verify generated Lua/)
    assert.equal(readFileSync(join(output, "lua", "weld_path-probe", "server.lua"), "utf8"), server)
  } else {
    assert.equal(build(p, { release: true }).cached, false)
    assert.equal(build(p, { release: true }).cached, true)
  }
  clean(p)
  assert.ok(!existsSync(output))
})
