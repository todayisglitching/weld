import { Addon, Client, Command, Hook, Timers } from "@weld/core"
import { DButton, DFrame, DTextEntry, Panel, Ui, layoutRow, styleButton, createTheme } from "@weld/ui"
import { Echo } from "./protocol"

@Client()
@Panel("DFrame")
export class ProbeFrame extends DFrame {
  private entry!: DTextEntry
  private button!: DButton
  init() {
    this.title = "Weld independent client smoke"
    this.entry = this.add(DTextEntry, { value: "hello" })
    this.button = this.add(DButton, { text: "Probe", onClick: () => print("WELD_REAL_DERMA_CLICK_OK") })
    styleButton(this.button, createTheme())
    this.SetSize(420, 130)
    this.center()
    this.MakePopup()
    this.entry.RequestFocus()
  }
  layout(w: number, h: number) {
    super.layout(w, h)
    if (this.entry !== undefined && this.button !== undefined)
      layoutRow([this.entry, this.button], w - 20, 34, 8, 10, 42)
  }
  verify() {
    if (
      !this.IsValid() ||
      !this.entry.IsValid() ||
      !this.button.IsValid() ||
      this.entry.GetText() !== "hello"
    )
      throw Error("Invalid native Derma")
    this.button.DoClick()
    print("WELD_REAL_DERMA_OK", ScrW(), ScrH())
    this.Remove()
  }
}

@Client()
@Addon({ name: "Weld live client" })
export class ClientProbe {
  private timerActive = false
  @Hook("InitPostEntity") connected() {
    if (this.timerActive === true) return
    this.timerActive = true
    Timers.create("client-smoke", 3, 1, () => this.run())
  }
  @Command("weld_real_client_check")
  run() {
    print("WELD_REAL_CLIENT_CONNECTED")
    LocalPlayer().ConCommand("weld_native_check")
    LocalPlayer().ConCommand("weld_managed_check")
    const frame = Ui.create(ProbeFrame)
    frame.verify()
    Echo.call(
      {
        nonce: 123456,
        items: [
          { n: 20, text: "first" },
          { n: 22, text: "second" },
        ],
      },
      (reply) => {
        if (
          reply.ok === true &&
          reply.value.nonce === 123456 &&
          reply.value.count === 2 &&
          reply.value.sum === 42 &&
          reply.value.text === "second"
        )
          print("WELD_REAL_CLIENT_RPC_OK")
        else ErrorNoHalt("WELD_REAL_CLIENT_RPC_FAIL\n")
      },
    )
  }
}
