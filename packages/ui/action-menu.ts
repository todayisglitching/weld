import type { Panel, PanelDefinition } from "../core/index"
import { createPanel } from "./runtime"
import { DFrame } from "./dframe"
import { DButton } from "./dbutton"
import { dp } from "./layout"
import { styleButton } from "./button-skin"
import { createTheme, type Theme } from "./theme"

/** @client */
export interface MenuAction {
  label: string
  disabled?: boolean
  run: (this: void) => void
}

/** A short modal list of actions owned by the invoking panel. @client */
export function actionMenu(
  owner: Panel,
  title: string,
  actions: readonly MenuAction[],
  font = "DermaDefaultBold",
  theme: Theme = createTheme(),
): DFrame {
  const menu = createPanel(DFrame, undefined, owner)
  menu.SetTitle("")
  menu.SetSize(dp(360), dp(80 + 48 * actions.length))
  menu.SetDraggable(false)
  menu.SetDeleteOnClose(true)
  menu.Center()
  const panel = menu as DFrame & PanelDefinition<DFrame>
  panel.Paint = function (this: DFrame, w: number, h: number) {
    draw.RoundedBox(dp(12), 0, 0, w, h, theme.background)
    draw.SimpleText(title, font, dp(18), dp(22), theme.text)
  }
  let resolved = false
  let y = 60
  for (const action of actions) {
    const button = createPanel(DButton, undefined, menu)
    button.SetText(action.label)
    button.SetSize(dp(324), dp(40))
    button.SetPos(dp(18), dp(y))
    y += 48
    button.SetEnabled(!action.disabled)
    styleButton(button, theme, font)
    button.DoClick = () => {
      if (resolved || action.disabled || !menu.IsValid() || !owner.IsValid()) return
      resolved = true
      menu.Remove()
      action.run()
    }
  }
  menu.MakePopup()
  menu.DoModal()
  return menu
}
