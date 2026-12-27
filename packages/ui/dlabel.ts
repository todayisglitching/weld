import type { DLabel as CoreDLabel } from "../core/index"
import { PanelBase } from "./panel-base"

/** @client */
export class DLabel extends PanelBase {
  static __weldPanelName = "DLabel"
}
export interface DLabel extends CoreDLabel {}
