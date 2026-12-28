# Limitations and verification status

> Before production use, distinguish build-time checks, mock runtime checks, focused real-engine tests and load tests. The [2.0 release record](release-notes-2.0.md) gives the later local acceptance scope; this page retains detailed verification history.

This file separates what has been executed and observed from what has only been
checked statically or must be validated in a real game. None of the mock
results below should be read as proof that an addon behaves correctly inside
Garry's Mod.

## Verification status in this environment

Verified here:

- Node.js 26.13.1 and the documented minimum Node.js 22.18.0 (CLI version,
  type-check and a fresh project creation/build); TypeScript 5.9.3,
  TypeScriptToLua 1.34.0, pnpm 12.23.0, Lua 5.1.5 and LuaJIT 2.1.1795119671.
- The repository test suite (`pnpm test`): compiler/type diagnostics, realm
  splitting and emitted-Lua marker checks, DI and lifecycle, package resolution
  with a real local Git repository, workspace and lockfile behaviour, offline
  mode, deployment safety, and release determinism.
- `pnpm coverage` against the pinned wiki snapshot: 2,719 members, 0 missing
  non-deprecated/non-excluded names, 106 deprecated and 4 menu-only entries
  excluded. `tests/coverage.test.ts` locks the gate and the diff logic.
- Compiled GLua for the examples exercised by the mock harness under Lua 5.1 and LuaJIT
  against a mock engine API (`tests/sdk.lua`): Modern HUD drawing state,
  Economy/Shop rollback and rate limiting, hello-world command logging,
  Welcome's library call, Minimal Gamemode hooks.
- The SQLite store (`tests/store.test.ts`, `tests/inventory.lua`): migrations,
  injected text bound as a value, reopening the same file, schema-version
  checks and rollback against Node.js 26.13.1's built-in SQLite, plus the
  inventory schema's CHECK constraints. Generated store code, inventory
  persistence across a disconnect/restart simulation and the failed-write path
  run under Lua 5.1/LuaJIT with a mock SQLite. GMod's own `sql.QueryTyped` was
  not executed in this environment.
- Standalone benchmarks with both Lua VMs. See [performance.md](performance.md).
- The 1.2 UI lowering and mock contracts: HUD decorators, hoisting, font cache
  and allocation probe; Derma `@Panel` registration, props, `Ui.open`
  replacement and ShutDown cleanup; class-level `@Surface3D` culling, scale,
  world/billboard orientation, balanced `cam` calls, `ignoreZ` restore and error
  recovery in both build profiles. These run under Lua 5.1 and LuaJIT against recording mocks.
- Global CLI installation with `pnpm add -g .`, project creation, build,
  release build, deployment, watch rebuilds and the resulting layouts.
- **Server-side live checks** on a LinuxGSM Docker Compose Garry's Mod server
  using an isolated copy of the local runtime on 2026-12-27. Nine example
  addons were refreshed from the current release builds in the copy only.
  `pnpm acceptance` built a temporary workspace with three independently built
  plugin providers, deployed them under temporary `weld-acc-*` names in
  reverse load order, restarted the server, waited for boot, parsed the
  console log, drove a bot and sent console commands. It verified the A→B→C
  ABI 2 dependency chain with provider-on-provider injection, bundled DI plus
  an optional external service, a server `@Command`, a timer, bot-driven
  `PlayerInitialSpawn`, `PlayerSay` and multi-return `CheckPassword` calls
  through the engine dispatcher, and engine network string registration. No Lua
  errors were logged; temporary addons were removed and the server restarted
  clean. The run also checked ConVars and FCVAR values, JSON, traces, files,
  sound and timer bindings, SENT spawn and Use, SWEP Give and PrimaryAttack,
  and [native Vector/Angle write sizes](networking.md). Bots cannot send
  arbitrary client packets, so the real receive path remains a separate check.
  This run supersedes the earlier read-only deployment failure. The owner's
  `test-addon` and `modern-hud` were backed up under
  `$HOME/Servers/gmod/backup-weld/2026-12-25/`, rebuilt from source with
  Weld 0.4 and redeployed; both load without Lua errors. Earlier server runs
  additionally covered `EntityTakeDamage`, accessors and `PlayerSpawn`. The
  acceptance stand is separate from `pnpm test` because it needs Docker and
  restarts the server.

- **Manual client session.** The owner reported joining a live game and
  seeing the client work. The exact revision, server logs and per-feature
  results were not recorded. This run predates the latest network, 3D2D and
  persistence changes.

- **SQLite in Garry's Mod.** The store's engine calls (`sql.QueryTyped` and raw
  `sql.Query("BEGIN"/"COMMIT"/"ROLLBACK")`) and the real data file
  were not run on a live GMod server. Node's SQLite and the Lua mocks do not
  prove engine transaction behavior. `@weld/store` requires GMod 2025.05.29+
  for `sql.QueryTyped`.

Remaining checks:

- **Automated client-side engine checks.** The isolated one-client run in the [2.0 release notes](release-notes-2.0.md)
  verified basic transfer, RPC and a programmatic Derma click. Repeat after
  changes to the loader. Remaining live checks include:
  - client-side addon loading, HUD rendering, fonts and material caching;
  - mixed-client transport, reconnects and rate-limit timing under load;
  - gamemode selection and gamemode client behaviour;
  - Auto Refresh behaviour and client-side downloads;
  - Windows execution and Windows CI.
- **1.2 UI.** HUD, Derma and class-level 3D2D are implemented and covered by
  compiler/mock tests, but no automated client renderer exists. Real-client
  scaling/font count across resolutions, `@HideHud` coexistence, reload while a
  window is open, typed Derma control layout/input, 3D2D orientation/blur,
  billboard handedness, `ignoreZ` interaction with other render state and error
  recovery remain the owner's manual checklist (design-ui.md §16). The Docker
  acceptance stand has no renderer, so it cannot validate any of this; elements
  with `[verify]` in design-ui.md are not claimed verified here. `hover`/
  `pressed` cursor interaction and SENT-method surfaces are intentionally
  unimplemented (approved decisions 6 and 7).
- **1.1 GMod bindings.** The roadmap 1.1 library, class, object, UI/Derma and
  sandbox declarations are compile-time types with no runtime wrapper.
  Mock-engine, type-check and `luac5.1` tests exercise the emitted calls, but
  they do not prove engine behaviour. `pnpm coverage` shows 0 missing against
  the pinned snapshot; 106 wiki-deprecated members and 4 menu-only entries are
  intentionally excluded. Class/UI methods use `LuaTable`/`unknown` for
  unmodelled engine structures, and callback argument shapes are intentionally
  loose. Server-realm additions still need an engine acceptance run, and
  client-only APIs remain on the manual checklist. `weld inspect` accepts
  generated Lua positions including split client files, but split-file loading
  on a real client is still manual.
- **Windows CI.** The `windows-check` job runs `pnpm check` plus a Node-only
  path/build smoke test (`tests/windows-paths.test.ts`) on `windows-latest`. It
  was added and is exercised by CI, but this environment has no Windows runner,
  so the job itself has not been observed passing here. The full Lua-backed
  suite, Lua tooling and a graphical Zed check remain unverified on Windows.
- **Zed GUI behaviour.** The generated `tsconfig.json`, tasks and settings
  were inspected and the TypeScript program resolves through them, but Zed was
  not opened in a graphical session for this report. Zed's TypeScript support
  and Prettier integration are configured through its documented defaults.

## Manual in-game checklist

Use a fresh source modification after each step so the deployed files and the
running game are known to match.

1. Install `hello-world` into `garrysmod/addons` (`weld install` with an
   addons path or copy `dist/hello-world`). Start a Sandbox map.
   - Expected: `[hello-world] Hello World loaded` in the server or client
     console where the addon loads, and `weld_hello` as a client console
     command. Running it should log `Hello from Weld!`.
2. Install `welcome` and `shared-library`'s built consumer (`welcome` bundles
   the library; no separate installation is needed). Join the server.
   - Expected: the join chat message includes `$250`.
3. Install `economy` and `shop` as two folders. Join, run `weld_buy` while
   alive without a crowbar.
   - Expected: the crowbar is granted and the message reports 75 credits.
   - A second purchase reports that the weapon is already owned. Starting the
     server without `economy` should report that the shop is unavailable, not
     crash. A failed weapon grant should roll back the debit.
4. Install `modern-hud`. Verify full/low health, armor changes, weapon
   switches, a weapon with no clip, death/respawn and a resolution change. The
   lower-left panel is health/armor; the lower-right panel is the weapon.
   The `hide` switches should control only the replaced standard HUD elements
   while alive.
5. Install `minimal-gamemode`. Select it in the gamemode list, start a map and
   spawn. Verify the crowbar and pistol loadout and the welcome message.
6. Install all addons together. Verify no hook overwrites another addon's
   unrelated hooks and that two addons with different names coexist. Install a
   second provider for the same service token only if you intentionally want
   to observe the duplicate-provider error.
7. On a dedicated server, connect a client that does not have the addon
   installed locally. Verify that the autorun loader and client bundle are
   transferred and that client functionality works. If the client cannot run
   the client code, inspect `AddCSLuaFile` paths and the server's Lua cache.
8. Use `weld dev` while the game is running, make a client-only change, and
   decide explicitly whether Auto Refresh reloaded it. Then change a server
   file; expect that a map change or restart is required. Do not use this as a
   save-reload mechanism.

9. Client everyday-API check (`CreateClientConVar`, `sound.PlayFile`): play a
   streaming sound with `sound.PlayFile` and read/set a client ConVar. These
   calls are covered by mock-Lua and type tests; real engine sound streaming and
   ConVar behaviour are manual.

10. Scripted entities and weapons, client realm (`examples/sent`,
    `examples/swep`): install the built addons on a listen or dedicated server
    and join with a client. Spawn `weld_example_crate` from the spawn menu (or
    `ent_create weld_example_crate`), press Use, and confirm the server log
    reports a use and the networked count increases on the client (inspect
    `OverlayText` through a lua console call). Give yourself
    `weapon_weld_example_blaster`, fire it and confirm the clip drops and the
    weapon cannot fire at zero rounds. The acceptance stand covers
    server-side spawn/Use/Give/PrimaryAttack with a bot only; client rendering,
    prediction, view model, sounds and the client table contents are not run
    automatically.
11. Derma and 3D2D example (`examples/derma-panel`): run
    `weld_jobs` and check selection, close/reopen and resize at 720p and 4K.
    Run `weld_jobs_stress` and check clipping, wheel and drag input, Cyrillic
    search, switching categories, focus and selection after reuse. Confirm
    favorite toggling, hover reversal, toast replacement and close/reopen. Check
    delivery of both Lua parts on a clean client.
    Run `weld_example_panel` on a client and confirm the frame title/size, list
    content, progress bar, text entry with placeholder/value, Advance and Close
    buttons, and that reopening closes the previous instance. Reload the addon
    while the window is open and confirm the tracked root panel is removed.
    Look at the `@Surface3D` sign at several distances and angles, check the
    scale and text sharpness, confirm the billboard/`ignoreZ` variant if enabled,
    and verify that `Start3D2D`/`End3D2D` stay balanced (no stuck render state)
    after a paint error in both development and release builds. Interaction (`hover`/`pressed`) and
    SENT-method surfaces are not part of 1.2 and should be checked only when
    released.
12. Inventory (`examples/inventory`): on GMod 2025.05.29+ run `weld_inventory`
    with two clients. Check drag, click, tooltip text, cancellation, modal focus
    and closing during resize. Verify the other player sees no change. Move an
    item, reconnect and then restart the server: the SteamID keeps its layout in
    SQLite. Buy a radio for 200 ₽ and verify 300 ₽ remains after reconnecting.
    A refused write should disable purchases until a successful refresh.
    Check F4 and the server opt-out `weld_inventory_f4 0`. Verify camera framing,
    focus and model cleanup at 720p and 4K. Stay alive as a medic for 60 seconds
    and check that one payment arrives. Reconnect and verify payroll resumes.
13. Scoreboard (`examples/derma-panel`): run `weld_scoreboard` with connected
    clients and `weld_scoreboard_stress` for 128 synthetic rows. Scroll, change
    a player name/team/ping, verify scroll retention, close and reopen, resize.
    Measure client frame times separately; the synthetic list is not a
    128-player server load test.

The standalone mock tests call the generated loader and bundles with mocked
engine functions; they are a first-line regression check, not these
validations.

## 1.0 developer-experience limits

- **Error mapping needs source maps.** `weld map-error` normally reads the TSTL
  source map and `.weld/{client,server}.json` from a non-release build. Release
  builds do not ship maps; `weld build --release --keep-maps` saves an optional
  private release archive and accepts `map-error --build-id <id>`. Lines inside the
  embedded runtime/bootstrap or the generated registration wrapper are reported
  as runtime code, not as TypeScript; a mapping for `main.ts` resolves to the
  entry file but may point at generated glue.
- **Warning-as-error is a gate, not a proof.** `--warnings-as-errors` fails the
  build on the existing heuristic `W-*` warnings. It does not add new analysis,
  and a clean build with warnings disabled still has the same static
  guarantees.
- **`addon.json` metadata is declarative only.** `[addon]` fields are validated
  and projected, and the preview image is copied, but Weld does not upload to
  the Workshop, fetch remote metadata or verify image contents beyond the file
  extension.
- **Runtime tree-shaking is conservative and section-level.** It removes the
  DI registry, the ABI scheduler or `construct` when a bundle does not
  reference them at all. It does not tree-shake individual functions inside a
  kept section, and the untrimmed `bootstrap.lua` remains the source of truth
  for tests.
- **The package is installable but not published.** `package.json` is
  publishable and `npm pack` is tested; no registry publication, provenance or
  signature flow is part of this repository.

## Compiler and language limits

- SENT/SWEP classes (`@Sent`/`@Swep`) are registered and never unregistered:
  stopping the addon leaves the class in `scripted_ents`/`weapons` until the
  server restarts, and re-including the addon re-registers it. Names are global
  and unprefixed. There is no `@NetVar` and no camelCase alias for engine
  method names. The two empty runtime classes `WeldEntity`/`WeldWeapon` are
  part of the SDK bundle, which costs about 348 bytes in every client Lua bundle
  even when no entity is used.

- TypeScriptToLua 1.34.0 with TypeScript 5.9.3 is pinned. Newer TSTL releases
  target different TypeScript versions and are not supported until the
  compiler configuration is migrated and tests pass. Other TypeScript
  versions may work but are not tested.
- TSTL's JSON/table-based JavaScript semantics are not emulated by Weld.
  Only constructs that TSTL translates to Lua 5.1 are supported. Unsupported
  or invalid TypeScript constructs produce diagnostics at build time; some
  TypeScript constructs have Lua semantics that differ from JavaScript (for
  example array indices and numeric types). Review the TSTL documentation.
- Decorators are compile-time only and only Weld's decorators are accepted.
  Custom decorators and runtime reflection are rejected.
- Realm decorators are restricted to classes and methods; a field initializer,
  constructor body, static block or callback cannot be marked independently.
  If such code is only valid in one realm it must move into a realm-marked
  method/class or file.
- Registered subclasses without their own constructor inherit DI metadata from
  their base class declaration. A base class expression/mixin whose parameters
  cannot be resolved requires an explicit constructor on the subclass.
- Realm analysis is flow-insensitive. `if (CLIENT)`/`if (SERVER)` guards are not
  used to decide that a reference is safe. A client-only API in shared code is
  rejected even under a runtime guard. Use a `@Client()` method or a client
  file.
- Conversely, ordinary server logic inside an `if (SERVER)` branch in a shared
  file is still emitted in the client bundle (behind the guard); only realm
  classification removes bytes. Use server files/`@Server()` for code that must
  not be sent to clients.
- Only static imports are allowed. References to the global `eval`, `Function`
  and `require` (including aliased/parenthesized references) and dynamic
  `import()` are rejected in code the compiler processes. Property names and
  locally declared functions/methods with those spellings are not treated as
  dynamic loading. This is deliberate for a reviewable, self-contained bundle.
- Indirect access to SDK aliases and realm-specific members (bracket syntax,
  destructuring, spread, structural conversion) is rejected. Direct property
  access is required so the compiler can rewrite and check it.
- Zero-argument GMod getters are callable accessor properties (`player.Nick` or
  `player.Nick()`). Methods with arguments and type predicates (for example
  `HasWeapon(id)`, `Give(...)`, `IsPlayer()`) remain methods and must be called
  with parentheses; using such a method as a value is not a TypeScript error
  (string concatenation accepts functions), but Weld emits `W-METHOD-VALUE`.
- Explicit `any`/`unknown` casts can bypass both realm checks and SDK alias
  lowering (for example `(player as any).SetHealth(999)` or
  `(player as any).health`). The compiler does not trace provenance through an
  explicit dynamic type, but emits `W-ANY-CAST` when SDK metadata is erased.
  Treat such casts as an escape hatch outside the static guarantee and keep SDK
  values typed.
- Compiler warnings (`W-METHOD-VALUE`, `W-ANY-CAST`, `W-HOOK-DYNAMIC`,
  `W-HOOK-SHARED`, `W-HOOK-PARAM`, `W-REALM-GUARD`) are heuristic debugging aids, not a proof
  that the remaining code is realm-safe. They are advisory by default. Use
  `--warnings-as-errors` to fail on analysis warnings. See [all codes](cli.md#warning-codes).
  `weld inspect` shows the type checker's view at one position, not a whole
  program analysis; for development generated Lua positions it maps through
  the same split-aware metadata as `weld map-error` before inspecting the
  TypeScript.
- The direct hook-registration checks use literal event names. A variable or
  computed event name is not realm-checked. Realm tags come from `HookMap`
  JSDoc comments; custom hooks added by declaration merging are checked when
  they follow the same `/** @client */` / `/** @server */` convention.
- `HookMap` models all 267 GMod hooks, including the multi-return hooks.
  Multi-return handlers return `HookMultiReturn<[...]>` built with `multi(...)`
  from `@weld/core`; `@Hook` and `Hooks.add` unpack the tuple into real Lua
  multiple return values, and returning nothing is passive. A custom
  multi-return hook added by declaration merging uses the same return type.
  Raw native `hook.Add` is not wrapped and passes the handler's return value to
  GMod unchanged; use `@Hook` or `Hooks.add` for multi-return hooks.
- The hook argument and general bindings for `Vehicle`, `NPC`,
  `CTakeDamageInfo`, `CUserCmd`, `CMoveData`, `PhysObj`, `Panel`,
  `CRecipientFilter`, the structure tables, `Player`, `Entity`, `Weapon`,
  `Vector`, `Angle`, `Color` and `VMatrix` are expanded curated interfaces, not
  the complete GMod API. 1.1 steps 2-4 added `team`/`game`, `ents`/`player`
  helpers, the GMod `string`/`table`/`math`/`os` extensions, `http`/`sql`/
  `cookie` and more `util` functions as ambient declarations (no runtime
  wrapper). The typed class completion (step 5) and client rendering/UI
  (step 6) remain open. Some recorded multi-return methods return TSTL
  multi-return tuples; many common methods are present, but declaration merging
  or new typed declarations may still be needed. See
  [bindings.md](bindings.md).
- Re-exporting a realm-specific class through a shared value export and other
  unusual export patterns are not specifically rewritten. Use explicit
  `import type`/`export type` for contracts. If a split cannot be represented
  safely, the compiler reports an error rather than moving code between realms;
  report any construct that slips through as a compiler issue.
- User code is not tree-shaken. The compiler removes imports of unused Weld
  SDK modules per realm, but retained user modules and their side effects are
  not eliminated. Release builds strip comments/source maps, and TSTL includes
  only the helpers a bundle needs. They are not minified or obfuscated. There is
  no compile-time development flag that removes debug branches from user code.
- Client output is `client.lua`. When it would exceed the conservative
  64,000-raw-byte budget, the compiler moves whole TypeScript modules into
  `client_2.lua`, `client_3.lua`, ... (each also under 64,000 bytes), sends them
  with `AddCSLuaFile` from the autorun/`init.lua`, and has `client.lua` include
  and merge them before the entry runs (`packages/compiler/split.ts`,
  `tests/split.test.ts`). The unit is a module: a single TypeScript module whose
  compiled Lua alone exceeds the budget is an error that names it. The runtime stays in `client.lua`; large generated registration is chunked
  into `*_reg_N.lua` on both realms. The engine's own limit is
  per-file *compressed* size, so the raw budget is conservative. Splitting is
  covered by mock tests. No separate live result for `examples/toolbox` was
  recorded. Server TSTL modules remain in `server.lua`; large generated
  registration may be split. A single Lua function still has a 200-local limit.
- Development source maps and `.weld/{client,server}.json` line metadata are
  not consumed automatically by the engine: stack traces in GMod still show
  generated Lua line numbers. Run `weld map-error <file>:<line>[:<column>]` on
  a development build to translate a reported frame. Release builds do not
  distribute maps; `--release --keep-maps` permits private archive lookup by ID.

## Runtime and lifecycle limits

- There is no permanent per-frame `Think` runtime. Hooks/timers are registered
  by an addon only when its code uses them, and are removed when its instance
  is stopped. Re-including an addon stops the previous instance.
- A Weld addon has one instance per package per realm. There are no multiple
  named instances of one addon, dynamic unloading while a map is running, or
  migrating state on reload. `ShutDown` and re-inclusion clean up registrations.
- Startup errors are reported with `ErrorNoHalt` and dispose the addon's
  registrations. Runtime errors inside a hook after startup propagate as
  ordinary Lua errors; Weld does not wrap every callback.
- `Signal` uses an in-place listener-list fast path outside emits and
  copy-on-write while an emit is in progress. Public semantics are unchanged.
  If a listener throws, the depth counter is deliberately left nonzero as in
  earlier releases; that Signal instance then stays on the copy-on-write path
  until it is discarded. Weld does not catch the listener exception.
- Weld emits plugin ABI 2 only. ABI 1 compatibility was intentionally
  removed; old compiled plugins must be rebuilt, and standalone 0.2 addons
  still carry their own ABI 1 registry that current builds do not use. ABI 2's
  registry shape and required-dependency contract are unchanged, so 0.3 ABI 2
  bundles remain compatible; they have no optional metadata and keep legacy
  optional scheduling.
- ABI 2 supports dependency-ordered, multi-pass startup, including providers
  that depend on external services. Required dependencies are checked at one
  scheduler tick; missing or incompatible requirements fail after no scheduler
  progress and are not retried later in the same session. A later re-include
  can start the addon. Optional dependencies never block on absence or an
  already-published incompatible service and resolve to nil; a deferred
  optional injection waits while an expected provider is pending. Optional-only
  wait cycles use registration sequence as a deterministic tie-breaker; required
  chains remain deterministic. The runtime `launch` accepts an optional fifth
  argument for optional-dependency metadata, while older four-argument bundles
  keep legacy behavior. There is no lazy resolution, plugin reload/dependency
  negotiation beyond SemVer range checking, or persistence. A consumer keeps
  the instance it received if its provider is later reloaded; removing such a
  provider reports the affected consumer addons so they can be reloaded too.
- The ABI registry `_G.WELD_ABI_2` is shared global state and not a security
  boundary. Any installed Lua addon can access or disturb it.
- An addon's package name is part of its identity: the deployed folder, the
  autorun loader, hook IDs and the ABI stop slot are keyed by it. Workspaces
  reject duplicate member names, but separately built addons are not checked
  against each other. Two addons with the same name (or two providers for the
  same service token) will collide at deploy or startup.
- Runtime state is per Lua state and per session. The Economy example keeps
  in-memory credits only; it has no database, restart persistence or
  transactional guarantee beyond its synchronous grant/rollback callback. The
  inventory example keeps a cache but persists occupied slots and a revision in
  SQLite; the cache is reloaded after a disconnect.
- `weld dev` is a file deployment loop, not a hot-reload runtime. See
  [architecture.md](architecture.md) and the GMod Auto Refresh page.

## Storage limits

- `@weld/store` is a server-only SQLite helper. It requires `sql.QueryTyped`
  (GMod 2025.05.29 or newer). Queries are synchronous and block the server Lua thread.
- [weld-mysqloo](../libraries/mysqloo/README.md) is a separate path dependency.
  The tests simulate driver events in both VMs. There is no live MySQL, DLL,
  network latency, TLS or concurrent transaction validation. The adapter assumes
  a preloaded server driver and a trusted local connection or protected tunnel.
  Timeouts cannot undo SQL. Use only transactional InnoDB DML with receipts.
- Migrations are numbered 1..N without gaps and have no down step. Each step
  runs in its own transaction. A newer stored schema is refused. A migration
  failure rolls back that step and stops the sequence, but already committed
  earlier steps remain. There is no schema lock between processes; GMod has one
  server Lua state, and manually running another writer against the same data
  file is outside the guarantee.
- Transactions are synchronous and cannot be nested. Do not yield, wait or call
  asynchronous APIs inside the callback. Commits and rollbacks go through the
  engine; a failed rollback reports both errors and disables this store bundle.
  `BEGIN`, `COMMIT` and `ROLLBACK` use raw `sql.Query` and a `false` return is
  treated as an error. A failed commit is rolled back and rethrown; there is no
  retry or idempotency key, so an operation that must be confirmed needs a
  follow-up read or caller-owned idempotency. Use one transaction for related
  writes. There are no savepoints or isolation controls beyond SQLite's default
  behavior.
- Values are bound with `?`; identifiers (table/column names) are not bound.
  The store validates finite numbers but SQL strings are the caller's
  responsibility. This SDK excludes SQL `NULL` parameters; write
  it literally. Boolean inputs come back as 1/0, NULL columns are absent, and
  large integers are returned as strings.
- The `Database` name identifies only the schema-version row in
  `weld_store_schema`. All addons share the engine's SQLite database and table
  namespace. Use a unique table prefix; equal names or tables collide. The
  store is not a sandbox and does not protect one addon's tables from another.
- The inventory example stores six item types in 100 slots per SteamID64. It
  requires Steam authentication. Legacy user ID records are left untouched.
  Schema v2 adds a separate sample wallet. Schema v3 persists the job. Schema v4 widens job IDs to 0–255. Back up the database and update both realms together.
  Payroll uses the sample's roles and wallet only. It grants no team privileges.
  Each one-second pass budgets eight account restores or payments. Missed
  payments are skipped and the balance caps at 65,535. A purchase commits the item, balance
  and revision together. Failed writes invalidate the cache and require a new
  snapshot. A lost reply times out in three seconds. Cross-addon accounting,
  item drops and multi-server replication are outside this example.

## Dependency management limits

- Path and Git dependencies are supported. There is no public Weld registry,
  no marketplace, no package publication command and no remote binary
  distribution. A bare unknown dependency name is an error.
- A Git dependency must be a normal repository with a root `Weld.toml`.
  HTTPS and local `file://`/paths in the supported forms are handled; embedded
  credentials, submodules, symlinks, special files and escaping paths are
  rejected. Only Git objects are materialized; package install scripts are
  never run. SSH URLs are not a documented dependency form.
- Version ranges use Node semver semantics; bare versions are treated as
  Cargo-style caret ranges. A single compilation unit has one source/version
  per name. Different workspace members can select different library
  versions. Pre-release requirements are not a supported plugin contract form
  in ABI 2.
- Path dependencies are live, not pinned by the lockfile. A lockfile cannot
  reproduce uncommitted edits or untracked files in a path dependency.
  `--offline` requires the Git objects/snapshot to be in `$WELD_HOME/git` or
  `~/.weld/git`; local Git dependencies also require a populated cache in
  offline mode.
- Workspace members must be explicitly listed. Globs and implicit discovery
  are not supported. A malformed sibling manifest can fail resolution from
  any member, because the workspace lock covers all members.
- There is no registry signature/trust chain; review dependency source. Git
  snapshot readers impose size/tree limits described in
  [packages.md](packages.md).

## Networking limits

- Weld supports unsigned integers up to 32 bits, byte strings up to 4094
  bytes, finite 32-bit floats, booleans, engine Vectors and Angles, and bounded
  arrays of scalars/records (0–4096 elements) and fixed-layout nested records
  (1–64 fields, composite depth <=4). Arrays of arrays and optional fields are
  unsupported. An optional 16-bit version prefix rejects mismatches.
  A total schema, including the prefix, is limited to 32,768 bits. Vector and
  Angle reserve 69 bits per value. The receiver uses the change in
  `net.BytesLeft()` to account for native compression. See [networking.md](networking.md).
  Existing uint/string schemas keep the same bytes. Schemas using new kinds need both
  ends rebuilt together.
- One handler per channel per realm. Message names are addon-prefixed and
  lowercased; byte/bit differences between independently built addons are
  protocol errors, not negotiated.
- Sending is a single `net.Start`/write/send operation. RPC is a bounded
  server handler (immediate or deferred reply) plus client callback, timer, cancel and
  in-flight limit. No durable exactly-once execution, promises, batching,
  fragmentation, client-to-client routing or automatic reconnect/retry.
- Server rate limiting is a one-second fixed window per sender and channel
  (default five attempts per second when not specified). Bursts across the
  window boundary are possible; invalid packets count against the budget.
  The payload type system is validation of shape/bounds, not authorization.
- The engine can still drop messages, disconnect clients or reject traffic.
  Weld does not add acknowledgement; enforce game-state authority on the
  server.
- JSON and `net.WriteTable` are deliberately not used for schemas.

## Drawing and UI limits

- `@weld/drawing` and `@weld/ui` are immediate-mode/typed helpers, not a
  retained tree, layout engine, declarative renderer, input system or TSX UI.
  Drawing calls do not restore previous surface/render state after a call; the
  generated 3D2D wrapper restores its own cam/Ui/depth state.
- Colors and materials are engine values. Keep reused colors, fonts, materials
  and measurements outside `HUDPaint` where possible. `Draw.measure` and
  `Screen.anchor` return new tables; cache them in layout code if called every
  frame.
- `@Font` uses a shared cache keyed by family, scaled pixel size and weight.
  On resolution changes the generated handler selects the corresponding font.
  Legacy `Draw.font` keys are addon-specific. Engine fonts can outlive an addon,
  so keep the set of font sizes small.
- `Screen.smooth` is exponential interpolation using `FrameTime`, not a
  duration-based tween. It is frame-rate dependent in the usual exponential
  smoothing sense and has no animation scheduler.
- Immediate-mode drawing has no input or focus manager. Use Derma controls
  such as `DTextEntry` and `DScrollPanel` for interactive UI.
- `@weld/ui` is client-only. `@Panel` uses emit-and-copy registration through
  `vgui.Register`; classes need a literal base, no constructor and inline
  literal props. Only declared setter/callback fields are lowered; arbitrary
  stringly-typed setters or dynamic prop objects need direct engine calls.
  `Ui.create`/`Ui.open` track roots they create; direct `vgui.Create` roots are
  not tracked and produce the advisory `W-PANEL-UNTRACKED` warning. Derma
  layout, focus, input and engine control internals are still the engine's
  responsibility.
- Class-level `@Surface3D` is implemented; interactive cursor/click handling
  and SENT-method surfaces are deferred. The player-facing orientation uses a
  yaw-only billboard recipe whose handedness and blur still need a real-client
  check. `ignoreZ` restores `cam.IgnoreZ(false)` rather than an arbitrary
  previous depth range. There is no texture render target/cached surface and no
  `vgui.Start3D2D`.
- The shared `Ui` runtime is part of `@weld/drawing`; HUD, surface and Derma
  users carry that drawing runtime. The legacy `Draw`/`Screen` slices are
  separate files and are not staged for a UI-only addon; `ui.raw` is the same
  per-addon table as `Draw`, and the compiler includes `Draw` when a client
  `ui.raw` reference is found. `Screen` remains a class, but its dynamic
  `width`/`height` come from a Lua metatable instead of accessors, so the TSTL
  descriptor lualib is not pulled. `@Surface3D` itself is compile-time-only
  and does not pull the Derma runtime. `@weld/ui` is split by control and the
  compiler stages only value-used controls, so Derma users no longer carry the
  full module. The design's separate small runtime-section size targets are
  still not met as isolated sections (see `docs/performance.md` and
  `pnpm bench:ui`); the whole-bundle HUD/surface/Derma costs are recorded
  there. `@Font` is a static lower bound for `W-FONT-COUNT`; engine fonts are
  never freed.

## Packaging limits

- `addon.json` is generated with `title` (package name by default),
  `description` (when set), type `ServerContent` for ordinary addons/plugins or
  `gamemode` for gamemodes, and `tags`/`ignore` arrays. `[addon]` in `Weld.toml`
  can set the title, description, tags and ignore list, and can point at a
  preview image that is copied to the addon root; all fields are validated.
  There is still no icon, Workshop publication/upload flow, or custom teams
  and map cycle in the descriptor. The optional `[gamemode]` table sets base,
  title and category. The package name determines the directory identifier.
- Assets are limited to regular files under `assets/{materials,models,sound,
  resource,particles,maps}`. Weld does not compile VTF/VMT, models or sound
  containers and does not transform asset formats. Hidden files, links,
  scripts and unknown top-level asset kinds are rejected.
- The compiler emits both realm bundles and splits oversized client files
  at module boundaries. Runtime and registration stay in the main file. Libraries are
  duplicated into each consumer bundle by design.
- `weld clean` removes only output it can prove it owns. If you edit a built
  file, Weld will refuse to replace or clean that output until you move it
  aside. This is intentional; it may be inconvenient during manual debugging.
- There is no Workshop upload, publish, marketplace, DRM, obfuscation, cloud
  service, telemetry service or online package fetching during play.

## Platform and tooling limits

- Tested on Linux (Arch-like environment). Windows paths are handled with
  Node path APIs and platform-neutral spawn calls; Windows CI runs `pnpm check`
  and a Node-only path/build smoke test, but the full Lua-backed suite was not
  run on Windows in this environment. Weld tries `luac5.1 -p` followed by
  `luajit -bl` if the first tool cannot run. With neither tool available,
  development builds warn, while `check` and release builds fail.
- Node.js 22.18+ is required because the CLI executes TypeScript sources with
  Node's type stripping. A project built by Weld needs no Node.js in game.
- A global `pnpm add -g .` installation was verified, and the root package is
  publishable/installable from a tarball (`npm pack`, then `npm install -g
  weld-gmod-2.0.0.tgz`). `prepack` compiles the CLI/compiler/resolver to JS
  under `npm-dist` because Node does not strip types under `node_modules`;
  `tests/package.test.ts` verifies the tarball contents and runs the compiled
  CLI, and a real temporary-prefix install was verified with `weld new` plus
  `weld build --release`. No Weld release has been published to a public
  registry; the global pnpm/npm bin directory must be on `PATH`.
- The generated `tsconfig.json` contains paths to the Weld SDK checkout that
  generated it. Moving Weld requires regenerating it; a moved project still
  builds because the compiler finds its SDK relative to the CLI.
- Zed is configured for vtsls and its Prettier integration but a graphical Zed
  session was not part of this run. VS Code compatibility follows from the
  ordinary `tsconfig.json`; VS Code-specific launch files are not generated.
