// TSTL lowers class/static getters to __TS__ObjectDefineProperty, which pulls
// the descriptor lualib into every bundle that mentions Screen. A two-level
// Lua metatable gives the same live `Screen.width`/`height` values without it.
// Keeping the outer __index a table preserves TSTL static inheritance.
declare function setmetatable<T extends object>(
  target: T,
  metatable: {
    __index?: ((target: T, key: string) => unknown) | object
  },
): T

function screenIndex(_target: unknown, key: string) {
  if (key === "width") return ScrW()
  if (key === "height") return ScrH()
  return undefined
}

const screenFallback = setmetatable({} as Record<string, unknown>, { __index: screenIndex })

/** @client */
export class Screen {
  declare static readonly width: number
  declare static readonly height: number
  static scale(pixels: number, width = 1920, height = 1080) {
    return pixels * Math.min(ScrW() / width, ScrH() / height)
  }
  static anchor(horizontal: 0 | 0.5 | 1, vertical: 0 | 0.5 | 1, dx = 0, dy = 0) {
    return { x: ScrW() * horizontal + dx, y: ScrH() * vertical + dy }
  }
  static smooth(from: number, to: number, speed = 10, dt = FrameTime()) {
    return from + (to - from) * (1 - Math.exp(-speed * dt))
  }
}

setmetatable(Screen, { __index: screenFallback })
