import type { DPropertySheet as CoreDPropertySheet } from "../core/index"
import { PanelBase } from "./panel-base"

/** @client */
export class DPropertySheet extends PanelBase {
  static __weldPanelName = "DPropertySheet"
  /** @set SetPadding */ padding!: number
}
export interface DPropertySheet extends CoreDPropertySheet {}
