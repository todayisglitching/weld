import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { tmpdir } from "node:os"
import { analyze } from "../packages/compiler/graph.ts"
import { build } from "../packages/compiler/index.ts"
import { resolveProject } from "../packages/package-manager/index.ts"

function project(source: string, extra: Record<string, string> = {}, drawing = true) {
  const dir = mkdtempSync(join(tmpdir(), "weld hud "))
  mkdirSync(join(dir, "src"), { recursive: true })
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]
name = "hudtest"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
${drawing ? 'weld-drawing = "0.1"\n' : ""}`,
  )
  for (const [file, text] of Object.entries({ "index.ts": source, ...extra })) {
    const path = join(dir, "src", file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  return dir
}

function analyzed(source: string, extra: Record<string, string> = {}, drawing = true) {
  const dir = project(source, extra, drawing)
  try {
    return analyze(resolveProject(dir, { offline: true })[0])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function built(
  t: { after(fn: () => void): void },
  source: string,
  extra: Record<string, string> = {},
  drawing = true,
) {
  const dir = project(source, extra, drawing)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const { dir: out } = build(resolveProject(dir, { offline: true })[0], { release: true })
  return {
    client: readFileSync(join(out, "lua/weld_hudtest/client.lua"), "utf8"),
    server: readFileSync(join(out, "lua/weld_hudtest/server.lua"), "utf8"),
  }
}

function sourceFile(files: Map<string, string>, sources: Record<string, string>, suffix: string) {
  for (const [id, file] of Object.entries(sources)) {
    if (file.replaceAll("\\", "/").endsWith(suffix)) return files.get(id + ".ts") ?? ""
  }
  return ""
}

function mainModule(files: Map<string, string>) {
  return files.get("main.ts") ?? ""
}

const core = 'import { Addon, Client, Hook, Server, type Player } from "@weld/core"\n'
const drawing =
  'import { Align, Anchor, Font, FontId, HideHud, HudPaint, rgb, rgba, Ui } from "@weld/drawing"\n'

test("HUD decorators lower to hide hooks, fonts, paint wrappers and hoisted colors", () => {
  const graph = analyzed(
    core +
      drawing +
      `
        @Client()
        @HideHud("health", "armor", "ammo", "secondary_ammo", "crosshair", "chat", "weapon", "weapon_selection",
            "suit", "damage", "history", "death_notice", "menu", "zoom", "vehicle", "squad", "geiger",
            "quickinfo", "netgraph", "fps", "voice", "voice_self")
        @Addon({ name: "HUD Test" })
        export class HudTest {
            @Font("Roboto", 32, 800) title!: FontId
            @Font("Inter", 16) label!: FontId
            private color = rgb(1, 2, 3)
            private background = rgba("#0e1420eb")

            @HudPaint()
            paint(me: Player, ui: Ui) { print(me, ui, this.color, this.background) }

            @HudPaint({ alive: true })
            alive() {}

            @HudPaint({ layer: "paintBackground" })
            backgroundLayer() {}
        }
    `,
  )
  const { client, server } = graph
  assert.match(
    client.init,
    /listen\("HUDPaint", "c0\/paint", function\(\) local me = LocalPlayer\(\); exports\.__weldResetUi\(\); c0\["paint"\]\(c0, me, exports\.__weldUi\) end\)/,
  )
  assert.match(
    client.init,
    /listen\("HUDPaint", "c0\/alive", function\(\) local me = LocalPlayer\(\); if not IsValid\(me\) or not me:Alive\(\) then return end; exports\.__weldResetUi\(\); c0\["alive"\]\(c0, me, exports\.__weldUi\) end\)/,
  )
  assert.match(client.init, /listen\("HUDPaintBackground", "c0\/backgroundLayer"/)
  assert.match(
    client.init,
    /c0\["title"\] = exports\.__weldFonts\.get\("Roboto", exports\.__weldPx\(32\), 800\)/,
  )
  assert.match(
    client.init,
    /c0\["label"\] = exports\.__weldFonts\.get\("Inter", exports\.__weldPx\(16\), 500\)/,
  )
  assert.match(
    client.init,
    /listen\("OnScreenSizeChanged", "__weld_ui", function\(\) exports\.__weldResetUi\(\); c0\["title"\] = exports\.__weldFonts\.get\("Roboto", exports\.__weldPx\(32\), 800\); c0\["label"\] = exports\.__weldFonts\.get\("Inter", exports\.__weldPx\(16\), 500\) end\)/,
  )
  const mapped: Record<string, string> = {
    health: "CHudHealth",
    armor: "CHudBattery",
    ammo: "CHudAmmo",
    secondary_ammo: "CHudSecondaryAmmo",
    crosshair: "CHudCrosshair",
    chat: "CHudChat",
    weapon: "CHudWeapon",
    weapon_selection: "CHudWeaponSelection",
    suit: "CHudSuitPower",
    damage: "CHudDamageIndicator",
    history: "CHudHistoryResource",
    death_notice: "CHudDeathNotice",
    menu: "CHudMenu",
    zoom: "CHudZoom",
    vehicle: "CHudVehicle",
    squad: "CHudSquadStatus",
    geiger: "CHudGeiger",
    quickinfo: "CHUDQuickInfo",
    netgraph: "NetGraph",
    fps: "CFPSPanel",
    voice: "CHudVoiceStatus",
    voice_self: "CHudVoiceSelfStatus",
  }
  assert.match(client.init, /listen\("HUDShouldDraw", "c0\/hidehud"/)
  for (const engine of Object.values(mapped))
    assert.ok(client.init.includes(`name == "${engine}"`), `missing ${engine}`)
  assert.match(client.init, /if IsValid\(me\) and me:Alive\(\) then return false end/)

  const root = sourceFile(client.files, client.sources, "src/index.ts")
  assert.match(root, /const __weld_color_0 = rgb\(1, 2, 3\)/)
  assert.match(root, /const __weld_color_1 = rgba\("#0e1420eb"\)/)
  assert.ok(
    root.indexOf("const __weld_color_0") > root.lastIndexOf("import "),
    "colors must be hoisted after imports",
  )
  assert.match(root, /private color = __weld_color_0/)
  assert.match(root, /private background = __weld_color_1/)

  const drawingId = Object.entries(client.sources).find(([, file]) =>
    file.replaceAll("\\", "/").endsWith("packages/drawing/index.ts"),
  )?.[0]
  assert.ok(drawingId, "drawing must be staged for the client bundle")
  assert.match(
    mainModule(client.files),
    new RegExp(`import \\{[^}]*Ui as __weldUi[^}]*\\} from "\\./${drawingId}"`),
  )
  assert.match(mainModule(client.files), /export \{[^}]*__weldUi[^}]*\}/)
  assert.match(mainModule(client.files), /Fonts as __weldFonts/)
  assert.match(mainModule(client.files), /px as __weldPx/)

  assert.doesNotMatch(server.init, /__weldFonts|__weldUi|HUDPaint|HUDShouldDraw|OnScreenSizeChanged/)
  assert.equal(
    Object.entries(server.sources).some(([, file]) =>
      file.replaceAll("\\", "/").endsWith("packages/drawing/index.ts"),
    ),
    false,
    "server bundle must not include drawing for a client HUD",
  )
})

test("HUD runtime imports are included only for the decorators that need them", () => {
  const hideOnly = analyzed(
    core +
      `import { HideHud } from "@weld/drawing"
        @Client() @HideHud("chat") @Addon({ name: "Hide" }) export class Hide {}
    `,
  )
  assert.doesNotMatch(mainModule(hideOnly.client.files), /__weldUi|__weldFonts|__weldResetUi|__weldPx/)
  assert.match(hideOnly.client.init, /HUDShouldDraw/)
  assert.doesNotMatch(hideOnly.client.init, /OnScreenSizeChanged/)
  assert.equal(
    Object.entries(hideOnly.client.sources).some(([, file]) =>
      file.replaceAll("\\", "/").endsWith("packages/drawing/index.ts"),
    ),
    false,
  )

  const paintOnly = analyzed(
    core +
      drawing +
      `
        @Client() @Addon({ name: "Paint" }) export class Paint {
            @HudPaint() paint(me: Player, ui: Ui) {}
        }
    `,
  )
  assert.match(mainModule(paintOnly.client.files), /Ui as __weldUi/)
  assert.match(mainModule(paintOnly.client.files), /resetUi as __weldResetUi/)
  assert.doesNotMatch(mainModule(paintOnly.client.files), /__weldFonts|__weldPx/)
  assert.match(
    paintOnly.client.init,
    /listen\("OnScreenSizeChanged", "__weld_ui", function\(\) exports\.__weldResetUi\(\) end\)/,
  )

  const fontOnly = analyzed(
    core +
      drawing +
      `
        @Client() @Addon({ name: "Font" }) export class Fonts {
            @Font("Roboto", 20) title!: FontId
        }
    `,
  )
  assert.doesNotMatch(mainModule(fontOnly.client.files), /__weldUi/)
  assert.match(mainModule(fontOnly.client.files), /Fonts as __weldFonts/)
  assert.match(mainModule(fontOnly.client.files), /px as __weldPx/)
  assert.match(fontOnly.client.init, /OnScreenSizeChanged/)
  assert.match(fontOnly.client.init, /exports\.__weldFonts\.get\("Roboto", exports\.__weldPx\(20\), 500\)/)
})

test("literal rgb/rgba calls hoist while non-literal calls stay runtime and warn", () => {
  const graph = analyzed(
    core +
      drawing +
      `
        @Client() @Addon({ name: "Hoist" }) export class Hoist {
            private n = 3
            @Hook("HUDPaint")
            paint() {
                const lit = rgb(1, 2, 3)
                const hex = rgba("#0e1420eb")
                const non = rgba(this.n, 2, 3, 235)
                const native = Color(1, 2, 3)
                const table = { a: lit }
                const closure = () => hex
                print(non, native, table, closure)
            }
        }
    `,
  )
  const root = sourceFile(graph.client.files, graph.client.sources, "src/index.ts")
  assert.match(root, /const __weld_color_0 = rgb\(1, 2, 3\)/)
  assert.match(root, /const __weld_color_1 = rgba\("#0e1420eb"\)/)
  assert.match(root, /rgba\(this\.n, 2, 3, 235\)/)
  assert.match(root, /Color\(1, 2, 3\)/)
  const alloc = graph.warnings.filter((w) => w.code === "W-UI-ALLOC")
  assert.equal(alloc.length, 4, JSON.stringify(alloc))
  for (const warning of alloc) assert.match(warning.message, /Per-frame method paint/)
})

test("W-FONT-COUNT uses distinct @Font specifications and the 24 font target", () => {
  const fields = (count: number, distinct: number) =>
    Array.from(
      { length: count },
      (_, i) => `  @Font("Roboto", ${10 + (i % distinct)}, 400) f${i}!: FontId`,
    ).join("\n")
  const source = (count: number, distinct: number) =>
    core +
    `import { Font, FontId } from "@weld/drawing"
        @Client() @Addon({ name: "Many Fonts" }) export class ManyFonts {
        ${fields(count, distinct)}
        }
    `
  const over = analyzed(source(25, 25))
  const warning = over.warnings.filter((w) => w.code === "W-FONT-COUNT")
  assert.equal(warning.length, 1, JSON.stringify(over.warnings))
  assert.match(warning[0].message, /declares 25 distinct @Font specifications \(limit 24\)/)

  const shared = analyzed(source(25, 5))
  assert.equal(shared.warnings.filter((w) => w.code === "W-FONT-COUNT").length, 0)
})

test("HUD diagnostics use the documented codes", () => {
  const cases: [string, string, RegExp][] = [
    [
      "unknown HUD element",
      core +
        `import { HideHud } from "@weld/drawing"
            @Client() @HideHud("nope") @Addon({ name: "x" }) export class A {}
        `,
      /E-UI-ARG-LITERAL.*Unknown HUD element "nope"/,
    ],
    [
      "duplicate HUD element",
      core +
        `import { HideHud } from "@weld/drawing"
            @Client() @HideHud("health", "health") @Addon({ name: "x" }) export class A {}
        `,
      /E-UI-ARG-LITERAL.*Duplicate @HideHud element/,
    ],
    [
      "non-literal HUD element",
      core +
        `import { HideHud } from "@weld/drawing"
            const element = "health"
            @Client() @HideHud(element) @Addon({ name: "x" }) export class A {}
        `,
      /E-UI-ARG-LITERAL.*string literals/,
    ],
    [
      "duplicate HUDShouldDraw",
      core +
        `import { HideHud } from "@weld/drawing"
            @Client() @HideHud("health") @Addon({ name: "x" }) export class A {
                @Hook("HUDShouldDraw") visible(name: string) { return name == "x" }
            }
        `,
      /E-UI-HUDSHOULDDRAW-DUP/,
    ],
    [
      "non-literal @Font family",
      core +
        `import { Font, FontId } from "@weld/drawing"
            const family = "Roboto"
            @Client() @Addon({ name: "x" }) export class A { @Font(family, 16) title!: FontId }
        `,
      /E-UI-ARG-LITERAL.*family must be a string literal/,
    ],
    [
      "@Font on a method",
      core +
        `import { Font } from "@weld/drawing"
            @Client() @Addon({ name: "x" }) export class A { @Font("Roboto", 16) title() {} }
        `,
      /E-UI-ARG-LITERAL.*@Font must decorate a property/,
    ],
    [
      "non-literal @Font size",
      core +
        `import { Font, FontId } from "@weld/drawing"
            const size = 16
            @Client() @Addon({ name: "x" }) export class A { @Font("Roboto", size) title!: FontId }
        `,
      /E-UI-ARG-LITERAL.*size must be a numeric literal/,
    ],
    [
      "non-literal @HudPaint options",
      core +
        `import { HudPaint } from "@weld/drawing"
            const options = { alive: true }
            @Client() @Addon({ name: "x" }) export class A { @HudPaint(options) paint() {} }
        `,
      /E-UI-ARG-LITERAL.*inline object literal/,
    ],
    [
      "unknown @HudPaint option",
      core +
        `import { HudPaint } from "@weld/drawing"
            @Client() @Addon({ name: "x" }) export class A { @HudPaint({ foo: true }) paint() {} }
        `,
      /E-UI-ARG-LITERAL.*Unknown @HudPaint option "foo"/,
    ],
    [
      "invalid @HudPaint layer",
      core +
        `import { HudPaint } from "@weld/drawing"
            @Client() @Addon({ name: "x" }) export class A { @HudPaint({ layer: "nope" }) paint() {} }
        `,
      /E-UI-ARG-LITERAL.*"paint" or "paintBackground"/,
    ],
    [
      "shared class",
      `import { Addon } from "@weld/core"
            import { Font, FontId } from "@weld/drawing"
            @Addon({ name: "x" }) export class A { @Font("Roboto", 16) title!: FontId }
        `,
      /E-UI-REALM/,
    ],
    [
      "server class",
      `import { Addon, Server } from "@weld/core"
            import { HudPaint } from "@weld/drawing"
            @Server() @Addon({ name: "x" }) export class A { @HudPaint() paint() {} }
        `,
      /E-UI-REALM/,
    ],
    [
      "unregistered class",
      `import { Client } from "@weld/core"
            import { Font, FontId } from "@weld/drawing"
            @Client() export class A { @Font("Roboto", 16) title!: FontId }
        `,
      /E-UI-UNREGISTERED/,
    ],
    [
      "client color in shared code",
      `import { rgb } from "@weld/drawing"
            const color = rgb(1, 2, 3)
        `,
      /Forbidden shared access to client member rgb/,
    ],
    [
      "invalid rgba literal",
      `import { rgba } from "@weld/drawing"
            const color = rgba("#gggggg")
        `,
      /E-UI-ARG-LITERAL.*Invalid rgba color literal/,
    ],
  ]
  for (const [name, source, pattern] of cases) {
    assert.throws(() => analyzed(source), pattern, name)
  }
})

test("existing Draw and Screen helpers still build", (t) => {
  const { client } = built(
    t,
    core +
      `import { Draw, Screen } from "@weld/drawing"
        @Client() @Addon({ name: "Legacy" }) export class Legacy {
            private face = ""
            onStart() { this.face = Draw.font("legacy", "Roboto", 18, 600) }
            @Hook("HUDPaint")
            paint() {
                const point = Screen.anchor(1, 1, -8, -8)
                Draw.roundedBox(4, point.x - 20, point.y - 20, 40, 40, Color(1, 2, 3, 255))
                Draw.text("legacy", point.x, point.y, Color(4, 5, 6), this.face)
            }
        }
    `,
  )
  assert.match(client, /legacy/)
  assert.doesNotMatch(client, /__weldFonts|__weldUi|__weldResetUi|__weldPx/)
  assert.doesNotMatch(
    client,
    /__TS__(?:ObjectDefineProperty|SetDescriptor|DescriptorGet|DescriptorSet|CloneDescriptor)/,
  )
})

test("Ui-only addons do not pull legacy Draw, Screen or descriptor helpers", (t) => {
  const { client } = built(
    t,
    core +
      `import { Align, Anchor, Font, FontId, HudPaint, rgb, type Ui } from "@weld/drawing"
        @Client() @Addon({ name: "HudOnly" }) export class HudOnly {
            @Font("Roboto", 18, 600) font!: FontId
            private color = rgb(240, 246, 254)
            @HudPaint()
            paint(_me: Player, ui: Ui) {
                ui.at(Anchor.TopLeft, 12, 12)
                ui.box(0, 0, 200, 32, this.color)
                ui.text("bench", 8, 8, this.color, this.font, Align.Left)
            }
        }
    `,
  )
  assert.doesNotMatch(client, /Draw\.|Screen\.|namespace Draw/)
  assert.doesNotMatch(
    client,
    /__TS__(?:ObjectDefineProperty|SetDescriptor|DescriptorGet|DescriptorSet|CloneDescriptor)/,
  )
})

test("unrelated .raw properties and locals do not pull drawing", (t) => {
  const { client } = built(
    t,
    `import { Addon, Client } from "@weld/core"
        const config = { raw: 1 }
        const raw = "local"
        @Client() @Addon({ name: "PlainRaw" }) export class PlainRaw {
            onStart() { print(config.raw, raw) }
        }
    `,
    {},
    false,
  )
  assert.doesNotMatch(client, /Draw\.|Screen\.|namespace Draw/)
  assert.doesNotMatch(
    client,
    /__TS__(?:ObjectDefineProperty|SetDescriptor|DescriptorGet|DescriptorSet|CloneDescriptor)/,
  )
})

test("Ui.raw detection covers typed destructuring", (t) => {
  const { client } = built(
    t,
    core +
      `import { HudPaint, type Ui } from "@weld/drawing"
        @Client() @Addon({ name: "RawParam" }) export class RawParam {
            @HudPaint()
            paint({ raw }: Ui) { raw.text("raw-param", 1, 2, Color(1, 2, 3)) }
        }
    `,
  )
  assert.match(client, /Draw\.text/)
  assert.doesNotMatch(
    client,
    /__TS__(?:ObjectDefineProperty|SetDescriptor|DescriptorGet|DescriptorSet|CloneDescriptor)/,
  )
})

test("type-erased and computed Ui.raw references stage Draw", () => {
  const cases: [string, string][] = [
    ["any cast", `print((ui as any).raw)`],
    ["any alias", `const u: any = ui; print(u.raw)`],
    ["computed destructuring", `const { ["raw"]: r } = ui; print(r)`],
  ]
  for (const [name, body] of cases) {
    const graph = analyzed(
      core +
        `import { HudPaint, type Ui } from "@weld/drawing"
            @Client() @Addon({ name: "RawErased" }) export class RawErased {
                @HudPaint() paint(ui: Ui) { ${body} }
            }
        `,
    )
    const paths = Object.values(graph.client.sources).map((file) => file.replaceAll("\\", "/"))
    assert.ok(
      paths.some((file) => file.endsWith("packages/drawing/draw.ts")),
      name,
    )
    assert.equal(
      paths.some((file) => file.endsWith("packages/drawing/screen.ts")),
      false,
      name,
    )
  }
})

test("typed non-raw dynamic Ui access does not stage Draw", () => {
  const graph = analyzed(
    core +
      `import { HudPaint, type Ui } from "@weld/drawing"
        @Client() @Addon({ name: "UiKeys" }) export class UiKeys {
            @HudPaint() paint(ui: Ui) {
                const key: "width" | "height" = ui.width > 100 ? "width" : "height"
                print(ui[key])
            }
        }
    `,
  )
  const paths = Object.values(graph.client.sources).map((file) => file.replaceAll("\\", "/"))
  assert.equal(
    paths.some((file) => file.endsWith("packages/drawing/draw.ts")),
    false,
  )
  assert.equal(
    paths.some((file) => file.endsWith("packages/drawing/screen.ts")),
    false,
  )
})

test("Ui.raw keeps the shared Draw table available when referenced", (t) => {
  const { client } = built(
    t,
    core +
      `import { HudPaint, type Ui } from "@weld/drawing"
        @Client() @Addon({ name: "Raw" }) export class Raw {
            @HudPaint()
            paint(ui: Ui) { ui.raw.text("raw", 1, 2, Color(1, 2, 3)) }
        }
    `,
  )
  assert.match(client, /Draw\.text/)
  assert.doesNotMatch(client, /Screen\.|namespace Screen/)
  assert.doesNotMatch(
    client,
    /__TS__(?:ObjectDefineProperty|SetDescriptor|DescriptorGet|DescriptorSet|CloneDescriptor)/,
  )
})

test("non-UI addons get no HUD hooks or drawing runtime", (t) => {
  const { client, server } = built(
    t,
    `import { Addon, Hook, Server } from "@weld/core"
        @Addon({ name: "Plain" }) export class Plain {
            @Server() @Hook("PlayerInitialSpawn") join() {}
        }
    `,
    {},
    false,
  )
  for (const lua of [client, server]) {
    assert.doesNotMatch(
      lua,
      /__weldFonts|__weldUi|__weldResetUi|__weldPx|HUDShouldDraw|HUDPaint|OnScreenSizeChanged/,
    )
  }
})
