import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { spawnSync } from "node:child_process"
import { analyze } from "../packages/compiler/graph.ts"
import { build } from "../packages/compiler/index.ts"
import { resolveProject } from "../packages/package-manager/index.ts"

function project(source: string, extra: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "weld derma "))
  mkdirSync(join(dir, "src"), { recursive: true })
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]
name = "dermatest"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
${extra["protocol.ts"] ? 'weld-network = "0.1"\nweld-store = "0.1"' : ""}
`,
  )
  for (const [file, text] of Object.entries({ "index.ts": source, ...extra })) {
    const path = join(dir, "src", file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  return dir
}

function analyzed(source: string, extra: Record<string, string> = {}) {
  const dir = project(source, extra)
  try {
    return analyze(resolveProject(dir, { offline: true })[0])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function sourceFile(files: Map<string, string>, sources: Record<string, string>, suffix: string) {
  for (const [id, file] of Object.entries(sources)) {
    if (file.replaceAll("\\", "/").endsWith(suffix)) return files.get(id + ".ts") ?? ""
  }
  return ""
}

const fixtureSource = `
  import { Addon, Client, Command } from "@weld/core"
  import { Font, FontId } from "@weld/drawing"
  import { DButton, DFrame, DLabel, Dock, Panel, Ui, dp, layoutGrid, layoutColumn } from "@weld/ui"

  @Client()
  @Panel("DFrame")
  export class ShopWindow extends DFrame {
    items: string[] = []
    @Font("Roboto", 20, 600) titleFont!: FontId
    private button!: DButton

    init() {
      this.title = "Test Window"
      this.size = [300, 200]
      this.center()
      const label = this.add(DLabel, { text: "Hello", dock: Dock.Top })
      label.SetEnabled(true)
      this.button = this.add(DButton, { text: "Buy", dock: Dock.Bottom, onClick: () => this.buy() })
      this.button.SetEnabled(true)
      print("USER_INIT", this.title, this.titleFont)
    }

    paint(w: number, h: number) {
      super.paint(w, h)
    }

    private buy() {
      this.items.push("bought")
      print("BUY", this.items.length)
    }
  }

  @Client()
  @Addon({ name: "Derma Mock" })
  export class DermaMock {
    @Command("derma_mock_open")
    open() {
      const frame = Ui.open(ShopWindow)
      frame.InvalidateLayout()
      const extra = Ui.create(DButton, { text: "Extra", dock: Dock.Left, onClick: () => { print("EXTRA") } }, frame)
      extra.SetEnabled(true)
    }

    @Command("derma_mock_layout")
    layout() {
      const window = Ui.find(ShopWindow)
      if (!window) { print("MISSING"); return }
      const cells = [window.add(DButton), window.add(DButton), window.add(DButton)]
      const total = layoutGrid(cells, 311, 120, 40, 10)
      print("LAYOUT", dp(300), dp(3), total, layoutGrid([], 311, 120, 40))
      print("NARROW", layoutGrid(cells, 70, 120, 40, 10))
      layoutColumn(cells, 100, 103, 5, 2, 4)
      const [x, y] = cells[2].GetPos()
      print("COLUMN", x, y)
      layoutGrid(cells, 311, 120, 40, 10)
    }

    @Command("derma_mock_root")
    root() {
      const button = Ui.create(DButton, { text: "Root" })
      print("ROOT", button.IsValid())
    }

    @Command("derma_mock_raw")
    raw() {
      const panel = Ui.createRaw("DFrame", undefined)
      print("RAW", panel.IsValid())
    }
  }
`

test("Derma panels lower @Panel definitions, fields, props and fonts", () => {
  const graph = analyzed(fixtureSource)
  const source = sourceFile(graph.client.files, graph.client.sources, "src/index.ts")
  assert.match(source, /this\.SetTitle\(/)
  assert.match(source, /this\.SetSize\(\s*300, 200\)/)
  assert.match(source, /__weld_panel_type_\d+ = DButton/)
  assert.match(source, /\.DoClick = \(\) => this\.buy\(\)/)
  assert.match(source, /__weld_panel_type_\d+ = DLabel/)
  assert.match(source, /Ui\.__open|Ui:__open/)
  assert.match(graph.client.init, /__weldPanelRegister/)
  assert.match(graph.client.init, /vgui\.Register\(className, t, base\)/)
  assert.match(graph.client.init, /exports\.p0/)
  assert.match(graph.client.init, /exports\.__weldFonts\.get\("Roboto", exports\.__weldPx\(20\), 600\)/)
  assert.match(graph.client.init, /OnScreenSizeChanged/)
  assert.match(graph.client.init, /__weldPanelName/)
  assert.doesNotMatch(graph.server.init, /__weldPanelRegister|__weldFonts|ShopWindow/)
  assert.doesNotMatch(source, /Color\(/)
  assert.doesNotMatch(graph.server.files.get("m0.ts") ?? "", /ShopWindow/)
})

test("Derma controls outside the used set stay out of the client bundle", (t) => {
  const dir = project(fixtureSource)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const out = build(p, { release: true })
  const client = readFileSync(join(out.dir, "lua/weld_dermatest/client.lua"), "utf8")
  assert.doesNotMatch(
    client,
    /paintButton|createTheme|VirtualGrid|DVScrollBar|ButtonSkin|UiState|Tween|styleInput|paintCard|layoutWrap|____exports\.uiScale/,
  )
  for (const used of ["DFrame", "DButton", "DLabel"]) assert.match(client, new RegExp(used))
  for (const unused of [
    "DListView",
    "DComboBox",
    "DHTML",
    "DCheckBox",
    "DNumSlider",
    "DModelPanel",
    "DPropertySheet",
    "DScrollPanel",
    "DTextEntry",
    "DImage",
    "DProgress",
  ]) {
    assert.doesNotMatch(client, new RegExp(unused), unused)
  }
  assert.doesNotMatch(
    client,
    /__TS__(?:ObjectDefineProperty|SetDescriptor|DescriptorGet|DescriptorSet|CloneDescriptor)/,
  )
})

test("Derma diagnostics report literal, panel and cleanup problems", () => {
  const cases: [string, string, RegExp][] = [
    [
      "constructor",
      `import { Client } from "@weld/core"
            import { Panel } from "@weld/ui"
            @Client() @Panel("DFrame") export class A { constructor() { super() } }
        `,
      /E-PANEL-CTOR/,
    ],
    [
      "non-literal base",
      `import { Client } from "@weld/core"
            import { Panel } from "@weld/ui"
            const base = "DFrame"
            @Client() @Panel(base) export class A {}
        `,
      /E-UI-ARG-LITERAL.*literal engine base/,
    ],
    [
      "unknown base",
      `import { Client } from "@weld/core"
            import { Panel } from "@weld/ui"
            @Client() @Panel("Nope") export class A {}
        `,
      /E-UI-ARG-LITERAL.*Unknown @Panel base/,
    ],
    [
      "shared panel",
      `import { Addon } from "@weld/core"
            import { Panel } from "@weld/ui"
            @Addon({ name: "x" }) @Panel("DFrame") export class A {}
        `,
      /E-UI-REALM/,
    ],
    [
      "panel plus addon",
      `import { Addon, Client } from "@weld/core"
            import { Panel } from "@weld/ui"
            @Client() @Addon({ name: "x" }) @Panel("DFrame") export class A {}
        `,
      /E-UI-ARG-LITERAL.*cannot also be @Addon/,
    ],
    [
      "add dynamic props",
      `import { Client } from "@weld/core"
            import { DButton, DFrame, Panel } from "@weld/ui"
            const props = { text: "x" }
            @Client() @Panel("DFrame") export class A extends DFrame {
                init() { this.add(DButton, props) }
            }
        `,
      /E-PANEL-PROPS-DYNAMIC/,
    ],
    [
      "Ui.create dynamic props",
      `import { Client, Addon } from "@weld/core"
            import { DButton, Ui } from "@weld/ui"
            const props = { text: "x" }
            @Client() @Addon({ name: "x" }) export class A { run() { Ui.create(DButton, props) } }
        `,
      /E-PANEL-PROPS-DYNAMIC/,
    ],
    [
      "unknown panel prop",
      `import { Client } from "@weld/core"
            import { DButton, DFrame, Panel } from "@weld/ui"
            @Client() @Panel("DFrame") export class A extends DFrame {
                init() { this.add(DButton, { notAProp: true }) }
            }
        `,
      /E-PANEL-PROPS-DYNAMIC|notAProp/,
    ],
    [
      "non-tuple size",
      `import { Client } from "@weld/core"
            import { DFrame, Panel } from "@weld/ui"
            const size: [number, number] = [300, 0]
            @Client() @Panel("DFrame") export class A extends DFrame {
                init() { this.size = size }
            }
        `,
      /E-UI-ARG-LITERAL/,
    ],
    [
      "non-SDK lowering tag",
      `import { Client } from "@weld/core"
            class A {
                /** @set SetX */
                x = 1
            }
            @Client() export class B { run(a: A) { a.x = 2 } }
        `,
      /SDK alias tag @set is only allowed in Weld SDK declarations/,
    ],
  ]
  for (const [name, source, pattern] of cases) {
    assert.throws(() => analyzed(source), pattern, name)
  }

  const warning = analyzed(`import { Client, Addon } from "@weld/core"
        import { DButton } from "@weld/ui"
        @Client() @Addon({ name: "x" }) export class A {
            run() { vgui.Create("DFrame") }
        }
    `).warnings.filter((w) => w.code === "W-PANEL-UNTRACKED")
  assert.equal(warning.length, 1, JSON.stringify(warning))
  assert.match(warning[0].message, /Root vgui\.Create/)
})

test("UI barrel keeps namespace access and ignores unreachable files", (t) => {
  const dynamicDir = project(`import { Addon, Client, Command } from "@weld/core"
        import * as UI from "@weld/ui"
        @Client() @Addon({ name: "Dyn" }) export class Dyn {
            @Command("dyn_panel") run() { print(UI["DFrame"]) }
        }
    `)
  t.after(() => rmSync(dynamicDir, { recursive: true, force: true }))
  const dynamicProject = resolveProject(dynamicDir, { offline: true })[0]
  const dynamicOut = build(dynamicProject, { release: true })
  const dynamicClient = readFileSync(join(dynamicOut.dir, "lua/weld_dermatest/client.lua"), "utf8")
  assert.match(dynamicClient, /____exports\.DFrame/)
  assert.doesNotMatch(dynamicClient, /____exports\.DListView/)

  const staleDir = project(
    `import { Addon, Client, Command } from "@weld/core"
        import { DFrame, Ui } from "@weld/ui"
        @Client() @Addon({ name: "Used" }) export class Used {
            @Command("used_panel") run() { Ui.create(DFrame) }
        }
    `,
    {
      "stale.ts": `import { DListView } from "@weld/ui"
        export const stale = DListView
    `,
    },
  )
  t.after(() => rmSync(staleDir, { recursive: true, force: true }))
  const staleProject = resolveProject(staleDir, { offline: true })[0]
  const staleOut = build(staleProject, { release: true })
  const staleClient = readFileSync(join(staleOut.dir, "lua/weld_dermatest/client.lua"), "utf8")
  assert.match(staleClient, /____exports\.DFrame/)
  assert.doesNotMatch(staleClient, /____exports\.DListView/)
})

test("Derma panels create, track, replace and clean up in the mock engine", (t) => {
  const dir = project(fixtureSource)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  runMock(dir, "panels")
})

test("job browser recycles panels across 1,500 results, search, resize and selection", (t) => {
  const source = (name: string) =>
    readFileSync(new URL("../examples/derma-panel/src/" + name, import.meta.url), "utf8")
  const dir = project(source("index.ts"), {
    "gallery.client.ts": source("gallery.client.ts"),
    "jobs.client.ts": source("jobs.client.ts"),
    "scoreboard.client.ts": source("scoreboard.client.ts"),
    "products.client.ts": source("products.client.ts"),
    "search.client.ts": source("search.client.ts"),
  })
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  runMock(dir, "jobs")
})

test("scoreboard recycles 128 rows, preserves scroll on live changes and releases its panels", (t) => {
  const source = readFileSync(
    new URL("../examples/derma-panel/src/scoreboard.client.ts", import.meta.url),
    "utf8",
  )
  const dir = project('import "./scoreboard.client"', { "scoreboard.client.ts": source })
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  runMock(dir, "scoreboard")
})

test("product catalog virtualizes 1,500 items with native input, user scale and keyboard selection", (t) => {
  const source = (name: string) =>
    readFileSync(new URL("../examples/derma-panel/src/" + name, import.meta.url), "utf8")
  const dir = project('import "./products.client"', {
    "products.client.ts": source("products.client.ts"),
    "search.client.ts": source("search.client.ts"),
  })
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  runMock(dir, "products")
})

test("inventory and F4 synchronize jobs, payroll and purchases, reject stale writes and recover after timeout", (t) => {
  const source = (name: string) =>
    readFileSync(new URL("../examples/inventory/src/" + name, import.meta.url), "utf8")
  const dir = project(source("index.ts"), {
    "protocol.ts": source("protocol.ts"),
    "storage.server.ts": source("storage.server.ts"),
    "bag.client.ts": source("bag.client.ts"),
    "schema.ts": source("schema.ts"),
  })
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  runMock(dir, "inventory")
})

function runMock(dir: string, mode: "inventory" | "jobs" | "panels" | "scoreboard" | "products") {
  const p = resolveProject(dir, { offline: true })[0]
  build(p, { release: true })
  const interpreters = process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]
  let ran = 0
  for (const lua of interpreters) {
    const result = spawnSync(lua, ["tests/derma.lua", dir, mode], { encoding: "utf8" })
    if (result.error) {
      if ((result.error as NodeJS.ErrnoException).code === "ENOENT") continue
      throw result.error
    }
    assert.equal(result.status, 0, `${lua}: ${result.stderr}\n${result.stdout}`)
    assert.match(result.stdout, /DERMA_LUA_OK/)
    ran++
  }
  assert.ok(ran, "Install lua5.1 or luajit, or set WELD_LUA, to run the Derma probe")
}
