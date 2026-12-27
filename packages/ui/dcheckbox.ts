import type { DCheckBox as CoreDCheckBox } from "../core/index"
import { DButton } from "./dbutton"
import type { Callback } from "./types"

/** @client */
export class DCheckBox extends DButton {
  static __weldPanelName = "DCheckBox"
  /** @set SetChecked */ checked!: boolean
  /** @callback OnChange */ onChange!: Callback<(value: boolean) => void>
}
export interface DCheckBox extends CoreDCheckBox {}
