import type { Angle, Vector } from "../core/index"

export interface SurfacePlane {
  origin: Vector
  angles: Angle
  width: number
  pixels: readonly [number, number]
  reach: number
}

/** Project a ray onto a front-facing fixed 3D2D panel. Returns local pixels.
 * This only tests geometry. The server must check obstruction and permissions.
 * @client */
export function surfaceHit(plane: SurfacePlane, eye: Vector, aim: Vector) {
  const [w, h] = plane.pixels
  if (!(plane.width > 0 && w > 0 && h > 0 && plane.reach > 0)) return
  const n = plane.angles.__weld_Up()
  const dot = aim.x * n.x + aim.y * n.y + aim.z * n.z
  if (dot >= -0.000001) return
  const ox = eye.x - plane.origin.x,
    oy = eye.y - plane.origin.y,
    oz = eye.z - plane.origin.z
  const t = -(ox * n.x + oy * n.y + oz * n.z) / dot
  const distance = t * Math.sqrt(aim.x ** 2 + aim.y ** 2 + aim.z ** 2)
  if (!(distance >= 0 && distance <= plane.reach)) return
  const dx = ox + aim.x * t,
    dy = oy + aim.y * t,
    dz = oz + aim.z * t
  const project = (v: Vector) => ((dx * v.x + dy * v.y + dz * v.z) * w) / plane.width
  const x = project(plane.angles.__weld_Forward())
  const y = project(plane.angles.__weld_Right())
  if (x >= 0 && y >= 0 && x < w && y < h) return { x, y, distance }
}
