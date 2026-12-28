import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { execFileSync, spawnSync } from "node:child_process"
import { analyze } from "../packages/compiler/graph.ts"

const head =
  'import { Addon, Client, Server, Sent, Swep, WeldEntity, WeldWeapon, Hook, Command } from "@weld/core"\n'

function split(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "weld entities "))
  try {
    for (const [file, text] of Object.entries(files)) {
      const path = join(dir, "src", file)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, text)
    }
    return analyze({
      dir,
      entry: join(dir, "src/index.ts"),
      name: "ents",
      version: "0.1.0",
      type: "addon",
      outDir: join(dir, "dist"),
      dependencies: {},
    })
  } finally {
    rmSync(dir, { recursive: true })
  }
}
const one = (body: string) => split({ "index.ts": head + body })
const text = (files: Map<string, string>) => [...files.values()].join("\n")

const rejects: [string, string, RegExp][] = [
  [
    "missing name",
    `@Sent({ base: "base_anim" }) export class A extends WeldEntity {}`,
    /Missing name option|'name' is missing/,
  ],
  [
    "non-literal options",
    `const n = "x_a"; @Sent({ name: n }) export class A extends WeldEntity {}`,
    /Expected a literal string/,
  ],
  [
    "unknown option",
    `@Sent({ name: "x_a", color: "red" }) export class A extends WeldEntity {}`,
    /Unknown option|does not exist in type 'SentOptions'/,
  ],
  [
    "bad sent type",
    `@Sent({ name: "x_a", type: "ai" }) export class A extends WeldEntity {}`,
    /SENT type must be anim, point or brush/,
  ],
  [
    "swep without weapon_ prefix",
    `@Swep({ name: "blaster" }) export class W extends WeldWeapon {}`,
    /must start with weapon_/,
  ],
  [
    "constructor parameters",
    `@Sent({ name: "x_a" }) export class A extends WeldEntity { constructor(n: number) { super() } }`,
    /cannot have constructor parameters/,
  ],
  [
    "inherited constructor parameters",
    `
        class Base extends WeldEntity { constructor(n: number) { super() } }
        @Sent({ name: "x_a" }) export class A extends Base {}`,
    /cannot have constructor parameters/,
  ],
  [
    "accessors",
    `@Sent({ name: "x_a" }) export class A extends WeldEntity { get v() { return 1 } }`,
    /do not support getters or setters/,
  ],
  [
    "arrow-function field",
    `@Sent({ name: "x_a" }) export class A extends WeldEntity { f = () => 1 }`,
    /function-valued field/,
  ],
  [
    "@Hook method",
    `@Sent({ name: "x_a" }) export class A extends WeldEntity { @Hook("Think") t() {} }`,
    /not supported on SENT\/SWEP/,
  ],
  [
    "@Command method",
    `@Sent({ name: "x_a" }) export class A extends WeldEntity { @Command("x") t() {} }`,
    /not supported on SENT\/SWEP/,
  ],
  [
    "@Addon plus @Sent",
    `@Addon({ name: "x" }) @Sent({ name: "x_a" }) export class A extends WeldEntity {}`,
    /cannot also be @Addon/,
  ],
  [
    "@Sent plus @Swep",
    `@Sent({ name: "weapon_a" }) @Swep({ name: "weapon_a" }) export class A extends WeldEntity {}`,
    /cannot be both @Sent and @Swep/,
  ],
  ["non-exported class", `@Sent({ name: "x_a" }) class A extends WeldEntity {}`, /concrete named export/],
  [
    "abstract class",
    `@Sent({ name: "x_a" }) export abstract class A extends WeldEntity {}`,
    /concrete named export/,
  ],
  [
    "duplicate engine names",
    `
        @Sent({ name: "x_a" }) export class A extends WeldEntity {}
        @Sent({ name: "x_a" }) export class B extends WeldEntity {}`,
    /Duplicate SENT\/SWEP class name/,
  ],
  [
    "invalid engine name",
    `@Sent({ name: "x-a" }) export class A extends WeldEntity {}`,
    /Invalid engine class name/,
  ],
  [
    "base class getter",
    `
        class Base extends WeldEntity { get v() { return 1 } }
        @Sent({ name: "x_a" }) export class A extends Base {}`,
    /do not support getters or setters/,
  ],
  [
    "base class arrow-function field",
    `
        class Base extends WeldEntity { f = () => 1 }
        @Sent({ name: "x_a" }) export class A extends Base {}`,
    /function-valued field/,
  ],
  [
    "base class @Hook method",
    `
        class Base extends WeldEntity { @Hook("Think") t() {} }
        @Sent({ name: "x_a" }) export class A extends Base {}`,
    /not supported on SENT\/SWEP/,
  ],
  [
    "grandparent class accessor",
    `
        class Root extends WeldEntity { get v() { return 1 } }
        class Base extends Root {}
        @Sent({ name: "x_a" }) export class A extends Base {}`,
    /do not support getters or setters/,
  ],
  [
    "class-level @Client",
    `@Client() @Sent({ name: "x_a" }) export class A extends WeldEntity {}`,
    /must be shared/,
  ],
]
for (const [name, body, error] of rejects) {
  test(`entities: rejects ${name}`, () => {
    assert.throws(() => one(body), error)
  })
}

test("entities: rejects a class in a client-only file", () => {
  assert.throws(
    () =>
      split({
        "index.ts": head + `@Addon({ name: "x" }) export class Main {}\nimport "./client/crate"`,
        "client/crate.ts": head + `@Sent({ name: "x_a" }) export class A extends WeldEntity {}`,
      }),
    /must be shared/,
  )
})

test("entities: rejects a class not imported in one realm", () => {
  assert.throws(
    () =>
      split({
        "index.ts": head + `@Addon({ name: "x" }) export class Main {}`,
        "crate.ts": head + `@Sent({ name: "x_a" }) export class A extends WeldEntity {}`,
      }),
    /crate\.ts.*must be reachable from the entry in both realms/,
  )
})

test("entities: accepts valid sent and swep and registers per realm", () => {
  const { server, client } = one(`
        @Sent({ name: "x_crate", type: "anim" })
        export class Crate extends WeldEntity {
            Durability = 100
            @Server() Use() { print("SERVER_USE_9Q1") }
            @Client() Draw() { print("CLIENT_DRAW_7K3") }
        }
        @Swep({ name: "weapon_x_gun" })
        export class Gun extends WeldWeapon {
            @Server() PrimaryAttack() { print("SERVER_FIRE_4M8") }
        }
        @Addon({ name: "y" }) export class Y { onStart() {} }
    `)
  for (const realm of [server, client]) {
    assert.match(realm.init, /scripted_ents\.Register/)
    assert.match(realm.init, /weapons\.Register/)
    assert.match(realm.init, /"x_crate"/)
    assert.match(realm.init, /"weapon_x_gun"/)
  }
  for (const realm of [server, client]) {
    const start = realm.init.search(/:onStart\(\)/)
    const register = realm.init.indexOf("pcall(__weldEntityRegister, exports.")
    assert.ok(register >= 0 && start >= 0 && register < start, "entities must register before addon onStart")
  }
  assert.match(text(server.files), /SERVER_USE_9Q1/)
  assert.doesNotMatch(text(server.files), /CLIENT_DRAW_7K3/)
  assert.match(text(client.files), /CLIENT_DRAW_7K3/)
  assert.doesNotMatch(text(client.files), /SERVER_USE_9Q1|SERVER_FIRE_4M8/)
})

// ---- Generated Lua behaviour under a mock engine (lua5.1 / luajit) ----

const probe = `
  import { Addon, Client, Server, Sent, Swep, WeldEntity, WeldWeapon } from "@weld/core"

  export class BaseCrate extends WeldEntity {
    Durability = 50
    Describe() { return "base" }
    Hello() { return "hello" }
  }

  @Sent({ name: "weld_test_crate", base: "base_gmodentity", type: "anim" })
  export class Crate extends BaseCrate {
    PrintName = "Crate"
    Spawnable = true
    Describe() { return "crate>" + super.Describe() }
    @Server() Use() { return "used" }
    @Client() Draw() { return "drawn" }
    Initialize() { this.BaseClass.Initialize(this) }
  }

  @Swep({ name: "weapon_weld_test_gun" })
  export class Gun extends WeldWeapon {
    Primary = { ClipSize: 6 }
    @Server() PrimaryAttack() { return "fired" }
  }

  @Sent({ name: "weld_test_broken" })
  export class Broken extends WeldEntity {
    Origin = this.GetPos()
  }

  @Addon({ name: "ents" })
  export class Main {}
`

function fixture(source: string) {
  const dir = mkdtempSync(join(tmpdir(), "weld entities lua "))
  mkdirSync(join(dir, "src"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]
name = "ents-probe"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
`,
  )
  writeFileSync(join(dir, "src/index.ts"), source)
  return dir
}

test("entities: generated registration executes under Lua 5.1/LuaJIT", (t) => {
  const dir = fixture(probe)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  execFileSync(process.execPath, [resolve("bin/weld.mjs"), "build", "--release"], {
    cwd: dir,
    stdio: ["ignore", "pipe", "pipe"],
  })
  const root = join(dir, "dist/ents-probe/lua/weld_ents-probe")
  const server = readFileSync(join(root, "server.lua"), "utf8")
  const client = readFileSync(join(root, "client.lua"), "utf8")
  assert.doesNotMatch(client, /return "used"/)
  assert.doesNotMatch(server, /return "drawn"/)

  const interpreters = process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]
  let ran = 0
  for (const lua of interpreters) {
    const result = spawnSync(lua, ["tests/entities.lua", dir], { encoding: "utf8" })
    if (result.error) {
      if ((result.error as NodeJS.ErrnoException).code === "ENOENT") continue
      throw result.error
    }
    assert.equal(result.status, 0, `${lua}: ${result.stderr}\n${result.stdout}`)
    assert.match(result.stdout, /ENTITIES_LUA_OK/)
    ran++
  }
  assert.ok(ran, "Install lua5.1 or luajit, or set WELD_LUA, to run the entity probe")
})
