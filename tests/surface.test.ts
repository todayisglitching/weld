import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { analyze } from "../packages/compiler/graph.ts"
import { build } from "../packages/compiler/index.ts"
import { resolveProject } from "../packages/package-manager/index.ts"

function project(source: string) {
  const dir = mkdtempSync(join(tmpdir(), "weld surface "))
  mkdirSync(join(dir, "src"), { recursive: true })
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]
name = "surfacetest"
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

function analyzed(source: string, release = false) {
  const dir = project(source)
  try {
    return analyze(resolveProject(dir, { offline: true })[0], { release })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const fixtureSource = `
  import { Addon, Client, Command, type Angle, type Player, type Vector } from "@weld/core"
  import { Align, Anchor, Font, FontId, HudPaint, rgb, rgba, type Ui } from "@weld/drawing"
  import { Surface3D } from "@weld/ui"

  const NEAR = Vector(0, 0, 50)
  const FAR = Vector(0, 0, 500)
  let failPaint = false

  @Client()
  @Surface3D({ pixels: [400, 200], width: 40, maxDistance: 100, face: "world", ignoreZ: true })
  export class GoodSign {
    @Font("Roboto", 40, 800) title!: FontId
    private background = rgba("#0e1420eb")
    private white = rgb(240, 246, 254)
    origin(): Vector | undefined { return NEAR }
    angles(): Angle { return Angle(0, 180, 0) }
    paint(ui: Ui) {
      print("PAINT", ui.width, ui.height)
      ui.at(Anchor.TopLeft, 5, 5)
      ui.box(0, 0, 10, 10, this.background)
      ui.text("SHOP", 0, 0, this.white, this.title, Align.Left)
    }
  }

  @Client()
  @Surface3D({ pixels: [100, 50], width: 5, maxDistance: 100, face: "world", ignoreZ: true })
  export class BrokenSign {
    origin(): Vector | undefined { return NEAR }
    angles(): Angle { return Angle(0, 0, 0) }
    paint(_ui: Ui) {
      if (failPaint) throw new Error("surface paint failed")
    }
  }

  @Client()
  @Surface3D({ pixels: [200, 100], width: 20, maxDistance: 100, face: "world" })
  export class FarSign {
    origin(): Vector | undefined { return FAR }
    angles(): Angle { return Angle(0, 0, 0) }
    paint(_ui: Ui) {}
  }

  @Client()
  @Surface3D({ pixels: [200, 100], width: 20, maxDistance: 100, face: "world" })
  export class HiddenSign {
    origin(): Vector | undefined { return undefined }
    angles(): Angle { return Angle(0, 0, 0) }
    paint(_ui: Ui) {}
  }

  @Client()
  @Surface3D({ pixels: [240, 120], width: 24, maxDistance: 100, face: "player", translucent: false })
  export class BillboardSign {
    origin(): Vector | undefined { return NEAR }
    paint(ui: Ui) { print("BILLBOARD", ui.width, ui.height) }
  }

  @Client()
  @Addon({ name: "Surface Probe" })
  export class SurfaceProbe {
    @Command("surface_fail")
    fail() { failPaint = true }
    @Command("surface_clear")
    clear() { failPaint = false }
    @HudPaint()
    hud(_me: Player, ui: Ui) { print("HUD", ui.width, ui.height) }
  }
`

test("Surface3D lowers hooks, culling, orientation, fonts and dev/release safety", () => {
  const dev = analyzed(fixtureSource)
  const release = analyzed(fixtureSource, true)
  assert.match(dev.client.init, /PostDrawTranslucentRenderables/)
  assert.match(dev.client.init, /PostDrawOpaqueRenderables/)
  assert.match(dev.client.init, /__weldSurfaceInstance/)
  assert.match(dev.client.init, /pos:DistToSqr\(eye\) > 10000/)
  assert.match(dev.client.init, /cam\.Start3D2D\(pos, ang, 0\.1\)/)
  assert.match(dev.client.init, /cam\.Start3D2D\(pos, ang, 0\.05\)/)
  assert.match(dev.client.init, /cam\.IgnoreZ\(true\)/)
  assert.match(dev.client.init, /cam\.IgnoreZ\(false\)/)
  assert.match(dev.client.init, /exports\.__weldBeginSurfaceUi\(400, 200\)/)
  assert.match(dev.client.init, /exports\.__weldEndSurfaceUi\(\)/)
  assert.match(dev.client.init, /exports\.__weldFonts\.get\("Roboto", exports\.__weldPx\(40\), 800\)/)
  assert.match(dev.client.init, /OnScreenSizeChanged/)
  assert.match(dev.client.init, /local ok, err = pcall\(s0\.paint, s0, exports\.__weldUi\)/)
  assert.match(dev.client.init, /if not ok then error\(err, 0\) end/)
  assert.equal(release.client.init, dev.client.init)
  assert.doesNotMatch(release.client.init, /pcall\(function\(\) s0:paint/)
  assert.doesNotMatch(dev.server.init, /__weldSurfaceInstance|PostDrawTranslucentRenderables|__weldUi/)
  const sourcePaths = Object.values(dev.client.sources).map((file) => file.replaceAll("\\", "/"))
  assert.equal(
    sourcePaths.some((file) => file.endsWith("packages/ui/index.ts")),
    false,
  )
  assert.equal(
    sourcePaths.some((file) => file.endsWith("packages/drawing/index.ts")),
    true,
  )

  const cases: [string, string, RegExp][] = [
    [
      "non-literal options",
      `import { Client } from "@weld/core"
            import { Surface3D } from "@weld/ui"
            const options = { pixels: [10, 10], width: 1 }
            @Client() @Surface3D(options) export class A {
                origin() { return Vector(0, 0, 0) } angles() { return Angle() } paint() {}
            }
        `,
      /E-UI-ARG-LITERAL.*inline options object/,
    ],
    [
      "bad pixels",
      `import { Client } from "@weld/core"
            import { Surface3D } from "@weld/ui"
            @Client() @Surface3D({ pixels: [10], width: 1 }) export class A {
                origin() { return Vector(0, 0, 0) } angles() { return Angle() } paint() {}
            }
        `,
      /E-UI-ARG-LITERAL.*pixels/,
    ],
    [
      "bad face",
      `import { Client } from "@weld/core"
            import { Surface3D } from "@weld/ui"
            @Client() @Surface3D({ pixels: [10, 10], width: 1, face: "nope" }) export class A {
                origin() { return Vector(0, 0, 0) } angles() { return Angle() } paint() {}
            }
        `,
      /E-UI-ARG-LITERAL.*face/,
    ],
    [
      "missing angles",
      `import { Client } from "@weld/core"
            import { Surface3D } from "@weld/ui"
            @Client() @Surface3D({ pixels: [10, 10], width: 1 }) export class A {
                origin() { return Vector(0, 0, 0) } paint() {}
            }
        `,
      /E-UI-ARG-LITERAL.*require origin/,
    ],
    [
      "non-client surface",
      `import { Surface3D } from "@weld/ui"
            @Surface3D({ pixels: [10, 10], width: 1 }) export class A {
                origin() { return Vector(0, 0, 0) } angles() { return Angle() } paint() {}
            }
        `,
      /E-UI-REALM/,
    ],
    [
      "surface plus addon",
      `import { Addon, Client } from "@weld/core"
            import { Surface3D } from "@weld/ui"
            @Client() @Addon({ name: "x" }) @Surface3D({ pixels: [10, 10], width: 1 }) export class A {
                origin() { return Vector(0, 0, 0) } angles() { return Angle() } paint() {}
            }
        `,
      /E-UI-ARG-LITERAL.*cannot also be @Addon/,
    ],
  ]
  for (const [name, source, pattern] of cases) assert.throws(() => analyzed(source), pattern, name)
})

for (const release of [false, true])
  test(`Surface3D restores Ui and camera on errors (release=${release})`, (t) => {
    const dir = project(fixtureSource)
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const p = resolveProject(dir, { offline: true })[0]
    build(p, { release })
    const interpreters = process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]
    let ran = 0
    for (const lua of interpreters) {
      const result = spawnSync(lua, ["tests/surface.lua", dir], { encoding: "utf8" })
      if (result.error) {
        if ((result.error as NodeJS.ErrnoException).code === "ENOENT") continue
        throw result.error
      }
      assert.equal(result.status, 0, `${lua}: ${result.stderr}\n${result.stdout}`)
      assert.match(result.stdout, /SURFACE_LUA_OK/)
      ran++
    }
    assert.ok(ran, "Install lua5.1 or luajit, or set WELD_LUA, to run the Surface3D probe")
  })
