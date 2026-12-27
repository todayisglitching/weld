import type { DScrollPanel as CoreDScrollPanel, Panel as CorePanel } from "../core/index"
import { DPanel } from "./dpanel"

/** @client */
export class DScrollPanel extends DPanel {
  static __weldPanelName = "DScrollPanel"
  /** @set SetPadding */ padding!: number
  /** @set SetCanvas */ canvas!: CorePanel
}
export interface DScrollPanel extends CoreDScrollPanel {}
