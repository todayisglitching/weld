# Architecture and decisions

This document records the design decisions from Weld 1.0 and the independent compiler boundary established in 2.0. Historical measurements are labeled by their version; the current local release is described in the [2.0 release notes](release-notes-2.0.md).

## Product boundary

Weld is a general-purpose TypeScript→GLua compiler and Cargo-style CLI.
Native declarations are a build-time aid, not a game framework. Raw projects
emit no managed bootstrap; optional SDK modules and compiler directives add
only the code they use. Neither the compiler nor the core SDK depends on
DarkRP, any RP gamemode, or an example. Integrations are ordinary opt-in
libraries with independent version contracts, including path/Git libraries.

## Constraints

- A built addon must run with no Node.js, TypeScript, extra interpreter or
  engine modification.
- Server code must not merely be guarded by `if SERVER`; it must be absent from
  bytes sent to clients. Client-only implementations are likewise excluded from
  the server bundle.
- The runtime should be small, have no permanent `Think` maintenance hook, and
  must not pollute the global Lua environment beyond a narrow, versioned
  plugin registry.
- Several independently built Weld addons must coexist in the same Lua realm.
- A user should be able to write normal classes, inheritance, generics,
  decorators, access modifiers and module imports and get typed diagnostics
  before the game is started.
- Unsafe or unsupported constructs must fail at build time instead of failing
  obscurely in game.

## Research results that changed the design

### TypeScriptToLua is the compiler core

Weld does not implement a TypeScript parser or emitter. It uses the TypeScript
compiler API for programs, type checks and decorator/type information, and
TypeScriptToLua 1.34.0 for GLua emission. TSTL compiles classes to prototype
tables, supplies the Lua helpers it needs and can bundle modules. Its
`noImplicitSelf` option and the `this: void` callback types are used so that a
callback passed to a GMod API does not accidentally receive an extra `self`.
Methods that GMod calls through colon syntax are emitted as `function C:foo()`
or called as `object:Method()`; free functions declared with `this: void` are
not passed an implicit self.

TSTL is pinned to 1.34.0 because that release requires TypeScript 5.9.3 via an
exact peer dependency. TSTL 1.37.6 requires TypeScript 6.0.2, so upgrading is an
explicit migration, not an uncontrolled floating update. The SDK's optional
Lua helpers are bundled as `lualib_bundle` inside each realm bundle; no
`require("lualib_bundle")` escapes to the game filesystem.

A concrete bundler trap was found and fixed. Weld's GMod bindings must be an
ambient declaration script for TSTL. When the same globals were declared inside
a `declare global { ... }` block in a `.d.ts` with top-level imports, TSTL
treated the `print` declaration as a non-ambient symbol and emitted `____print`
(its safe name for local variables that would shadow Lua's `print`) without a
declaration, causing a nil call. [`native.d.ts`](../packages/core/native.d.ts)
therefore uses top-level `declare` statements and inline `import("./index")`
type queries, so it remains a script with no top-level imports. A regression
test executes the generated hello-world addon and checks its logger output.

### TypeScript Compiler API use

[`packages/compiler/graph.ts`](../packages/compiler/graph.ts) creates a
TypeScript program, runs `getPreEmitDiagnostics`, uses a `TypeChecker` for
module resolution, symbol ownership, type flags and decorator identification,
and emits declarations for imported plugin contracts. Diagnostics are printed
with file, line and column. The API is used only as a compiler front end;
TypeScriptToLua owns translation.

### Hook coverage and typed bindings (0.2–0.4)

Weld 0.2 introduced the generated `GM:*` hooks, built from a snapshot of the
GMod Wiki pages (name, argument names/types, return values and realm) and then
curated. Weld 0.4 completes the set at 267 hooks: the five multi-return hooks
are modeled with `HookMultiReturn<[...]>` and are built by `multi(...)` from
`@weld/core`. `@Hook` registration and `Hooks.add` unpack the branded tuple
into real Lua multiple return values; returning nothing is passive. Raw native
`hook.Add` is not wrapped and passes the handler's value through unchanged, so
multi-return hooks must use `@Hook` or `Hooks.add`. Realm classification lives
on the `HookMap` members as `@client`/`@server` JSDoc tags; the compiler reads
the tags from the merged interface, so custom hooks added by module augmentation
follow the same rules. The full list is [hooks.md](hooks.md).

Auxiliary hook arguments and general bindings use curated interfaces for
`CTakeDamageInfo`, `CUserCmd`, `CMoveData`, `PhysObj`, `TraceResult`, `CamData`,
`Player`, `Entity`, `Weapon`, `Vehicle`, `NPC`, `Panel`, `CRecipientFilter`,
`Vector`, `Angle`, `GameColor` and `VMatrix`. Weld 0.3 expanded this surface
with accessors, mutators, PData on `Player`, and multi-return methods
(`GetBonePosition`, `GetDamping`, `ToHSV`, `Panel:GetSize`/`GetPos`) that use
TSTL multi-return tuple types. Weld 0.4 keeps this binding surface; its typed
surface gain is the completed multi-return hook set. Zero-argument getters keep
the `Accessor<T>` + hidden `__weld_*` pattern; parameterised operations remain
ordinary methods. It is still a curated subset, not the complete GMod API;
declaration merging is the extension point. Realm tags follow the wiki where
verified; see [bindings.md](bindings.md). Hook handlers return the documented
value or nothing (`Passive`), preserving the GMod chain. For multi-return
hooks the generated wrapper returns the tuple elements as separate values. The
hook id and ownership logic is unchanged: each hook is namespaced per
addon/class/method and removed on dispose.

### Compiler warnings and source inspection (0.3)

Weld 0.3 introduced this separation and Weld 0.4 keeps it: hard errors are
reserved for cases the compiler can prove unsafe (a runtime import across
realms, a skipped SDK alias rewrite, a dynamic loader for a visible global).
Warnings mark places where the static model is intentionally conservative or
where information can be erased:

- `W-METHOD-VALUE` — an interface method from the Weld SDK is read as a value
  rather than called. `player.Nick` does not warn because it is an accessor;
  `player.IsPlayer` does, because it is a function until called.
- `W-ANY-CAST` — an explicit `as any`/`as unknown` on a value whose type has
  SDK realm or lowering metadata. This catches the escape hatch that otherwise
  bypasses alias lowering and realm checks.
- `W-HOOK-DYNAMIC` — a hook name is not a literal string, so its realm tag
  cannot be evaluated.
- `W-HOOK-SHARED` — a realm-specific hook is registered from shared code; it
  will be present in both bundles.
- `W-HOOK-PARAM` — a `@Hook` handler parameter is `any`/`unknown`; the engine
  type from `HookMap` is not visible to the handler body.
- `W-REALM-GUARD` — a runtime `SERVER`/`CLIENT` branch in shared code does not
  remove bytes from either bundle.

Warnings use the TypeScript checker, not only syntax patterns: method symbols,
declared types, JSDoc tags and the merged `HookMap` properties are consulted.
Analysis warnings stop emission when `--warnings-as-errors` is enabled.
See [all warning codes](cli.md#warning-codes) for DI, UI and Lua verification.

`weld inspect <file>:<line>:<column>` creates the same TypeScript program and
prints the syntax node, inferred type, symbol/alias, declaration location,
JSDoc lowering tags and inferred realm at a source position. It works even when
the project has errors, so it can be used to explain why the compiler accepted
or rejected a construct. See [cli.md](cli.md#weld-inspect-filelinecolumn).

### gmod-typescript and hand-written bindings

The MIT-licensed [gmod-typescript](https://github.com/lolleko/gmod-typescript)
generator and its generated typings were evaluated. Weld 0.4 does not vendor
those definitions: the generated surface is large, and Weld needs a small,
strictly checked subset with realm markers (`@server`, `@client`) and lowering
metadata (`@weldCall`, `@weldGet`) for the compiler. The shipped
[`native.d.ts`](../packages/core/native.d.ts) is a curated ambient surface,
not a reimplementation of the whole GMod API. The compiler already consumes
ordinary TypeScript declarations through `paths`, so generated definitions can
be added behind the same SDK in a later release without changing user code.

### Garry's Mod loading facts

The generated layout follows the documented loading model:

- The server and client have separate Lua states. "Shared" in Weld is a
  compile-time classification meaning "included in both bundles", not a third
  engine state.
- Files under `lua/autorun/` are automatically sent to clients; other client
  files need [AddCSLuaFile](https://wiki.facepunch.com/gmod/Global.AddCSLuaFile).
  Weld's autorun loader calls `AddCSLuaFile` for the client bundle and
  `include` for the server bundle on the server, and includes the client
  bundle on the client. See the
  [Lua loading order](https://wiki.facepunch.com/gmod/Lua_Loading_Order).
- `lua/autorun` order is not a dependency mechanism. Every Weld addon loads
  its own runtime; providers with no external dependency publish during
  autorun. A bundle with any external injection registers as pending, and one
  shared `timer.Simple(0, ...)` scheduler starts ready providers to a fixed
  point, then consumers, repeating until no progress. Required dependencies
  gate startup. Optional dependencies never block on absence or an incompatible
  published service, but a deferred optional consumer waits while an expected
  provider is still pending; optional-only wait cycles fall back to registration
  sequence. No addon depends on another addon's filename.
- Clients receive the autorun loader as part of the automatic transfer, and
  the client bundle because of the explicit `AddCSLuaFile`. The cache/download
  limit for a Lua file is 64 KB compressed; Weld applies a conservative
  64,000-byte *raw* budget per client file. A larger client is split by module
  into `client_2.lua`, ... (`compiler/split.ts`): each extra file returns a
  function taking `require`, `__weldId` and `__weldCleanup` and a table of
  modules; `client.lua` includes them right after building `____modules`, so
  TSTL's own `require` still resolves everything. `AddCSLuaFile` lines for the
  extra files go into the autorun/`init.lua`. The loader itself is tiny.
- [Auto Refresh](https://wiki.facepunch.com/gmod/Auto_Refresh) may reload some
  changed client files in a running game, but it is not a full reload of
  server state, compiled caches, materials or metadata. `weld dev` only
  deploys files; it does not claim otherwise.
- Gamemodes use the
  [gamemode](https://wiki.facepunch.com/gmod/Gamemode) directory layout. A
  Weld gamemode emits `gamemodes/<name>/<name>.txt`, `gamemode/init.lua` and
  `gamemode/cl_init.lua`, derives from the configured `[gamemode].base` (default `sandbox`), and uses the same split
  bundles.
- GMod hooks are a chain: returning a non-nil value from a hook short-circuits
  later handlers. Weld's typed hook signatures distinguish passive hooks from
  hooks returning a boolean or string, and generated handlers return the
  method's value unchanged. For multi-return hooks the generated wrapper
  unpacks a `multi(...)` tuple into separate Lua return values; raw `hook.Add`
  is not wrapped. Weld never silently swallows a user return value.
  Hook IDs are `weld/<addon>/<class-key>/<method>` so two addons cannot
  collide.

### Lua 5.1 / LuaJIT

Garry's Mod runs a Lua 5.1-compatible VM with LuaJIT on supported platforms.
TSTL is configured for `luaTarget: "5.1"`; the generated code avoids 5.2+
syntax, and the standalone tests run under the system `lua5.1` and `luajit`.
Regression tests cover byte lengths in network strings, embedded NUL bytes and
callback `self` conventions. LZMA wire compression is handled by the engine,
not Weld; Weld does not send executable code at runtime.

### Cargo and workspace conventions

The dependency model follows Cargo in the pieces that matter for a game addon
ecosystem: a manifest, a lockfile, SemVer, one selected identity per name per
compilation unit, source kinds (`path` and `git`), a shared workspace lock,
Cargo-style caret ranges for bare versions, deterministic ordering and a
`--locked`/`--offline` workflow. A workspace member may select a different
version of the same library, while a single member's graph has one source and
version per name. Git revisions are resolved to full commit IDs and cached as
source trees; each reuse checks the files against the pinned Git object IDs. Modified, missing, or extra files are rejected. There is no public registry; a bare registry
name fails with an explicit message rather than being fabricated. Details and
tested edge cases are in [packages.md](packages.md).

### roblox-ts and other inspirations

roblox-ts demonstrated that compile-time transforms and generated registration
are a better fit for a game platform than a runtime reflection layer. Weld
uses the same general approach for decorators and DI: decorators are erased and
replaced by generated Lua registrations and constructor calls. It does not copy
roblox-ts code and does not attempt a TypeScript runtime.

## Repository layout

```
packages/
  cli/              command parsing, scaffold, deploy, watch, doctor, test
  compiler/         TS program and realm graph, isolated analysis stages,
                    source-edit ledger, TSTL, output assembly and validation
  package-manager/  manifests, lockfile, path/Git resolution, workspaces
  runtime/          bootstrap.lua included in each emitted realm bundle
  core/             @weld/core decorators, SDK aliases, native bindings, DI
  network/          @weld/network binary schema and rate limiting
  drawing/          @weld/drawing HUD helpers (Ui, colors, fonts, surface mode)
  ui/               @weld/ui Derma panels, typed controls and @Surface3D
templates/          bare, addon (managed), gamemode, library, plugin templates
examples/           fifteen buildable example projects
tests/              Node tests, Lua mock engine, benchmarks
docs/               this documentation
```

There are intentionally no empty `bindings` or `testing` packages. The typed
bindings live in `packages/core/native.d.ts`; testing is the repository test
suite plus the `weld test` command, so a placeholder package would add no
responsibility. `packages/runtime` contains the Lua bootstrap that is embedded
into each addon; it has no npm entry point.

## The build pipeline

1. `Weld.toml` is parsed and validated (`readProject`), and the dependency
   graph is resolved and locked.
2. `weld` generates an ordinary `tsconfig.json` for diagnostics and editor
   support.
3. The compiler builds a TypeScript program over the entry, the SDK and all
   reachable dependencies and validates it strictly. `realms.ts` supplies a
   common symbol-based realm resolver for compiler and inspect; `ui-analysis.ts`,
   `entity-analysis.ts` and `sdk-semantics.ts` handle their own validation and facts.
4. The realm analyzer classifies files, classes and methods, resolves imports,
   checks prohibited cross-realm references and rejects dynamic loading.
5. A transformed TypeScript tree is produced for each realm. It contains only
   the code belonging to that realm, rewritten imports, dependency types for
   type-only plugin contracts, and a generated entry module.
6. The decorator, service and lifecycle analysis produces registration code
   for that realm.
7. TSTL compiles each transformed tree with bundling (`luaBundle`), the
   bootstrap runtime and the registration wrapper into `client.lua` and
   `server.lua`.
8. Weld validates Lua syntax with `luac5.1 -p` or `luajit -bl`. A development
   build warns if neither runs. Checks and release builds require verification.
9. The addon directory is assembled from generated files and `assets/`, then
   atomically swapped into place. Release output is reproducible byte for
   byte.
10. In development mode the TSTL source map is kept under `.weld/` and
    metadata composes the TSTL map with the source-edit ledger, so generated
    positions after multiline lowering map to original TS lines and columns.
    Synthesized text with no original token maps to its transformation anchor.
    This is a debugging aid; the engine does not display TypeScript stack traces.

The client and server bundles are independent compilations. Realm-classified
server code never appears in the client graph, and realm-classified client
code never appears in the server graph. Shared code appears in both by
definition; a runtime `SERVER`/`CLIENT` branch inside shared code is not a
compile-time split and does not remove code. Both bundles contain only the modules they actually reach. The bootstrap is
optional: native addons without managed features do not embed it.

### The bootstrap and lifecycle

The embedded bootstrap in [`packages/runtime/bootstrap.lua`](../packages/runtime/bootstrap.lua)
runs inside each realm bundle. It provides local (non-global) functions to:

- create a per-addon instance scope and a dispose stack;
- register hooks and commands with namespaced IDs and remove them on shutdown;
- publish and inject plugin services through the narrow registry;
- construct registered classes;
- register deferred startup and required-dependency metadata with the shared
  ABI 2 scheduler;
- report uncaught startup errors with `ErrorNoHalt` and dispose the instance.

Each registered class gets its constructor dependencies resolved before it is
constructed. Hooks and commands are registered with ownership, `onStop` is
called on disposal in reverse order and `onStart` is called after
registration. Re-running an addon's file stops the previous instance first, so
handlers are not duplicated. This is tested with a second include of the same
addon.

### Dependency injection

DI is generated, not reflective. If a constructor parameter's type resolves
to a known bundled `@Service` class, the generated call passes the constructed
singleton directly. If it resolves to an external contract via
`@Inject(token, range)`, the generated startup code asks the ABI registry
after all autorun files have run. `@Optional()` turns a missing or
incompatible service into `undefined`; required injection reports a clear
runtime error. Token versions are validated at compile time into SemVer
predicates evaluated on major, minor and patch at startup. Cycles are detected
during analysis. See [dependency-injection.md](dependency-injection.md).

### Plugin ABI and multiple addons

There is one global registry object, `_G.WELD_ABI_2`. It contains:

- a `services` map of contract token to `{ version, instance, consumers }`;
- a `stop` map of addon ID to a disposer;
- a `commands` map for duplicate-command detection;
- scheduler state: `pending` starters, a sequence counter, a scheduled flag and
  the shutdown-suppression flag `shuttingDown`.

All other runtime state is local to the addon bundle. A provider must have a
unique token; duplicate providers fail. Consumers check major/minor/patch
compatibility against the declared range. A plugin is built as its own addon
and installed separately; Weld does not dynamically download or execute code
during play. The compiler emits required-dependency metadata (token, range
predicate), provided-token metadata and optional-dependency metadata. The
scheduler starts ready providers first, then consumers, and repeats until no
progress, so a provider can itself consume an external service. Optional
provider-to-provider waits are ordered by pending-provider tracking; if they form
a cycle, the earliest-registered blocked provider starts first (registration
sequence tie-breaker). Required dependencies that remain missing or incompatible
fail with `ErrorNoHalt` and dispose partial registrations. Optional dependencies
never block on absence or an incompatible published service and resolve to nil.
The runtime `launch` accepts an optional fifth argument for this metadata;
older four-argument bundles keep legacy behavior. There is no ABI 1 fallback:
Weld emits only ABI 2, so 0.2 compiled plugins must be rebuilt; the old
runtime in standalone 0.2 addons still creates its own ABI 1 registry but is
never used by current code. ABI 2's registry shape and required-dependency contract
are unchanged, so 0.3 plugin bundles keep the same ABI but lack optional
metadata and use legacy optional scheduling. The ABI is versioned by global
name.

### Networks

[`packages/network/index.ts`](../packages/network/index.ts) compiles each
message schema into sorted field descriptors (including the declared bit sizes)
at declaration time. Field keys are sorted once, not at packet time. Weld 0.4
generates specialized readers and writers for one- and two-field `uint`/`string`
schemas; Weld 0.5 added float, boolean, Vector, Angle and bounded arrays and uses
a general per-field reader/writer path for schemas containing any of those
kinds. All bounds, bit-budget and direction checks remain in every path. UInt
fields are validated for integral range, strings for byte length, floats for
finiteness, vectors and angles for finite components, arrays for bounded length
and valid elements, the total for a bit budget, and direction for the realm.
Packets are written only after all fields validate, so a rejected payload cannot
leave a half-written buffer. The server receiver checks the engine-provided bit
count before each read. For native vectors and angles the receiver checks
the three-bit minimum and subtracts the actual `net.BytesLeft()` bit delta.
The schema reserves 69 bits per spatial value. The reader rejects insufficient
budgets and trailing bits.
Rate limiting is a fixed one-second window per sender and channel, charged even
for malformed packets. The sender always comes from the engine, not from the
payload. JSON and `net.WriteTable` are not used. The specialization trades some
generated Lua size for lower per-packet cost; the measured cost of networking v2
is in [performance.md](performance.md). Limits are documented in
[networking.md](networking.md).

### Drawing

[`packages/drawing`](../packages/drawing) is an immediate-mode helper over
`surface`/`draw`/`Material`, not a retained UI framework. The package entry
`index.ts` holds the HUD runtime and the public barrel; `draw.ts`, `screen.ts`
and `raw.ts` hold the legacy `Draw`/`Screen` slices and the per-addon table
shared by `Ui.raw` and `Draw`. The compiler stages only value-used slices, so a
UI-only addon does not pay for `Draw`/`Screen` or the TSTL descriptor lualib.
Font definitions and materials are cached by key and created once;
the Modern HUD caches colors, font IDs and measurements rather than allocating
resources each frame. `Screen.smooth` is exponential interpolation using the
frame time. Draw calls do not allocate wrapper objects for vectors, players or
entities; the only returned temporary is the measured text/anchor result, which
the caller can cache. The 1.2 HUD layer adds the reference-pixel `Ui` context,
compile-time `rgb`/`rgba` color hoisting, `@Font` with a shared font cache,
`@HudPaint` and `@HideHud`; `@Surface3D` uses the same `Ui` context in
surface-pixel space. `@weld/ui` supplies typed Derma classes, `@Panel`
registration, tracked `Ui.create`/`Ui.open` roots and the class-level
`@Surface3D` decorator; its controls are split by file behind the public
barrel and only used controls are staged. These are compile-time lowerings over `surface`,
`draw`, `cam` and `vgui`; no retained scene graph is kept. See
[drawing.md](drawing.md) and [design-ui.md](design-ui.md).

### Performance by construction

Weld 0.4 keeps the direct-lowering design and adds two measured fast paths:
network reader/writer specialization described above, and a `Signal` path that
mutates its listener list in place outside emits while using copy-on-write
during an emit. Public `Signal` semantics are unchanged; if a listener throws,
the depth counter remains nonzero exactly as before, so that instance loses the
in-place path but not the prior observable behavior.

The SDK lowers `player.health` to `player:Health()` and `player.chat(x)` to
`player:ChatPrint(x)` at compile time (the `@weldGet`/`@weldCall` annotations
on the declarations drive a direct-property-access rewrite). Zero-argument GMod
getters such as `Nick`, `Alive`, `Armor` or `GetPrintName` are declared as
callable accessor properties: both `player.Nick` and `player.Nick()` compile to
`player:Nick()`. The compiler rewrites property reads to hidden native method
declarations and TSTL maps those names back to the GMod method via
`@customName`; this is compile-time only, with no Lua wrapper table. Methods
with arguments and type predicates keep ordinary method syntax. It does not
wrap entities or players in Lua tables. Native functions stay direct calls.
The benchmark suite measures the remaining overhead of classes, signals,
services and network validation against hand-written GLua; see
[performance.md](performance.md) for numbers and interpretation.

## Build caching and reproducibility

- A realm is not re-transpiled when its transformed module set, SDK version,
  TypeScript version and relevant TSTL options are unchanged. The cache is
  `.weld/lua-cache` and is keyed by a content hash. Editing only a server file
  can still reuse the client bundle. This is realm-level incremental
  compilation, not a module-level incremental compiler.
- Output includes only files generated from the manifest, the two realm
  bundles, a loader or gamemode metadata, and files copied from `assets/`.
  Source, tests, `node_modules`, editor metadata and the TypeScript config never
  enter `dist`.
- Manifest, lockfile and Git resolution are deterministic. A release build of
  two fresh copies of the same project produced identical bytes in the
  reproducibility test.
- Deployment and output replacement compute a content digest and refuse to
  overwrite unmanaged or modified directories. `weld clean` removes only
  output Weld created.

## Security model and trust

- A server trusts its own installed addons and uses Lua code from them. Clients
  trust AddCSLuaFile scripts from the server by design of Garry's Mod; Weld
  does not change that trust model.
- Network payloads are untrusted client data. Types are a developer
  convenience, not a security boundary; the server example re-validates game
  state and the transaction outcome.
- No network code downloads or executes remote code at runtime.
- Dependency sources are path or Git. Git checkouts are materialized from
  objects; package scripts are never executed. Symlinks, special files,
  escaping paths and out-of-checkout path dependencies are rejected. Review a
  dependency's TypeScript as you would review any addon.
- The ABI registry is shared state, so a malicious addon could overwrite or
  remove services. It is not a privilege boundary between addons.

## Licences of reused work

Direct dependencies (verified in the installed package metadata):

| Component | Version | Licence | Use |
| --- | --- | --- | --- |
| TypeScript | 5.9.3 | Apache-2.0 | Type checking and Compiler API |
| TypeScriptToLua | 1.34.0 | MIT | TypeScript to Lua translation |
| smol-toml | 1.9.1 | BSD-3-Clause | `Weld.toml` parsing and serialisation |
| semver | 7.8.6 | ISC | Version resolution and ranges |
| @types/node | 22.20.8 | MIT | Build-time Node types |
| @types/semver | 7.8.0 | MIT | Build-time semver types |

TSTL's transitive dependencies are MIT, ISC or BSD-3-Clause (for example
`source-map` is BSD-3-Clause and `enhanced-resolve` is MIT); no copyleft
dependency is included. The Lua interpreter used by tests (`lua51`/LuaJIT) is a
test tool and is not shipped in an addon. gmod-typescript (MIT) was studied but
no code from it is vendored. The Garry's Mod Wiki was used as documentation;
no wiki text is shipped. Weld's own source, templates and examples are part of
this checkout and have no separate published licence in 0.4; add a project
licence before redistributing.

## What is verified and what is not

The compiler, resolver, runtime, networking and example outputs are exercised
by the automated test suite, including running compiled GLua under Lua 5.1 and
LuaJIT against a mock GMod API. In addition, `pnpm acceptance` is a repeatable
server-side check on a LinuxGSM Docker Compose Garry's Mod server: it builds
three independently built plugin providers and a consumer, deploys temporary
`weld-acc-*` addons in reverse load order, restarts, waits for boot, and
verifies the ABI 2 chain, internal and optional DI, a server command, a timer,
bot-driven hooks, a multi-return hook and network-string registration before
removing the addons and restarting clean. The current checkout passed on an isolated Docker
copy on 2026-12-27, including native spatial write sizes, API checks and
SENT/SWEP. Both the test run and cleanup boot had no Lua errors. Earlier 0.2/0.3 runs additionally covered accessors and
`EntityTakeDamage`. The project owner has validated the client side manually in
a real game session. The exact build was not recorded. The separate [2.0 run](release-notes-2.0.md) covered a clean client,
large downloads, RPC and Derma creation. HUD rendering and Auto Refresh
still require live checks.
Bots cannot send network payloads, so the acceptance stand cannot cover real
client traffic. The limitations document separates these facts and contains
the client checklist. The mock API tests verify calling conventions and logic,
not engine rendering, packet transport, Auto Refresh behaviour or client
downloads.
