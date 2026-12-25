# Forge development state

Last updated: 2026-12-25 (Asia/Yakutsk). This file exists so work can resume
without reconstructing the state of the Forge 0.4 release.

## Current state

Forge 0.4.0 is implemented and builds eight examples and all four project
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

The `.git` directory in this workspace is not writable in this environment, so
no Git commits could be created. The user asked for logical commits after
verified stages; create them in a normal checkout with:

```sh
git init
git add .
git commit -m "Forge 0.4"
```

(`.gitignore` already excludes `node_modules`, build output, the generated
example tsconfigs and environment metadata directories.)

## Verification completed

- `pnpm check` — TypeScript no-emit check: passes.
- `pnpm test` — 50 tests pass on Linux with Node 26.13.1, Lua 5.1.5 and
  LuaJIT 2.1.1795119671. No new in-repo tests were added for 0.4; the suite is
  unchanged at 50. Includes:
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
  (LinuxGSM image, `gm_construct`, sandbox, port 27015, healthy). Deployed
  `test-addon` and `modern-hud` loaded with no Lua errors and logged
  `[test-addon] test-addon ready`. For the 0.2 pass, a temporary addon
  (`forge-live-check`) plus `economy` proved startup, internal DI, optional
  external injection (`plugin=OK`), a server console command, a GMod timer,
  typed server hooks, `hook.GetTable()` entries, bot-triggered
  `PlayerInitialSpawn`/`PlayerSpawn`, `PlayerSay`, and `EntityTakeDamage`.
  `Player:Nick` returned `ForgeBot` and `CTakeDamageInfo:GetDamage` returned
  12. Temporary addons and the bot were removed and the server restarted clean.
- **ABI 2 live validation (0.3)**: three independently built plugin providers
  were deployed alongside `forge-live-check`: `a-live-c` (C consumes B),
  `m-live-b` (B consumes A), and `z-live-a`. GMod loaded them in the reverse
  order from the dependency chain (C, B, A), and the log showed
  `LIVE_A_START`, `LIVE_B_START`, `LIVE_C_START`, then
  `[forge-live-check] LIVE_STARTUP LIVE_DI_OK plugin=OK`. A live probe showed
  `_G.FORGE_ABI_2.services["live.c"]`; `_G.FORGE_ABI_1` was still present only
  because the user's old 0.2 `test-addon`/`modern-hud` bundles carry their own
  ABI 1 runtime. `player.IsBot` and `player.Team` accessors worked on
  `ForgeBot3` (`bot=true team=0`). All temporary addons and the bot were
  removed and the server restarted clean (0 humans, 0 bots; `test-addon` and
  `modern-hud` remain; they must be rebuilt for 0.3/0.4 plugin interop). These
  live checks used 0.2/0.3 builds; no new live GMod validation was run for
  0.4.
- **Client side**: the project owner reports completing live client checks in
  Garry's Mod (before 0.4; no new client live checks were run for 0.4). This
  checkout still lacks an automated client-side engine harness for HUD,
  AddCSLuaFile, real network traffic and Auto Refresh; those remain manual
  checks. See `docs/limitations.md` for the checklist.
- A live-test build exposed one compiler bug in 0.2: inline
  `import("@forge/core")` type references were not rewritten in the TSTL
  staging graph. Fixed in `packages/compiler/graph.ts`; `tests/artifacts.test.ts`
  has an inline import type regression case. Suite count after the 0.3
  additions is 50; 0.4 adds no tests and keeps the count at 50.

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
pnpm examples                # forge build --release for the workspace
pnpm bench                   # standalone Lua 5.1/LuaJIT benchmarks
forge --version
forge doctor

# Real project smoke test in a scratch directory
forge new probe
cd probe
forge build --release
```
