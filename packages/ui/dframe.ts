import type { DFrame as CoreDFrame } from "../core/index"
import { PanelBase } from "./panel-base"

/** @client */
export class DFrame extends PanelBase {
  static __weldPanelName = "DFrame"
  /** @set SetTitle */ title!: string
  /** @set SetDraggable */ draggable!: boolean
  /** @set SetSizable */ sizable!: boolean
  /** @set SetDeleteOnClose */ deleteOnClose!: boolean
  /** @set SetScreenLock */ screenLock!: boolean
  /** @set SetMinWidth */ minWidth!: number
  /** @set SetMinHeight */ minHeight!: number
  /** @set SetBackgroundBlur */ backgroundBlur!: boolean
  /** @set SetPaintShadow */ paintShadow!: boolean
  /** @set SetIcon */ icon!: string
  center(): void {
    this.Center()
  }
}
export interface DFrame extends CoreDFrame {}
