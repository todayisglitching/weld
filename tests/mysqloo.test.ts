import test from "node:test"
import assert from "node:assert/strict"
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

test("optional MySQLOO library stays server-only and handles asynchronous driver events", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld mysql "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const app = join(dir, "examples/mysql-probe")
  for (const name of ["mysqloo", "examples/mysql-probe"]) {
    for (const file of ["Weld.toml", "src"]) {
      cpSync(join("libraries", name, file), join(dir, name, file), { recursive: true })
    }
  }
  const source = join(app, "src/index.server.ts")
  const probe = readFileSync(source, "utf8")
  const compile = () => build(resolveProject(app, { offline: true })[0], { release: true })
  const out = compile()
  const lua = join(out.dir, "lua/weld_mysql-probe")
  const client = readFileSync(join(lua, "client.lua"), "utf8")
  assert.doesNotMatch(client, /mysqloo|mysql\.json|weld_mysql_probe|setAutoReconnect|SELECT \? AS marker/i)
  assert.match(readFileSync(join(lua, "server.lua"), "utf8"), /setAutoReconnect/)
  const manifest = join(app, "Weld.toml")
  const original = readFileSync(manifest, "utf8")
  writeFileSync(manifest, original.replace("index.server.ts", "index.client.ts"))
  writeFileSync(
    join(app, "src/index.client.ts"),
    `
import { MySQL } from "weld-mysqloo"
print(MySQL)
`,
  )
  assert.throws(compile, /Forbidden client import of server code/)
  writeFileSync(manifest, original)
  rmSync(join(app, "src/index.client.ts"))
  writeFileSync(
    source,
    probe +
      `
import { SQL_NULL } from "weld-mysqloo"
declare function capture(this: void, type: typeof MySQL, nullValue: typeof SQL_NULL): void
@Server()
@Addon({ name: "Test bridge" })
export class Bridge { onStart() { capture(MySQL, SQL_NULL) } }
`,
  )
  compile()
  for (const vm of process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]) {
    const run = spawnSync(vm, ["tests/mysqloo.lua", out.dir], { encoding: "utf8" })
    assert.ifError(run.error)
    assert.equal(run.status, 0, vm + ": " + run.stderr + run.stdout)
    assert.match(run.stdout, /MYSQL_LUA_OK/)
  }
})
