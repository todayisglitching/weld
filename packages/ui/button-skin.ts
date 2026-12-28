import type { DButton, PanelDefinition } from "../core/index"
import { dp } from "./layout"
import type { Theme } from "./theme"
import { Tween } from "./tween"

/** One skin per physical button. Reuses one color across paint calls.
 * @client
 */
export class ButtonSkin {
  private hover = new Tween()
  private fill = Color(0, 0, 0, 255)

  constructor(
    private theme: Theme,
    private seconds = 0.12,
  ) {}

  /** Discard hover progress before reusing a panel for another item. */
  reset() {
    this.hover.snap(0)
  }

  paint(button: DButton, w: number, h: number, label: string, font: string, selected = false) {
    const theme = this.theme
    const enabled = button.__weld_IsEnabled()
    const pressed = enabled && button.__weld_IsDown()
    let color = theme.card
    if (!enabled || pressed || selected) {
      this.reset()
      if (pressed) color = theme.pressed
      else if (enabled) color = theme.accent
    } else {
      const now = SysTime()
      this.hover.to(button.__weld_IsHovered() || button.__weld_HasFocus() ? 1 : 0, this.seconds, now)
      const t = this.hover.value(now)
      if (t === 1) color = theme.hover
      else if (t > 0) {
        const a = theme.card,
          b = theme.hover
        color = this.fill
        color.r = Math.round(a.r + (b.r - a.r) * t)
        color.g = Math.round(a.g + (b.g - a.g) * t)
        color.b = Math.round(a.b + (b.b - a.b) * t)
        color.a = Math.round(a.a + (b.a - a.a) * t)
      }
    }
    draw.RoundedBox(dp(theme.radius), 0, 0, w, h, color)
    draw.SimpleText(label, font, w / 2, h / 2, enabled ? theme.text : theme.muted, 1, 1)
  }
}

/** Style an existing native DButton while retaining its DoClick and input.
 * The label is captured once. Use ButtonSkin.paint for changing labels.
 * @client
 */
export function styleButton(
  button: DButton,
  theme: Theme,
  font: string | (() => string) = "DermaDefaultBold",
  seconds = 0.12,
) {
  const skin = new ButtonSkin(theme, seconds)
  const label = button.__weld_GetText()
  button.SetText("")
  const panel = button as DButton & PanelDefinition<DButton>
  panel.Paint = function (this: DButton, w: number, h: number) {
    skin.paint(this, w, h, label, typeof font === "string" ? font : font())
  }
  return button
}
