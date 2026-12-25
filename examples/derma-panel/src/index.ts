import { Addon, Client, Command, Logger, type DFrame, type DPanel } from "@forge/core"

@Client()
@Addon({ name: "derma example" })
export class DermaExample {
  // Custom panel derived from DPanel. Registered at start, not at module top
  // level, because top-level code is shared and vgui is client-only.
  onStart() {
    vgui.Register("forge_example_badge", {
      Init(this: DPanel) { this.SetSize(120, 24) },
      Paint(this: DPanel, width: number, height: number) {
        surface.SetDrawColor(40, 120, 200, 255)
        surface.DrawRect(0, 0, width, height)
      },
    }, "DPanel")
  }

  @Command("forge_example_panel")
  open() {
    const frame = vgui.Create("DFrame")
    frame.SetTitle("Forge example")
    frame.SetSize(320, 160)
    frame.Center()
    frame.MakePopup()

    const label = vgui.Create("DLabel", frame)
    label.SetText("Hello from Forge")
    label.Dock(TOP)

    const badge = vgui.Create<DPanel>("forge_example_badge", frame)
    if (badge !== undefined) badge.Dock(TOP)

    const button = vgui.Create("DButton", frame)
    button.SetText("Close")
    button.Dock(BOTTOM)
    button.DoClick = () => {
      Logger.info("panel closed")
      frame.Remove()
    }
  }
}
