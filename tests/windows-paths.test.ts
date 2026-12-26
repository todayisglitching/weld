import test, { type TestContext } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build, clean } from "../packages/compiler/index.ts"

const source = `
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

// This test intentionally uses only Node/TypeScript APIs, so the Windows CI
// job can run it without a Lua interpreter. It exercises the same path-join,
// output assembly and cache bookkeeping as a normal release build.
test("Windows/mixed-separator paths build a deterministic addon and clean it", t => {
    const dir = temporary(t)
    const project = join(dir, "project with spaces")
    mkdirSync(join(project, "src"), { recursive: true })
    writeFileSync(
        join(project, "Weld.toml"),
        `[package]\nname = "path-probe"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
    )
    writeFileSync(join(project, "src", "index.ts"), source)
    const p = resolveProject(project, { offline: true })[0]
    const first = build(p, { release: true })
    assert.equal(first.cached, false)
    const output = first.dir
    assert.ok(existsSync(join(output, "addon.json")))
    const server = readFileSync(join(output, "lua", "weld_path-probe", "server.lua"), "utf8")
    assert.match(server, /path probe ready/)
    assert.match(server, /path probe joined/)
    assert.doesNotMatch(server, /[/\\]src[/\\]index\.ts/) // no absolute source path leaked
    assert.equal(build(p, { release: true }).cached, true)
    clean(p)
    assert.ok(!existsSync(output))
})
