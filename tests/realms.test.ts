import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { dirname, join } from "node:path"
import { tmpdir } from "node:os"
import { analyze } from "../packages/compiler/graph.ts"
import { build } from "../packages/compiler/index.ts"
import { resolveProject } from "../packages/package-manager/index.ts"

function split(source: string, extra: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "weld realms "))
  const entry = join(dir, "src/index.ts")
  try {
    for (const [file, text] of Object.entries({ "index.ts": source, ...extra })) {
      const path = join(dir, "src", file)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, text)
    }
    return analyze({
      dir,
      entry,
      name: "test",
      version: "0.1.0",
      type: "addon",
      outDir: join(dir, "dist"),
      dependencies: {},
    })
  } finally {
    rmSync(dir, { recursive: true })
  }
}
function buildFixture(source: string, extra: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "weld realms build "))
  mkdirSync(join(dir, "src"), { recursive: true })
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]
name = "realmcheck"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
`,
  )
  for (const [file, text] of Object.entries({ "index.ts": source, ...extra })) {
    const path = join(dir, "src", file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  return dir
}
const imports = 'import { Addon, Hook, Server, Shared, Client, Service, type Player } from "@weld/core";\n'
const text = (files: Map<string, string>) => [...files.values()].join("\n")

test("Graph physically splits mixed classes, hook registrations and SDK aliases", () => {
  const { client, server } = split(
    imports +
      `
        @Addon({name:"mixed"}) export class Mixed {
            @Client() @Hook("HUDPaint")
            draw() { print("CLIENT_ONLY_P32", LocalPlayer().health) }
            @Server() @Hook("PlayerInitialSpawn")
            join(p: Player) { p.chat("SERVER_ONLY_D65") }
            @Shared() reward(level: number) { return level * 321 }
        }
    `,
  )
  assert.match(text(client.files), /CLIENT_ONLY_P32/)
  assert.doesNotMatch(text(client.files), /SERVER_ONLY_D65/)
  assert.match(text(server.files), /SERVER_ONLY_D65/)
  assert.doesNotMatch(text(server.files), /CLIENT_ONLY_P32/)
  assert.match(client.init, /HUDPaint/)
  assert.doesNotMatch(client.init, /PlayerInitialSpawn/)
  assert.match(server.init, /PlayerInitialSpawn/)
  assert.doesNotMatch(server.init, /HUDPaint/)
  assert.match(text(server.files), /p\.ChatPrint\("SERVER_ONLY_D65"\)/)
  assert.match(text(client.files), /LocalPlayer\(\)\.__weld_Health\(\)/)
  for (const { files } of [client, server]) assert.match(text(files), /level \* 321/)
})

test("Imports split by folder and suffix, retain shared side effects and omit type-only code", () => {
  const { client, server } = split(
    `
        import "./server/connect";
        import "./display.client";
        import "./shared/boot";
        import type { Session } from "./private.server";
        export type View = Pick<Session, "id">;
    `,
    {
      "server/connect.ts": 'import "./nested"; print("SERVER_CONNECT_ZQ")',
      "server/nested.ts": 'print("SERVER_SECRET_YX")',
      "display.client.ts": 'print("CLIENT_DISPLAY_XT")',
      "shared/boot.ts": 'print("SHARED_BOOT_KZ")',
      "private.server.ts": 'export interface Session { id: string }; print("UNREACHABLE_SECRET")',
    },
  )
  assert.match(text(server.files), /SERVER_CONNECT_ZQ/)
  assert.match(text(server.files), /SERVER_SECRET_YX/)
  assert.doesNotMatch(text(client.files), /SERVER_CONNECT_ZQ|SERVER_SECRET_YX/)
  assert.match(text(client.files), /CLIENT_DISPLAY_XT/)
  assert.doesNotMatch(text(server.files), /CLIENT_DISPLAY_XT/)
  for (const { files } of [client, server]) {
    assert.match(text(files), /SHARED_BOOT_KZ/)
    assert.doesNotMatch(text(files), /UNREACHABLE_SECRET/)
  }
})

test("Transitive and conflicting imports fail with a source location", () => {
  assert.throws(
    () =>
      split('import "./client/init"', {
        "client/init.ts": 'import "./middle"',
        "client/middle.ts": 'import { secret } from "../data.server"; print(secret)',
        "data.server.ts": 'export const secret = "PRIVATE_X"',
      }),
    /middle\.ts\(1,\d+\).*Forbidden/,
  )
  assert.throws(
    () =>
      split('import "./client/foo.server"', {
        "client/foo.server.ts": "export const x = 1",
      }),
    /Conflicting/,
  )
})

test("Realm analysis checks field initializers, constructors, callbacks, native functions and methods", () => {
  for (const body of [
    "value = this.privateOnly()",
    "constructor() { this.privateOnly() }",
    "@Client() run() { const callback = () => this.privateOnly(); callback() }",
    "@Client() run(p: Player) { p.Give('weapon_crowbar') }",
    "@Server() run() { LocalPlayer() }",
    "run() { ScrW() }",
  ]) {
    assert.throws(
      () =>
        split(
          imports +
            `
            class A {
                @Server() privateOnly() { return 271 }
                ${body}
            }
        `,
        ),
      /Forbidden/,
      body,
    )
  }
})

test("TypeScript rejects invalid hooks, strict null violations and incompatible generic calls", () => {
  for (const body of [
    'class A { @Hook("HUDPaint") render(player: Player) {} }',
    "const value: Player = undefined",
    'function id<T>(v: T) { return v } id<number>("x")',
  ]) {
    assert.throws(() => split(imports + body), /index\.ts\(2,\d+\).*TS\d+/, body)
  }
})

test("Indirect access cannot bypass SDK lowering or realm boundaries", () => {
  for (const body of [
    'const key = "x"; this[key]()',
    "const { x } = this; x()",
    "const facade: {x(): number} = this; facade.x()",
    'p["Give"]("weapon_crowbar")',
    'print(p["health"])',
    "const { health } = p; print(health)",
    "const facade: { health: number } = p; print(facade.health)",
  ]) {
    assert.throws(
      () =>
        split(
          imports +
            `
            class A {
                @Server() x() { return 271 }
                @Client() run(p: Player) { ${body} }
            }
        `,
        ),
      /direct property|Structural conversion/,
      body,
    )
  }
  assert.throws(() => split(imports + 'class B { @Server() @Hook("HUDPaint") paint() {} }'), /Forbidden/)
})

test("Unused drawing modules are pruned on the server and named type-only imports survive", () => {
  const { client, server } = split(
    imports +
      `
        import { Draw } from "@weld/drawing";
        import { type User } from "./data.server";
        export type Id = User["id"];
        @Client() @Addon({ name: "drawing" }) export class Panel {
            @Hook("HUDPaint") render() { Draw.text("TEST", 1, 2, Color(1,2,3)) }
        }
    `,
    { "data.server.ts": 'export interface User { id: string }; print("SECRET_284")' },
  )
  assert.doesNotMatch(text(client.files), /SECRET_284/)
  assert.doesNotMatch(text(server.files), /Draw\.text|namespace Draw/)
  assert.match(text(client.files), /Draw\.text/)
})

test("Direct hook registration checks literal events for the current realm", () => {
  assert.throws(
    () =>
      split(
        imports +
          `
        import { Hooks } from "@weld/core";
        class A { @Client() run() { hook.Add("PlayerInitialSpawn", "x", () => {}) } }
    `,
      ),
    /Forbidden client hook PlayerInitialSpawn/,
  )
  assert.throws(
    () =>
      split(
        imports +
          `
        import { Hooks } from "@weld/core";
        class A { @Server() boot() { Hooks.add("HUDPaint", "y", () => {}) } }
    `,
      ),
    /Forbidden server hook HUDPaint/,
  )
  split(
    imports +
      `
        import { Hooks } from "@weld/core";
        class A {
            @Client() run() { Hooks.add("HUDPaint", "x", () => {}) }
            @Server() boot() { hook.Add("PlayerInitialSpawn", "y", () => {}) }
        }
    `,
  )
})

test("Dynamic loading is rejected through parentheses, aliases and constructors", () => {
  for (const body of [
    'class A { run() { (eval)("print(1)") } }',
    'class A { run() { const f = eval; f("print(1)") } }',
    'class A { run() { (0, eval)("print(1)") } }',
    'class A { run() { const F = Function; new F("return 1") } }',
  ])
    assert.throws(() => split(body), /Dynamic loading is unsupported/, body)
  assert.throws(
    () => split('class A { run() { return import("./other") } }', { "other.ts": "export {}" }),
    /Dynamic loading is unsupported/,
  )
  split(`
        class A {
            require(value: string) { return value }
            run() { return this.require("ok") }
        }
        const require = (value: string) => value
        require("ok")
    `)
})

test("Expanded GMod hooks are typed, realm-tagged and extensible with module augmentation", () => {
  split(
    imports +
      `
        import type { Entity, CTakeDamageInfo, CUserCmd } from "@weld/core";
        class A {
            @Server() @Hook("EntityTakeDamage")
            damage(target: Entity, dmg: CTakeDamageInfo): boolean { dmg.ScaleDamage(0.5); return true }
            @Client() @Hook("CreateMove")
            move(cmd: CUserCmd) { cmd.SetButtons(0) }
            @Shared() @Hook("EntityEmitSound")
            sound(data: import("@weld/core").EmitSoundInfo) { data.Volume = 0; return true }
        }
    `,
  )
  assert.throws(
    () => split(imports + `class A { @Client() @Hook("EntityTakeDamage") x() {} }`),
    /Forbidden client hook EntityTakeDamage/,
  )
  assert.throws(
    () => split(imports + `class A { @Server() @Hook("CreateMove") x() {} }`),
    /Forbidden server hook CreateMove/,
  )
  assert.throws(
    () =>
      split(
        imports +
          `
        class A { @Server() @Hook("PlayerSay") x(player: Player, text: Player) {} }
    `,
      ),
    /index\.ts\(\d+,\d+\):.*TS\d+/,
  )
  assert.throws(
    () =>
      split(
        imports +
          `
        declare module "@weld/core" {
            interface HookMap {
                /** @client */
                WeldCustomPing: (this: void, value: number) => void
            }
        }
        class A { @Server() @Hook("WeldCustomPing") x() {} }
    `,
      ),
    /Forbidden server hook WeldCustomPing/,
  )
  split(
    imports +
      `
        declare module "@weld/core" {
            interface HookMap {
                /** @client */
                WeldCustomPing: (this: void, value: number) => void
            }
        }
        class A { @Client() @Hook("WeldCustomPing") x() {} }
    `,
  )
})

test("Module augmentation resolves against the bundled Weld module through TSTL", (t) => {
  const dir = buildFixture(`
        import { Addon, Client, Hook } from "@weld/core";
        declare module "@weld/core" {
            interface HookMap {
                /** @client */
                WeldCustomPing: (this: void, value: number) => void
            }
        }
        @Client() @Addon({ name: "augment" })
        export class Augment {
            @Hook("WeldCustomPing")
            ping(value: number) { print(value) }
        }
    `)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const project = resolveProject(dir, { offline: true })[0]
  build(project, { check: true })
})

test("Value and type-only imports of the same SDK class share one emitted module", (t) => {
  const dir = buildFixture(
    `
        import { signal } from "./a";
        import { read } from "./b";
        export function use() { return read(signal) }
    `,
    {
      "a.ts": 'import { Signal } from "@weld/core";\nexport const signal = new Signal<number>();',
      "b.ts":
        'import type { Signal } from "@weld/core";\nexport function read(s: Signal<number>) { return s; }',
    },
  )
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const project = resolveProject(dir, { offline: true })[0]
  build(project, { check: true })
})

test("Dropped opposite-realm side-effect imports warn with the target", () => {
  const { client, server, warnings } = split('import "./server/boot";', {
    "server/boot.ts": 'print("SERVER_BOOT_WARN")',
  })
  assert.doesNotMatch(text(client.files), /SERVER_BOOT_WARN/)
  assert.match(text(server.files), /SERVER_BOOT_WARN/)
  assert.ok(
    warnings.some(
      (w) =>
        w.code === "W-SIDE-EFFECT-DROPPED" &&
        w.message.includes("server/boot") &&
        w.message.includes("client") &&
        w.message.includes("server-only"),
    ),
    JSON.stringify(warnings),
  )
})

test("Menu-only hooks are rejected while client+menu hooks remain usable", () => {
  for (const body of [
    '@Client() @Hook("MenuStart") start() {}',
    '@Server() @Hook("MenuStart") start() {}',
    '@Shared() @Hook("MenuStart") start() {}',
  ]) {
    assert.throws(
      () => split(imports + `class A { ${body} }`),
      /Menu-only hook "MenuStart".*menu state/,
      body,
    )
  }
  assert.throws(
    () =>
      split(
        imports +
          `
        import { Hooks } from "@weld/core";
        class A { @Client() run() { Hooks.add("MenuStart", "x", () => {}) } }
    `,
      ),
    /Menu-only hook "MenuStart".*menu state/,
  )
  assert.throws(
    () =>
      split(
        imports +
          `
        class A { @Shared() run() { hook.Add("MenuStart", "x", () => {}) } }
    `,
      ),
    /Menu-only hook "MenuStart".*menu state/,
  )
  assert.throws(
    () =>
      split(
        imports +
          `
        declare module "@weld/core" {
            interface HookMap {
                /** @menu */
                WeldMenuOnly: (this: void) => void
            }
        }
        class A { @Client() @Hook("WeldMenuOnly") run() {} }
    `,
      ),
    /Menu-only hook "WeldMenuOnly".*menu state/,
  )
  split(imports + 'class A { @Client() @Hook("CloseDermaMenus") run() {} }')
  split(
    imports +
      `
        import { Hooks } from "@weld/core";
        class A { @Client() run() { Hooks.add("CloseDermaMenus", "x", () => {}) } }
    `,
  )
})

test("Command literal identifiers accept a plus prefix", () => {
  split(
    imports +
      `
        import { Command } from "@weld/core";
        @Addon({ name: "commands" })
        export class Commands {
            @Command("+weld_x") run() {}
        }
    `,
  )
})

test("Declaration module specifiers are rewritten without touching JSDoc text", () => {
  const { server } = split('import type { Holder } from "./types";\nexport type H = Holder;', {
    "a.ts": "export interface Thing { x: number }\nexport class Extra { y = 1 }",
    "types.d.ts": `import type { Thing } from "./a";
import "./a";
import Extra = require("./a");
/**
 * Example:
 * import { Thing } from "./a"
 * const example = 1; // from "./a"
 */
export interface Holder { thing: Thing }
export declare const extra: Extra.Extra;
`,
  })
  const a = Object.entries(server.types).find(([, file]) => file.endsWith("/src/a.ts"))?.[0]
  assert.ok(a, JSON.stringify(server.types))
  const content = [...server.files.entries()].find(([, text]) => text.includes("interface Holder"))?.[1]
  assert.ok(content, "generated declaration not found")
  assert.ok(content.includes(`import type { Thing } from "./${a}";`), content)
  assert.ok(content.includes(`import "./${a}";`), content)
  assert.ok(content.includes(`import Extra = require("./${a}");`), content)
  assert.ok(content.includes('* import { Thing } from "./a"'), content)
  assert.ok(content.includes('* const example = 1; // from "./a"'), content)
})

test("Ambient declarations in .ts files cannot smuggle the dynamic loaders", () => {
  // TypeScript rejects `declare const eval` in a module (TS1215), so the
  // realistic smuggling vectors are require and Function declarations.
  const cases = [
    `declare function require(name: string): unknown;\nfunction use() { require("socket") }`,
    `declare const Function: new (body: string) => unknown;\nfunction use() { new Function("return 1") }`,
    `declare global { function require(name: string): unknown }\nfunction use() { require("socket") }`,
  ]
  for (const declaration of cases) {
    assert.throws(
      () => split(imports + declaration + `\n@Addon({name:"ambient"}) export class A {}`),
      /Dynamic loading is unsupported/,
      declaration,
    )
  }
  // Local value bindings with these names are ordinary identifiers.
  assert.doesNotThrow(() =>
    split(
      imports +
        `
        function require(name: string) { return name }
        function use() { require("local") }
        @Addon({name:"local"}) export class A {}
    `,
    ),
  )
})

test("A derived SDK instance can be passed where its base SDK type is expected", () => {
  assert.doesNotThrow(() =>
    split(`
        import { Addon, Server, type Player, type Entity } from "@weld/core";
        @Addon({name:"derived"}) export class Derived {
            @Server() pass(p: Player) { this.take(p) }
            take(_e: Entity) {}
        }
    `),
  )
})
