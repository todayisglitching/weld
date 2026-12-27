import type {
  EngineBase, GameColor, IMaterial, Panel as CorePanel,
} from "../core/index"
import { createPanel } from "./runtime"
import type { Dock, PanelClass, PanelProps } from "./types"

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
  /** @set SetTextColor */ textColor!: GameColor
  /** @set SetBackgroundColor */ backgroundColor!: GameColor
  /** @set SetTooltip */ tooltip!: string
  /** @set SetMouseInputEnabled */ mouseInputEnabled!: boolean
  /** @set SetKeyboardInputEnabled */ keyboardInputEnabled!: boolean
  /** @set SetCursor */ cursor!: string
}
