import { Addon, Client, Command, Logger, type Angle, type Vector } from "@weld/core"
import { Align, Font, FontId, rgb, rgba } from "@weld/drawing"
import {
  DButton,
  DFrame,
  DLabel,
  DListView,
  DProgress,
  DTextEntry,
  Dock,
  Panel,
  surfaceHit,
  Surface3D,
  Ui,
  createTheme,
  styleButton,
} from "@weld/ui"
import "./gallery.client"
import "./jobs.client"
import "./scoreboard.client"
import "./products.client"

const SIGN_POS = Vector(0, 0, 180)
// cam.Start3D2D uses the angle's forward as 2D +X and its up vector as the
// plane normal; this vertical sign faces -X and hangs down from SIGN_POS.
const SIGN_ANG = Angle(0, -90, 90)

@Client()
@Panel("DFrame")
export class ExampleWindow extends DFrame {
  private items = ["Hello from Weld", "Panels are tracked and cleaned up"]
  private progress!: DProgress
  private step = 0

  init() {
    this.title = "Weld example"
    this.size = [360, 260]
    this.center()
    this.MakePopup()
    this.add(DLabel, { text: "Hello from Weld", dock: Dock.Top, textColor: Color(240, 246, 254) })
    const list = this.add(DListView, { dock: Dock.Fill })
    for (const item of this.items) list.AddLine(item)
    this.progress = this.add(DProgress, { dock: Dock.Bottom, fraction: 0.25 })
    const theme = createTheme()
    const advance = this.add(DButton, { text: "Advance", dock: Dock.Bottom, onClick: () => this.advance() })
    const close = this.add(DButton, { text: "Close", dock: Dock.Bottom, onClick: () => this.close() })
    styleButton(advance, theme)
    styleButton(close, theme)
  }

  paint(w: number, h: number) {
    super.paint(w, h)
    surface.SetDrawColor(10, 20, 30, 255)
    surface.DrawRect(0, 0, w, h)
  }

  private advance() {
    this.step = (this.step + 1) % 4
    this.progress.SetFraction((this.step + 1) / 4)
  }

  private close() {
    Logger.info("panel closed")
    this.Remove()
  }
}

@Client()
@Addon({ name: "derma example" })
export class DermaExample {
  // Bind to a local key. No inventory or server action is triggered.
  @Command("weld_sign_use")
  sign() {
    if (gui.IsGameUIVisible()) return
    const eye = EyePos()
    const dir = EyeAngles().Forward()
    const hit = surfaceHit(
      { origin: SIGN_POS, angles: SIGN_ANG, width: 48, pixels: [400, 200], reach: 96 },
      eye,
      dir,
    )
    if (!hit) return
    const point = Vector(
      eye.x + dir.x * hit.distance,
      eye.y + dir.y * hit.distance,
      eye.z + dir.z * hit.distance,
    )
    if (util.TraceLine({ start: eye, endpos: point, filter: LocalPlayer() }).Fraction < 1) return
    RunConsoleCommand("weld_ui")
  }

  @Command("weld_example_panel")
  open() {
    const frame = Ui.open(ExampleWindow)
    const entry = Ui.create(DTextEntry, { dock: Dock.Bottom, placeholderText: "Type a note" }, frame)
    entry.SetValue("Hello")
    entry.SetEditable(true)
  }
}

@Client()
@Surface3D({ pixels: [400, 200], width: 48, maxDistance: 600, face: "world", ignoreZ: true })
export class ExampleSign {
  @Font("Roboto", 48, 800) title!: FontId
  private background = rgba("#0e1420eb")
  private foreground = rgb(240, 246, 254)

  origin(): Vector | undefined {
    return SIGN_POS
  }
  angles(): Angle {
    return SIGN_ANG
  }

  paint(ui: Ui) {
    ui.box(0, 0, 400, 200, this.background, 12)
    ui.text("WELD UI", 200, 20, this.foreground, this.title, Align.Center)
    ui.text("weld_sign_use", 200, 105, this.foreground, this.title, Align.Center)
  }
}
