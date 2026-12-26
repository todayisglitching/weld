import type {
  DButton as CoreDButton, DCheckBox as CoreDCheckBox, DComboBox as CoreDComboBox,
  DFrame as CoreDFrame, DHTML as CoreDHTML, DImage as CoreDImage, DLabel as CoreDLabel,
  DListView as CoreDListView, DModelPanel as CoreDModelPanel, DNumSlider as CoreDNumSlider,
  DPanel as CoreDPanel, DProgress as CoreDProgress, DPropertySheet as CoreDPropertySheet,
  DScrollPanel as CoreDScrollPanel, DTextEntry as CoreDTextEntry, EngineBase, Panel as CorePanel,
} from "../core/index"
import { Ui as HudUi, type Ui as HudUiType } from "../drawing/index"

export type Callback<F extends (...args: any[]) => any> = F & { readonly __weldCallback?: true }

/** Dock constants from the GMod DOCK enum. */
/** @client */
export enum Dock {
  None = 0,
  Fill = 1,
  Left = 2,
  Right = 3,
  Top = 4,
  Bottom = 5,
}

export type PanelClass<T extends CorePanel = CorePanel> = {
  new (...args: any[]): T
  __weldPanelName?: string
}

type FunctionKey<T> = { [K in keyof T]-?: T[K] extends (...args: any[]) => any ? K : never }[keyof T]
type CallbackKey<T> = { [K in keyof T]-?: T[K] extends Callback<any> ? K : never }[keyof T]
export type PanelProps<T> = {
  [K in Exclude<keyof T, FunctionKey<T>> | CallbackKey<T>]?: T[K]
}

type PropKind = "set" | "callback"
interface PropSpec { kind: PropKind; name: string; arity?: number }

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
    roots.push(panel)
  }
  return panel
}

function createPanel<T extends CorePanel>(type: PanelClass<T>, props?: PanelProps<T>, parent?: CorePanel): T {
  const className = type.__weldPanelName
  if (!className) throw Error("Weld: panel class has no registered engine class name")
  const panel = vgui.Create<T>(className, parent) as T | undefined
  if (panel === undefined) throw Error("Weld: failed to create panel " + className)
  applyProps(panel, props as Record<string, unknown> | undefined)
  track(panel, parent)
  return panel
}

function openPanel<T extends CorePanel>(type: PanelClass<T>, props: PanelProps<T> | undefined, parent: CorePanel | undefined): T {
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

/** Panel base: method table is registered by the compiler; engines create instances. */
/** @client */
export class PanelBase {
  static __weldPanelName = "Panel"
  BaseClass?: EngineBase
  add<T extends CorePanel>(type: PanelClass<T>, props?: PanelProps<T>): T {
    return createPanel(type, props, this as unknown as CorePanel)
  }
  init(): void {}
  paint(width: number, height: number): void {
    const base = this.BaseClass
    if (base && base.Paint) base.Paint(this, width, height)
  }
  paintOver(width: number, height: number): void {
    const base = this.BaseClass
    if (base && base.PaintOver) base.PaintOver(this, width, height)
  }
  layout(width: number, height: number): void {
    const base = this.BaseClass
    if (base && base.PerformLayout) base.PerformLayout(this, width, height)
  }
  think(): void {
    const base = this.BaseClass
    if (base && base.Think) base.Think(this)
  }
  onRemove(): void {
    const base = this.BaseClass
    if (base && base.OnRemove) base.OnRemove(this)
  }
  /** @set SetSize */ size!: [number, number]
  /** @set SetPos */ pos!: [number, number]
  /** @set SetWide */ width!: number
  /** @set SetTall */ height!: number
  /** @set SetVisible */ visible!: boolean
  /** @set SetEnabled */ enabled!: boolean
  /** @set SetParent */ parent!: CorePanel
  /** @set Dock */ dock!: Dock
  /** @set DockMargin */ dockMargin!: [number, number, number, number]
  /** @set DockPadding */ dockPadding!: [number, number, number, number]
  /** @set SetZPos */ zPos!: number
  /** @set SetAlpha */ alpha!: number
  /** @set SetFont */ font!: string
  /** @set SetText */ text!: string
  /** @set SetTextColor */ textColor!: import("../core/index").GameColor
  /** @set SetBackgroundColor */ backgroundColor!: import("../core/index").GameColor
  /** @set SetTooltip */ tooltip!: string
  /** @set SetMouseInputEnabled */ mouseInputEnabled!: boolean
  /** @set SetKeyboardInputEnabled */ keyboardInputEnabled!: boolean
  /** @set SetCursor */ cursor!: string
}

/** @client */
export class DPanel extends PanelBase {
  static __weldPanelName = "DPanel"
}
export interface DPanel extends CoreDPanel {}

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
  center(): void { this.Center() }
}
export interface DFrame extends CoreDFrame {}

/** @client */
export class DLabel extends PanelBase {
  static __weldPanelName = "DLabel"
}
export interface DLabel extends CoreDLabel {}

/** @client */
export class DButton extends DLabel {
  static __weldPanelName = "DButton"
  /** @callback DoClick */ onClick!: Callback<() => void>
  /** @set SetImage */ image!: string
  /** @set SetMaterial */ material!: import("../core/index").IMaterial
  /** @set SetIcon */ icon!: string
}
export interface DButton extends CoreDButton {}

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

/** @client */
export class DScrollPanel extends DPanel {
  static __weldPanelName = "DScrollPanel"
  /** @set SetPadding */ padding!: number
  /** @set SetCanvas */ canvas!: CorePanel
}
export interface DScrollPanel extends CoreDScrollPanel {}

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

/** @client */
export class DComboBox extends DButton {
  static __weldPanelName = "DComboBox"
  /** @set SetValue */ value!: string
  /** @set SetSortItems */ sortItems!: boolean
  /** @callback OnSelect */ onSelect!: Callback<(index: number, value: string, data: unknown) => void>
  /** @callback OnMenuOpened */ onMenuOpened!: Callback<(menu: CorePanel) => void>
}
export interface DComboBox extends CoreDComboBox {}

/** @client */
export class DCheckBox extends DButton {
  static __weldPanelName = "DCheckBox"
  /** @set SetChecked */ checked!: boolean
  /** @callback OnChange */ onChange!: Callback<(value: boolean) => void>
}
export interface DCheckBox extends CoreDCheckBox {}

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

/** @client */
export class DImage extends PanelBase {
  static __weldPanelName = "DImage"
  /** @set SetImage */ image!: string
  /** @set SetMaterial */ material!: import("../core/index").IMaterial
  /** @set SetImageColor */ imageColor!: import("../core/index").GameColor
  /** @set SetKeepAspect */ keepAspect!: boolean
}
export interface DImage extends CoreDImage {}

/** @client */
export class DProgress extends PanelBase {
  static __weldPanelName = "DProgress"
  /** @set SetFraction */ fraction!: number
}
export interface DProgress extends CoreDProgress {}

/** @client */
export class DPropertySheet extends PanelBase {
  static __weldPanelName = "DPropertySheet"
  /** @set SetPadding */ padding!: number
}
export interface DPropertySheet extends CoreDPropertySheet {}

/** @client */
export class DModelPanel extends PanelBase {
  static __weldPanelName = "DModelPanel"
}
export interface DModelPanel extends CoreDModelPanel {}

/** @client */
export class DHTML extends PanelBase {
  static __weldPanelName = "DHTML"
}
export interface DHTML extends CoreDHTML {}

/** Declare a typed Derma panel definition. The compiler emits vgui.Register. */
/** @client */
export function Panel(_base: string): ClassDecorator {
  return () => {}
}


/** Options for a class-level 3D2D surface. All numeric/string fields are literals. */
export interface Surface3DOptions {
  pixels: [number, number]
  width: number
  maxDistance?: number
  face?: "world" | "player"
  ignoreZ?: boolean
  translucent?: boolean
}

/** Declare a client-only 3D2D surface; the compiler emits the draw hook. */
/** @client */
export function Surface3D(_options: Surface3DOptions): ClassDecorator {
  return () => {}
}

/** @client */
export interface Ui extends HudUiType {
  create: <T extends CorePanel>(type: PanelClass<T>, props?: PanelProps<T>, parent?: CorePanel) => T
  open: <T extends CorePanel>(type: PanelClass<T>, props?: PanelProps<T>, parent?: CorePanel) => T
  createRaw: (className: string, parent?: CorePanel) => CorePanel
  __track: <T extends CorePanel>(panel: T, parent?: CorePanel) => T
  __open: <T extends CorePanel>(type: PanelClass<T>, parent: CorePanel | undefined, factory: () => T) => T
}

/** The same singleton passed to @HudPaint, extended with Derma helpers. */
/** @client */
export const Ui: Ui = HudUi as Ui
Ui.create = function<T extends CorePanel>(type: PanelClass<T>, props?: PanelProps<T>, parent?: CorePanel): T {
  return createPanel(type, props, parent)
}
Ui.open = function<T extends CorePanel>(type: PanelClass<T>, props?: PanelProps<T>, parent?: CorePanel): T {
  return openPanel(type, props, parent)
}
Ui.createRaw = (className, parent) => createRaw(className, parent)
Ui.__track = function<T extends CorePanel>(panel: T, parent?: CorePanel): T {
  track(panel, parent)
  return panel
}
Ui.__open = function<T extends CorePanel>(type: PanelClass<T>, parent: CorePanel | undefined, factory: () => T): T {
  const key = type.__weldPanelName ?? ""
  const previous = openPanels[key]
  if (previous !== undefined && previous.IsValid()) previous.Remove()
  const panel = factory()
  openPanels[key] = panel
  if (parent === undefined) track(panel, parent)
  return panel
}
