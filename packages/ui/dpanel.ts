import type { DPanel as CoreDPanel } from "../core/index"
import { PanelBase } from "./panel-base"

/** @client */
export class DPanel extends PanelBase {
  static __weldPanelName = "DPanel"
}
export interface DPanel extends CoreDPanel {}
