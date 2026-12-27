import type { DHTML as CoreDHTML } from "../core/index"
import { PanelBase } from "./panel-base"

/** @client */
export class DHTML extends PanelBase {
  static __weldPanelName = "DHTML"
}
export interface DHTML extends CoreDHTML {}
