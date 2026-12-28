# Weld development state

Last updated: 2026-12-28 (Asia/Yakutsk). This file exists so work can resume
without reconstructing the state of the Weld release.

## Current state

The 2.0 maintenance pass keeps ABI 2 and the CLI version. The current
contracts and manual checks are in docs/release-notes-2.0.md. Earlier counts
and size measurements below describe historical checkpoints.

The read-only scoreboard in `examples/derma-panel` now has live and synthetic
128-row modes (`weld_scoreboard`, `weld_scoreboard_stress`). The mock runs
exercise scroll retention, recycling and cleanup; actual client timings are
not measured. The inventory payroll invalidates its cache after a SQLite
error, retries loading after five seconds and resumes the normal salary period
without replaying an uncertain transaction or requiring a menu visit.

The optional `weld-darkrp` library registers jobs on `loadCustomDarkRPItems`.
The isolated adapter regression test uses a simulated job registry in both realms.
The deployable DarkRP example and website pages have been removed. Live integration is unverified.

Native user group APIs live in core. SteamID lookups in `util.GetUserGroups()`
can be absent. The optional `weld-cami` probe uses upstream CAMI 20260927
in the Lua harness. A local offline check also exercised the server installation's
`player_auth.lua` with simulated players and settings. Live GMod and third-party
admin mod integration remains unverified.

Optional integrations now live in `libraries/`. The standalone `weld-mysqloo`
library and console probe target MySQLOO 9.7.6. Tests run the generated
server bundle against mock driver events. Native driver and real database
verification remain pending. The 16-member example workspace stays independent.


The current working tree builds 16 examples and all five project
templates. The bundled SDK dependency contract remains `weld-core = "0.1"`
(version 0.1.0), so existing manifests keep resolving. Plugin ABI 1 was
removed in 0.3. Current builds emit only ABI 2. ABI 2 now also carries
optional-dependency metadata; required-dependency semantics and diagnostics are
unchanged, and 0.3 ABI 2 plugin bundles keep the same ABI but have no optional
metadata and retain legacy optional scheduling. Plugins compiled by 0.2 must be
rebuilt to share services with current addons. The roadmap 1.1 GMod API coverage
pass and the 1.2 UI pass are implemented in this checkout (unreleased): full
library/class/object, UI/Derma and sandbox declarations, a pinned wiki snapshot
with an offline coverage report, a typed `File` handle, split-aware
`weld inspect`, and HUD/Derma/class-level 3D2D support (`Ui`, `@Font`,
`@HudPaint`, `@HideHud`, `@Panel`, `@Surface3D`, `@weld/ui`). A 2026-12-27 size
pass split the drawing and UI SDKs so UI-only addons no longer stage legacy
`Draw`/`Screen` or the TSTL descriptor helper lualib, and unused Derma controls
stay out of bundles (see `docs/performance.md`). The owner reported a successful real
client session. Individual UI results and the exact build were not recorded.
Interaction and SENT-method surfaces remain deferred.

The latest fixes measure native Vector/Angle reads via `net.BytesLeft()`
and budget up to 69 bits each. Both build profiles unwind 3D2D after a paint
error. `tests/examples.test.ts` compiles standalone TypeScript documentation
examples marked with `<!-- weld-check -->`. The main
flows work end to end in this checkout:

- `weld new` / `weld init` / `weld build` / `weld build --release` /
  `weld check` / `weld dev` / `weld watch` / `weld clean` / `weld test` /
  `weld doctor` / `weld inspect` / `weld map-error`;
- `weld add` / `weld remove` / `weld update` / `weld tree` / `weld install`;
- path and Git dependencies, transitive resolution, cycles, version conflicts,
  workspaces, `Weld.lock`, `--locked`, `--offline`, Git cache and deterministic
  resolution;
- strict TypeScript front end with realm analysis, generated registration,
  client/server physical split, emitted-Lua marker tests and automatic module splitting with a
  64,000-byte limit per client file;
- runtime lifecycle and cleanup, DI, ABI 2 dependency scheduler, typed
  networking, drawing helpers, expanded typed GMod bindings and the roadmap
  1.1 GMod API coverage surface;
- examples `hello-world`, `welcome`, `modern-hud`, `shared-library`, `economy`,
  `shop`, `minimal-gamemode`, `hook-showcase`, `sent`, `swep`, `config`,
  `net-v2`, `derma-panel`, `arena`, `toolbox`, `inventory`;
- templates `addon`, `gamemode`, `library`, `plugin`;
- Zed/VS Code-compatible generated `tsconfig.json` and Zed settings/tasks;
- docs and README files, Rust-style English docs and a Russian quick start.

`pnpm add -g .` has been run in this environment; `/home/alex/.local/share/pnpm/bin/weld`
points at this checkout. Dependencies are installed in `node_modules` from
`pnpm-lock.yaml` (TypeScript 5.9.3, TypeScriptToLua 1.34.0, smol-toml 1.9.1,
semver 7.8.6, Node type packages).

The project is under Git. `git init` succeeded in this workspace; the baseline
commit is `Weld 0.4` (3dc96fa), followed by logical commits for the acceptance
stand and later stages. `.gitignore` excludes `node_modules`, build output,
the generated example tsconfigs and environment metadata directories.

## Verification completed

- `pnpm check` — TypeScript no-emit check: passes.
- `pnpm coverage` — pinned wiki snapshot coverage: 2,719 members, 0 missing,
  106 deprecated and 4 menu-only exclusions.
- `pnpm test` — the previous 194-test checkpoint passed on Linux (2026-12-28; 0 failures, 0 skips) with Node 26.13.1, Lua 5.1.5 and
  LuaJIT 2.1.1795119671. Includes:
  - SQLite store migrations, bound injection text, reopening, schema checks and
    rollback against Node's SQLite, plus F4, persistent jobs, payroll, purchases, Steam authentication and failed-write
    paths in the Lua 5.1/LuaJIT mock harness (see `docs/storage.md`);
  - compiler classes, inheritance, generics, decorators and SDK aliasing;
  - realm analysis, final Lua marker checks, physical exclusion, direct hook
    event checks, type-only imports, assets and deterministic release output;
  - dependency resolution with a local Git repository, offline cache,
    workspaces, cycles/conflicts, script non-execution and long-path safety;
  - runtime hook/command registration, cleanup, repeated loading, DI cycles,
    optional/required contracts, ABI 2 dependency-ordered startup chains,
    reverse load order, pending-startup cancellation and mock ABI fixtures;
  - manual hook/timer ownership, inherited-constructor DI instantiation,
    `weld check` emission/asset/size validation, doctor diagnostics,
    `W-*` warning diagnostics and `weld inspect`;
  - networking serialization/deserialization, bounds, malformed packets, rate
    limits and sender separation;
  - HUD lowering, hoisted colors, font cache and allocation probe
    (`tests/hud.test.ts`, `tests/sdk.lua`), including UI-only bundle slices,
    typed `ui.raw` detection, per-addon `Ui.raw`/`Draw` identity and live
    `Screen.width`/`height`; Derma `@Panel` registration, props,
    `Ui.open` replacement, ShutDown cleanup, unused-control pruning and barrel
    namespace/unreachable-file handling (`tests/derma.test.ts`, `tests/derma.lua`);
    class-level `@Surface3D` hooks, culling, orientation,
    balanced cam calls, `ignoreZ` and development and release error recovery
    (`tests/surface.test.ts`, `tests/surface.lua`) under Lua 5.1 and LuaJIT;
  - compiled examples executed in a mock GMod API: HUD, Economy/Shop, hello
    command, Welcome library import and Minimal Gamemode hooks;
  - expanded binding fixtures (server/client realms and multi-return
    destructuring), roadmap 1.1 GMod library coverage under a mock engine
    (`tests/bindings-1-1.test.ts`), and CLI scaffold, library
    add/build/test/install/clean, watch/deploy safety and inspect;
  - `pnpm examples` builds all 16 examples; the 11 examples that use neither
    `@weld/drawing` nor `@weld/ui` are byte-identical before/after the split.
- `pnpm acceptance` passed on 2026-12-27 using an isolated Docker copy of
  the local GMod runtime with nine freshly built example addons. The test
  covered ABI 2, DI, commands, timers, hooks, FCVAR and API probes, SENT/SWEP
  and network registration. The second return of `net.BytesWritten()` gave
  3, 54 and 69 bits for both Vector and Angle with all components set to 0,
  1 and 1.5 respectively. No Lua errors occurred during the run or cleanup
  boot. The original server stayed online with unchanged addon contents.
- `pnpm examples` (release build of the workspace): all 16 examples build.
- Benchmarks: `node tests/benchmarks/run.ts` completed. Recorded medians are in
  `docs/performance.md`. Historical 0.4 run: release full 978.73 ms, cached
  126.92 ms, changed 659.25 ms; Lua 5.1/client benchmark 33,266 bytes, server
  10,500 bytes, loader 143 bytes, bootstrap 9,598 bytes, total Lua 43,909 bytes.
  The 0.3 comparison was full 1002.63 ms, cached 131.61 ms, changed 675.61 ms;
  client 23,309 bytes, server 7,056 bytes, bootstrap 6,158 bytes. The extra
  generated Lua is the deliberate specialization tradeoff for network/Signal
  speed; the benchmark client stays below the 64 KB guard.
- Template smoke test (also automated): a fresh project of each type (`addon`,
  `gamemode`, `library`, `plugin`) and `weld init` on an existing directory
  were built successfully.
- Minimum Node.js 22.18.0 was downloaded from nodejs.org and used to run
  `weld --version`, `weld check` on the workspace and a fresh project
  creation plus release build; all succeeded.
- **Live server validation** via `/home/alex/Servers/gmod` Docker Compose
  (LinuxGSM image, `gm_construct`, sandbox, port 27015, healthy). The Weld
  0.4.1 run is the documented `pnpm acceptance` stand. It builds a temporary
  workspace with three independently built providers deployed in reverse load
  order (`weld-acc-a-c`, `weld-acc-m-b`, `weld-acc-z-a`) plus
  `weld-acc-main`, restarts the server and waits for boot. The log showed the
  A→B→C ABI 2 chain started in dependency order, the consumer received bundled
  DI and the optional external service, a server console command ran, a timer
  fired, a bot triggered `PlayerInitialSpawn`, `PlayerSay` and `CheckPassword`
  ran through the engine dispatcher (the latter returned two separate values),
  and the network string was registered. No Lua errors appeared. The stand
  removed its addons and restarted the server clean. The owner's `test-addon`
  and `modern-hud` were backed up under
  `$HOME/Servers/gmod/backup-weld/2026-12-25/`, rebuilt from source with
  Weld 0.4 and redeployed; a clean boot logged `[test-addon] test-addon ready`
  and no Lua errors. Bots cannot send network payloads, so real network
  traffic and client rendering remain manual checks.
- **Earlier live checks (0.2/0.3)**: temporary addons verified
  `EntityTakeDamage`, `PlayerSay`, accessors (`IsBot`, `Team`), the
  `CTakeDamageInfo` damage value, and ABI 2 providers started in reverse addon
  order. Those addons and bots were removed and the server restarted clean.
- **Client side**: the project owner reports completing live client checks in
  Garry's Mod before 0.4. No new client live checks were run for 0.4/0.4.1.
  This checkout still lacks an automated client-side engine harness for HUD
  rendering, Derma/3D2D engine layout and input, AddCSLuaFile, real network
  traffic and Auto Refresh; those remain manual
  checks. See `docs/limitations.md` for the checklist.
- A live-test build exposed one compiler bug in 0.2: inline
  `import("@weld/core")` type references were not rewritten in the TSTL
  staging graph. Fixed in `packages/compiler/graph.ts`; `tests/artifacts.test.ts`
  has an inline import type regression case. The suite count is 74 in 0.4.1;
  the 0.4.1 acceptance stand is intentionally outside `pnpm test`. The 0.5
  additions bring the count to 83 (networking v2, everyday API bindings and
  the review regressions).

## Important fix discovered during verification

TypeScriptToLua bundles had `print` compiled to an undeclared `____print`.
Cause: the GMod bindings used `import type` plus `declare global`, making TSTL
treat the global `print` symbol as non-ambient and apply its local safe-name
transform. Fixed by making `packages/core/native.d.ts` an ambient script using
inline `import("./index")` types and top-level `declare` statements (plus
`replaceAll` in the staged binding copy). The hello-world mock test now checks
the logger output and would catch the regression. Any new global binding must
keep this file free of top-level imports.

## Weld 0.2 additions

- At 0.2, `HookMap` covered generated single-return GMod hooks from the GMod
  Wiki (see `/tmp/gmod-hooks.json` during the session and the committed
  `docs/hooks.md` reference). The multi-return hooks were completed in 0.4,
  bringing the total to 267.
- Hook realm classification is now read from `@client`/`@server` JSDoc tags on
  the merged `HookMap`, so custom hooks added through module augmentation are
  checked too. The old hardcoded hook sets were removed from the compiler.
- Added supporting hook argument/result types: `TraceResult`, `CamData`,
  `Bullet`, `FiredBullet`, `EmitSoundInfo`, `CTakeDamageInfo`, `CUserCmd`,
  `CMoveData`, `PhysObj`, `CRecipientFilter`, `Vehicle`, `NPC`, `Panel`,
  `LuaTable`. Their methods are a curated subset and can be extended by
  declaration merging.
- `PlayerLoadout` retains its documented `boolean | Passive` return even though
  the wiki page lists no return.
- Fixed the declaration-name walker so custom `HookMap` augmentations and
  other typed declarations with JSDoc realm tags are not mistaken for value
  references.
- At 0.2, the package version was 0.2.0; generated tsconfig header and docs
  were updated. SDK dependency contract version stayed 0.1.0 (non-breaking).
- Tests: added type/realm tests for new hooks, custom HookMap augmentation and
  the getter/accessor lowerings; the suite then had 38 tests.

## Weld 0.3 additions

- **Compiler warnings** (`W-METHOD-VALUE`, `W-ANY-CAST`, `W-HOOK-DYNAMIC`,
  `W-HOOK-SHARED`, `W-HOOK-PARAM`, `W-REALM-GUARD`) collected in
  `packages/compiler/graph.ts`, returned from `analyze()` and from `build()` as
  `warnings`, and printed by CLI `build`/`check`/`dev`. Warnings use the
  TypeScript checker for method symbols, casts, hook parameter types and
  declared types.
- **`weld inspect <file>:<line>:<column>`** in `packages/cli/index.ts` +
  `inspectType()` in `graph.ts`: syntax node, inferred type, symbol/alias,
  declaration, JSDoc lowering tags and inferred realm at a source position.
- **Plugin ABI 2** (`_G.WELD_ABI_2`) implemented by the ABI subagent in
  `packages/compiler/registration.ts`, `packages/compiler/index.ts` and
  `packages/runtime/bootstrap.lua`: required-token metadata, provided-token
  metadata, one shared `timer.Simple(0)` scheduler, provider-first fixed-point
  passes, consumer passes, clear failure of unmet required services, and
  cancellation of pending starters on stop/reload. Provider-on-provider
  chains work regardless of load order. No ABI 1 fallback.
- **Expanded bindings** in `packages/core/index.ts`: more Player, Entity,
  Weapon, Vehicle, NPC, Panel, CTakeDamageInfo, CUserCmd, CMoveData, PhysObj,
  CRecipientFilter, Vector, Angle, Color and VMatrix methods; multi-return
  methods use the TSTL `__tstlMultiReturn` tuple marker.
- At 0.3 the version was 0.3.0, the generated tsconfig header was
  `// Generated by Weld 0.3`, and the test count was 50. Examples were rebuilt
  with ABI 2. The user's local addon `/home/alex/Projects/test-addon` was
  rebuilt too; deployed copies of `test-addon`/`modern-hud` on the compose
  server are still 0.2 builds.
- `docs/bindings.md` and the updated hooks/DI/architecture/limitations docs
  described the 0.3 surface. The roadmap now covers 0.5–1.0.

## Weld 0.4.1 additions

- **Git history**: `git init` succeeded; baseline commit `Weld 0.4` and
  logical commits per verified stage.
- **Engine acceptance stand**: `pnpm acceptance` (implemented in
  `tests/acceptance/run.ts` with fixtures under `tests/acceptance/fixtures/`).
  It builds a temporary Weld workspace, deploys `weld-acc-*` addons to the
  Docker server, restarts and waits for boot, parses a per-run-tagged console
  log, drives a bot and console commands, asserts the ABI/DI/command/timer/hook/
  multi-return/network-registration markers, and always removes the temporary
  addons and restarts the server. It is separate from `pnpm test` because it
  needs Docker and mutates the server. Log output is filtered to assertion and
  error lines; rcon/password lines are never printed.
- **0.4 server run**: the stand validated 0.4.1 (0.4 features) on the real
  server, including reverse-order ABI 2 chain, DI, commands, timers, hooks,
  multi-return hooks and bot-driven events. No 0.4 compiler/runtime bug was
  found, so no product code changed in 0.4.1 beyond the version bump. The
  owner's `test-addon` and `modern-hud` were rebuilt from source with Weld 0.4
  and redeployed after a backup under
  `$HOME/Servers/gmod/backup-weld/2026-12-25/`.
- **CI**: added a `windows-check` job running `pnpm check`; it has not been
  executed in this environment (no Windows runner). Full Windows work remains
  for 0.6.
- **Docs**: README, limitations, DEVELOPMENT and this file's verification
  status now distinguish the 0.4.1 server run from mock tests and from the
  still-manual client checklist. Product version is 0.4.1; the generated
  tsconfig header remains `// Generated by Weld 0.4`.

## Weld 0.4 additions

- **All 267 GMod hooks are typed.** The five multi-return hooks
  (`CalcMainActivity`, `CalcViewModelView`, `CheckPassword`,
  `GetMotionBlurValues`, `PlayerCanHearPlayersVoice`) are now in `HookMap`.
  User API: return `multi(...)` from `@weld/core`. A multi-return signature
  returns `HookMultiReturn<[...]> | Passive`; `@Hook` registration and
  `Hooks.add` unpack the branded tuple into real Lua multiple returns.
  Returning nothing (or `undefined`) is passive. A custom multi-return hook
  added by declaration merging uses the same return type. Raw native
  `hook.Add` is not wrapped and passes the handler return value through
  directly; this caveat is documented.
- **ABI 2 optional-dependency ordering.** ABI 2 carries optional-dependency
  metadata in addition to required/provided metadata. A deferred optional
  consumer waits while an expected provider is still pending, then resolves to
  nil when the provider is absent or incompatible. Optional provider-to-provider
  waits are deterministic; if optional waits form a cycle, the scheduler starts
  the earliest-registered blocked entry (registration sequence tie-breaker).
  The runtime `launch` accepts an optional fifth argument; older four-argument
  bundles keep legacy behavior. Required-dependency semantics and diagnostics,
  the `_G.WELD_ABI_2` shape and ABI 2 compatibility are unchanged.
- **Network reader/writer specialization.** One- and two-field schemas get
  specialized generated readers and writers with all bounds, bit-budget,
  direction and rate-limit checks retained. Larger schemas use the general
  per-field path. Benchmark `net` improved from 643.25 ns/op (Lua 5.1) and
  96.25 ns/op (LuaJIT) in 0.3 to 398.00 and 24.90 ns/op; event/Signal also
  improved. Some generated Lua size growth is intentional.
- **Signal in-place fast path.** Outside emits, subscriptions mutate the
  listener array in place; during an emit it uses copy-on-write. Public
  semantics are unchanged. A listener exception still leaves the depth counter
  nonzero, preserving prior observable behavior at the cost of that Signal
  instance losing the fast path; this is deliberately not a behavior change.
- **Release bookkeeping.** Product version is 0.4.0; generated tsconfig header
  is `// Generated by Weld 0.4`; tests remain 50 (no new tests, per user
  request). `docs/roadmap.md` now covers 0.5–1.0, and `docs/performance.md`
  records the final 0.4 numbers and the generated-code size tradeoff. No new
  live Garry's Mod validation was run for 0.4.

## Weld 0.5 additions

- **Networking v2** (`packages/network/index.ts`, `packages/core/native.d.ts`):
  added `Network.float()` (32-bit IEEE-754, finite only), `Network.bool()`
  (1 bit), `Network.vector()`/`Network.angle()` (54 wire bits measured with
  `net.BytesWritten()`), and `Network.array(element, max)` for bounded arrays of
  scalar fields. Existing uint/string schemas keep the 0.4 wire format and the
  one/two-field specialized path; schemas using new kinds take the general
  per-field path. Nested records/arrays are not supported. Tests:
  `tests/network.test.ts` (JS mock, type inference, malformed packets, channel
  names) and `tests/network-v2.lua` (compiled addon under Lua 5.1/LuaJIT).
  Benchmarks: baseline (0.4.1, re-measured) client 34,940 B, server 12,017 B,
  total 47,100 B; after networking v2 client 43,780 B, server 12,017 B, total
  55,940 B (+8,840 B client, bootstrap unchanged at 11,115 B). Build medians:
  818.00/118.59/546.44 ms -> 776.81/105.83/522.60 ms (noise). The client guard
  stays at 64,000 B. `docs/performance.md` records the re-measured 0.4.1
  baseline because the earlier 0.4 table was not reproducible from this
  checkout.
- **Everyday GMod API** (type-only bindings, no runtime wrapper): `ConVar`
  globals and interface (`GetConVar`, `GetConVarNumber`, `GetConVarString`,
  `ConVarExists`, server `CreateConVar`, client `CreateClientConVar`,
  verified `FCVAR_*` constants, `SetString/SetInt/SetFloat/SetBool/GetFlags`);
  `file` (data-folder access, `Find` multi-return); `util` (TraceLine/Hull/
  Entity/EntityHull, JSONToTable/TableToJSON); `sound` (`Play`, table-form
  `Add`, client `PlayFile` with `SoundChannel`); `timer.Adjust`/`RepsLeft`;
  minimal Derma/vgui (`vgui.Create` overloads, `vgui.Register` with
  `PanelDefinition`, expanded `Panel`, `DFrame/DPanel/DButton/DLabel`, dock
  constants, `ispanel`). Tests: `tests/api.test.ts` + `tests/api.lua`.
  The engine acceptance stand's `weld_acc_api` command now exercises ConVar,
  data file, JSON/trace, sound and timer bindings on the real server; it
  passed. The server run found two binding errors in the first implementation:
  `ConVar:SetValue` does not exist (the engine exposes
  `SetString/SetInt/SetFloat/SetBool`; fixed and re-verified), and `sound.Add`
  takes one table with a `name` field rather than `(name, table)` (fixed and
  re-verified). Derma and `sound.PlayFile` remain manual client checks.
  Benchmarks are unchanged by this type-only step (client 43,780 B, server
  12,017 B, total 55,940 B).
- **Independent 0.5 review and fixes**: a read-only review of the networking
  v2 and everyday API work found and we fixed:
  - `Network.vector()`/`Network.angle()` rejected real engine values because
    TSTL lowers `typeof value === "object"` to `type(value) == "table"`;
    GMod Vector/Angle are userdata. Validation now uses `isvector`/`isangle`
    and the Lua network test uses `newproxy` userdata (not tables) to guard it.
  - Float send validation now rejects values outside the finite float32 range,
    matching what the receiver can decode.
  - Binding corrections: `file.Find`'s third argument is `FileSort`, not a
    boolean; `net.BytesWritten()` returns two values (bytes, bits);
    `SoundInfo` uses the engine's `name`/`sound`/channel/level/volume/pitch/
    pitchstart/pitchend fields (no invented `sound3d`); `file.CreateDir` returns
    nothing; `file.Delete` accepts an optional search path; `timer.Adjust`
    returns boolean and takes optional repetitions/callback; `vgui.Register`
    returns the panel table; the generic `vgui.Create<T>` returns `T |
    undefined`; `sound.PlayFile`'s callback channel and error code are
    optional. DFrame-only methods (`SetTitle`, `Center`, `SetDraggable`,
    `SetSizable`) moved from `Panel` to `DFrame`.
  - The acceptance fixture now logs all declared `FCVAR_*` values and the
    acceptance stand asserts them, and it checks that a created ConVar's flags
    include replicated + notify. The test ConVar is unique and is not archived.
  - The earlier acceptance run had left an archived `weld_acc_config` ConVar
    in `garrysmod/cfg/server.vdf`. The fixture was changed to avoid archive
    persistence, the entry was removed with the server stopped, and the server
    was restarted and verified clean (no temp addons, no test convar).
  - Benchmarks after the fixes: final client 43,770 B, server 12,017 B, total
    55,930 B, bootstrap 11,115 B; build medians 788.58 / 117.28 / 534.67 ms.
    The acceptance stand passed again with the new FCVAR/flag checks.
- **SENT/SWEP** (roadmap step 4, design approved 2026-12-25 in
  `docs/design-sent-swep.md`): `@Sent`/`@Swep` decorators, `WeldEntity`/
  `WeldWeapon`, compile-time validation in `compiler/graph.ts`
  (`scanEntityClass`) and a generated per-realm `scripted_ents.Register`/
  `weapons.Register` helper in `compiler/registration.ts`. Tests:
  `tests/entities.test.ts` (validation cases, generated-bundle realm checks)
  and `tests/entities.lua` (Lua 5.1/LuaJIT mock engine). The acceptance stand's
  `weld_acc_entities` command spawned a real SENT, used it, gave a real SWEP
  to a bot and fired it on the Docker server and passed: registration from the
  realm bundles is sufficient, no `lua/entities` or `lua/weapons` shim files are
  needed. Defects found on the way: the `____` internal-name filter compared two
  characters to four and leaked `____constructor` into every table; `BaseClass`
  was untyped; the design's `Health` field collided with the `Entity.Health`
  accessor (renamed `Durability`); assigning `button.DoClick = ...` produced a
  false `W-METHOD-VALUE` warning (fixed, regression test in
  `tests/warnings.test.ts`). Cost: the empty `WeldEntity`/`WeldWeapon`
  runtime classes add 348 B to every client bundle (bench client 43,770 B ->
  44,118 B; the design predicted none). Accepted for now; stripping the
  `extends` clause in the compiler would remove it.
- **Examples** (roadmap step 5): added `sent`, `swep`, `config`, `net-v2` and
  `derma-panel` (13 examples in total, built by `pnpm examples` and
  type-checked by `tests/examples.test.ts`). `docs/bindings.md`,
  `docs/limitations.md` (manual checklist items 10-11 for the client side),
  `docs/performance.md` and the README example table were updated. The
  roadmap's client-side exit-gate checks remain a manual owner checklist.

## GMod getter accessors (post-audit bug report)

A user addon used `player.Nick` in a string expression. TypeScript permits a
function value in `string + function`, so TSTL emitted `tostring(player.Nick)`
and the game printed a function address. The correct fix was not to change
`tostring`: GMod's `Nick` is a method, and reading it as a property must lower
to `player:Nick()`.

The SDK now exposes zero-argument native getters (Nick, SteamID64, Alive,
Armor, Health, GetPos, GetAngles, weapon getters and others) as callable
accessor properties. The user-facing type is `Accessor<T> = T & (() => T)`;
the compiler's `@weldAccessor` rewrite sends both `player.Nick` and
`player.Nick()` to a hidden `__weld_*` method declaration, and TSTL's
`@customName` emits the real GMod method name. `player.health` still lowers to
`player:Health()`. No runtime wrapper or Lua-side substitution is involved.
Regression test: `tests/accessors.test.ts` builds an addon with property and
call forms and executes it under Lua 5.1/LuaJIT against a mock player; the
generated code is asserted to contain `player:Nick()` and `player:Health()`.
The user's addon at `/home/alex/Projects/test-addon` was rebuilt with the fix.

## Independent audit

An independent review of the implementation was done after the first full test
pass. All reported issues were addressed:

1. **Major — inherited constructors were not injected.** A registered subclass
   without its own constructor got no arguments even though its base constructor
   required them. `registration.ts` now walks `extends` to the base class
   declaration and reuses its parameter injection metadata; unresolvable
   class-expression/mixin bases fail with a request for an explicit constructor.
   Regression test: `tests/inheritance.test.ts` builds and runs a three-level
   inheritance chain and an undecorated base under Lua 5.1 and LuaJIT.
2. **Major — `weld check` only ran analysis.** It now performs TSTL emission,
   asset validation, the client size guard and Lua syntax validation in a temp
   directory, without touching `dist` or deployment. The CLI guide was updated;
   `tests/artifacts.test.ts` covers unsupported assets, an oversized client and
   the absence of output from check.
3. **Minor — dynamic-loading rejection could be bypassed.** The old text match
   missed `(eval)(...)`, `const f = eval; f(...)`, comma expressions and
   `new Function`. The check now uses resolved symbols for ambient
   `eval`/`Function`/`require` references while allowing local declarations and
   methods with those names. `tests/realms.test.ts` covers the forms.
4. **Minor — explicit `any` casts bypass realm/alias checks.** This is a
   TypeScript escape hatch and is now explicitly documented as outside the
   static guarantee in `docs/realms.md` and `docs/limitations.md`. Weld 0.3
   also emits `W-ANY-CAST` when such a cast erases SDK metadata, but it remains
   a non-fatal warning rather than an error.
5. **Minor — `doctor` printed a raw ENOENT for an invalid addons path.** It now
   reports an "Addons directory" failure with a concrete fix and exits 1;
   `tests/cli.test.ts` covers it.

The auditor found no critical byte-separation, loading-layout, bootstrap,
network or ABI defects beyond these; its live-GMod coverage was also absent.
## Key files and interfaces

- `packages/compiler/graph.ts` — TypeScript program, diagnostics, file/class
  realm classification, import rewriting, type-only `.d.ts` generation,
  indirect-access checks, hook event checks, warnings, `inspectType`, and
  call/command/DI discovery.
- `packages/compiler/registration.ts` — generated constructor injection,
  provider publication, hooks/commands, `onStart`/`onStop`, required/provided/
  optional token metadata, multi-return hook wrappers and ABI version
  predicates.
- `packages/compiler/index.ts` — TSTL invocation, runtime wrapping, loader,
  assets, addon/gamemode output, cache, luac verification, atomic output.
- `packages/compiler/graph.ts:config/configure` — generated `tsconfig.json`
  for the compiler and LSP.
- `packages/runtime/bootstrap.lua` — embedded per-realm runtime; local state,
  cleanup stack, hooks/commands/net receiver cleanup, ABI 2 registry and
  scheduler, deferred launch.
- `packages/core/index.ts` + `packages/core/native.d.ts` — decorators, Logger,
  timers/hooks, Signal, SDK types and GMod ambient bindings.
- `packages/network/index.ts`, `packages/drawing/index.ts` — typed network and
  drawing SDKs.
- `packages/package-manager/{manifest,index,git}.ts` — manifest validation,
  resolver/lockfile/workspaces, Git snapshot cache.
- `packages/cli/{index,scaffold,deploy,watch}.ts` — commands, templates,
  deployment, polling watcher.
- `bin/weld.mjs` — CLI entry; imports `packages/cli/index.ts` (Node 22.18+
  type stripping).
- Generated project layout: `lua/autorun/weld_<name>.lua`,
  `lua/weld_<name>/{server,client}.lua`, `addon.json` with type
  `ServerContent` (or `gamemode` for gamemode projects).
- Plugin ABI global: `_G.WELD_ABI_2` with `services`, `stop`, `commands`,
  `pending`, `sequence` and `scheduled`. Only this narrow table is global.

## Known limitations and follow-up work

The authoritative list is `docs/limitations.md`; follow-up items are in
`docs/roadmap.md`. Highest-value next work:

1. Finish the remaining typed GMod surface: scripted-entity/SWEP helpers and
   the remaining Player/Entity/Weapon/Vehicle/NPC/Panel/utility methods. All
   hook signatures are already typed; see the 0.4 section above.
2. Automate the client/engine checks the project owner performed manually:
   HUD rendering, AddCSLuaFile delivery without a local addon, real network
   traffic, Auto Refresh and gamemode selection. Keep the server-side chain/
   bot checks repeatable.
3. Re-run and act on the performance benchmarks: drawing hot paths, in-engine
   HUD timing and per-file incremental TSTL only with correctness checks. The
   0.4 Signal fast path and network specialization improved the standalone
   numbers; any further work must preserve their semantics and watch generated
   Lua size.
4. Packaging/platform: client bundle splitting instead of only the 64 KB guard,
   safe metadata fields, Windows CI and a real graphical Zed check.
5. ABI 2 follow-ups: contract introspection, provider identity in diagnostics
   and controlled reload/unload. Optional ordering is deterministic as of 0.4.
   Do not reintroduce ABI 1.

## Quick commands for resuming

```sh
cd /home/alex/Projects/weld
pnpm install                 # only if node_modules is missing
pnpm check
pnpm test
pnpm acceptance              # Docker engine stand; restarts the local server
pnpm examples                # weld build --release for the workspace
pnpm bench                   # standalone Lua 5.1/LuaJIT benchmarks
weld --version
weld doctor

# Real project smoke test in a scratch directory
weld new probe
cd probe
weld build --release
```

## Weld 1.0 additions

Weld 1.0 closes the 0.6-1.0 roadmap. The SDK dependency contract stays
`weld-core = "0.1"` and the plugin ABI stays `_G.WELD_ABI_2`; there is no
required migration from 0.5.

- **Lua-to-TypeScript error mapping (0.6).** `packages/compiler/error-map.ts`
  decodes the TSTL VLQ source map with the `.weld/{client,server}.json`
  metadata and maps a generated Lua line to an absolute TypeScript file, line
  and column. `weld map-error <file>:<line>[:<column>]` is the CLI surface;
  runtime/bootstrap and generated-wrapper lines are reported as such.
  `tests/error-map.test.ts` covers both realms, runtime lines, `main` -> entry
  resolution, unmapped lines and malformed input.
- **Safe addon metadata (0.6).** `[addon]` in `Weld.toml` accepts `title`,
  `description`, `tags`, `ignore` and `preview`, all validated. A preview must
  be a regular PNG/JPEG/WebP file inside the package and is copied into the
  addon root. Defaults reproduce the previous `addon.json` shape.
  `tests/metadata.test.ts` covers the projection, defaults, invalid values,
  preview containment and a non-image preview.
- **Warning policy (0.6).** `[build] warnings-as-errors = true` and
  `--warnings-as-errors` fail the build before any output is written; the
  default remains non-fatal. Covered by `tests/metadata.test.ts`.
- **Runtime tree-shaking (0.6).** `bootstrap.lua` carries
  `-- @weld:section di|scheduler|construct` markers; `selectRuntime()` in the
  compiler omits the sections a bundle does not reference, and `analyze()`
  reports the used sections per realm. `schedule()` and `launch()` stay in the
  core, with `schedule` guarding a missing `runScheduler`. A hooks-only addon
  bundle dropped from ~12.9 KB to ~7.2 KB; the benchmark (which uses
  `@Service`) keeps every section. `tests/runtime-selection.test.ts` asserts
  both the omissions and that trimmed bundles execute under Lua 5.1/LuaJIT.
- **Publishable package (0.6).** The root package no longer sets `private` and
  has an explicit `files` allowlist. `prepack` runs `scripts/build-package.mjs`,
  which compiles the CLI/compiler/package-manager to JS under `npm-dist` and
  copies the SDK sources, templates and runtime alongside it. This is required
  because Node refuses TypeScript type-stripping under `node_modules`; the
  packed CLI is JS, while a source checkout still runs the `.ts` CLI directly.
  `tests/package.test.ts` runs a real `npm pack --dry-run --json` (so prepack
  runs), asserts the compiled files and docs are included, checks that tests,
  examples, `.weld`, `.github` and `docs/superpowers` are excluded, and runs
  the compiled CLI. A manual tarball install in a temporary prefix was also
  verified end to end: `weld --version`, `weld new installed-probe`, and
  `weld build --release` all succeeded from the installed package.
- **Windows (0.6, partial).** The Windows CI job now runs
  `node --test tests/windows-paths.test.ts` in addition to `pnpm check`. That
  test builds a project in a directory with spaces using only Node/TypeScript
  APIs, so it needs no Lua. Git snapshot extraction also rejects trailing
  dot/space paths on every platform and Windows device names/case collisions on
  Windows (`tests/deps.test.ts`). The full Lua-backed suite remains Linux-only
  and Windows Lua tooling is still manual.
- **Security review and fixes (0.9).** Two Important and four Minor findings
  were fixed with regression tests; one Minor (global command cleanup) is
  documented as residual. See `docs/security.md`. `out-dir` and
  `.weld` must resolve below the real package directory with no symlink on the
  path (`contained()`), deployment records are written atomically and refuse
  symlinked `.weld`/record paths, the destination-inside-project overlap is
  rejected, ambient `require`/`Function` declarations in `.ts` files no longer
  bypass the dynamic-loading ban, Git fetch has a timeout
  (`WELD_GIT_TIMEOUT`, default 120 s), and Git trees with Windows-unsafe paths
  are rejected. `tests/containment.test.ts`, `tests/cli.test.ts`,
  `tests/realms.test.ts` and `tests/deps.test.ts` cover them.
- **Dogfooding (0.8).** `examples/arena` is a gamemode built as an outside user
  would: server round state, bundled DI, ConVars, four commands, typed
  networking v2 both ways, a client HUD and a Derma panel across
  shared/server/client files. It builds at 53,349 client bytes after the 1.2
  size pass (48,528 at 1.0), inside the 64,000 guard. Friction is recorded in `docs/dogfooding.md`.
- **Stabilization and release (0.9-1.0).** `docs/stability.md` freezes the
  public surface and states the SemVer policy for the independent product, SDK
  and ABI axes. `docs/migration-1.0.md` covers 0.5/0.4/0.2-0.3 upgrades.
  `docs/security.md` records the threat model and review. The product version
  is 1.0.0. Generated Lua size and build medians were re-measured for
  `docs/performance.md`.

Verification for this release: `pnpm check` passes; `pnpm test` passes 155
tests; `pnpm examples` builds all 15 examples; `pnpm bench` was re-run
and the numbers are in `docs/performance.md`; `npm pack --dry-run` reports
`weld-gmod-1.0.0` with 70 files after the SDK split (46 at 1.0) and no
test/example leakage (covered by `tests/package.test.ts`). A real tarball install in a temporary prefix was
verified: the compiled CLI printed `1.0.0`, created a project, and built it in
release mode.

`pnpm acceptance` was attempted in this session. It failed before deploying
because this sandbox mounts the Docker server's addons directory read-only
(`EROFS: read-only file system, mkdtemp .../garrysmod/addons/.weld-XXXXXX`).
The stand's cleanup phase still ran and reported success: no `weld-acc-*`
addons remain, the pre-existing addons are intact, and the restarted server
booted with no Lua errors. So the 1.0 engine evidence is **not** a completed
acceptance run; it is the 0.5 run recorded above plus this session's clean
cleanup. For the later successful Docker run, see Current state above.

The client side remains the owner's manual checklist. No commit was made in
this session because `AGENTS.md` forbids committing unless asked.

## Roadmap 1.1 — GMod API coverage (implemented, unreleased)

- **Step 1:** `scripts/gmod-api-snapshot.json` (pinned wiki listing, fetched
  2026-12-26) and `scripts/gmod-coverage.ts`; `pnpm coverage` prints missing
  functions and exits non-zero unless `--allow-missing`. Current result:
  2,719 members, 0 missing, 106 deprecated, 4 menu-only exclusions.
- **Steps 2-4:** complete library coverage for `team`, `game`, `ents`, `player`,
  `string`, `table`, `math`, `os`, `http`, `sql`, `cookie`, `util` and `file`,
  including `file.Open` and the shared `File` interface.
- **Step 5:** completed `Entity`, `Player`, `Weapon`, `NPC`, `Vehicle`,
  `PhysObj`; added `NextBot`, `CSoundPatch`, `CLuaEmitter`,
  `CNewParticleEffect`, `ITexture`, `IMesh` and `VMatrix` operations;
  `IMaterial` aliases `MaterialHandle`.
- **Step 6:** completed `cam`, `render`, `gui`, `notification`, `language`,
  `surface`, `vgui`, `Panel`/`DFrame`/`DLabel`/`DButton`; added Derma classes
  `DTextEntry`, `DListView`, `DScrollPanel`, `DComboBox`, `DCheckBox`,
  `DNumSlider`, `DPropertySheet`, `DModelPanel` and `DHTML`.
- **Step 7:** added `spawnmenu`, `list`, `undo`, `cleanup`, `scripted_ents`,
  `weapons`, `physenv`, `navmesh`, `saverestore`, `constraint` and `duplicator`.
- **Step 8:** split-aware `weld inspect` (accepts development `client.lua`,
  `client_N.lua` and `server.lua` positions and maps them through the existing
  dev metadata before type inspection); `tests/inspect.test.ts` covers it.
  Real-client split verification and optional single-module splitting remain
  open/manual.

Tests: `tests/coverage.test.ts`, `tests/bindings-1-1.test.ts`,
`tests/bindings-1-1-complete.test.ts` (Lua 5.1/LuaJIT mock engines) and
`tests/inspect.test.ts`. Verification: `pnpm check`, `pnpm test` (177 tests after the 1.2 size pass and runtime fixes; 167 at the 1.2 checkpoint; 155 at the 1.1 checkpoint),
`pnpm examples` (15 examples) and `pnpm coverage` all pass. The later server run covered selected
bindings. The full 1.1 surface has no exhaustive in-engine test.

## Roadmap 1.2 — UI, HUD, Derma and 3D2D (implemented, unreleased)

- **Step 1 (design):** [design-ui.md](docs/design-ui.md) approved on
  2026-12-26; §15 fixes panel emit-and-copy, field decorators, explicit `Ui`,
  1920×1080 reference scaling, the typed Derma set, and deferral of
  interaction and SENT-method surfaces.
- **Step 2 (HUD):** `@weld/drawing` gains `Ui`, `rgb`/`rgba` with compile-time
  hoisting, `@Font` with the shared cached font store, `@HudPaint`,
  `@HideHud`, `px`, `Anchor`/`Align`, and surface-space Ui switching.
  `examples/modern-hud` was rewritten on this API; the allocation probe and
  HUD tests run under Lua 5.1/LuaJIT.
- **Step 3 (Derma):** `@weld/ui` provides typed `PanelBase`/Derma classes,
  `@Panel` registration through `vgui.Register`, literal prop/setter/callback
  lowering, `Ui.create`/`Ui.open` root tracking, `Ui.createRaw`,
  `W-PANEL-UNTRACKED`, and root cleanup on addon stop/reload.
  `examples/derma-panel` was rewritten as a typed panel window.
- **Step 4 (3D2D):** class-level `@Surface3D` lowers a client render hook with
  squared distance culling, world or yaw-only billboard orientation, constant
  width/pixels scale, balanced `cam.Start3D2D`/`End3D2D`, `ignoreZ` restore and
  development and release `pcall` recovery. Interaction and SENT-method surfaces remain
  deferred by the approved decisions. `examples/derma-panel` includes a
  `@Surface3D` sign.
- **Step 5 (docs/tests):** `docs/drawing.md`, `docs/bindings.md`,
  `docs/limitations.md`, `docs/roadmap.md`, `docs/performance.md` and the
  agent graph were updated. New tests: `tests/hud.test.ts`,
  `tests/derma.test.ts` + `tests/derma.lua`, `tests/surface.test.ts` +
  `tests/surface.lua`; `tests/sdk.lua` carries the HUD probe. The suite reached
  175 tests at the size checkpoint and 177 after the runtime fixes.
  The owner reported a working client. The server acceptance stand has no
  renderer to reproduce the individual checks in design-ui.md §16. The size pass split the drawing
  and UI SDKs behind their public barrels: UI-only bundles omit legacy
  `Draw`/`Screen` and the TSTL descriptor lualib, and unused Derma controls are
  not staged. `@Surface3D` is compile-time-only and does not pull the Derma
  runtime; the separate runtime-section targets are still not met as isolated
  sections. `pnpm bench:ui` records the whole-bundle costs. The `pcall` around a
  surface paint method now calls `pcall(instance.paint, instance, ui)` instead
  of creating a per-frame closure.


## 2026-12-28 — Weld 2.0.0 local release

Independent TS→GLua CLI, native template by default and optional SDK,
ABI 2 unchanged. All 210 tests passed. Actual isolated clean GMod
client received and executed 0.5/2/5 MB native bundles, native and managed
commands, Derma and versioned RPC, repeated after map change. Real offline
tarball installation passed after declaration-emission fix for SDK sources
under node_modules. See [release notes](docs/release-notes-2.0.md) and
[local execution checkpoint](docs/work-queue-2.0.md). No public publication
or commit; test client/server resources freed.
