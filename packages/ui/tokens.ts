import { Fonts } from "../drawing/index"
import { dp } from "./layout"
import { uiScale } from "./scale"

/** Shared desktop and compact type ramp. Resolve on resize, never per frame.
 * @client */
export function typography(scale = 1, family = "Roboto") {
  const factor = uiScale(scale)
  const face = (size: number, weight: number) =>
    Fonts.get(family, Math.max(10, Math.min(128, Math.round(dp(size, factor) / 2) * 2)), weight)
  return { title: face(24, 700), body: face(18, 500), caption: face(15, 500) }
}

/** Width in physical pixels, relative to the UI reference scale. @client */
export function breakpoint(width: number, scale = 1) {
  const factor = uiScale(scale)
  if (width < dp(560, factor)) return "compact"
  if (width < dp(960, factor)) return "regular"
  return "wide"
}

/** Status colors are separate so legacy custom themes remain compatible. @client */
export function statusColors() {
  return {
    success: Color(102, 225, 190),
    warning: Color(255, 201, 108),
    danger: Color(246, 122, 122),
    info: Color(107, 181, 255),
  }
}
