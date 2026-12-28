import type { DButton, GameColor } from "../core/index"
import { dp } from "./layout"

/** @client */
export interface Theme {
  background: GameColor
  card: GameColor
  hover: GameColor
  pressed: GameColor
  accent: GameColor
  text: GameColor
  muted: GameColor
  radius: number
}

/** Create once per theme, outside paint. Radius uses reference pixels.
 * @client
 */
export function createTheme(overrides: Partial<Theme> = {}): Theme {
  return {
    background: overrides.background ?? Color(16, 18, 22),
    card: overrides.card ?? Color(33, 37, 45),
    hover: overrides.hover ?? Color(52, 59, 70),
    pressed: overrides.pressed ?? Color(43, 74, 160),
    accent: overrides.accent ?? Color(54, 91, 190),
    text: overrides.text ?? Color(241, 244, 248),
    muted: overrides.muted ?? Color(155, 166, 181),
    radius: overrides.radius ?? 8,
  }
}

/** Draw inside a DButton paint override with empty native text.
 * @client
 */
export function paintButton(
  button: DButton,
  w: number,
  h: number,
  label: string,
  font: string,
  theme: Theme,
  selected = false,
): void {
  const enabled = button.__weld_IsEnabled()
  const color = !enabled
    ? theme.card
    : button.__weld_IsDown()
      ? theme.pressed
      : selected
        ? theme.accent
        : button.__weld_IsHovered()
          ? theme.hover
          : theme.card
  draw.RoundedBox(dp(theme.radius), 0, 0, w, h, color)
  draw.SimpleText(label, font, w / 2, h / 2, enabled ? theme.text : theme.muted, 1, 1)
}
