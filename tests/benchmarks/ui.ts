// Measure the release bundle cost of the 1.2 UI feature slices. The fixtures
// are deliberately tiny and share the same base addon so the client/server
// deltas isolate the SDK/runtime each feature pulls in. This is a size probe,
// not a frame-timing benchmark.
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveProject } from '../../packages/package-manager/index.ts'
import { build } from '../../packages/compiler/index.ts'

const fixture = mkdtempSync(join(tmpdir(), 'weld ui benchmark '))
const manifest = (name: string) => `[package]
name = "${name}"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
`
const baseShell = `
import { Addon, Client, Command } from "@weld/core"
@Client()
@Addon({ name: "UI Bench" })
export class Bench {
  @Command("bench_ping")
  ping() {}
}
`
const fixtures: { name: string; feature: string; source: string }[] = [
    { name: 'uibase', feature: 'baseline', source: baseShell },
    {
        name: 'uihud', feature: 'hud', source: `
import { Addon, Client, Command, type Player } from "@weld/core"
import { Align, Anchor, Font, FontId, HudPaint, rgb, type Ui } from "@weld/drawing"
@Client()
@Addon({ name: "UI Bench HUD" })
export class Bench {
  @Font("Roboto", 18, 600) font!: FontId
  private color = rgb(240, 246, 254)
  @HudPaint()
  paint(_me: Player, ui: Ui) {
    ui.at(Anchor.TopLeft, 12, 12)
    ui.box(0, 0, 200, 32, this.color)
    ui.text("bench", 8, 8, this.color, this.font, Align.Left)
  }
  @Command("bench_ping")
  ping() {}
}
`,
    },
    {
        name: 'uiderma', feature: 'derma', source: `
import { Addon, Client, Command } from "@weld/core"
import { DButton, DFrame, DLabel, Dock, Panel, Ui } from "@weld/ui"
@Client()
@Panel("DFrame")
export class Window extends DFrame {
  init() {
    this.title = "Bench"
    this.size = [320, 200]
    this.add(DLabel, { text: "hello", dock: Dock.Top })
    this.add(DButton, { text: "close", dock: Dock.Bottom, onClick: () => this.close() })
  }
  paint(w: number, h: number) { super.paint(w, h) }
  private close() { this.Remove() }
}
@Client()
@Addon({ name: "UI Bench Derma" })
export class Bench {
  @Command("bench_ping")
  ping() { Ui.open(Window) }
}
`,
    },
    {
        name: 'uisurface', feature: 'surface', source: `
import { Addon, Client, Command, type Angle, type Vector } from "@weld/core"
import { type Ui } from "@weld/drawing"
import { Surface3D } from "@weld/ui"
const POS = Vector(0, 0, 100)
const ANG = Angle(0, 180, 0)
@Client()
@Surface3D({ pixels: [400, 200], width: 40 })
export class Sign {
  origin(): Vector | undefined { return POS }
  angles(): Angle { return ANG }
  paint(_ui: Ui) {}
}
@Client()
@Addon({ name: "UI Bench Surface" })
export class Bench {
  @Command("bench_ping")
  ping() {}
}
`,
    },
]

type Result = { feature: string; client: number; server: number }
const results: Result[] = []
try {
    for (const item of fixtures) {
        const dir = join(fixture, item.name)
        mkdirSync(join(dir, 'src'), { recursive: true })
        writeFileSync(join(dir, 'Weld.toml'), manifest(item.name))
        writeFileSync(join(dir, 'src/index.ts'), item.source)
        const project = resolveProject(dir, { offline: true })[0]
        const output = build(project, { release: true })
        const client = statSync(join(output.dir, 'lua', `weld_${item.name}`, 'client.lua')).size
        const server = statSync(join(output.dir, 'lua', `weld_${item.name}`, 'server.lua')).size
        results.push({ feature: item.feature, client, server })
    }
} finally {
    rmSync(fixture, { recursive: true, force: true })
}

const baseline = results[0]
console.log('UI feature bundle sizes (release Lua bytes)')
console.log('feature\tclient\tserver\tclient-delta\tserver-delta')
for (const result of results) {
    const cd = result.client - baseline.client
    const sd = result.server - baseline.server
    console.log(`${result.feature}\t${result.client}\t${result.server}\t${cd >= 0 ? '+' : ''}${cd}\t${sd >= 0 ? '+' : ''}${sd}`)
}
