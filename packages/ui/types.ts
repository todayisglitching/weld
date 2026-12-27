import type { Panel as CorePanel } from "../core/index"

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
