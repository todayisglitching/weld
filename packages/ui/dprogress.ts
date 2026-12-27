import type { DProgress as CoreDProgress } from "../core/index"
import { PanelBase } from "./panel-base"

/** @client */
export class DProgress extends PanelBase {
  static __weldPanelName = "DProgress"
  /** @set SetFraction */ fraction!: number
}
export interface DProgress extends CoreDProgress {}
