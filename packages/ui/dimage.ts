import type { DImage as CoreDImage, GameColor, IMaterial } from "../core/index"
import { PanelBase } from "./panel-base"

/** @client */
export class DImage extends PanelBase {
  static __weldPanelName = "DImage"
  /** @set SetImage */ image!: string
  /** @set SetMaterial */ material!: IMaterial
  /** @set SetImageColor */ imageColor!: GameColor
  /** @set SetKeepAspect */ keepAspect!: boolean
}
export interface DImage extends CoreDImage {}
