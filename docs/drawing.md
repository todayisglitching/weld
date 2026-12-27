# Drawing a HUD

Use `@weld/drawing` in client code. [Modern HUD](../examples/modern-hud/src/index.ts) shows the 1.2 HUD API end to end. The older `Draw`/`Screen` helpers remain available and are described below.

## HUD API (1.2)

```ts
import { Addon, Client, type Player } from "@weld/core"
import { Anchor, Font, FontId, HideHud, HudPaint, Ui, rgb, rgba } from "@weld/drawing"

@Client()
@HideHud("health", "armor")
@Addon({ name: "Vitals" })
export class Vitals {
  @Font("Roboto", 16, 600) label!: FontId
  private panel = rgba("#0e1420eb")
  private white = rgb(240, 246, 254)

  @HudPaint({ alive: true })
  paint(me: Player, ui: Ui) {
    ui.at(Anchor.BottomLeft, 24, -24)
    ui.box(0, 0, 240, 40, this.panel, 8)
    ui.text("HP " + me.health, 12, 10, this.white, this.label)
  }
}
```

- **Units.** `Ui` uses reference pixels for a 1920×1080 viewport. The scale is `min(ScrW()/1920, ScrH()/1080)`; ultrawide therefore scales by the limiting dimension. `ui.width` and `ui.height` are viewport dimensions in reference pixels. Raw engine pixels are still available through `ui.raw` and the existing `Draw` helpers.
- **Origin.** `ui.at(anchor, dx?, dy?)` sets the drawing origin for subsequent `box`/`line`/`image`/`text`/`bar` calls. Every generated paint wrapper resets the origin before calling the method. `Anchor` supports all nine compass positions.
- **Primitives.** `box`, `line`, `image`, `text`, `bar`, allocation-free `textWidth`/`textHeight`, and `smooth`. `text` uses `draw.SimpleText` semantics; `Align.Left`, `Align.Center` and `Align.Right` map to 0, 1 and 2.
- **`@HudPaint`.** Registers the method on `HUDPaint` (default) or `HUDPaintBackground` with `{ layer: "paintBackground" }`. The generated wrapper passes `LocalPlayer()` and the singleton `Ui`, resets the viewport scale, and optionally skips dead/non-valid players with `{ alive: true }`. The default is `alive: false`.
- **`@Font`.** A property decorator for fields of `@Addon`, `@Gamemode`, `@Service`, `@Panel` and `@Surface3D` classes. Family, size and weight are literals; the compiler writes `Fonts.get(family, px(size), weight)` at startup and on `OnScreenSizeChanged`. `px(n)` rounds to an even engine size clamped to [8, 128]. The shared cache key is `family|px|weight`, so Weld addons in one Lua state reuse fonts. Fonts are never freed by the engine. More than 24 distinct specs in one addon emits `W-FONT-COUNT`.
- **`@HideHud`.** Generates a `HUDShouldDraw` handler that hides the named default elements while the local player is alive. Names map to engine elements at compile time (for example `health` → `CHudHealth`, `armor` → `CHudBattery`, `ammo` → `CHudAmmo`, `chat` → `CHudChat`). The complete list is the `HudElement` union in the SDK. Combining `@HideHud` with a manual `@Hook("HUDShouldDraw")` in the same class is rejected with `E-UI-HUDSHOULDDRAW-DUP`.
- **Colors.** `rgb(r, g, b)` and `rgba(r, g, b, a?)` / `rgba("#rrggbbaa")` return `ReadonlyColor`. Calls with literal arguments are hoisted by the compiler to module-level constants (`local __weld_color_0 = Color(...)`), so the paint path reads a cached value instead of allocating. Non-literal calls remain runtime `Color(...)` calls; inside per-frame methods they emit `W-UI-ALLOC`. Reuse cached colors instead of calling `Color(...)` in paint.
- **Realm.** All new HUD symbols are client-only. Shared or server code cannot reference them.
- **Imports and bundle slices.** Public imports are unchanged (`@weld/drawing` and `@weld/ui`). The compiler stages only the SDK slices used by value: a HUD-only addon excludes the legacy `Draw`/`Screen` slices and the TSTL descriptor lualib. Referencing `ui.raw` includes the `Draw` slice; `ui.raw` and `Draw` share the same per-addon table, and `Screen` remains a class whose `width`/`height` are live viewport values. `@weld/ui` likewise keeps unused Derma controls out of the bundle.

`@HudPaint` also works on an addon class that uses `@HideHud`; both are emitted through the normal per-addon registration and cleanup path. The compiler removes the HUD runtime when an addon has no HUD decorators. An addon that imports `@weld/ui` or uses `@Surface3D` gets the same `Ui` runtime; surface paint methods switch the context to surface pixels (scale 1) for the duration of the generated 3D2D callback.

Derma, `@Panel` and class-level `@Surface3D` live in `@weld/ui`; see [bindings.md](bindings.md#derma-and-ui-12). Manual client checks for UI are in [limitations.md](limitations.md).

## Legacy `Draw` / `Screen` helpers

```ts
import { Addon, Client, Hook } from "@weld/core"
import { Draw, Screen } from "@weld/drawing"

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
