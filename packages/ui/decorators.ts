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
