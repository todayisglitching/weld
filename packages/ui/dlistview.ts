import type { DListView as CoreDListView, Panel as CorePanel } from "../core/index"
import { DPanel } from "./dpanel"
import type { Callback } from "./types"

/** @client */
export class DListView extends DPanel {
  static __weldPanelName = "DListView"
  /** @set SetMultiSelect */ multiSelect!: boolean
  /** @set SetSortable */ sortable!: boolean
  /** @set SetHideHeaders */ hideHeaders!: boolean
  /** @set SetHeaderHeight */ headerHeight!: number
  /** @set SetDataHeight */ dataHeight!: number
  /** @callback OnRowSelected */ onRowSelected!: Callback<(rowIndex: number, row: CorePanel) => void>
  /** @callback OnClickLine */ onClickLine!: Callback<(line: CorePanel, selected: boolean) => void>
  /** @callback OnRowRightClick */ onRowRightClick!: Callback<(lineID: number, line: CorePanel) => void>
}
export interface DListView extends CoreDListView {}
