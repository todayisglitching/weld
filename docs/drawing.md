# Drawing a HUD

Use `@forge/drawing` in client code. [Modern HUD](../examples/modern-hud/src/index.ts) shows a complete example.

```ts
import { Addon, Client, Hook } from "@forge/core"
import { Draw, Screen } from "@forge/drawing"

@Client()
@Addon({ name: "Vitals" })
export class Vitals {
  private white = Color(255, 255, 255)
  private panel = Color(14, 20, 32, 235)
  private face = ""

  onStart() { this.face = Draw.font("vitals", "Roboto", 26, 700) }

  @Hook("HUDPaint")
  paint() {
    const me = LocalPlayer()
    if (!IsValid(me) || !me.Alive()) return
    const y = Screen.height - 80
    Draw.roundedBox(8, 24, y, 156, 56, this.panel)
    Draw.text("HP " + me.health, 40, y + 12, this.white, this.face)
  }
}
```

## Resource lifetime

`Color(r, g, b, a?)` creates an engine color. Keep reusable values on the instance. `Draw.font(key, family, size, weight?)` returns the addon-prefixed font ID and caches each key's definition by family, size and weight, so changing any of them creates another font even with the same key. Distinct keys are still recommended for clarity. Keep this set small because [surface.CreateFont](https://wiki.facepunch.com/gmod/surface.CreateFont) allocates static resources. `Draw.material(path)` caches a smooth material by path. Register both in startup or layout code. Resources belong to the engine and may survive auto refresh.

| API | Result |
| --- | --- |
| `Draw.rect(x,y,w,h,color)` | Filled rectangle |
| `Draw.roundedBox(radius,x,y,w,h,color)` | Rounded panel |
| `Draw.line(x1,y1,x2,y2,color)` | Single line |
| `Draw.texture(material,x,y,w,h,color)` | Tinted textured rectangle |
| `Draw.text(value,x,y,color,font?,align?)` | Top-aligned text with horizontal alignment 0 left, 1 center or 2 right |
| `Draw.measure(value,font?)` | A new object with width and height in pixels |
| `Screen.width`, `Screen.height` | Current viewport dimensions |
| `Screen.scale(pixels,width?,height?)` | Smaller viewport ratio relative to the reference, default 1920 × 1080 |
| `Screen.anchor(horizontal,vertical,dx?,dy?)` | A new point using fractions 0, 0.5 or 1 plus pixel offsets |
| `Screen.smooth(from,to,speed?,dt?)` | Exponential interpolation, default speed 10 and frame time in seconds |

Cache measurements and anchor positions in layout code. Recompute on `OnScreenSizeChanged`. Drawing functions set the surface state they need and do not restore previous state.

## In-game check

Build from the repository root with `pnpm examples`. Install the resulting `examples/modern-hud/dist/modern-hud` folder under `garrysmod/addons` and start a fresh Sandbox game. Check full health, low health, armor, weapon changes, empty clips, death, respawn and a resolution change. The lower-left panel displays health and armor. The right panel appears for a valid weapon. A clipless weapon uses reserve ammo when available. Change the `hide` switches in the source to keep the corresponding default HUD elements. The hook returns `false` only for replaced elements while alive. Other HUD addons may independently intervene in [HUDShouldDraw](https://wiki.facepunch.com/gmod/GM:HUDShouldDraw).
