import type { Panel, PanelDefinition } from "../core/index"
import { createPanel } from "./runtime"
import { DFrame } from "./dframe"
import { DButton } from "./dbutton"
import { dp } from "./layout"
import { styleButton } from "./button-skin"
import { createTheme, type Theme } from "./theme"

/** @client */
export interface ConfirmOptions {
  title: string
  message: string
  accept: string
  cancel: string
  font?: string
  theme?: Theme
  onAccept: (this: void) => void
}

/** One-shot child dialog. Cancel and native close never invoke onAccept.
 * @client
 */
export function confirmDialog(owner: Panel, options: ConfirmOptions): DFrame {
  const theme = options.theme ?? createTheme()
  const font = options.font ?? "DermaDefaultBold"
  const frame = createPanel(DFrame, undefined, owner)
  frame.SetSize(dp(480), dp(186))
  frame.SetTitle("")
  frame.SetDraggable(false)
  frame.SetDeleteOnClose(true)
  frame.Center()
  const panel = frame as DFrame & PanelDefinition<DFrame>
  panel.Paint = function (this: DFrame, w: number, h: number) {
    draw.RoundedBox(dp(12), 0, 0, w, h, theme.background)
    draw.SimpleText(options.title, font, dp(24), dp(26), theme.text)
    draw.SimpleText(options.message, font, dp(24), dp(66), theme.muted)
  }
  let resolved = false
  function finish(ok: boolean) {
    if (resolved || !frame.IsValid()) return
    resolved = true
    frame.Remove()
    if (ok && owner.IsValid()) options.onAccept()
  }
  function action(label: string, left: number, accept: boolean) {
    const button = createPanel(DButton, undefined, frame)
    button.SetText(label)
    button.SetSize(dp(208), dp(42))
    button.SetPos(dp(left), dp(120))
    button.DoClick = () => finish(accept)
    styleButton(button, theme, font)
    button.SetTabPosition(accept ? 2 : 1)
    return button
  }
  const cancel = action(options.cancel, 24, false)
  action(options.accept, 248, true)
  frame.MakePopup()
  frame.DoModal()
  cancel.RequestFocus()
  return frame
}
