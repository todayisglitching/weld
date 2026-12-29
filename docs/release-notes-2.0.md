# Weld 2.0.0

A general-purpose TypeScript→GLua transpiler and Cargo-style CLI. It is
not an RP or DarkRP framework. Native projects require no runtime SDK.
Install [weld-gmod](https://www.npmjs.com/package/weld-gmod) with `npm install -g weld-gmod`.

## Changes

- `weld new my-addon` now creates a bare native TypeScript addon.
  `weld new my-addon --sdk` selects the optional managed decorator template.
  Both remain ordinary GLua addons.
- Managed bootstrap and generated registration are emitted only when
  actually required. A plain native scaffold can build with 0 B of managed
  runtime and 0 B of registration.
- New manifests use explicit SDK dependencies; use `weld add weld-network`,
  `weld add weld-ui`, etc. `weld tree` shows built-in library versions.
  Older manifests retain compatibility. External path/Git libraries remain
  independent and can themselves be pure TypeScript.
- Physical server/client realm separation, deterministic splitting of large
  bundles and registration into ≤64,000-byte Lua files, private release maps
  keyed by build ID, and package/CLI diagnostic improvements.
- Optional libraries: typed versioned records and RPC; server-side SQLite
  transactions; UI/Derma/drawing; validated config; RU/EN i18n; opt-in
  admin/DarkRP/MySQLOO adapters. None is required by native projects.

## Maintenance changes within 2.0.0

An earlier maintenance run passed 212 tests. The final gallery and packaging checks passed
21 focused tests including delayed replies and compiled replica updates.
The 16 workspace projects build with --release --locked --offline.

- Managed to bare transitions run the prior disposer from the generated
  autorun or gamemode loader. Use the loader when reloading. Executing a
  bare realm file directly bypasses cleanup. Bare modules still run without
  an ABI registry. Quoted helper names no longer opt into a managed runtime.
- New projects include both VS Code and Zed tasks. Existing tasks are kept.
- `Network.rpc().handleAsync` supports one delayed response. `Network.replica`
  orders snapshots and changes. `Network.monitor()` enables local counters.
- In derma-panel run `weld_ui`, `weld_ui_inspect` and `weld_sign_use`.
  Check sorting, keyboard focus, scale changes and the gallery in game.
  The sign opens local UI only.
- **Inventory upgrade**. Back up SQLite before startup. Migration 4 copies
  existing metadata into a table with 8-bit job IDs. Preserve numerical IDs
  when adding jobs. Deploy both realms together (`snapshot_v4`, `apply_v4`).
  Rolling back requires restoring the matching database and addon.
- Earlier engine results predate this maintenance pass. The new checks use
  compiled Lua, mock realms, and Node SQLite.

## Compiler and SDK maintenance

The compiler separates hook checks, UI lowering, SDK usage and inspection
from realm traversal. Registration has dedicated service, method, entity and
UI modules. The release files of all 16 workspace projects matched byte for
byte before and after the split. See the [compiler map](architecture.md#where-to-change-the-compiler).

Use `pnpm sdk:generate` to rebuild core and the hook reference offline.
`pnpm check` verifies both outputs. [SDK maintenance](bindings.md#maintaining-the-sdk)
also covers Wiki imports and per-class reports. The 2.x maintenance releases retain
0.1 SDK requirements and plugin ABI 2.

## Migration

Existing source projects keep their manifests and managed ABI 2.
The SDK contract versions remain independently versioned at 0.1.0.
The new default template and explicit dependencies apply to new projects;
no existing code is rewritten. Restart an existing game once if replacing a
formerly managed live addon with a raw one, because raw callbacks have native
engine lifetime. See [CLI](cli.md), [stability](stability.md) and [limitations](limitations.md).

## Verified

- On 2026-12-29, all 238 Linux tests passed, including npm release version selection. The published `weld-gmod@2.0.0` built all 16 workspace projects with `--release --offline --locked`.

- Initial 2.0 regression: **210/210**, no failures, skips or cancellations.
  Real offline package installation from the 2.0 tarball builds native,
  managed and optional UI/i18n code; installed-layout regression guards SDK
  declaration emission when sources are inside node_modules. The local
  internal checkpoint is excluded from distributable packages.
- Actual native, managed and optional i18n packages on a dedicated GMod engine.
- Actual clean GMod client over LAN: native client bundles **527,125 /
  2,042,088 / 5,072,170 bytes**, 11/43/107 files, largest 63,994 bytes.
  All three downloaded and executed; repeated successfully after level change.
- Real client/server versioned RPC returned 42; real native/managed commands;
  real Derma creation and programmatic button interaction at 1280×720.
  No Weld error markers in those two sessions.
- API member-name inventory gate against checked-in snapshot (not signature or engine behavior coverage), deterministic large
  build/map probes, bilingual docs and npm packaging.

The actual test used one human and zero bots, not 64/128 real clients.
No claims are made for live native MySQLOO/CAMI, visual input/4K UI,
multiplayer capacity, frame timing or traffic. See the exact
[engine/client acceptance record](../tests/acceptance/universal/live-result.md).
