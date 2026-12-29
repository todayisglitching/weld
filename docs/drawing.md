# Drawing a HUD

> Start with [HUD and Derma](../website/ui.md), which embeds the actual example sources. This reference covers the drawing helpers, coordinate systems, UI state and 3D2D contracts.

Use `weld add weld-drawing` for `@weld/drawing`, `weld add weld-core` for managed classes and `weld add weld-ui` for Derma or 3D2D. Keep drawing code in the client realm. [Modern HUD](../examples/modern-hud/src/index.ts) shows the Weld 2.0 HUD API end to end. The older `Draw`/`Screen` helpers remain available and are described below.

## HUD API

<!-- weld-check -->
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

Derma, `@Panel` and class-level `@Surface3D` live in `@weld/ui`; see [bindings.md](bindings.md#derma-and-ui). Manual client checks for UI are in [limitations.md](limitations.md).

## Legacy `Draw` / `Screen` helpers

<!-- weld-check -->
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

Build from the repository root with `weld build --release --locked --offline`. Install the resulting `examples/modern-hud/dist/modern-hud` folder under `garrysmod/addons` and start a fresh Sandbox game. Check full health, low health, armor, weapon changes, empty clips, death, respawn and a resolution change. The lower-left panel displays health and armor. The right panel appears for a valid weapon. A clipless weapon uses reserve ammo when available. Remove the corresponding names from `@HideHud(...)` to keep the corresponding default HUD elements. The hook returns `false` only for replaced elements while alive. Other HUD addons may independently intervene in [HUDShouldDraw](https://wiki.facepunch.com/gmod/GM:HUDShouldDraw).

## Scaling and reusing Derma windows

In client code import `dp`, `layoutGrid` and `Ui` from `@weld/ui`.
Derma setters keep their native pixel units. `dp(n)` rounds
`n * min(ScrW()/1920, ScrH()/1080)` to a physical pixel without the font
clamp. Reapply geometry on resolution changes. Keep `px` for font sizes.

`layoutGrid(children, width, minWidth, height, gap = 0, left = 0, top = 0)`
positions existing children in physical pixels and returns the content
height excluding the top offset. It fits as many equal columns as possible,
shrinks to one column below the minimum width and returns zero for an empty
list. Call it in layout with undocked children.

`Ui.find(Window)` returns the last valid instance opened by `Ui.open(Window)`,
including hidden windows. It returns undefined after removal. Set
`deleteOnClose = false` for reuse, restore visibility and call `MakePopup()`.
Calling `Ui.open` directly still replaces the instance. Invalid root entries
are pruned when another root is tracked and cleared on shutdown.

Run `weld_jobs` in the [Derma example](../examples/derma-panel/src/jobs.client.ts).
Select a job, close the window and reopen it. The selection stays local.

## Themed buttons and linear layout

Create a palette once in client code with `createTheme()` or override individual
values with `createTheme({ accent: Color(54, 91, 190), radius: 6 })`.
Inside a custom DButton with empty native text, call
`paintButton(this, w, h, label, font, theme, selected)`. Disabled and pressed
states take precedence over selection and hover. Native clicks still use
Derma callbacks. See the filters in `weld_jobs`.

Use `layoutRow(children, width, height, gap, left, top)` or `layoutColumn`
for equal-size cells within a physical-pixel rectangle. The last three
arguments default to zero. Pass only visible children to reclaim hidden space.

## Virtual lists and grids

Import `VirtualGrid` from `@weld/ui` in a client module. Use a dedicated
clipping panel. The constructor creates a native scrollbar under that host.
The factory creates one undocked child of the host per slot. The binder
receives the reused panel, current item and zero-based index. Overwrite all
item-specific state in the binder. A click handler installed in the factory
must read the current item from the panel.

1. Call `setItems(items)` when the collection changes. This resets scroll.
   Pass `setItems(items, false)` for live data to preserve the pixel offset
   (clamped to the new content), not the identity of the top item.
2. On resize call `layout(width, height, minWidth, cellHeight, gap, barWidth)`
   in physical pixels. The last two arguments default to 0 and 16. Use the
   viewport width as the minimum width for a single-column list.
3. Forward `OnMouseWheeled(delta)` to `grid.wheel(delta)` and return its
   result. Call `grid.update()` in `think()` to follow scrollbar drags.
4. Call `refresh()` after editing selection or item fields in place. Keep
   selection keyed by a stable ID outside the pool.

The host owns the scrollbar and cards. Removing it destroys the children.
The pool retains the maximum number of slots used by the viewport until then.
Hidden cells may still hold references, so avoid storing large assets on them.
Filtering still examines the supplied data. Virtualization limits the panel
count and does not limit the size of the data collection.

See [JobBrowser](../examples/derma-panel/src/jobs.client.ts). Run
`weld_jobs_stress`, scroll to the end, select item #1500 and search for
`#1500`. Clear the search and scroll back to verify selection. The example
uses generated local data. It never requests a server-side job change.

[Scoreboard](../examples/derma-panel/src/scoreboard.client.ts) uses the same
`VirtualGrid` as a single-column list: `weld_scoreboard` reads real client
player names, teams and ping every 0.5 seconds while open, and rebinds only
when their values change. `weld_scoreboard_stress` shows 128 synthetic rows,
not 128 connected players. The mock scroll test retains at most 12 row
panels (each with three labels), preserves the offset during live updates
and removes the full window on close. It does not replace the gamemode
scoreboard or establish client frame timings.

## Reusable controls and product catalog

`styleInput(entry, theme, font)` decorates a native DTextEntry once, leaving
its existing Paint responsible for text, caret, selection and placeholder.
It sets native text colors and draws a focus ring. `paintCard(button, w, h,
theme, selected, radius)` draws only a card background; content is left to
the caller. `styleButton` and `confirmDialog` retain native input; the cancel
button has initial focus and explicit tab order. Custom skins can differ,
so check keyboard behavior in the actual client.

`layoutWrap` takes `{panel,width,height}` items and returns occupied height.
`dp(value, userScale)` accepts an explicit geometry multiplier; `uiScale`
normalizes a user preference to 0.75–1.25 in 0.05 increments. Font sizes can
use a bounded rounded physical size with `Fonts.get`. No global UI state
is modified.

`weld_catalog` shows a local sample; `weld_catalog_stress` creates 1,500
synthetic products. Search accepts Cyrillic, Enter selects the first result,
and `weld_catalog_scale 1.2` changes the scale on reopening/resizing. The
mock creates at most 24 cards at 1920×1080 at scale 1.0; this is neither a
real purchase nor a rendering benchmark.

## Selection, animation and notifications

Use `UiState<T>` for local, synchronous values. `watch` immediately invokes
the listener and returns an idempotent unsubscribe function. `set` compares
by identity. Replace a table to notify observers. A nested write supersedes
remaining deliveries of the old value. The state does not persist or replicate.

The following window removes itself on close. When keeping a window with
`deleteOnClose = false`, also unsubscribe in `OnClose` and subscribe once on
reopening. Direct `SetVisible(false)` bypasses `OnClose`. See the job browser
for that lifecycle and the local favorites tab.

<!-- #region counter -->
<!-- weld-check -->
```ts
import { Addon, Client, Command } from "@weld/core"
import { DButton, DFrame, Panel, Toast, Ui, UiState, createTheme, styleButton } from "@weld/ui"

@Client()
@Panel("DFrame")
export class Counter extends DFrame {
  private theme = createTheme()
  private count = new UiState(0)
  private toast = new Toast(this.theme)
  private stop?: (this: void) => void

  init() {
    this.size = [340, 160]
    this.center()
    this.MakePopup()
    this.stop = this.count.watch(n => this.SetTitle("Count " + n))
    const button = this.add(DButton, {
      text: "Add one", pos: [20, 44], size: [300, 36],
      onClick: () => this.increment()
    })
    styleButton(button, this.theme)
  }

  private increment() {
    this.count.set(this.count.get() + 1)
    this.toast.show("Count updated")
  }

  paintOver(w: number, h: number) {
    this.toast.paint(w / 2, h - 36, "DermaDefaultBold")
  }

  onRemove() {
    this.stop?.()
    super.onRemove()
  }
}

@Client()
@Addon({ name: "Counter" })
export class Demo {
  @Command("weld_counter")
  open() { Ui.open(Counter) }
}
```
<!-- #endregion counter -->

`styleButton(button, theme, font, seconds)` replaces the native Paint function
and captures the initial label. It keeps DoClick. Use one `ButtonSkin` per
panel for dynamic labels. Call `reset()` before binding another record. The
default 0.12 s hover transition is optional. Pass zero for instant feedback.

`Tween.to(target, seconds)` starts a cubic ease-out from the current value.
`value()` samples SysTime. Repeating the target leaves its deadline unchanged.
`snap(value)` ends the transition. No timer or Think handler is installed.

`Toast.show(message, seconds)` replaces the previous notification. It uses
1.8 s by default. Call `paint(centerX, centerY, font)` in paintOver and
`dismiss()` to clear it early. The caller supplies enough space for one line.

## Slot interactions

Use one `DragGroup<Slot>` per window. Attach each button once, including empty
destinations. The callback receives a single valid source and a different
target in that group on drop. It ignores hover events. Keep a click path for
players who prefer two taps. Update `SetTooltip` whenever the bound item changes.

```ts
const group = new DragGroup<Slot>("inventory", (from, to) => this.propose(from.index, to.index))
for (const cell of this.cells) group.attach(cell)
```

`confirmDialog(owner, options)` returns a modal DFrame owned by the parent.
Supply short single-line `title`, `message`, `accept` and `cancel` labels and
an `onAccept` function. The optional `theme` and `font` style the dialog.
Only accepting calls the function, at most once. Recheck the revision and
pending state before sending a request. The server validates the operation.

See [the inventory client](../examples/inventory/src/bag.client.ts).
Run `weld_inventory` and move an item to an empty slot, then drop it on
another item. Cancel the exchange and check that both items stay in place.

Use `actionMenu(owner, title, actions, font?, theme?)` from `@weld/ui` for
a short modal action list. Each `MenuAction` has a `label`, a `run` callback
and an optional `disabled` flag. The menu closes before invoking the selected
action. In `weld_inventory`, right-click an occupied slot for move options
or an empty one for a purchase. The server rechecks the price and revision.
