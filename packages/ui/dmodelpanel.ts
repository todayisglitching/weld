import type { DModelPanel as CoreDModelPanel } from "../core/index"
import { PanelBase } from "./panel-base"

/** @client */
export class DModelPanel extends PanelBase {
  static __weldPanelName = "DModelPanel"
}
export interface DModelPanel extends CoreDModelPanel {}
