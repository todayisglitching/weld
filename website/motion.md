# State and motion

Learn three pieces of UI behavior in this order: state subscription, feedback animation, then cleanup. A hidden panel may still exist; remove its listeners when it no longer displays the data.

## Try a counter

Paste this complete example into a new addon's `src/index.ts`, build and
install it. Run `weld_counter`. Each click updates the window title and
replaces a temporary message.

<!--@include: ../docs/drawing.md#counter-->

## Subscribe once

`UiState.watch` delivers the current value immediately. Keep its return
value and call it in `onRemove`. A hidden frame can live longer than the
screen it displays. If closing only hides the window, unsubscribe in
`OnClose` and bind again when showing it. Hiding with `SetVisible(false)`
requires explicit cleanup. `set` skips equal values. For objects, pass a new
reference. State lives in the current Lua instance.

## Control feedback

- Use `styleButton(button, theme)` for a fixed label. The click handler stays
  intact. For pooled cards, keep one `ButtonSkin` per button and reset it
  when changing records.
- `Tween.to(target, seconds)` changes direction from the current value.
  Read `value()` during painting. `snap(value)` jumps immediately.
- `Toast.show(message)` replaces the previous notice for 1.8 seconds.
  Draw it with `paint` in the panel's `paintOver`. Use `dismiss()` on close.

## Test a recycled card

Run [weld_jobs_stress](./ui#virtual-lists-and-grids). Select #1500 and click
**В избранное** (Save favorite). Open **Избранное** (Favorites), remove the
entry and check the empty state. Favorites survive closing and reopening
the frame. Removing it or reloading the addon clears them.
