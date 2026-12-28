# HUD and Derma

Build only the UI you need: `weld-drawing` for HUD/3D2D drawing, `weld-ui` for reusable Derma controls. The examples below are actual source files. Start with a HUD, then open a virtual list, then inspect the gallery. Browser demos are illustrations, not GMod performance measurements.

## Draw a HUD

Use `@HudPaint` for frame-driven drawing. Place colors and fonts on the class. `ui.at` sets the anchor for subsequent calls. HUD coordinates use a 1920 × 1080 reference viewport.

::: details Source: index.ts
<<< @/../examples/modern-hud/src/index.ts
:::

## Build a job browser

Install `examples/derma-panel` and run `weld_jobs`. Switch the filter from **Все** (All) to **Службы** (Services). Pick a job, close the window and reopen it. The selection stays local. A real job change needs a server decision.

| Helper | Use |
| --- | --- |
| `createTheme()` | Build colors and radius once. Pass overrides for individual tokens. |
| `paintButton` | Paint a DButton with empty native text and pressed, disabled, hover and selected states. |
| `dp(value)` | Convert reference lengths to physical pixels. Reapply on resize. |
| `layoutRow / layoutColumn` | Divide a rectangle equally among undocked children. |
| `layoutGrid` | Fit columns by minimum width. Returns content height. |
| `Ui.find` | Reuse a hidden window. `Ui.open` replaces an existing instance. |

## Virtual lists and grids

The interactive browser demo below uses separate web components; it illustrates search and recycling, not actual GMod frame timing.

<JobListDemo />

Run `weld_jobs_stress` with 1,500 generated entries. Scroll to the bottom,
select #1500 and search for `#1500`. Clear the search. The selection survives
even as the panel displays other jobs. The web demo uses a separate browser
implementation.

Create `VirtualGrid(host, create, bind)` with a child factory and a binder
that replaces the item data on each reused card. Call `setItems` for a new
collection (`setItems(items, false)` retains the scroll offset) and `refresh` for a selection change. Call `layout` on resize,
`update` in Think and `wheel` on mouse wheel input. Use the viewport width
as the minimum cell width for a list. The mock test uses up to nine cards
for this example. Actual rendering costs require a client test.

See [state and motion](./motion) for an example of subscriptions and notifications.

::: details Source: jobs.client.ts
<<< @/../examples/derma-panel/src/jobs.client.ts
:::

## Scoreboard

Run `weld_scoreboard` for the live player list, or `weld_scoreboard_stress`
for 128 generated rows. The example uses native player data, only reads it
while open, updates on change and retains the scroll position. The stress
test uses at most 12 recycled row panels; actual frame times are unmeasured.
The commands do not change the default scoreboard.

::: details Source: scoreboard.client.ts
<<< @/../examples/derma-panel/src/scoreboard.client.ts
:::

## Product catalog

`weld_catalog_stress` creates 1,500 local products, uses at most 24 recycled
cards in the mock, and supports literal Cyrillic search, filter buttons and
Enter to select the first result. Set `weld_catalog_scale 1.2` and reopen to
change geometry and fonts. `styleInput`, `paintCard`, `layoutWrap` and `uiScale`
are optional helpers; native inputs remain available. No purchases are sent.

::: details Source: products.client.ts
<<< @/../examples/derma-panel/src/products.client.ts
:::

## Check the result

Check Cyrillic text at 720p and 4K. On reload, tracked roots should disappear. Run `weld_example_panel` for standard controls. The 3D2D sign in this addon displays information only.

[Try drag and drop and confirm a swap](./inventory).

## Gallery and UI inspection

Run `weld_ui` in the `derma-panel` example. Open the catalog, then the
scoreboard. Click the ping header twice to reverse the sort order.
`weld_ui_inspect` prints the size and visibility of each tracked root in
this addon, plus mean and peak gallery layout time in milliseconds since
the previous sample. A hidden panel may be intentionally retained for reuse.

`layoutFlex` arranges a row or column in physical pixels. Each item starts
at `basis`, shares spare space according to `grow` and can limit its cross
axis with `cross`. Oversized bases shrink proportionally. Resolve
`typography` and `breakpoint` on resize. Pass a font getter to `styleButton`
to change fonts without recreating the button.

::: details Source: gallery.client.ts
<<< @/../examples/derma-panel/src/gallery.client.ts
:::

## 3D2D pointer

Stand on the negative X side of the sign at (0, 0, 180). Aim at its front
within 96 units and run `weld_sign_use` to open the local gallery.
`surfaceHit` returns pixel coordinates and distance for the front face.
The example checks obstruction separately. For any gameplay action, verify
position, reach, visibility and permissions independently on the server.

Type “Проф” in the gallery and press Enter. Toggle “Загрузка” to preview
static `paintSkeleton` placeholders instead of status messages.
`styleSwitch` retains native DCheckBox behavior. `paintIcon` draws check,
plus, minus, close and next without external assets.
