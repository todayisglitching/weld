import type { DButton as CoreDButton, IMaterial } from "../core/index"
import { DLabel } from "./dlabel"
import type { Callback } from "./types"

/** @client */
export class DButton extends DLabel {
  static __weldPanelName = "DButton"
  /** @callback DoClick */ onClick!: Callback<() => void>
  /** @set SetImage */ image!: string
  /** @set SetMaterial */ material!: IMaterial
  /** @set SetIcon */ icon!: string
}
export interface DButton extends CoreDButton {}
