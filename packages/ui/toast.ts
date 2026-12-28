import { dp } from "./layout"
import type { Theme } from "./theme"

/** Single, replaceable panel notification. Draw from paintOver, with no hooks or timers.
 * @client
 */
export class Toast {
  private message = ""
  private font = ""
  private start = 0
  private duration = 0
  private width = 0
  private height = 0
  private fill = Color(0, 0, 0)
  private ink = Color(0, 0, 0)

  constructor(private theme: Theme) {}

  show(message: string, seconds = 1.8) {
    this.message = message
    this.font = ""
    this.start = SysTime()
    this.duration = Math.max(0, seconds)
  }

  dismiss() {
    this.message = ""
  }

  paint(centerX: number, centerY: number, font: string) {
    if (this.message === "") return
    const elapsed = SysTime() - this.start
    if (elapsed >= this.duration) {
      this.dismiss()
      return
    }
    if (this.font !== font) {
      surface.SetFont(font)
      const [width, height] = surface.GetTextSize(this.message)
      this.width = width
      this.height = height
      this.font = font
    }
    const alpha = Math.max(0, Math.min(1, elapsed / 0.1, (this.duration - elapsed) / 0.2))
    const { accent, text } = this.theme
    this.fill.r = accent.r
    this.fill.g = accent.g
    this.fill.b = accent.b
    this.fill.a = Math.round(accent.a * alpha)
    this.ink.r = text.r
    this.ink.g = text.g
    this.ink.b = text.b
    this.ink.a = Math.round(text.a * alpha)
    const w = this.width + dp(32),
      h = this.height + dp(20)
    const y = centerY + dp(8) * (1 - alpha)
    draw.RoundedBox(dp(this.theme.radius), centerX - w / 2, y - h / 2, w, h, this.fill)
    draw.SimpleText(this.message, font, centerX, y, this.ink, 1, 1)
  }
}
