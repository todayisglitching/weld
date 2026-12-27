import type { DComboBox as CoreDComboBox, Panel as CorePanel } from "../core/index"
import { DButton } from "./dbutton"
import type { Callback } from "./types"

/** @client */
export class DComboBox extends DButton {
  static __weldPanelName = "DComboBox"
  /** @set SetValue */ value!: string
  /** @set SetSortItems */ sortItems!: boolean
  /** @callback OnSelect */ onSelect!: Callback<(index: number, value: string, data: unknown) => void>
  /** @callback OnMenuOpened */ onMenuOpened!: Callback<(menu: CorePanel) => void>
}
export interface DComboBox extends CoreDComboBox {}
