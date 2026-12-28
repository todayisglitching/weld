import type { Panel as CorePanel } from "../core/index"
import { Ui as HudUi, type Ui as HudUiType } from "../drawing/index"
import type { PanelClass, PanelProps } from "./types"

type PropKind = "set" | "callback"
interface PropSpec {
  kind: PropKind
  name: string
  arity?: number
}

const propMap: Record<string, PropSpec> = {
  size: { kind: "set", name: "SetSize", arity: 2 },
  pos: { kind: "set", name: "SetPos", arity: 2 },
  width: { kind: "set", name: "SetWide" },
  height: { kind: "set", name: "SetTall" },
  visible: { kind: "set", name: "SetVisible" },
  enabled: { kind: "set", name: "SetEnabled" },
  parent: { kind: "set", name: "SetParent" },
  dock: { kind: "set", name: "Dock" },
  dockMargin: { kind: "set", name: "DockMargin", arity: 4 },
  dockPadding: { kind: "set", name: "DockPadding", arity: 4 },
  zPos: { kind: "set", name: "SetZPos" },
  alpha: { kind: "set", name: "SetAlpha" },
  font: { kind: "set", name: "SetFont" },
  text: { kind: "set", name: "SetText" },
  textColor: { kind: "set", name: "SetTextColor" },
  backgroundColor: { kind: "set", name: "SetBackgroundColor" },
  tooltip: { kind: "set", name: "SetTooltip" },
  mouseInputEnabled: { kind: "set", name: "SetMouseInputEnabled" },
  keyboardInputEnabled: { kind: "set", name: "SetKeyboardInputEnabled" },
  cursor: { kind: "set", name: "SetCursor" },
  title: { kind: "set", name: "SetTitle" },
  draggable: { kind: "set", name: "SetDraggable" },
  sizable: { kind: "set", name: "SetSizable" },
  deleteOnClose: { kind: "set", name: "SetDeleteOnClose" },
  screenLock: { kind: "set", name: "SetScreenLock" },
  minWidth: { kind: "set", name: "SetMinWidth" },
  minHeight: { kind: "set", name: "SetMinHeight" },
  backgroundBlur: { kind: "set", name: "SetBackgroundBlur" },
  paintShadow: { kind: "set", name: "SetPaintShadow" },
  icon: { kind: "set", name: "SetIcon" },
  image: { kind: "set", name: "SetImage" },
  material: { kind: "set", name: "SetMaterial" },
  imageColor: { kind: "set", name: "SetImageColor" },
  keepAspect: { kind: "set", name: "SetKeepAspect" },
  value: { kind: "set", name: "SetValue" },
  numeric: { kind: "set", name: "SetNumeric" },
  placeholderText: { kind: "set", name: "SetPlaceholderText" },
  editable: { kind: "set", name: "SetEditable" },
  multiSelect: { kind: "set", name: "SetMultiSelect" },
  sortable: { kind: "set", name: "SetSortable" },
  hideHeaders: { kind: "set", name: "SetHideHeaders" },
  headerHeight: { kind: "set", name: "SetHeaderHeight" },
  dataHeight: { kind: "set", name: "SetDataHeight" },
  sortItems: { kind: "set", name: "SetSortItems" },
  checked: { kind: "set", name: "SetChecked" },
  min: { kind: "set", name: "SetMin" },
  max: { kind: "set", name: "SetMax" },
  decimals: { kind: "set", name: "SetDecimals" },
  defaultValue: { kind: "set", name: "SetDefaultValue" },
  fraction: { kind: "set", name: "SetFraction" },
  padding: { kind: "set", name: "SetPadding" },
  canvas: { kind: "set", name: "SetCanvas" },
  onClick: { kind: "callback", name: "DoClick" },
  onChange: { kind: "callback", name: "OnChange" },
  onEnter: { kind: "callback", name: "OnEnter" },
  onValueChange: { kind: "callback", name: "OnValueChange" },
  onGetFocus: { kind: "callback", name: "OnGetFocus" },
  onLoseFocus: { kind: "callback", name: "OnLoseFocus" },
  onSelect: { kind: "callback", name: "OnSelect" },
  onMenuOpened: { kind: "callback", name: "OnMenuOpened" },
  onRowSelected: { kind: "callback", name: "OnRowSelected" },
  onClickLine: { kind: "callback", name: "OnClickLine" },
  onRowRightClick: { kind: "callback", name: "OnRowRightClick" },
  onValueChanged: { kind: "callback", name: "OnValueChanged" },
}

function applyProps(panel: any, props: Record<string, unknown> | undefined) {
  if (!props) return
  for (const key of Object.keys(props)) {
    const spec = propMap[key]
    if (!spec) continue
    const value = props[key]
    if (spec.kind === "callback") {
      panel[spec.name] = value
    } else if (spec.arity && spec.arity > 1) {
      const args = value as unknown[]
      if (spec.arity === 2) panel[spec.name](panel, args[0], args[1])
      else panel[spec.name](panel, args[0], args[1], args[2], args[3])
    } else {
      panel[spec.name](panel, value)
    }
  }
}

const roots: CorePanel[] = []
const openPanels: Record<string, CorePanel> = {}
let cleanupRegistered = false

function ensureCleanup() {
  if (cleanupRegistered) return
  cleanupRegistered = true
  __weldCleanup(() => {
    for (let i = roots.length - 1; i >= 0; i--) {
      const panel = roots[i]
      if (panel.IsValid()) panel.Remove()
    }
    roots.length = 0
    for (const key of Object.keys(openPanels)) delete openPanels[key]
  })
}

function track(panel: CorePanel, parent: CorePanel | undefined) {
  if (parent === undefined) {
    ensureCleanup()
    // Compact on creation, outside Paint/Think. Preserve reverse teardown
    // order and leave engine and user OnRemove callbacks untouched.
    let live = 0
    for (const root of roots) {
      if (root.IsValid()) roots[live++] = root
    }
    roots.length = live
    roots.push(panel)
  }
  return panel
}

/** Internal helper shared with `PanelBase.add`; not part of the public barrel. */
export function createPanel<T extends CorePanel>(
  type: PanelClass<T>,
  props?: PanelProps<T>,
  parent?: CorePanel,
): T {
  const className = type.__weldPanelName
  if (!className) throw Error("Weld: panel class has no registered engine class name")
  const panel = vgui.Create<T>(className, parent) as T | undefined
  if (panel === undefined) throw Error("Weld: failed to create panel " + className)
  applyProps(panel, props as Record<string, unknown> | undefined)
  track(panel, parent)
  return panel
}

function openPanel<T extends CorePanel>(
  type: PanelClass<T>,
  props: PanelProps<T> | undefined,
  parent: CorePanel | undefined,
): T {
  const key = type.__weldPanelName ?? ""
  const previous = openPanels[key]
  if (previous !== undefined && previous.IsValid()) previous.Remove()
  const panel = createPanel(type, props, parent)
  openPanels[key] = panel
  return panel
}

function createRaw(className: string, parent?: CorePanel): CorePanel {
  const panel = vgui.Create<CorePanel>(className, parent) as CorePanel
  track(panel, parent)
  return panel
}

/** @client */
export interface Ui extends HudUiType {
  create: <T extends CorePanel>(type: PanelClass<T>, props?: PanelProps<T>, parent?: CorePanel) => T
  open: <T extends CorePanel>(type: PanelClass<T>, props?: PanelProps<T>, parent?: CorePanel) => T
  /** Look up the latest valid Ui.open instance, including hidden windows. */
  find: <T extends CorePanel>(type: PanelClass<T>) => T | undefined
  createRaw: (className: string, parent?: CorePanel) => CorePanel
  __track: <T extends CorePanel>(panel: T, parent?: CorePanel) => T
  __open: <T extends CorePanel>(type: PanelClass<T>, parent: CorePanel | undefined, factory: () => T) => T
}

/** The same singleton passed to @HudPaint, extended with Derma helpers. */
/** @client */
export const Ui: Ui = HudUi as Ui
Ui.create = function <T extends CorePanel>(
  type: PanelClass<T>,
  props?: PanelProps<T>,
  parent?: CorePanel,
): T {
  return createPanel(type, props, parent)
}
Ui.open = function <T extends CorePanel>(type: PanelClass<T>, props?: PanelProps<T>, parent?: CorePanel): T {
  return openPanel(type, props, parent)
}
Ui.find = function <T extends CorePanel>(type: PanelClass<T>): T | undefined {
  const key = type.__weldPanelName ?? ""
  const panel = openPanels[key]
  if (panel !== undefined && panel.IsValid()) return panel as T
  delete openPanels[key]
  return undefined
}
Ui.createRaw = (className, parent) => createRaw(className, parent)
Ui.__track = function <T extends CorePanel>(panel: T, parent?: CorePanel): T {
  track(panel, parent)
  return panel
}
Ui.__open = function <T extends CorePanel>(
  type: PanelClass<T>,
  parent: CorePanel | undefined,
  factory: () => T,
): T {
  const key = type.__weldPanelName ?? ""
  const previous = openPanels[key]
  if (previous !== undefined && previous.IsValid()) previous.Remove()
  const panel = factory()
  openPanels[key] = panel
  if (parent === undefined) track(panel, parent)
  return panel
}

/** One sample per valid top-level panel. No references escape the snapshot.
 * Hidden roots may be intentionally retained for reopening.
 * @client */
export function inspectPanels() {
  const snapshot: { name: string; width: number; height: number; visible: boolean }[] = []
  for (const root of roots) {
    if (root.IsValid())
      snapshot.push({
        name: root.__weld_GetClassName(),
        width: root.__weld_GetWide(),
        height: root.__weld_GetTall(),
        visible: root.__weld_IsVisible(),
      })
  }
  return snapshot
}
