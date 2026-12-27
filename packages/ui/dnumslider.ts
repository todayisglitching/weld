import type { DNumSlider as CoreDNumSlider } from "../core/index"
import { PanelBase } from "./panel-base"
import type { Callback } from "./types"

/** @client */
export class DNumSlider extends PanelBase {
  static __weldPanelName = "DNumSlider"
  /** @set SetValue */ value!: number
  /** @set SetMin */ min!: number
  /** @set SetMax */ max!: number
  /** @set SetDecimals */ decimals!: number
  /** @set SetDefaultValue */ defaultValue!: number
  /** @callback OnValueChanged */ onValueChanged!: Callback<(value: number) => void>
}
export interface DNumSlider extends CoreDNumSlider {}
