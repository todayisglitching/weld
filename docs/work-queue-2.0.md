# Weld 2.0 validation history

These notes record the December 2026 development builds, starting at `c9c8bc0`.
See [release notes](release-notes-2.0.md) for the scope of the final checks
and [UI regression checks](design-ui.md) for manual testing.

## Checkpoint 0

- Previous iteration: DarkRP public demo removed (adapter regression retained), dynamic scoreboard with 128 synthetic rows, payroll recovery fix. `pnpm test` 194/194; `pnpm check`, `pnpm coverage`, all 16 examples, paired EN/RU docs and size probe passed. Real client FPS is unmeasured.

## Ordered gates

1. **1.3 UI** — typed reusable input/card/button/modal helpers from real examples, optional user scale, native keyboard focus, wrapping; 1,500-product virtual catalog with search and bounded controls. Test both Lua VMs and unchanged minimal bundle. Then isolated client captures/input at 720p, 1080p, ultrawide and 4K. Separate design of interactive 3D2D/SENT (reach/server permission, focus, errors); no unsafe server writes from UI. Client captures and actual frame timings remain separate from mock counts.
2. **1.4 compiler** — reproducible 500 KB, 2 MB, 5 MB generated workload; file size <=64,000 bytes, deterministic order and maps, split registration/oversized module diagnostics without ABI break. Private release maps keyed by artifact ID, never ship maps in distribution. Measured profiling before warnings. Clean client transfer must be tested separately.
3. **1.5 networking/data** — bounded record/nested record-array schema with depth and bit budget, old scalar layouts untouched; protocol version and bounded RPC request lifecycle/timeout. Malformed/truncated/reordered/reconnect tests. SQLite/MySQLOO idempotence/collision and concurrent recovery; live network data and native driver tests separately.
4. **1.6 integration** — design GM override vs hook and explicit base call; inherited gamemode/third-party ordering; validated operator settings and plural localization. Document practical Workshop delivery and release diagnosis. CAMI/admin/DarkRP adapter live checks are separate, do not resurrect DarkRP public demo. Optional external adapters only after their libraries are verified.
5. **2.0 candidate** — independent compiler and CLI: bare default, explicit opt-in SDK packages, no managed runtime for native projects; ordinary external path/Git libraries, physical realms, reproducible splitting/maps, compiled npm CLI, full regression suite and isolated actual engine smoke. RP-specific proofs and 64/128-player measurements are optional product/library claims, not mandatory release scope. Do not claim real client delivery until it is observed.

## Product catalog

1.3 first vertical implemented: product catalog, input/card styles, wrapping, bounded scale, focus and Enter, mock pool bound of 24. Focused `tests/derma.test.ts`: 9/9, both Lua VMs. The first unused-slice assertion falsely matched the existing drawing `uiScale` variable; qualified the export and reran successfully.

## Checkpoint 1 — 1.3 and 1.4 code

- 1.3: `pnpm check`, `pnpm docs:build` (14 pairs), `pnpm bench:ui` (minimal Derma unchanged at 39,976 B), locked/offline release of all examples passed.
- 1.4: `tests/split.test.ts` 5/5, 220 classes split into multiple client/server registration pieces, service identity/startup/reload and runtime mapping in both Lua VMs. Large benchmark passed 528,138 / 2,042,834 / 5,072,340 bytes, 11/43/107 files, largest 63,975, all loader/source map/release digest checks. Initial 107-import single module hit the Lua 200-local limit; bounded aggregation solves fixture, not arbitrary modules.
- Private release maps tests: exact release bytes, archive identity stable for same inputs, different comment-only source positions get different IDs, old map survives clean, CLI works. Combined split/error-map 8/8. No live client transport measured.

## Checkpoint 2 — versioned networking

- `tests/network.test.ts` 9/9. In addition to original wire layouts, nested fixed records, record arrays, version mismatch, malformed sizes/values, descriptor snapshot and bounds are verified. RPC pending limit, sender separation, out-of-order replies, stale/replay, cancellation, timeout, hot reload and type inference pass; actual generated addon exercised in two isolated Lua realms under both interpreters (`tests/rpc.lua`). No live transport, no durable exactly-once claim.

## Checkpoint 3 — GM and operator SDKs

- `tests/gamemode-methods.test.ts` 2/2 (both Lua VMs): GM method override, defining base callback, independent hook ordering, reload/owned teardown and diagnostics. Actual engine inherited mode/third-party check pending. `tests/operator.test.ts` 2/2: strict server-only JSON and RU/EN plurals, path validation/fallback/errors. Updated CLI package allowlist and generated lock through resolver; no hand edits. All examples release build passed after exported array/record descriptor TS4023 fix.

## Checkpoint 4 — compiler scope

- Weld is an independent TS→GLua compiler/CLI with
  optional libraries. No RP gameplay project is a release dependency.
  Reference RP and its inspector are isolated experimental prototypes, not
  public examples, workspace members or npm artifacts. Their first compilation
  succeeded; actual engine boot did not reach gameplay in a network-isolated
  disposable container. Container stopped; user SRCDS was never started or
  changed. No live-player claim.
- Native default scaffold, optional managed `--sdk`, automatic bootstrap
  omission when no registration/cleanup is referenced. New manifests require
  explicit SDK deps; legacy manifests keep compatibility. The three dedicated
  integration tests pass in Lua 5.1/LuaJIT: native CLI, add/remove i18n,
  independent path library. Initial bare hook template produced two warnings;
  replaced with a shared native command; warnings-as-errors passes.
- New release gate: compiler/CLI/package/realm/dependency independence,
  reproducible outputs + diagnostics, all existing optional SDK regressions.
  RP-specific and 64/128 real-player claims are no longer mandatory release
  criteria; engine smoke remains distinct and actual claims require actual data.

## Checkpoint 5 — universal compiler verification

- Raw large client: 22 modules / 110 KB of fixture string data split below
  the 64,000-byte file limit; all 22 map back to their own TS files; server
  marker physically absent from client and vice versa. Both Lua VMs pass.
- SDK catalog centralized at `packages/package-manager/sdk.ts`; the tree
  shows declared optional package versions and requirements. Corrected
  digit-containing i18n alias and retested add/remove successfully.
- Package layout smoke: compiled npm-dist CLI creates and builds a native
  project; both realms 987 B with runtime 0 B / registration 0 B.
- `pnpm coverage`: 2,719 members, zero missing (2,609 checked). RU/EN
  documentation passed, and managed UI size stayed 39,976 B client /
  879 B server (unused server runtime removed).
- Actual isolated dedicated GMod engine: three independent native,
  managed (DI) and i18n packages loaded; native and managed commands
  executed before and after level reload; `WELD_ABI_BOUNDARY_OK`.
  Network-isolated Docker; no published ports or original server changes.
  The first attempt lacked stock valve.rc and redirected terminal output;
  manual map load in an interactive console resolved it. Reproducible
  fixtures and steps: `tests/acceptance/universal/README.md`.
- Two tests assumed implicit decorators and a shutdown hook in an empty
  server realm. Both passed after their expectations were updated for the
  optional SDK. An interrupted run with 115 passing tests was superseded
  by the full run below.

## Client acceptance — 2026-12-28

- Full regression passed 208/208, with no cancellations or skips.
- Actual dedicated test server and clean disposable x86-64 GMod client:
  no local addons, separate cfg/cache/data. Native 500 KB / 2 MB / 5 MB
  generators output 527,125 / 2,042,088 / 5,072,170 bytes with 11/43/107
  files and largest file 63,994 bytes. All three execute in client twice
  after first transfer and level change. Two real RPC round trips (42),
  real native/managed commands and actual Derma creation/button callback
  at 1280×720 pass, no Weld errors. One human/zero bots, not 64/128 proof.
  See `tests/acceptance/universal/live-result.md`.
- Direct client launch did not open a usable window; existing Steam
  Soldier+Scout runtime and Wayland settings solved this without changing
  the user's configuration. Created test client and server stopped;
  disposable 14G logical copies removed; original server remains stopped.
- Compiler scope verified. Local version moved to 2.0.0; managed ABI 2
  and SDK contract 0.1.0 unchanged. Final release checks include native
  `timer.Simple` and `RunConsoleCommand` declarations discovered in
  client fixture preparation.

## Release packaging regression and fix

- 209/209 full test pass after local 2.0 metadata and native API declarations.
- True offline install from the 2.0 tarball exposed a bug missed by the old
  dry-run/version-only test: TypeScript skips declaration emit for source
  modules resolved as external libraries under node_modules. The compiler
  now promotes only reachable authorized SDK/project TS source files to
  roots when needed, not arbitrary dependencies or unused SDK entries.
- Real installed tarball on the same filesystem as the local pnpm store
  successfully built native (0 B runtime), managed and optional UI/i18n
  projects offline; installed CLI version 2.0.0. First tmpfs install could
  not reuse the existing pnpm store and was not a compiler failure.
  Added installed layout regression, focused package tests 2/2 passed.
- Both public UI examples now explicitly declare drawing/UI; workspace lock
  regenerated by CLI and verified all 16 release builds locked/offline.
  The installed `weld --version` is 2.0.0; native project 1008 B
  each realm, 0 B runtime/registration, proper `weld test` syntax checks.

## 2.0.0 complete locally — 2026-12-28

- Final whole suite after installed-path fix and strict UI manifests:
  **210 passed, 0 failed, 0 cancelled, 0 skipped** (214.375 s).
  Installed-layout regression and package allowlist (internal queue excluded)
  passed. `pnpm check`, API coverage against pinned snapshot (2,609 checked,
  0 missing), final bilingual docs and managed large deterministic benchmark
  passed. All 16 workspace examples release/locked/offline.
- Actual installed 2.0 tarball (offline) builds native, managed and optional
  UI/i18n. The installed `weld --version` reports **2.0.0** and creates,
  builds and parses a bare project (1,008 B per realm, zero runtime/
  registration). No mandatory game framework or RP dependency.
- Actual clean client acceptance and map reload recorded in
  `tests/acceptance/universal/live-result.md` (one human, zero bots).
  Remaining optional measurements: real 64/128-player capacity, visual/
  manual focus at further resolutions, frame timing, network traffic and
  native third-party drivers; no such claims.

## Maintenance closeout — 2.0.0

- Code reorganized in place, no change to ABI or dependency versions.
  Lifecycle detection and loader cleanup have a standalone regression.
- Full suite passed 212/212. Final gallery indicators, search and packaging
  rechecked with 21 focused tests. Lua 5.1/LuaJIT, type-check, API gate,
  locked offline examples, benchmark suite and paired docs passed.
- Inventory uses schema 4 and snapshot_v4/apply_v4. Back up the database
  and update both realms together. See release-notes-2.0.md.
- Previous clean-client evidence applies to the earlier build. This pass
  did not touch a server or verify native MySQLOO or live input.
