# Forge development state

Last updated: 2026-12-25 (Asia/Yakutsk). This file exists so work can resume
without reconstructing the state of the Forge 0.4.1 release.

## Current state

Forge 0.4.1 is implemented and builds eight examples and all four project
templates. The bundled SDK dependency contract remains `forge-core = "0.1"`
(version 0.1.0), so existing manifests keep resolving. Plugin ABI 1 was
removed in 0.3: Forge 0.4 emits only ABI 2. ABI 2 now also carries
optional-dependency metadata; required-dependency semantics and diagnostics are
unchanged, and 0.3 ABI 2 plugin bundles keep the same ABI but have no optional
metadata and retain legacy optional scheduling. Plugins compiled by 0.2 must be
rebuilt to share services with 0.4 addons. The main flows work end to end in
this checkout:

- `forge new` / `forge init` / `forge build` / `forge build --release` /
  `forge check` / `forge dev` / `forge watch` / `forge clean` / `forge test` /
  `forge doctor` / `forge inspect`;
- `forge add` / `forge remove` / `forge update` / `forge tree` / `forge install`;
- path and Git dependencies, transitive resolution, cycles, version conflicts,
  workspaces, `Forge.lock`, `--locked`, `--offline`, Git cache and deterministic
  resolution;
- strict TypeScript front end with realm analysis, generated registration,
  client/server physical split, emitted-Lua marker tests and a 64,000-byte
  client guard;
- runtime lifecycle and cleanup, DI, ABI 2 dependency scheduler, typed
  networking, drawing helpers and expanded typed GMod bindings;
- examples `hello-world`, `welcome`, `modern-hud`, `shared-library`, `economy`,
  `shop`, `minimal-gamemode`, `hook-showcase`;
- templates `addon`, `gamemode`, `library`, `plugin`;
- Zed/VS Code-compatible generated `tsconfig.json` and Zed settings/tasks;
- docs and README files, Rust-style English docs and a Russian quick start.

`pnpm add -g .` has been run in this environment; `/home/alex/.local/share/pnpm/bin/forge`
points at this checkout. Dependencies are installed in `node_modules` from
`pnpm-lock.yaml` (TypeScript 5.9.3, TypeScriptToLua 1.34.0, smol-toml 1.9.1,
semver 7.8.6, Node type packages).

The project is under Git. `git init` succeeded in this workspace; the baseline
commit is `Forge 0.4` (3dc96fa), followed by logical commits for the acceptance
stand and later stages. `.gitignore` excludes `node_modules`, build output,
the generated example tsconfigs and environment metadata directories.

## Verification completed

- `pnpm check` — TypeScript no-emit check: passes.
- `pnpm test` — 83 tests pass on Linux with Node 26.13.1, Lua 5.1.5 and
  LuaJIT 2.1.1795119671. Includes:
  - compiler classes, inheritance, generics, decorators and SDK aliasing;
  - realm analysis, final Lua marker checks, physical exclusion, direct hook
    event checks, type-only imports, assets and deterministic release output;
  - dependency resolution with a local Git repository, offline cache,
    workspaces, cycles/conflicts, script non-execution and long-path safety;
  - runtime hook/command registration, cleanup, repeated loading, DI cycles,
    optional/required contracts, ABI 2 dependency-ordered startup chains,
    reverse load order, pending-startup cancellation and mock ABI fixtures;
  - manual hook/timer ownership, inherited-constructor DI instantiation,
    `forge check` emission/asset/size validation, doctor diagnostics,
    `W-*` warning diagnostics and `forge inspect`;
  - networking serialization/deserialization, bounds, malformed packets, rate
    limits and sender separation;
  - compiled examples executed in a mock GMod API: HUD, Economy/Shop, hello
    command, Welcome library import and Minimal Gamemode hooks;
  - expanded binding fixtures (server/client realms and multi-return
    destructuring) and CLI scaffold, library add/build/test/install/clean,
    watch/deploy safety and inspect.
- `pnpm acceptance` — the engine acceptance stand (see below) passes against
  the local Docker Garry's Mod server. It builds and deploys temporary
  `forge-acc-*` addons, verifies the ABI 2 A→B→C chain, DI, command, timer,
  bot hook, multi-return hook and network-string registration, then removes the
  addons and restarts the server clean. The 0.4.1 run passed.
- `pnpm examples` (release build of the workspace): all eight examples build.
- Benchmarks: `node tests/benchmarks/run.ts` completed. Recorded medians are in
  `docs/performance.md`. Latest (0.4) run: release full 978.73 ms, cached
  126.92 ms, changed 659.25 ms; Lua 5.1/client benchmark 33,266 bytes, server
  10,500 bytes, loader 143 bytes, bootstrap 9,598 bytes, total Lua 43,909 bytes.
  The 0.3 comparison was full 1002.63 ms, cached 131.61 ms, changed 675.61 ms;
  client 23,309 bytes, server 7,056 bytes, bootstrap 6,158 bytes. The extra
  generated Lua is the deliberate specialization tradeoff for network/Signal
  speed; the benchmark client stays below the 64 KB guard.
- Template smoke test (also automated): a fresh project of each type (`addon`,
  `gamemode`, `library`, `plugin`) and `forge init` on an existing directory
  were built successfully.
- Minimum Node.js 22.18.0 was downloaded from nodejs.org and used to run
  `forge --version`, `forge check` on the workspace and a fresh project
  creation plus release build; all succeeded.
- **Live server validation** via `/home/alex/Servers/gmod` Docker Compose
  (LinuxGSM image, `gm_construct`, sandbox, port 27015, healthy). The Forge
  0.4.1 run is the documented `pnpm acceptance` stand. It builds a temporary
  workspace with three independently built providers deployed in reverse load
  order (`forge-acc-a-c`, `forge-acc-m-b`, `forge-acc-z-a`) plus
  `forge-acc-main`, restarts the server and waits for boot. The log showed the
  A→B→C ABI 2 chain started in dependency order, the consumer received bundled
  DI and the optional external service, a server console command ran, a timer
  fired, a bot triggered `PlayerInitialSpawn`, `PlayerSay` and `CheckPassword`
  ran through the engine dispatcher (the latter returned two separate values),
  and the network string was registered. No Lua errors appeared. The stand
  removed its addons and restarted the server clean. The owner's `test-addon`
  and `modern-hud` were backed up under
  `$HOME/Servers/gmod/backup-forge/2026-12-25/`, rebuilt from source with
  Forge 0.4 and redeployed; a clean boot logged `[test-addon] test-addon ready`
  and no Lua errors. Bots cannot send network payloads, so real network
  traffic and client rendering remain manual checks.
- **Earlier live checks (0.2/0.3)**: temporary addons verified
  `EntityTakeDamage`, `PlayerSay`, accessors (`IsBot`, `Team`), the
  `CTakeDamageInfo` damage value, and ABI 2 providers started in reverse addon
  order. Those addons and bots were removed and the server restarted clean.
- **Client side**: the project owner reports completing live client checks in
  Garry's Mod before 0.4. No new client live checks were run for 0.4/0.4.1.
  This checkout still lacks an automated client-side engine harness for HUD,
  AddCSLuaFile, real network traffic and Auto Refresh; those remain manual
  checks. See `docs/limitations.md` for the checklist.
- A live-test build exposed one compiler bug in 0.2: inline
  `import("@forge/core")` type references were not rewritten in the TSTL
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

## Forge 0.2 additions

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

## Forge 0.3 additions

- **Compiler warnings** (`W-METHOD-VALUE`, `W-ANY-CAST`, `W-HOOK-DYNAMIC`,
  `W-HOOK-SHARED`, `W-HOOK-PARAM`, `W-REALM-GUARD`) collected in
  `packages/compiler/graph.ts`, returned from `analyze()` and from `build()` as
  `warnings`, and printed by CLI `build`/`check`/`dev`. Warnings use the
  TypeScript checker for method symbols, casts, hook parameter types and
  declared types.
- **`forge inspect <file>:<line>:<column>`** in `packages/cli/index.ts` +
  `inspectType()` in `graph.ts`: syntax node, inferred type, symbol/alias,
  declaration, JSDoc lowering tags and inferred realm at a source position.
- **Plugin ABI 2** (`_G.FORGE_ABI_2`) implemented by the ABI subagent in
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
  `// Generated by Forge 0.3`, and the test count was 50. Examples were rebuilt
  with ABI 2. The user's local addon `/home/alex/Projects/test-addon` was
  rebuilt too; deployed copies of `test-addon`/`modern-hud` on the compose
  server are still 0.2 builds.
- `docs/bindings.md` and the updated hooks/DI/architecture/limitations docs
  described the 0.3 surface. The roadmap now covers 0.5–1.0.

## Forge 0.4.1 additions

- **Git history**: `git init` succeeded; baseline commit `Forge 0.4` and
  logical commits per verified stage.
- **Engine acceptance stand**: `pnpm acceptance` (implemented in
  `tests/acceptance/run.ts` with fixtures under `tests/acceptance/fixtures/`).
  It builds a temporary Forge workspace, deploys `forge-acc-*` addons to the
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
  owner's `test-addon` and `modern-hud` were rebuilt from source with Forge 0.4
  and redeployed after a backup under
  `$HOME/Servers/gmod/backup-forge/2026-12-25/`.
- **CI**: added a `windows-check` job running `pnpm check`; it has not been
  executed in this environment (no Windows runner). Full Windows work remains
  for 0.6.
- **Docs**: README, limitations, DEVELOPMENT and this file's verification
  status now distinguish the 0.4.1 server run from mock tests and from the
  still-manual client checklist. Product version is 0.4.1; the generated
  tsconfig header remains `// Generated by Forge 0.4`.

## Forge 0.4 additions

- **All 267 GMod hooks are typed.** The five multi-return hooks
  (`CalcMainActivity`, `CalcViewModelView`, `CheckPassword`,
  `GetMotionBlurValues`, `PlayerCanHearPlayersVoice`) are now in `HookMap`.
  User API: return `multi(...)` from `@forge/core`. A multi-return signature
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
  the `_G.FORGE_ABI_2` shape and ABI 2 compatibility are unchanged.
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
  is `// Generated by Forge 0.4`; tests remain 50 (no new tests, per user
  request). `docs/roadmap.md` now covers 0.5–1.0, and `docs/performance.md`
  records the final 0.4 numbers and the generated-code size tradeoff. No new
  live Garry's Mod validation was run for 0.4.

## Forge 0.5 additions (in progress)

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
  The engine acceptance stand's `forge_acc_api` command now exercises ConVar,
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
  - The earlier acceptance run had left an archived `forge_acc_config` ConVar
    in `garrysmod/cfg/server.vdf`. The fixture was changed to avoid archive
    persistence, the entry was removed with the server stopped, and the server
    was restarted and verified clean (no temp addons, no test convar).
  - Benchmarks after the fixes: final client 43,770 B, server 12,017 B, total
    55,930 B, bootstrap 11,115 B; build medians 788.58 / 117.28 / 534.67 ms.
    The acceptance stand passed again with the new FCVAR/flag checks.
- **SENT/SWEP** (roadmap step 4, design approved 2026-12-25 in
  `docs/design-sent-swep.md`): `@Sent`/`@Swep` decorators, `ForgeEntity`/
  `ForgeWeapon`, compile-time validation in `compiler/graph.ts`
  (`scanEntityClass`) and a generated per-realm `scripted_ents.Register`/
  `weapons.Register` helper in `compiler/registration.ts`. Tests:
  `tests/entities.test.ts` (validation cases, generated-bundle realm checks)
  and `tests/entities.lua` (Lua 5.1/LuaJIT mock engine). The acceptance stand's
  `forge_acc_entities` command spawned a real SENT, used it, gave a real SWEP
  to a bot and fired it on the Docker server and passed: registration from the
  realm bundles is sufficient, no `lua/entities` or `lua/weapons` shim files are
  needed. Defects found on the way: the `____` internal-name filter compared two
  characters to four and leaked `____constructor` into every table; `BaseClass`
  was untyped; the design's `Health` field collided with the `Entity.Health`
  accessor (renamed `Durability`); assigning `button.DoClick = ...` produced a
  false `W-METHOD-VALUE` warning (fixed, regression test in
  `tests/warnings.test.ts`). Cost: the empty `ForgeEntity`/`ForgeWeapon`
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
the compiler's `@forgeAccessor` rewrite sends both `player.Nick` and
`player.Nick()` to a hidden `__forge_*` method declaration, and TSTL's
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
2. **Major — `forge check` only ran analysis.** It now performs TSTL emission,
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
   static guarantee in `docs/realms.md` and `docs/limitations.md`. Forge 0.3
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
- `bin/forge.mjs` — CLI entry; imports `packages/cli/index.ts` (Node 22.18+
  type stripping).
- Generated project layout: `lua/autorun/forge_<name>.lua`,
  `lua/forge_<name>/{server,client}.lua`, `addon.json` with type
  `ServerContent` (or `gamemode` for gamemode projects).
- Plugin ABI global: `_G.FORGE_ABI_2` with `services`, `stop`, `commands`,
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
cd /home/alex/Projects/forge
pnpm install                 # only if node_modules is missing
pnpm check
pnpm test
pnpm acceptance              # Docker engine stand; restarts the local server
pnpm examples                # forge build --release for the workspace
pnpm bench                   # standalone Lua 5.1/LuaJIT benchmarks
forge --version
forge doctor

# Real project smoke test in a scratch directory
forge new probe
cd probe
forge build --release
```
