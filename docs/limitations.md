# Limitations and verification status

This file separates what has been executed and observed from what has only been
checked statically or must be validated in a real game. None of the mock
results below should be read as proof that an addon behaves correctly inside
Garry's Mod.

## Verification status in this environment

Verified here:

- Node.js 26.13.1 and the documented minimum Node.js 22.18.0 (CLI version,
  type-check and a fresh project creation/build); TypeScript 5.9.3,
  TypeScriptToLua 1.34.0, pnpm 12.23.0, Lua 5.1.5 and LuaJIT 2.1.1795119671.
- The repository test suite (83 tests): compiler/type diagnostics, realm
  splitting and emitted-Lua marker checks, DI and lifecycle, package resolution
  with a real local Git repository, workspace and lockfile behaviour, offline
  mode, deployment safety, and release determinism.
- Compiled GLua for all eight examples executed under Lua 5.1 and LuaJIT
  against a mock engine API (`tests/sdk.lua`): Modern HUD drawing state,
  Economy/Shop rollback and rate limiting, hello-world command logging,
  Welcome's library call, Minimal Gamemode hooks.
- Standalone benchmarks with both Lua VMs. See [performance.md](performance.md).
- Global CLI installation with `pnpm add -g .`, project creation, build,
  release build, deployment, watch rebuilds and the resulting layouts.
- **Server-side live checks** on a LinuxGSM Docker Compose Garry's Mod server
  (`gm_construct`, sandbox, port 27015). Forge 0.4.1 runs the documented
  `pnpm acceptance` stand: it builds a temporary workspace with three
  independently built plugin providers, deploys them under temporary
  `forge-acc-*` names in reverse load order, restarts the server, waits for
  boot, parses the console log, drives a bot and sends console commands. The
  0.4.1 run verified the A→B→C ABI 2 dependency chain with provider-on-provider
  injection, bundled DI plus an optional external service, a server `@Command`,
  a timer, bot-driven `PlayerInitialSpawn`, `PlayerSay` and multi-return
  `CheckPassword` calls through the engine dispatcher, and engine network
  string registration. No Lua errors were logged; temporary addons were
  removed and the server restarted clean. Bots cannot send network payloads,
  so real client/server traffic is still not covered by this stand. The
  owner's `test-addon` and `modern-hud` were backed up under
  `$HOME/Servers/gmod/backup-forge/2026-12-25/`, rebuilt from source with
  Forge 0.4 and redeployed; both load without Lua errors. Earlier 0.2/0.3
  server runs additionally covered `EntityTakeDamage`, accessors and
  `PlayerSpawn`. The acceptance stand is separate from `pnpm test` because it
  needs Docker and restarts the server.

Not verified here:

- **Automated client-side engine checks.** The project owner has validated
  client-side behaviour manually in a real Garry's Mod client (before 0.4; no
  new client live checks were run for this release). This checkout has no
  automated client harness, so these remain manual/regression-if-touched:
  - client-side addon loading, HUD rendering, fonts and material caching;
  - real `net` transport, AddCSLuaFile delivery to a client without a locally
    installed addon, and rate-limit timing under load;
  - gamemode selection and gamemode client behaviour;
  - Auto Refresh behaviour and client-side downloads;
  - Windows execution and Windows CI.
- **Windows CI.** A `windows-check` CI job running `pnpm check` was added in
  0.4.1, but this environment has no Windows runner, so it has not been
  executed. Full Windows tests, Lua tooling and platform support remain for
  0.6.
- **Zed GUI behaviour.** The generated `tsconfig.json`, tasks and settings
  were inspected and the TypeScript program resolves through them, but Zed was
  not opened in a graphical session for this report. Zed's TypeScript support
  and Prettier integration are configured through its documented defaults.

## Manual in-game checklist

Use a fresh source modification after each step so the deployed files and the
running game are known to match.

1. Install `hello-world` into `garrysmod/addons` (`forge install` with an
   addons path or copy `dist/hello-world`). Start a Sandbox map.
   - Expected: `[hello-world] Hello World loaded` in the server or client
     console where the addon loads, and `forge_hello` as a client console
     command. Running it should log `Hello from Forge!`.
2. Install `welcome` and `shared-library`'s built consumer (`welcome` bundles
   the library; no separate installation is needed). Join the server.
   - Expected: the join chat message includes `$250`.
3. Install `economy` and `shop` as two folders. Join, run `forge_buy` while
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
8. Use `forge dev` while the game is running, make a client-only change, and
   decide explicitly whether Auto Refresh reloaded it. Then change a server
   file; expect that a map change or restart is required. Do not use this as a
   save-reload mechanism.

9. Client everyday-API check (Derma, `CreateClientConVar`, `sound.PlayFile`):
   install a client addon built with the typed `vgui.Create` overloads and
   `vgui.Register`. Open a frame with a label and a button, verify title, size,
   dock layout, and that the button callback closes the frame; register a custom
   panel derived from `DPanel` and verify its `Init`/`Paint`/`PerformLayout`
   paths; play a streaming sound with `sound.PlayFile`; read and set a client
   ConVar. These calls are covered by mock-Lua and type tests, but real Derma
   layout, input and engine sound streaming have not been run automatically.
   Panels created this way are not removed by Forge on addon stop in 0.5.

10. Scripted entities and weapons, client realm (`examples/sent`,
    `examples/swep`): install the built addons on a listen or dedicated server
    and join with a client. Spawn `forge_example_crate` from the spawn menu (or
    `ent_create forge_example_crate`), press Use, and confirm the server log
    reports a use and the networked count increases on the client (inspect
    `OverlayText` through a lua console call). Give yourself
    `weapon_forge_example_blaster`, fire it and confirm the clip drops and the
    weapon cannot fire at zero rounds. The acceptance stand covers
    server-side spawn/Use/Give/PrimaryAttack with a bot only; client rendering,
    prediction, view model, sounds and the client table contents are not run
    automatically.
11. Derma example (`examples/derma-panel`): run `forge_example_panel` on a
    client and confirm the frame, label, blue custom badge and a Close button
    that closes the frame.

The standalone mock tests call the generated loader and bundles with mocked
engine functions; they are a first-line regression check, not these
validations.

## Compiler and language limits

- SENT/SWEP classes (`@Sent`/`@Swep`) are registered and never unregistered:
  stopping the addon leaves the class in `scripted_ents`/`weapons` until the
  server restarts, and re-including the addon re-registers it. Names are global
  and unprefixed. There is no `@NetVar` and no camelCase alias for engine
  method names. The two empty runtime classes `ForgeEntity`/`ForgeWeapon` are
  part of the SDK bundle, which costs about 348 bytes in every client Lua bundle
  even when no entity is used.

- TypeScriptToLua 1.34.0 with TypeScript 5.9.3 is pinned. Newer TSTL releases
  target different TypeScript versions and are not supported until the
  compiler configuration is migrated and tests pass. Other TypeScript
  versions may work but are not tested.
- TSTL's JSON/table-based JavaScript semantics are not emulated by Forge.
  Only constructs that TSTL translates to Lua 5.1 are supported. Unsupported
  or invalid TypeScript constructs produce diagnostics at build time; some
  TypeScript constructs have Lua semantics that differ from JavaScript (for
  example array indices and numeric types). Review the TSTL documentation.
- Decorators are compile-time only and only Forge's decorators are accepted.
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
  (string concatenation accepts functions), but Forge emits `W-METHOD-VALUE`.
- Explicit `any`/`unknown` casts can bypass both realm checks and SDK alias
  lowering (for example `(player as any).SetHealth(999)` or
  `(player as any).health`). The compiler does not trace provenance through an
  explicit dynamic type, but emits `W-ANY-CAST` when SDK metadata is erased.
  Treat such casts as an escape hatch outside the static guarantee and keep SDK
  values typed.
- Compiler warnings (`W-METHOD-VALUE`, `W-ANY-CAST`, `W-HOOK-DYNAMIC`,
  `W-HOOK-SHARED`, `W-HOOK-PARAM`, `W-REALM-GUARD`) are heuristic debugging aids, not a proof
  that the remaining code is realm-safe. They are non-fatal by design; CI
  should still treat type errors, build errors and test failures as gates.
  `forge inspect` shows the type checker's view at one position, not a whole
  program analysis.
- The direct hook-registration checks use literal event names. A variable or
  computed event name is not realm-checked. Realm tags come from `HookMap`
  JSDoc comments; custom hooks added by declaration merging are checked when
  they follow the same `/** @client */` / `/** @server */` convention.
- `HookMap` models all 267 GMod hooks, including the multi-return hooks.
  Multi-return handlers return `HookMultiReturn<[...]>` built with `multi(...)`
  from `@forge/core`; `@Hook` and `Hooks.add` unpack the tuple into real Lua
  multiple return values, and returning nothing is passive. A custom
  multi-return hook added by declaration merging uses the same return type.
  Raw native `hook.Add` is not wrapped and passes the handler's return value to
  GMod unchanged; use `@Hook` or `Hooks.add` for multi-return hooks.
- The hook argument and general bindings for `Vehicle`, `NPC`,
  `CTakeDamageInfo`, `CUserCmd`, `CMoveData`, `PhysObj`, `Panel`,
  `CRecipientFilter`, the structure tables, `Player`, `Entity`, `Weapon`,
  `Vector`, `Angle`, `Color` and `VMatrix` are expanded curated interfaces, not
  the complete GMod API. Some recorded multi-return methods return TSTL
  multi-return tuples; many common methods are present, but declaration merging
  or new typed declarations may still be needed. See
  [bindings.md](bindings.md).
- Re-exporting a realm-specific class through a shared value export and other
  unusual export patterns are not specifically rewritten. Use explicit
  `import type`/`export type` for contracts. If a split cannot be represented
  safely, the compiler reports an error rather than moving code between realms;
  report any construct that slips through as a compiler issue.
- User code is not tree-shaken. The compiler removes imports of unused Forge
  SDK modules per realm, but retained user modules and their side effects are
  not eliminated. Release builds strip comments/source maps, and TSTL includes
  only the helpers a bundle needs. They are not minified or obfuscated. There is
  no compile-time development flag that removes debug branches from user code.
- Client output is compiled into one `client.lua`. A conservative limit of
  64,000 raw bytes rejects larger bundles before upload. The engine's own
  limit is per-file compressed size; splitting a large client into multiple
  Forge addons or modules is a manual future refactor. Forge 0.4's specialized
  network/Signal code grows generated Lua: the benchmark client is 33,266 bytes
  (up from 23,309 in 0.3) and bootstrap 9,598 bytes (up 3,440), both still below
  the guard and the per-file engine limit.
- Development source maps and `.forge/{client,server}.json` line metadata are
  not consumed automatically by the engine. Stack traces in GMod point at
  generated Lua line numbers.

## Runtime and lifecycle limits

- There is no permanent per-frame `Think` runtime. Hooks/timers are registered
  by an addon only when its code uses them, and are removed when its instance
  is stopped. Re-including an addon stops the previous instance.
- A Forge addon has one instance per package per realm. There are no multiple
  named instances of one addon, dynamic unloading while a map is running, or
  migrating state on reload. `ShutDown` and re-inclusion clean up registrations.
- Startup errors are reported with `ErrorNoHalt` and dispose the addon's
  registrations. Runtime errors inside a hook after startup propagate as
  ordinary Lua errors; Forge does not wrap every callback.
- `Signal` uses an in-place listener-list fast path outside emits and
  copy-on-write while an emit is in progress. Public semantics are unchanged.
  If a listener throws, the depth counter is deliberately left nonzero as in
  earlier releases; that Signal instance then stays on the copy-on-write path
  until it is discarded. Forge does not catch the listener exception.
- Forge 0.4 emits plugin ABI 2 only. ABI 1 compatibility was intentionally
  removed; old compiled plugins must be rebuilt, and standalone 0.2 addons
  still carry their own ABI 1 registry that 0.4 code does not use. ABI 2's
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
- The ABI registry `_G.FORGE_ABI_2` is shared global state and not a security
  boundary. Any installed Lua addon can access or disturb it.
- An addon's package name is part of its identity: the deployed folder, the
  autorun loader, hook IDs and the ABI stop slot are keyed by it. Workspaces
  reject duplicate member names, but separately built addons are not checked
  against each other. Two addons with the same name (or two providers for the
  same service token) will collide at deploy or startup.
- Runtime state is per Lua state and per session. The Economy example keeps
  in-memory credits only; it has no database, restart persistence or
  transactional guarantee beyond its synchronous grant/rollback callback.
- `forge dev` is a file deployment loop, not a hot-reload runtime. See
  [architecture.md](architecture.md) and the GMod Auto Refresh page.

## Dependency management limits

- Path and Git dependencies are supported. There is no public Forge registry,
  no marketplace, no package publication command and no remote binary
  distribution. A bare unknown dependency name is an error.
- A Git dependency must be a normal repository with a root `Forge.toml`.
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
  `--offline` requires the Git objects/snapshot to be in `$FORGE_HOME/git` or
  `~/.forge/git`; local Git dependencies also require a populated cache in
  offline mode.
- Workspace members must be explicitly listed. Globs and implicit discovery
  are not supported. A malformed sibling manifest can fail resolution from
  any member, because the workspace lock covers all members.
- There is no registry signature/trust chain; review dependency source. Git
  snapshot readers impose size/tree limits described in
  [packages.md](packages.md).

## Networking limits

- Forge 0.5 supports unsigned integers up to 32 bits, byte strings up to 4094
  bytes, finite 32-bit floats, booleans, engine Vectors and Angles, and bounded
  arrays of those scalar types (1–4096 elements). Schemas remain flat records:
  there are no nested records, arrays of arrays, optional fields or schema
  versioning on the wire. A total schema is limited to 32,768 bits. Vector and
  Angle consume 54 wire bits each (measured with `net.BytesWritten()`). Old
  uint/string schemas keep the same bytes; schemas using new kinds need both
  ends rebuilt together.
- One handler per channel per realm. Message names are addon-prefixed and
  lowercased; byte/bit differences between independently built addons are
  protocol errors, not negotiated.
- Sending is a single `net.Start`/write/send operation; there is no batching,
  fragmentation, reliable ordered RPC, request/response promise, client-to-
  client routing, chunking or automatic reconnection logic.
- Server rate limiting is a one-second fixed window per sender and channel
  (default five attempts per second when not specified). Bursts across the
  window boundary are possible; invalid packets count against the budget.
  The payload type system is validation of shape/bounds, not authorization.
- The engine can still drop messages, disconnect clients or reject traffic.
  Forge does not add acknowledgement; enforce game-state authority on the
  server.
- JSON and `net.WriteTable` are deliberately not used for schemas.

## Drawing and UI limits

- `@forge/drawing` is immediate-mode helpers, not a retained tree, layout
  engine, declarative renderer, input system or TSX UI. It does not restore
  previous surface/render state after a call.
- Colors and materials are engine values. Keep reused colors, fonts, materials
  and measurements outside `HUDPaint` where possible. `Draw.measure` and
  `Screen.anchor` return new tables; cache them in layout code if called every
  frame.
- Font keys are cached per addon/runtime; changing resolution creates new font
  IDs through `OnScreenSizeChanged`, so the key should include the size. The
  Modern HUD does this. Fonts/materials are not removed by Forge on shutdown
  because the engine may cache them; avoid unbounded font growth.
- `Screen.smooth` is exponential interpolation using `FrameTime`, not a
  duration-based tween. It is frame-rate dependent in the usual exponential
  smoothing sense and has no animation scheduler.
- No sound, text input, scroll views, focus handling or DPI-aware engine
  wrappers beyond `Screen.scale`.

## Packaging limits

- `addon.json` is generated with the package name as title, type
  `ServerContent` for ordinary addons/plugins or `gamemode` for gamemodes, and
  no tags/ignore entries. There is no custom addon metadata, icon, preview
  image or Workshop publication flow. A gamemode always derives from
  `sandbox` and uses its package name as the gamemode identifier and title;
  custom `.txt` metadata, teams, map cycle and base selection are not exposed.
- Assets are limited to regular files under `assets/{materials,models,sound,
  resource,particles,maps}`. Forge does not compile VTF/VMT, models or sound
  containers and does not transform asset formats. Hidden files, links,
  scripts and unknown top-level asset kinds are rejected.
- The two bundles and loader are always generated. There is no separate
  per-module output layout, chunking or automatic splitting. Libraries are
  duplicated into each consumer bundle by design.
- `forge clean` removes only output it can prove it owns. If you edit a built
  file, Forge will refuse to replace or clean that output until you move it
  aside. This is intentional; it may be inconvenient during manual debugging.
- There is no Workshop upload, publish, marketplace, DRM, obfuscation, cloud
  service, telemetry service or online package fetching during play.

## Platform and tooling limits

- Tested on Linux (Arch-like environment). Windows paths are handled with
  Node path APIs and platform-neutral spawn calls, but Windows was not run in
  this environment. `luac5.1` is optional; without it, Lua syntax validation is
  skipped by the build (local tests still fail on invalid input).
- Node.js 22.18+ is required because the CLI executes TypeScript sources with
  Node's type stripping. A project built by Forge needs no Node.js in game.
- A global `pnpm add -g .` installation was verified. The global pnpm bin
  directory must be on `PATH`; `forge` is not an npm registry package in this
  release.
- The generated `tsconfig.json` contains paths to the Forge SDK checkout that
  generated it. Moving Forge requires regenerating it; a moved project still
  builds because the compiler finds its SDK relative to the CLI.
- Zed is configured for vtsls and its Prettier integration but a graphical Zed
  session was not part of this run. VS Code compatibility follows from the
  ordinary `tsconfig.json`; VS Code-specific launch files are not generated.
