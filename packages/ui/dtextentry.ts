import type { DTextEntry as CoreDTextEntry } from "../core/index"
import { PanelBase } from "./panel-base"
import type { Callback } from "./types"

/** @client */
export class DTextEntry extends PanelBase {
  static __weldPanelName = "DTextEntry"
  /** @set SetValue */ value!: string
  /** @set SetNumeric */ numeric!: boolean
  /** @set SetPlaceholderText */ placeholderText!: string
  /** @set SetEditable */ editable!: boolean
  /** @callback OnChange */ onChange!: Callback<() => void>
  /** @callback OnEnter */ onEnter!: Callback<(value: string) => void>
  /** @callback OnValueChange */ onValueChange!: Callback<(value: string) => void>
  /** @callback OnGetFocus */ onGetFocus!: Callback<() => void>
  /** @callback OnLoseFocus */ onLoseFocus!: Callback<() => void>
}
export interface DTextEntry extends CoreDTextEntry {}
