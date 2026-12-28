import type { DButton } from "../core/index"
import { dp } from "./layout"
import type { Theme } from "./theme"

/** Reusable card background for a native button. Does not paint text, so
 * custom layouts retain their own content and input. @client */
export function paintCard(
  button: DButton,
  w: number,
  h: number,
  theme: Theme,
  selected = false,
  radius = theme.radius,
): void {
  const enabled = button.__weld_IsEnabled()
  const fill = !enabled
    ? theme.card
    : button.__weld_IsDown()
      ? theme.pressed
      : selected
        ? theme.accent
        : button.__weld_IsHovered() || button.__weld_HasFocus()
          ? theme.hover
          : theme.card
  draw.RoundedBox(dp(radius), 0, 0, w, h, fill)
}
