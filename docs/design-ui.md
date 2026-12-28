# Design: UI, HUD, Derma and 3D2D

> Start with the [interactive UI guide](../website/ui.md), then look at this design reference for the detailed API and lifecycle choices. Runtime tests and mock measurements are not visual performance claims.

Status: **approved** (2026-12-26) and **implemented in the working tree**
(unreleased). The open questions in §14 are resolved by the approved decisions
in §15. Interaction and SENT-method surfaces are deferred as recorded in §15.
Items marked **[verify]** depend on engine behaviour that must be confirmed on
a real client before the UI feature can be called verified; the server
acceptance stand has no renderer and cannot validate them. The manual client
checklist is §16. This document intentionally contains no schedule or version
numbers.

## 1. Problem

Writing UI for Garry's Mod today means three unrelated APIs with the same
recurring mistakes.

| Area | Native GMod | Recurring problems |
| --- | --- | --- |
| HUD (`HUDPaint`) | `surface.*`, `draw.*`, `ScrW()/ScrH()` | `SetDrawColor` before every primitive; manual scaling math on every coordinate; fonts must be re-created per resolution and are never freed; `Color(...)` allocated every frame; hiding default HUD needs a separate `HUDShouldDraw` hook; table allocations for anchors and text measurements. |
| Derma | `vgui.Create`, `vgui.Register`, panel tables | Stringly-typed class names; property setup is ten lines of setter calls; `Paint`/`PerformLayout` overrides attached ad hoc; no types for what a panel supports; **panels leak on addon reload** because nothing removes them. |
| 3D2D | `cam.Start3D2D` / `cam.End3D2D` | Start/End must be balanced and an error between them leaves the render stack broken; scale and angle are found by trial and error; text is blurry when scale and font size disagree; distance culling and billboarding are rewritten in every addon; interaction with the surface (cursor, clicks) requires hand-written ray/plane math. |

Before this change, `@weld/drawing` wrapped only `surface` and `draw`.
Modern HUD handled scaling, layout and `HUDShouldDraw` by hand.

## 2. Goals and non-goals

Goals:

- Remove boilerplate and the common mistakes above using **types, decorators
  and compile-time lowering**, in the same style as `@Hook`.
- Zero runtime cost for addons that do not use the feature (pay-for-use code
  sections).
- Per-frame code paths allocate nothing.
- Lifecycle: everything a Weld addon creates for UI is removed when the addon
  stops or is re-included.
- Everything stays plain GLua in the output; no retained scene graph at runtime.

Non-goals:

- No JSX/TSX renderer, no virtual DOM, no reactive state system.
- No layout engine (flexbox/grid). Derma `Dock` and absolute coordinates are
  enough for what GMod UIs need.
- No wrapping of the whole Derma catalogue. A small, curated, typed subset is
  provided; the rest remains reachable through declaration merging.
- No automatic network-state replication into UI.
- No promise to hide engine limits (fonts are never freed, 3D2D is
  client-only).

## 3. Design principles

1. **Lowering over runtime.** A construct that can be expanded by the compiler
   into direct `surface.*`/`vgui.*` calls is expanded. Runtime helpers exist
   only where state is genuinely needed (scale, font cache, panel registry).
2. **Same machinery as hooks.** New decorators generate registrations through
   the existing `registration.ts` path and the existing per-addon cleanup list.
3. **Literal-only compile-time inputs.** Like `@Hook` event names, decorator
   arguments that drive code generation must be literals; a non-literal value
   is a diagnostic, not a silent fallback.
4. **Client realm only.** Every symbol here is tagged `@client`; the existing
   realm checker rejects use from server or shared code. Nothing in this
   document puts UI code in the server bundle.
5. **Additive.** `Draw` and `Screen` remain. `Ui` is built on the same engine
   calls and can be mixed with `Draw` in one `HUDPaint`.

## 4. Units, colors, fonts

### 4.1 Reference pixels

All `Ui` coordinates and sizes are in **reference pixels** for a 1920×1080
viewport. The runtime keeps one scale factor `s = min(ScrW()/1920, ScrH()/1080)`
and multiplies on the way into `surface`. It is recomputed on
`OnScreenSizeChanged` (a hook registered once per addon, only if the addon uses
`Ui`) and on first use.

- User code never writes `* unit`.
- Raw pixels remain available through `Draw` and through `ui.raw` (section 5.3).
- Inside a 3D2D surface the scale is 1: the surface's own pixel space
  (section 8).

### 4.2 Colors

```ts
rgb(79, 229, 179)
rgba(14, 20, 32, 235)
rgba("#0e1420eb")      // also "#rrggbb"
```

- With literal arguments, the compiler **hoists** the call to a module-level
  local initialised at load: `local __c1 = Color(14, 20, 32, 235)`. A call in
  `paint()` therefore costs one upvalue read, not an allocation.
- With non-literal arguments the call compiles to plain `Color(...)`. If it is
  inside a method decorated with `@HudPaint`/`@Paint3D`/`@Hook("HUDPaint")` and
  similar per-frame methods, warning **W-UI-ALLOC** is emitted.
- The return type is `ReadonlyColor` (structurally `GameColor` without
  mutation methods) because hoisted values are shared. Mutating a shared color
  is a type error; use `Color(...)` explicitly for a private mutable copy.

### 4.3 Fonts

```ts
@Font("Roboto", 32, 800) title!: FontId
@Font("Roboto", 16, 600) label!: FontId
```

- Property decorator on a class field. `size` is in reference pixels.
- The compiler generates, in the addon's startup path and in the
  `OnScreenSizeChanged` handler, an assignment such as
  `self.title = Fonts.get("Roboto", px(32), 800)`.
- `px(n)` rounds `n * s` to an **even integer clamped to [8, 128]**. This
  limits the number of distinct engine fonts created across resolution changes.
  Fonts are never freed by the engine, so the cache key
  `family|px|weight` is shared by all addons using Weld, and the number of
  created fonts is tracked.
- **W-FONT-COUNT** if one addon creates more than a fixed number of fonts
  (initial target: 24) in a session.
- `FontId` is an opaque string type (the name passed to `surface.SetFont`).
- Existing `Draw.font(key, family, size, weight)` keeps working.

Decorator on properties is new for Weld (current realm decorators apply to
classes and methods). The compiler must allow `@Font` on fields without
treating the field initialiser as user code; `title!:` must be definite
assignment because the compiler writes it.

## 5. `Ui` drawing context

`Ui` is a **singleton object** passed to paint methods. It carries no per-call
allocation.

### 5.1 Core API

```ts
interface Ui {
  // Geometry state (reference pixels)
  readonly width: number         // viewport width in reference px
  readonly height: number

  // Origin: relative coordinates for the following draw calls.
  // Reset to top-left (0,0) at the start of every paint method.
  at(anchor: Anchor, dx?: number, dy?: number): void

  // Primitives
  box(x: number, y: number, w: number, h: number, c: ReadonlyColor, radius?: number): void
  line(x1: number, y1: number, x2: number, y2: number, c: ReadonlyColor): void
  image(m: MaterialHandle, x: number, y: number, w: number, h: number, c?: ReadonlyColor): void
  text(s: string, x: number, y: number, c: ReadonlyColor, f: FontId, align?: Align): void
  bar(x: number, y: number, w: number, h: number, frac: number, fg: ReadonlyColor, bg: ReadonlyColor): void

  // Measurement without allocation
  textWidth(s: string, f: FontId): number
  textHeight(f: FontId): number

  // Animation helper with no allocation (state lives in the caller)
  smooth(from: number, to: number, speed?: number): number

  // Escape hatch: pixels are not scaled
  readonly raw: Draw
}

enum Anchor { TopLeft, Top, TopRight, Left, Center, Right, BottomLeft, Bottom, BottomRight }
enum Align { Left = 0, Center = 1, Right = 2 }
```

`ui.at(Anchor.BottomRight, -32, -32)` moves the origin to the bottom-right
corner of the viewport, then offsets by (-32,-32) reference pixels. All later
`box`/`text` coordinates in the same paint call are relative to it. This
replaces `Screen.anchor` (which allocates a table) with a stateful, allocation-
free equivalent.

`ui.text` uses `draw.SimpleText` semantics for alignment. `ui.bar` is
`box` for the track plus a clipped `box` for the fill; clamping of `frac`
is built in.

### 5.2 Lowering

Method calls on the `Ui` type are not looked up dynamically. For a statically
known `ui: Ui`, the compiler lowers:

| TypeScript | Emitted GLua (shape) |
| --- | --- |
| `ui.box(x, y, w, h, c)` | `surface.SetDrawColor(c.r,c.g,c.b,c.a) surface.DrawRect(__ox+x*__s, __oy+y*__s, w*__s, h*__s)` |
| `ui.box(x, y, w, h, c, r)` | `draw.RoundedBox(r*__s, ...)` |
| `ui.line(...)` | `SetDrawColor` + `DrawLine` |
| `ui.at(...)` | writes `__ox`, `__oy` locals/upvalues |
| `ui.text(...)` | `draw.SimpleText(s, f, ..., c, align, 0)` |

`__s`, `__ox`, `__oy` are upvalues in one runtime section, `UiRuntime`, which
is included in a realm bundle only if some file uses `Ui`. If inlining proves
larger than shared helper functions (many call sites), the compiler uses small
shared helper functions instead; **the choice is made by measured generated
size, not by principle** (see section 12).

### 5.3 Raw access

`ui.raw` is the existing `Draw` table. Mixing is allowed; raw calls use
real pixels and do not see the origin. It is the same per-addon table as
`Draw` (`ui.raw === Draw`), populated when the legacy slice loads; the
compiler includes that slice when it sees a client `ui.raw` reference, so a
UI-only bundle does not carry `Draw`/`Screen`.

## 6. HUD decorators

### 6.1 `@HudPaint`

```ts
@HudPaint({ alive: true })
paint(me: Player, ui: Ui) { ... }
```

Generates a `HUDPaint` registration (through the same code as `@Hook`) whose
wrapper:

1. gets `LocalPlayer()`;
2. if `alive: true` (default `false`), returns when `!IsValid(me) || !me:Alive()`;
3. resets `Ui` origin;
4. calls the method with the player and the singleton `Ui`.

Options: `alive`, `layer: "paint" | "paintBackground"` (default `"paint"`). A
method may be decorated once. The generated wrapper is one extra function call
per frame, comparable to what addons write by hand.

### 6.2 `@HideHud`

```ts
@HideHud("health", "armor", "ammo")      // class decorator
```

Generates a `HUDShouldDraw` registration returning `false` for the matching
default elements **only while the local player is alive** (matches current
Modern HUD behaviour), and nothing for other names. The argument names map at
compile time to the engine element names (`health` → `CHudHealth`, `armor` →
`CHudBattery`, `ammo` → `CHudAmmo`, plus the other documented elements).
Unknown names are a compile error.

If the class also declares its own `@Hook("HUDShouldDraw")`, the compiler
reports **E-UI-HUDSHOULDDRAW-DUP** rather than merging them.

### 6.3 Modern HUD after the change (target shape)

```ts
@Client()
@HideHud("health", "armor", "ammo")
@Addon({ name: "Modern HUD" })
export class ModernHud {
  @Font("Roboto", 32, 800) title!: FontId
  @Font("Roboto", 16, 600) label!: FontId
  private hpShown = -1

  @HudPaint({ alive: true })
  paint(me: Player, ui: Ui) {
    const hp = me.health
    this.hpShown = this.hpShown < 0 ? hp : ui.smooth(this.hpShown, hp)
    ui.at(Anchor.BottomLeft, 32, -136)
    ui.box(0, 0, 324, 104, BG, 8)
    ui.text(hp, 20, 34, WHITE, this.title)
    ui.bar(20, 80, 132, 5, this.hpShown / me.GetMaxHealth(), MINT, TRACK)
  }
}
const BG = rgba("#0e1420eb")   // hoisted automatically
```

The goal is that this file is roughly **half the current length** with no
unit arithmetic, no `layout()`, no manual hook. That is a target to measure,
not a result.

## 7. Derma panels

### 7.1 Typed panel classes

A curated set of engine panels is declared as TypeScript classes with
`@client` realm and documented lowering tags:

`DFrame`, `DPanel`, `DButton`, `DLabel`, `DTextEntry`, `DScrollPanel`,
`DListView`, `DComboBox`, `DCheckBox`, `DNumSlider`, `DImage`, `DProgress`.
Each class lists its settable properties as typed fields with a JSDoc tag
naming the setter, for example:

```ts
declare class DButton extends Panel {
  /** @set SetText */ text: string
  /** @set SetEnabled */ enabled: boolean
  /** @set Dock @enum DOCK */ dock: Dock
  /** @callback DoClick */ onClick: () => void
}
```

The tag set is the same convention already used for `@client`/`@server` on the
`HookMap`; the compiler reads it from the checker.

### 7.2 Declaring your own panel

```ts
@Client()
@Panel("DFrame")                      // base class name, literal
export class ShopWindow extends DFrame {
  items: string[]                     // field *declaration* only, see below

  init() {
    this.title = "Shop"
    this.size = [480, 320]
    this.center()
    this.add(DButton, { text: "Buy", dock: Dock.Bottom, onClick: () => this.buy() })
  }

  paint(w: number, h: number) { super.paint(w, h); ... }
  layout(w: number, h: number) { ... }
  private buy() { ... }
}
```

Key rules:

- A `@Panel` class is a **definition**, not a normal class. The engine, not
  user code, creates panel instances (`vgui.Create`), so TypeScript
  constructors never run.
  - **E-PANEL-CTOR**: a constructor is rejected.
  - Field initialisers (`items = []`) are lowered by the compiler into the
    generated `Init` method, executed before `init()`.
- The class is compiled to a plain method table registered with
  `vgui.Register("<addon>.<ClassName>", PANEL, "DFrame")`; it does **not** use
  TSTL's class prototype machinery. `super.paint(w, h)` lowers to the engine
  base-class call (`self.BaseClass.Paint(self, w, h)`). **[verify]** exact
  `BaseClass` behaviour with Weld's name prefixing and inheritance from other
  `@Panel` classes.
- Lifecycle method names are fixed: `init`, `paint`, `paintOver`, `layout`
  (`PerformLayout`), `think`, `onRemove`. They map to the engine's PascalCase
  methods at compile time.
- `this.size = [w, h]`, `this.title`, etc. are property sets that lower to
  `self:SetSize(w, h)`, `self:SetTitle(...)`.
- Sizes in `@Panel` code are **real pixels by default**, because engine panels
  work in real pixels; `px(n)` (reference px → real px) is available as an
  explicit conversion. This avoids a hidden scale that would disagree with
  `Dock` padding.

### 7.3 `add(Type, props)` lowering

```ts
const b = this.add(DButton, { text: "Buy", dock: Dock.Bottom, onClick: () => this.buy() })
```

lowers to direct calls:

```lua
local b = vgui.Create("DButton", self)
b:SetText("Buy")
b:Dock(5)
b.DoClick = function() self:buy() end
```

Rules:

- `props` must be an object **literal** with known keys; spread, computed keys
  and non-literal objects are **E-PANEL-PROPS-DYNAMIC** (same restriction as
  existing direct-access checks).
- Unknown keys are type errors.
- The return type is the precise panel class so the result can be stored and
  typed.
- `this.add` is available only inside `@Panel` classes; the free function
  `Ui.create(Type, props, parent?)` creates a root panel (section 7.4).

### 7.4 Lifecycle and cleanup (the main benefit)

- `Ui.create(Type, props?, parent?)` creates a panel and, **if it has no
  parent**, records it in the addon's panel list.
- When the addon stops or is re-included, the runtime removes all tracked root
  panels (`pnl:Remove()` if `IsValid`). Child panels die with their parent.
- `Ui.open(Type)` is the usual pattern for singleton windows: it closes the
  previous instance of that type from this addon first.
- Panels created through raw `vgui.Create` are not tracked. **W-PANEL-UNTRACKED**
  is emitted for raw root creation in code that is part of an addon.
- Fonts and materials are not freed (engine limitation, documented).

This is symmetrical to how timers and hooks are cleaned today, and is the one
UI feature that is hard to do correctly by hand in Lua.

### 7.5 What is intentionally missing

- No automatic data binding.
- No layout beyond `Dock`, `DockMargin`, `DockPadding`, explicit position/size
  and `layout()`.
- Panels not in the curated list can be created with
  `Ui.createRaw("DModelPanel", parent)` which returns an untyped panel and is
  tracked for cleanup; users are expected to extend via declaration merging.

## 8. 3D2D surfaces

### 8.1 Concept

A **surface** is a rectangle in the world on which 2D drawing happens. The
compiler, not the user, handles `Start3D2D/End3D2D`, scale, culling and
orientation.

```ts
@Client()
@Surface3D({
  pixels: [400, 200],        // size of the drawing area in surface pixels
  width: 40,                 // world width in source units; scale = width / pixels.x
  maxDistance: 600,          // skip drawing when farther than this (units)
  face: "world",             // "world" | "player" (billboard)
  ignoreZ: false,
})
export class ShopSign {
  @Font("Roboto", 48, 800) title!: FontId

  origin(): Vector | undefined { return SIGN_POS }      // undefined = skip this frame
  angles(): Angle { return SIGN_ANG }                    // used when face = "world"

  paint(ui: Ui) {
    ui.box(0, 0, 400, 200, BG, 12)
    ui.text("SHOP", 200, 20, WHITE, this.title, Align.Center)
  }
}
```

### 8.2 Generated code

For each `@Surface3D` class the compiler generates, in the client bundle:

1. A registration on `PostDrawTranslucentRenderables` (or `PostDrawOpaqueRenderables`
   when `translucent: false`; default is translucent) that for each frame:
   - calls `origin()`; returns if nil or if
     `pos:DistToSqr(EyePos()) > maxDistance²` (squared comparison, no sqrt);
   - computes `angle` (`angles()` for `"world"`, camera-facing for `"player"`);
   - computes `scale = width / pixels.x` as a compile-time constant;
   - starts 3D2D, calls `paint(ui)` with `Ui` switched to surface space
     (scale 1), ends 3D2D.
2. Development and release builds call `pcall(instance.paint, instance, ui)`.
   After a paint error Weld restores the UI viewport, resets `ignoreZ` if
   requested, calls `cam.End3D2D()` and rethrows the original error.
   **[verify]** Check the engine render state after a paint failure.
3. If `ignoreZ`, the generated code sets the depth state for the surface and
   restores it afterwards.

The orientation presets (which Euler rotations map the surface plane to the
view or to the world) are fixed in the runtime and covered by a fixture that
renders reference geometry; they are not user-visible parameters. **[verify]**
exact rotations and handedness on a real client.

### 8.3 Entity surfaces

For scripted entities (SENT), a method is decorated instead of a class:

```ts
@Surface3D({ pixels: [256, 128], width: 24, offset: [0, 0, 12], angle: [0, 90, 90], maxDistance: 400 })
paintDisplay(ui: Ui) { ... }
```

The compiler generates the call from the entity's draw path (`ENT:Draw` /
`ENT:DrawTranslucent` as appropriate) using the entity's position and angle plus
the constant `offset` / `angle`. This section depends on the SENT design
(see `design-sent-swep.md` when it exists) and must be designed together with it.

### 8.4 Interaction

Interactive 3D2D (buttons on a screen) needs a cursor in surface pixels.

```ts
paint(ui: Ui) {
  if (ui.hover(20, 20, 160, 48)) ui.box(20, 20, 160, 48, HOT)
  if (ui.pressed()) this.onClick()
}
```

- `ui.hover(x, y, w, h)` and `ui.cursorX/Y` are valid only inside `@Surface3D`
  paint methods and are type errors elsewhere.
- The cursor is derived from the player's aim ray intersected with the surface
  plane, converted to surface pixels. The runtime computes it **lazily, only if
  the paint method references `hover`/`cursorX`/`cursorY`/`pressed`** (decided
  at compile time by scanning the method).
- `ui.pressed()` is true on the frame the use/primary key goes down
  while the cursor is inside the surface bounds. The key is chosen by the
  surface option `interact: "use" | "primary"`. **[verify]** which engine hook or
  key query gives reliable edge detection for each key, and how
  `IN_USE` interacts with entities that also handle `Use`.
- Server-authoritative actions still go through the typed network layer; this
  design adds no client-trust shortcut.

### 8.5 Not covered

- Mouse cursor in world-space for a non-aimed player (spectating).
- VGUI panels rendered in 3D (`vgui.Start3D2D`). Possible later, only if
  needed.
- Texture render targets for cached surfaces. Mentioned only because it is
  the usual next performance step for complex signs.

## 9. Diagnostics

All are compile-time, reported through the existing diagnostic path.

| Code | Kind | Meaning |
| --- | --- | --- |
| E-UI-REALM | error | UI symbol used from server/shared code (already enforced by realm checker; named for clarity). |
| E-PANEL-CTOR | error | `@Panel` class has a constructor. |
| E-PANEL-NAME | error | `@Panel`/`@Surface3D` class is not a concrete named top-level export. |
| E-PANEL-PROPS-DYNAMIC | error | `add(Type, props)` or `Ui.create/open` with non-literal/spread props. |
| E-UI-UNREGISTERED | error | HUD decorators on a class not registered with an addon/gamemode/service. |
| E-UI-HUDSHOULDDRAW-DUP | error | `@HideHud` together with a manual `HUDShouldDraw` hook in the same class. |
| E-UI-ARG-LITERAL | error | Decorator argument that must be literal is not. |
| W-UI-ALLOC | warning | `Color(...)`/non-hoistable `rgba(...)`, table or closure creation inside a per-frame method. Heuristic; syntactic. |
| W-FONT-COUNT | warning | More than the allowed number of created fonts. |
| W-PANEL-UNTRACKED | warning | Root `vgui.Create` outside `Ui.create`. |

Warnings are advisory unless the project enables `warnings-as-errors`.

## 10. Bindings and generated code placement

- `@weld/drawing` keeps `Draw`/`Screen` and gains `Ui`, `Anchor`, `Align`,
  `rgb`, `rgba`, `@Font`, `@HudPaint`, `@HideHud`. Internally it is split into
  `index.ts` (HUD runtime + public barrel), `draw.ts`, `screen.ts` and
  `raw.ts`. The compiler stages only value-used barrel exports, so a HUD-only
  addon does not pull `Draw`/`Screen`; `Screen` remains a class and its
  `width`/`height` use a Lua metatable instead of accessors, avoiding the TSTL
  descriptor lualib.
- A new module (`@weld/ui`) holds Derma classes, `@Panel`, `Ui.create/open`
  and `@Surface3D`. Its files are split by control (`runtime.ts`,
  `panel-base.ts`, `decorators.ts`, one file per D-panel class) behind a
  public barrel; only used controls are staged. Splitting avoids pulling Derma
  typings and runtime into HUD-only addons and keeps unused controls out of
  Derma bundles.
- All new decorators are compile-time only: the runtime never reads decorator
  metadata. They must be added to the compiler's accepted decorator list
  (currently only Weld decorators are accepted).
- Runtime sections (`UiRuntime`, `PanelRegistry`, `Surface3DRuntime`) are
  designed as independent sections, each included only when referenced from
  the realm's code; the current implementation shares the `Ui` runtime in
  `@weld/drawing` (see section 12).

## 11. Compatibility

- `Draw`, `Screen`, `Draw.font` and existing examples keep working unchanged.
- `Screen.anchor` and `Draw.measure` (which allocate) remain, with documented
  non-allocating alternatives (`ui.at`, `ui.textWidth/Height`).
- New decorators are rejected by older compilers with the existing "only Weld
  decorators are accepted" error; there is no ABI or `Weld.toml` change.
- Panel class names are prefixed by addon name, so two addons cannot collide in
  the `vgui.Register` namespace.

## 12. Size and performance budget

Rules from the project apply: generated bytes must be justified.

- Each runtime section must have a measured size reported by the benchmark
  runner. Initial targets (to be confirmed by measurement): `UiRuntime` under
  about 1.5 KB, `PanelRegistry` under about 1 KB, `Surface3DRuntime` under about
  1.5 KB. These are **targets, not measurements**.
- An addon that uses none of these features must produce byte-identical
  output compared to before the feature.
- Per-frame paths: zero table or closure allocation in `Ui` calls, `@HudPaint`
  wrappers and `@Surface3D` wrappers (verified by a Lua mock that counts
  allocations through a metatable/`collectgarbage("count")` probe).
- Inlined lowering versus shared helpers is decided by measuring generated
  size on the benchmark and on Modern HUD.
- **Implementation note (2026-12-27):** `pnpm bench:ui` records whole-bundle
  feature costs. After the 2026-12-27 split, client deltas are +11,550 B for
  HUD (18,875 B total), +32,102 B for Derma (39,427 B) and +11,873 B for
  Surface3D (19,198 B) against the 7,325 B baseline. A UI-only addon omits the
  legacy `Draw`/`Screen` slices and the descriptor lualib; Derma carries only
  the used controls and panel runtime beyond the shared drawing runtime. The
  separate section targets above are still not met as isolated sections because
  the shared `Ui` runtime lives in `@weld/drawing`; `@Surface3D` is
  compile-time-only and does not pull the Derma runtime. The `pcall` around `paint` uses a direct function
  reference rather than a per-frame closure. See §16 for the scope of manual testing.

## 13. Testing strategy

A dedicated server has no renderer, so **UI cannot be validated by the
automatic server acceptance run**. The strategy is therefore:

1. **Compiler tests.** Implemented in `tests/hud.test.ts`,
   `tests/derma.test.ts` and `tests/surface.test.ts`: hoisted colors, Ui
   wrappers, `@HideHud`, `@Panel` registration, `add(...)` and `Ui.create/open`
   expansion, `@Surface3D` error recovery in both build profiles, and the diagnostics
   in section 9.
2. **Mock engine tests.** Implemented with dedicated recording stubs:
   `tests/derma.lua` (base-first Init, props, `Ui.open` replacement, root
   cleanup and ShutDown), `tests/surface.lua` (culling, scale, world/billboard
   orientation, balanced cam calls, IgnoreZ restore, development and release error recovery and Ui
   viewport restoration) and the HUD additions in `tests/sdk.lua`; all run
   under Lua 5.1 and LuaJIT.
3. **Allocation tests** for per-frame paths (section 12): the HUD allocation
   probe runs in `tests/sdk.lua`; the panel/surface paint scan covers
   `W-UI-ALLOC` for their per-frame methods.
4. **Manual client checklist** (owner): see section 16. The owner reported a successful session. Specific checks for
   real-client rendering, input, font count across resolutions, reload while
   open, 3D2D orientation/blur and error recovery are not verified by this
   checkout.

## 14. Open questions

1. **Panel class lowering.** How exactly should the compiler bypass TSTL's class
   emit for `@Panel` classes while still letting TypeScript check `this` and
   `super`? Options: emit the class normally and copy methods into a table;
   transform the class to an object literal in the staged graph. Needs a small
   spike before committing to either.
2. **Property decorators.** `@Font` introduces the first field decorator;
   confirm no conflict with parameter-property DI handling.
3. **`Ui` as parameter vs global.** Passing `ui` into paint methods is explicit
   and typed; a module-global `Ui` is shorter. The design chooses the
   parameter so that 3D2D can swap the unit scale without hidden state.
4. **Reference resolution.** 1920×1080 matches current `Screen.scale`
   defaults; ultrawide handling (scale by height only?) is undecided.
5. **Which Derma panels** belong in the first typed set and whether their
   setter/callback tables are generated from the GMod Wiki or curated by hand.
6. **Interaction input.** Which key/hook model gives reliable press detection
   for 3D2D surfaces without conflicting with `Use` handling (**[verify]**).
7. **3D2D inside `ENT:Draw`.** The exact draw hook and translucency rules for
   entity surfaces depend on the SENT design.
8. **Hot-reload of fonts.** Fonts cannot be freed; decide whether re-including
   an addon reuses or re-creates them (current `Draw.font` cache behaviour is
   the reference).

## 15. Approved decisions (2026-12-26)

These decisions close the open questions in §14. They are the contract for the
1.2 implementation.

1. **Panel class lowering.** Emit-and-copy: @Panel classes remain ordinary
   TypeScript classes for type checking, and the generated registration copies
   their methods into a plain VGUI definition table registered with
   `vgui.Register("<addon>.<Class>", table, base)`. The engine base name is
   the literal decorator argument; `BaseClass` is populated from
   `vgui.GetControlTable(base)`. `super.<lifecycle>(...)` delegates to the
   engine base method; panel code sizes are real pixels, with explicit
   `px(n)` available. The compiler rejects a constructor (`E-PANEL-CTOR`).
   Property fields use compiler lowering tags instead of runtime setters:
   `@set SetTitle` for property assignment in panel code and
   `@callback DoClick` for callback assignment in `add(...)` props.
2. **Field decorators.** `@Font` is the first field decorator. It is a
   compile-time-only decorator declared by the SDK; DI parameter decorators
   are unaffected. The compiler reads literal family/size/weight arguments,
   validates them (`E-UI-ARG-LITERAL`), and emits startup and
   `OnScreenSizeChanged` field assignments; it does not emit runtime decorator
   calls.
3. **`Ui` parameter.** Paint methods receive an explicit `ui: Ui` parameter.
   The runtime keeps the singleton and the reference-pixel scale/state; the
   explicit parameter lets 3D2D switch to surface pixel space without a
   hidden global mode. `ui` is a reference-pixel drawing context, and
   `ui.raw` is the existing `Draw` table (real pixels). The compiler may
   replace calls on a statically known `Ui` with direct helpers when the
   measured generated size is smaller; a runtime helper implementation is
   allowed and must be measured against the §12 budget.
4. **Reference resolution.** The reference viewport stays 1920×1080 and the
   scale stays `min(ScrW()/1920, ScrH()/1080)`. Ultrawide therefore scales by
   the limiting dimension, matching the existing `Screen.scale` default; this
   is documented and may be revisited only with a measured need.
5. **Typed Derma set.** The first `@weld/ui` set is `DTextEntry`,
   `DScrollPanel`, `DListView`, `DComboBox`, `DCheckBox`, `DNumSlider`,
   `DImage` and `DProgress`, on top of the 1.1 `Panel`/`DFrame`/`DLabel`/
   `DButton`/`DPanel` controls. Other Derma classes remain reachable through
   declaration merging and `Ui.createRaw`.
6. **Interaction input.** `hover`/`pressed`/`cursorX`/`cursorY` are not
   released until the input model is verified on a real client. The first
   1.2 surface implementation provides class-level drawing, distance culling,
   orientation, balanced `Start3D2D`/`End3D2D` and development and release error recovery; the
   interactive fields stay on the manual client checklist rather than
   shipping an unverified input binding.
7. **Entity surfaces.** Class-level `@Surface3D` is implemented first.
   SENT-method surfaces wait until the SENT draw-path and translucency rules
   are confirmed by the manual client checklist; the method decorator is not
   advertised as stable until then.
8. **Fonts.** The shared font cache is keyed by `family|px|weight` and is
   shared across Weld addons in the Lua state; fonts are never freed by the
   engine. Re-including an addon reuses the cache. `@Font` fields are
   refreshed on startup and `OnScreenSizeChanged`; the defined font-count
   guard is a warning (`W-FONT-COUNT`) when an addon exceeds the initial
   target of 24 distinct fonts.

## 16. Manual client checklist (from §14 [verify] items)

The project owner reported a successful live client session. No per-item
results or build identifier were recorded, so the boxes below track separate
regression checks, including the updated release error path.

Run on a fresh client with a resolution change and an addon reload after each
change. These checks are required before calling UI verified in docs:

- [ ] HUD scale at 1920×1080, 1600×900 and an ultrawide resolution; no unit
      arithmetic in addon code; `ui.at` resets between paint calls.
- [ ] Font count and appearance after resolution changes; re-include reuses
      cached fonts; the >24 font warning appears once.
- [ ] `@HideHud` hides only the named default HUD elements while alive; a
      manual `@Hook("HUDShouldDraw")` in the same class is rejected.
- [ ] Derma: reload while a window is open removes tracked root panels; a
      child panel dies with its parent; `Ui.open` closes the previous instance;
      raw `vgui.Create`/untracked warning behaviour.
- [ ] Derma controls: text entry, list, scroll, combo, checkbox, slider,
      image, progress and base panel property setters/callbacks behave.
- [ ] 3D2D: sign at several distances/angles, billboard orientation, scale and
      blur, balanced `Start3D2D`/`End3D2D`, development and release error recovery inside `paint`,
      and `ignoreZ` restore.
- [ ] Interaction (`hover`/`pressed`/cursor) after its input model is
      verified; until then it remains unimplemented.
- [ ] Coexistence with another HUD addon and with the existing `Draw`/`Screen`
      helpers.
