# Performance measurements

> Treat the following as reproducible build and mock-VM measurements, not guaranteed game FPS or multiplayer throughput. The [2.0 acceptance record](release-notes-2.0.md) distinguishes actual engine/client checks from these benchmarks.

## Weld 2.0 release sizes

Measured on 2026-12-29. Run `pnpm bench:ui` for the first four fixtures.
For workspace examples, run `weld build --release --locked --offline`
and sum `client*.lua` in each output module directory. The table excludes
autorun and gamemode loaders. The managed baseline includes registration.

| Fixture | Client bytes | Client files | Largest file |
| --- | ---: | ---: | ---: |
| Managed baseline | 7,325 | 1 | 7,325 |
| HUD | 18,875 | 1 | 18,875 |
| Derma | 40,535 | 1 | 40,535 |
| Surface3D | 19,198 | 1 | 19,198 |
| Arena | 77,574 | 2 | 39,161 |
| Derma panel | 137,419 | 3 | 63,795 |
| Inventory | 147,336 | 3 | 63,847 |

## Benchmark method and historical results

The versioned sections below retain their original fixtures and numbers.
From the repository root with dependencies installed, run:

```sh
pnpm bench
```

The runner builds [the benchmark fixture](../tests/benchmarks/project/index.client.ts.in)
as a release addon in disposable directories. It invokes the public compiler API
in one Node process. For each of six fresh packages it builds from an empty
cache, repeats the same build, then edits one client method and builds again.
The first package warms Node. The median of the remaining five measurements
includes type analysis, Lua generation on cache misses, artifact checks and
output changes. It excludes package resolution, CLI startup and deployment.
Cache status is asserted. The runner reports raw Lua file sizes, their sum,
and the size of the bootstrap source included in each realm. The latter
excludes the selected TSTL helpers and generated registration code.

Both `lua5.1` and `luajit` are attempted if present. Set `WELD_LUA` to
choose a specific executable. The [Lua harness](../tests/benchmarks/measure.lua)
loads the generated client via its autorun file and compares with hand-written
Lua. It uses mock surfaces and net primitives. The seven cases are:

- Read a changing player's health via the SDK alias or a native colon call.
- Call a registered HUDPaint handler that reads health and draws one rectangle.
- Evaluate a multiply, add, divide and floor expression.
- Construct a counter and invoke its method.
- Call a singleton method through an injected field.
- Create a signal, register one listener and emit once. The manual path
  uses a simple list without unsubscribe or copy-on-write semantics.
- Validate a uint8 and a short byte string and serialize the payload into
  mock net calls. The manual path specializes validation to the known fields.

The harness warms each function for 10,000 calls, alternates path order and
compares checksums for every sample. Each table entry reports the median of
seven CPU-time samples from `os.clock()`. Classes, events and networking use
20,000 calls per sample. Other cases use 300,000. Timings include loop and
observer cost. Heap growth uses `collectgarbage("count")` with GC paused
during each sample and a full collection before it. This approximates
allocated bytes per operation, including VM overhead. Neither stock interpreter
offers a portable count of allocated objects. A separate untimed probe counts
distinct tables passed to the global `setmetatable` during 100 iterations.
The hand-written counter registered one such table per operation on each VM.
This probe misses table literals, closures and captured local aliases of the
function. LuaJIT can eliminate allocations
and inline entire methods. Zero measured growth means no observable increase
at this precision. These figures do not predict frame rates or real packet costs.

## Recorded standalone measurements

Linux (AMD Ryzen 9 7945HX), Node.js 26.13.1, TypeScript 5.9.3,
TypeScriptToLua 1.34.0, Lua 5.1.5 and LuaJIT 2.1.1795119671. These are
standalone interpreter measurements with a mock GMod API; no GMod engine
timings were collected. The mock calls are real Lua function calls, so the
direct-call comparisons are meaningful, but frame timing, allocation by V8 or
the engine's own C++ overhead are not represented.

Build timings, from the runner (median of five post-warmup packages; the first
package warms Node):

| Measurement | Result |
| --- | ---: |
| Release build from an empty cache | 978.73 ms |
| Release build with unchanged inputs (cache hit) | 126.92 ms |
| Release build after changing one client method | 659.25 ms |
| Bootstrap included in each realm | 9,598 bytes |
| Benchmark addon loader | 143 bytes |
| Benchmark client bundle | 33,266 bytes |
| Benchmark server bundle | 10,500 bytes |
| Benchmark Lua files total | 43,909 bytes |

Weld 0.3's comparison was 1002.63 ms full, 131.61 ms cached, 675.61 ms
changed; bootstrap 6,158 bytes, client 23,309 bytes, server 7,056 bytes and
total Lua 30,508 bytes. Weld 0.4 deliberately trades generated Lua size for
faster network and Signal paths: bootstrap source is 3,440 bytes larger and is
included in each realm, while the benchmark client is 9,957 bytes larger and
the server 3,444 bytes larger. Total emitted Lua grew by 13,401 bytes. The
benchmark client (33,266 bytes) remains below the 64,000-byte client guard, and
the build medians are close to 0.3 (slightly lower in this run). The extra
size is a real cost, not free performance: generated code is larger although
validation checks, rate limits and public semantics were not removed.

Runtime comparisons (median of seven samples; `hand` is the manual GLua
reference, `Weld` is generated code):

| Case | API | Lua 5.1 ns/op | Lua 5.1 B/op | LuaJIT ns/op | LuaJIT B/op |
| --- | --- | ---: | ---: | ---: | ---: |
| Direct player health read | hand | 44.68 | 0 | 2.52 | 0 |
| | Weld | 44.60 | 0 | 5.34 | 0 |
| Registered HUDPaint callback | hand | 89.92 | 0 | 2.52 | 0 |
| | Weld | 112.34 | 0 | 9.84 | 0 |
| Arithmetic expression | hand | 40.29 | 0 | 0.70 | 0 |
| | Weld | 40.34 | 0 | 0.70 | 0 |
| Construct class and call method | hand | 85.40 | 104 | 0.70 | 0 |
| | Weld | 142.40 | 104 | 0.65 | 0 |
| Call an injected service method | hand | 40.03 | 0 | 0.65 | 0 |
| | Weld | 44.26 | 0 | 0.66 | 0 |
| Create a signal, subscribe once, emit | hand | 154.60 | 168 | 85.10 | 184 |
| | Weld | 405.65 | 456 | 194.20 | 456 |
| Validate and serialize a buy message | hand | 321.35 | 144 | 22.40 | 0 |
| | Weld | 398.00 | 144 | 24.90 | 0 |

Allocation figures are heap growth during a GC-paused sample divided by the
iteration count; they approximate allocations including VM overhead. The
`metatables/op` probe counted 1.00 for both class paths and 1.00 for the
Weld signal (the hand signal path had no `setmetatable` call). The event
Weld path creates a class instance and two closures per operation; the manual
path uses a table and one closure. The network Weld path validates the two
known fields directly in its specialized path, and the manual path hard-codes
the same shape. Larger network schemas use the general descriptor loop and are
not represented by this two-field case. The HUD path calls through the typed
`Draw` helpers; the class constructor path uses TSTL's prototype and
`____constructor` pattern and the same metatable count as the manual reference.

## Interpretation

- Direct SDK reads and simple expressions are within about one nanosecond of
  the manual path in Lua 5.1 (44.60 vs 44.68 ns/op in this run); in LuaJIT the
  absolute differences are in the low-nanosecond range. This is the property
  Weld targets for `player.health`, `player.chat`, hook callbacks and injected
  service fields: no per-access wrapper table or lookup.
- The class and signal convenience layers cost more than hand-written code,
  especially under Lua 5.1. The event path is still the largest relative
  regression (about 2.6x in Lua 5.1 and 2.3x in LuaJIT), but Weld 0.4 cut it
  from 663.75 ns/op on Lua 5.1 and 325.85 ns/op on LuaJIT in 0.3. The in-place
  fast path outside emits reduced per-operation allocations (Weld 456 vs 680
  bytes on Lua 5.1; 456 vs 744 on LuaJIT), while copy-on-write during emits
  keeps the subscription semantics. If a listener throws, the depth counter
  stays nonzero as before and that instance loses the fast path; this is
  deliberately preserved observable behavior rather than a new guarantee.
- Network serialization for a two-field message is about 1.24x the specialized
  manual code on Lua 5.1 and about 1.11x on LuaJIT, down from roughly 2x and
  4.3x in 0.3. The manual code assumes one fixed schema; the typed path checks
  bounds and bit budgets in its generated two-field path, and larger schemas
  use the general descriptor path with its own cost. Server validation is not
  removed for performance. The benchmark does not justify weakening semantics
  silently.
- The absolute differences are tens to a few hundred nanoseconds per operation
  in these microbenchmarks. A HUD running at 60 fps calls its callback about
  60 times per second; the numbers here are not per-frame costs and do not
  predict gameplay frame rate. Real engine timings still need the in-game
  benchmark described below and are explicitly unverified.

For a future in-engine comparison, use a private test client on a fixed map
with stable graphics settings. Measure the actual HUD callback with `SysTime()`
over the same frame sequence in each variant, warm up first and report the
sample count and frame-time distribution. Keep the offline harness out of the
game because it defines its own global API and fake network transport.

## Weld 0.4.1 re-measurement and Weld 0.5 networking v2

The 0.4 table above was recorded during 0.4 development. Re-running the same
script on the 0.4.1 checkout (0.4.1 contains no compiler, runtime or SDK changes
since 0.4) measured a different bootstrap and client size, so the 0.5 comparison
below uses this re-measured baseline:

| Measurement | 0.4.1 baseline | 0.5 networking v2 | Change |
| --- | ---: | ---: | ---: |
| Release build from an empty cache | 818.00 ms | 776.81 ms | −41.19 ms |
| Release build with unchanged inputs | 118.59 ms | 105.83 ms | −12.76 ms |
| Release build after changing one client method | 546.44 ms | 522.60 ms | −23.84 ms |
| Bootstrap included in each realm | 11,115 B | 11,115 B | 0 |
| Benchmark addon loader | 143 B | 143 B | 0 |
| Benchmark client bundle | 34,940 B | 43,780 B | +8,840 B (+25.3%) |
| Benchmark server bundle | 12,017 B | 12,017 B | 0 |
| Benchmark Lua files total | 47,100 B | 55,940 B | +8,840 B |

The 0.4 figures printed earlier in this file (9,598 B bootstrap and 33,266 B
client) were not reproducible from the 0.4.1 checkout; the table above is the
measured baseline used here. Build medians moved slightly downward, within normal run
noise; the bootstrap source is unchanged.

Networking v2 adds float, boolean, Vector, Angle and bounded array support. The
benchmark client bundle grows by 8,840 bytes because the network module now
contains the general field validators, writers, readers and array handling in
addition to the preserved specialized uint/string path. The server bundle in
the benchmark does not import networking, so it is unchanged. The 64,000-byte
client guard was not raised, and the benchmark client (43,780 bytes) is still
below it. The benchmark network case uses the unchanged two-field specialized
path: Lua 5.1 380.25 → 372.75 ns/op and LuaJIT 23.40 → 23.40 ns/op (noise).
New field kinds take the general path and are not represented by that case.

### Weld 0.5 everyday API bindings (step 3)

The ConVar, file, util, sound and Derma/vgui bindings are type declarations and
ambient interfaces only; no runtime wrapper was added. Re-running the benchmark
left every generated size identical to the networking-v2 row: client 43,780 B,
server 12,017 B, total Lua 55,940 B and bootstrap 11,115 B. Build medians in
this run were 803.75 / 116.29 / 545.61 ms (full / cached / changed); the
difference from the row above is run noise. The acceptance stand's API command
runs on the test addon, not the benchmark, so it does not affect these sizes.

After the 0.5 code review, the network module switched Vector/Angle validation
to the engine's `isvector`/`isangle` predicates (real engine values are
userdata, not Lua tables) and added a float32 range check. The final benchmark
measurement is client 43,770 B, server 12,017 B, total Lua 55,930 B and
bootstrap 11,115 B; build medians were 788.58 / 117.28 / 534.67 ms. This is 10
bytes smaller than the networking-v2 row. The client guard remains 64,000 B.

### Weld 0.5 scripted entities and weapons (step 4)

`@Sent`/`@Swep` add `WeldEntity`/`WeldWeapon` to the SDK and a generated
registration helper that is emitted only for addons that declare an entity or
weapon. Measured with `pnpm bench` on the benchmark addon, which uses neither:
client 44,118 B (+348 B against 43,770 B), server 12,017 B (unchanged), total
Lua 56,278 B, bootstrap 11,115 B (unchanged). The +348 B in the client bundle
is the two empty runtime classes; the design predicted no growth, so this is a
deviation. Build medians: 845.35 / 120.31 / 570.21 ms (full / cached /
changed), within the earlier noise. The client guard remains 64,000 B.

## Weld 1.0 runtime tree-shaking

Weld 1.0 splits the embedded `bootstrap.lua` into `di`, `scheduler` and
`construct` sections. The compiler emits only the sections a bundle
references, so an addon that uses no external injection and no registered
class ships a smaller runtime. The benchmark addon uses `@Service`, so it
keeps every section, but its server bundle no longer carries the DI registry
it never used.

| Measurement | 0.5 (scripted entities) | 1.0 | Change |
| --- | ---: | ---: | ---: |
| Release build from an empty cache | 845.35 ms | 892.86 ms | +47.51 ms |
| Release build with unchanged inputs | 120.31 ms | 124.10 ms | +3.79 ms |
| Release build after changing one client method | 570.21 ms | 606.10 ms | +35.89 ms |
| Bootstrap source (untrimmed) | 11,090 B | 11,507 B | +417 B |
| Benchmark addon loader | 143 B | 143 B | 0 |
| Benchmark client bundle | 44,118 B | 38,536 B | −5,582 B (−12.7%) |
| Benchmark server bundle | 12,017 B | 4,624 B | −7,393 B (−61.5%) |
| Benchmark Lua files total | 56,278 B | 43,300 B | −12,978 B (−23.1%) |

The build medians moved by tens of milliseconds, which is within the run-to-run
noise measured across this document; the bootstrap source grew because the
section markers and the `runScheduler` guard are part of the source file, while
the *emitted* runtime shrinks per bundle. The client guard is unchanged at
64,000 bytes.

Per-feature client/server bundle sizes (release, single-package fixture):

| Addon uses | Client | Server | Sections kept |
| --- | ---: | ---: | --- |
| One hook, no service | 7,184 B | 7,331 B | `construct`, `di` |
| One command | 7,278 B | 7,278 B | `construct`, `di` |
| Bundled `@Service` DI | 7,523 B | 7,523 B | `construct`, `di` |
| External `@Inject` | 13,253 B | 13,253 B | all |

For comparison, the same hook-only addon emitted 12,886 bytes before the
change: the trimmed runtime removes about 5.7 KB (44%) from bundles that do
not need the ABI scheduler and DI registry.

All 16 examples build in release mode; the largest client bundle that does not
need splitting is `arena` at 53,349 B, below the 64,000-byte guard (split files
for oversized clients are handled separately).

## Weld 1.2 UI additions

These are whole release bundles measured after `pnpm examples`, not isolated
runtime sections. The design's separate small-section targets are still not
met as isolated sections, but the SDK is now split: a UI-only addon does not
stage the legacy `Draw`/`Screen` slices or the TSTL descriptor lualib. The
`@Surface3D` decorator is compile-time-only and does not pull the Derma
runtime (`tests/surface.test.ts` asserts this), though a surface addon still
carries the shared HUD `Ui` runtime. `@weld/ui` is split by control; the
compiler keeps only value-used barrel exports, so a Derma addon carries the
controls and panel runtime it uses, not the full module. `Ui.raw` is the same
per-addon table as `Draw`; the compiler detects a client `ui.raw` reference and
includes the legacy Draw slice only then.

The 2026-12-27 tables compare the pre-split baseline with the latest release
builds after the SDK split, variable-width network reads and protected 3D2D
paint calls. The latter add 62 bytes to the surface fixture. Measurements use
`pnpm bench:ui` and `pnpm examples` (raw Lua bytes).
Server sizes were unchanged by the size pass (4,711 / 4,710 / 4,712 / 4,773):

| Feature | Client before | Client after | Client delta vs baseline | Server delta vs baseline |
| --- | ---: | ---: | ---: | ---: |
| Baseline (`@weld/core` addon, no UI) | 7,325 | 7,325 | — | — |
| HUD (`@weld/drawing` + `@HudPaint` + `@Font`) | 28,099 | 18,875 | +11,550 | -1 |
| Derma (`@weld/ui` + drawing) | 49,716 | 39,976 | +32,651 | +1 |
| Surface3D (`@weld/drawing` + generated hook) | 28,360 | 19,198 | +11,873 | +62 |

The HUD and surface fixtures now exclude the legacy `Draw`/`Screen` slices and
the descriptor lualib; the Derma fixture adds the `@weld/ui` runtime and used
controls on top of the shared HUD runtime. These are whole-bundle deltas
against a bare addon, not isolated 1.5 KB runtime sections.

| Addon or probe | Client before | Client after | Server | Notes |
| --- | ---: | ---: | ---: | --- |
| `examples/modern-hud` | 30,686 B | 21,462 B | 4,715 B | HUD API (`Ui`, `@Font`, `@HudPaint`, `@HideHud`, hoisted colors) |
| `examples/derma-panel` | 59,116 B | 96,804 B | 4,786 B | Derma controls, job preview, live/stress scoreboard and a 3D2D sign |
| `examples/arena` | 58,744 B | 53,349 B | 53,387 B | gamemode using legacy `Draw`/`Screen`; below 64,000 B |

The Derma client now splits into 63,653 B and 33,151 B files (2026-12-28 release analyze).
The release module report lists ButtonSkin at 2,658 B, Toast at 2,191 B,
UiState at 1,668 B and Tween at 1,403 B. The minimal Derma probe omits
these modules and stays at 39,976 B.
The optional VirtualGrid module costs 5,464 B in this build. The mock
scrolls 500 rows of three using at most nine job cards; the separate 128-row
scoreboard test reuses at most 12 row panels, each with three native labels.
These measure pooled controls, not frame times or real connected players.
Window lookup and root compaction added 549 B to the minimal Derma probe.
The full example also includes the job browser, filters, theme and grid. `examples/toolbox` still splits into `client.lua` (61,548 B) and
`client_2.lua` (55,016 B).

All 11 examples that import neither `@weld/drawing` nor `@weld/ui` produced
byte-identical client/server Lua before and after the split (sha256 comparison
after `pnpm examples`); `pnpm bench` stayed at client 38,536 B, server 4,624 B,
total 43,300 B and bootstrap source 11,507 B. `@Font` count is a static lower
bound; the shared font cache and allocation probe are covered by tests, not by
this size table. Real-client timing and renderer state remain unmeasured.

Re-running the general `pnpm bench` at the 1.2 size checkpoint produced the same
benchmark sizes as the 1.0 table: benchmark client 38,536 B, server 4,624 B,
total Lua 43,300 B, bootstrap source 11,507 B. That confirms non-UI output is
unchanged. Build medians in that run were 1093.46 / 237.91 / 802.43 ms (full /
cached / changed), within the environment variance seen across runs.

### Inventory and F4 example

The 100-slot inventory, jobs and shop release builds into two client files
(63,327 and 48,487 bytes) and one server file (68,241 bytes), excluding
autorun. The 64,000-byte limit applies to individual client files.
The Lua harness counts 78 payload bits for a move request and 94 for the
two-slot response. Buying takes 79 bits and applying for a job takes 67.
Both return an 891-bit snapshot with a 16-bit wallet and a 3-bit job ID.
A payroll update takes 48 bits and a storage or authorization error takes 33.
These counts exclude engine headers.

The jobs view reuses a single DModelPanel. The server budgets eight automatic
account restores or salary writes per one-second timer pass. These are design
limits. Frame time, peak tick cost and sustained throughput remain unmeasured.


### Large client compiler probe (2026-12-28)

`pnpm bench:large` generated real TypeScript projects with 47 KB data modules,
bounded fan-in and one command. Arch laptop, Node 26.13.1; single run, not medians.

| Target bytes | Actual Lua bytes | Client files | Largest file | Release ms | Cached ms | Dev ms |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500,000 | 528,138 | 11 | 55,911 | 1109 | 319 | 943 |
| 2,000,000 | 2,042,834 | 43 | 59,375 | 1016 | 303 | 973 |
| 5,000,000 | 5,072,340 | 107 | 63,975 | 1246 | 431 | 1202 |

Each generated release executed through its autorun loader in Lua 5.1 and
LuaJIT. Repeated release digest was identical, every client file was listed
in AddCSLuaFile, and every payload module mapped back to its TypeScript file
in the development build. The initial 5 MB fixture with all 107 imports in a
single TypeScript module failed Lua 5.1's 200-local limit. Grouping 16 imports
per aggregator fixed it. Registration splitting fixes generated registration
locals (220-class regression), not arbitrary oversized TS modules/functions.
Synthetic payloads and local Lua VMs cannot establish real client transfer,
network or frame performance; those remain separate gates.
