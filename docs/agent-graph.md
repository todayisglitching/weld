# Agent graph (Weld 1.0)
last_updated: 2026-12-26
Format: `path -> key symbols -> role/invariants`. `[uncertain]` = not verified in code.

## Entrypoints & Pipeline
- `bin/weld.mjs` -> imports `packages/cli/index.ts` in a source checkout, else the compiled `npm-dist/packages/cli/index.js` (installed package; runs on import; `package.json` bin `weld`).
- CLI: `packages/cli/index.ts` parses args (`node:util parseArgs`); cmds new/init/add/remove/update/tree/install/build/check/dev/watch/test/clean/doctor/inspect/map-error (`inspect` also accepts generated Lua positions, including split `client_N.lua`, and maps them through dev metadata); flags `--release --locked --offline --addons-dir --warnings-as-errors --no-color`.
- 1 manifest: `readProject` (`package-manager/manifest.ts`) parses `Weld.toml` (smol-toml).
- 2 resolve: `resolveProject` (`package-manager/index.ts`) -> path/Git deps, workspaces, `Weld.lock` (format 1), `--locked`/`--offline`.
- 3 analyze: `analyze()` (`compiler/graph.ts`) -> TS program, realm classification, import checks, warnings `W-*`, per-realm transformed trees.
- 4 register: `registration()` (`compiler/registration.ts`) -> generated DI/hook/command/lifecycle/ABI-2 code per realm.
- 5 emit: `build()` (`compiler/index.ts`) -> TSTL `luaBundle` + section-selected `runtime/bootstrap.lua` -> `client.lua`/`server.lua`; client over 64,000 B is split by module into `client_N.lua` (`compiler/split.ts`, AddCSLuaFile lines in autorun/init.lua; dev `.weld/client.json` gains `files` segments used by `map-error`); `luac5.1 -p` check; cache; atomic addon dir swap; `warningsAsErrors` check runs before any output write.
- 6 deploy/watch: `cli/deploy.ts` (`addonsPath`, `deploy`), `cli/watch.ts` (`watch`).
- Scaffold: `cli/scaffold.ts` (`scaffold`) <- `templates/{addon,gamemode,library,plugin}/index.ts`.
- Packaging: `npm pack` runs `prepack`; `tests/package.test.ts` checks the tarball and compiled CLI; `tests/windows-paths.test.ts` runs in Windows CI.
- Tests: `tests/*.test.ts` (+ `*.lua` mock engine); `tests/entities.test.ts` + `tests/entities.lua` for `@Sent`/`@Swep` validation and generated registration; `tests/network.test.ts` + `tests/network-v2.lua` for networking v2; `tests/api.test.ts` + `tests/api.lua` for everyday API bindings; `tests/bindings-1-1.test.ts` + `tests/bindings-1-1.lua` for roadmap 1.1 library bindings (`team`/`game`/`ents`/`player`, `string`/`table`/`math`/`os`, `http`/`sql`/`cookie`, `util`) and server-realm enforcement; `tests/bindings-1-1-complete.test.ts` + `tests/bindings-1-1-complete.lua` for the completed class/object, File, UI/Derma and sandbox surface; `tests/hud.test.ts` for HUD lowering/diagnostics; `tests/derma.test.ts` + `tests/derma.lua` for @Panel lowering and panel tracking/cleanup; `tests/surface.test.ts` + `tests/surface.lua` for @Surface3D hooks/culling/orientation/error recovery; `tests/coverage.test.ts` for the wiki-snapshot coverage gate; `tests/error-map.test.ts` for dev Lua->TS mapping/runtime/malformed input; `tests/metadata.test.ts` for `[addon]` metadata + `warnings-as-errors`; `tests/runtime-selection.test.ts` for runtime section selection; `tests/containment.test.ts` for symlinked `out-dir` rejection; `tests/package.test.ts` for the npm tarball allowlist; `tests/split.test.ts` for client file splitting (+ mock-engine run, map-error, gamemode init); `tests/windows-paths.test.ts` for Node-only path builds (Windows CI); `tests/acceptance/run.ts` (Docker server, fixtures in `tests/acceptance/fixtures/`; main fixture also runs `weld_acc_api` (FCVAR/flags) and `weld_acc_entities` (SENT/SWEP spawn/Use/Give/PrimaryAttack via `src/entities.ts`); temp addons `weld-acc-*` only); `tests/benchmarks/`.

## Module Map
| module | deps | responsibility |
|---|---|---|
| `packages/cli` (index, deploy, scaffold, watch) | compiler, package-manager (`Project` type, `validateName`) | commands, scaffolding, deploy to GMod addons dir, watch |
| `packages/compiler/graph.ts` | package-manager (type), registration | `analyze(p,{release?})`, `configure`, `packages` path, `decorators`, `fail`, `symbol`, `inspectType`, `CompilerWarning`, `Realm`; HUD/`@Panel`/`@Surface3D` validation and lowering |
| `packages/compiler/registration.ts` | graph.ts | `registration`: emits per-realm registration/DI/ABI metadata and the inline SENT/SWEP helper (`__weldEntityRegister`, `EntityRegistration`) |
| `packages/compiler/index.ts` | graph.ts, package-manager (type), runtime file | `build` (opts `release`/`check`/`warningsAsErrors`), `clean`, `remapTstlErrors`, `selectRuntime`, re-exports `configure`; content-hash cache (retention 8); dev `.weld/{client,server}.json` includes `sources` (+ `main` -> entry), `offset`, `map`; `addon.json` from `[addon]` metadata + copied preview |
| `packages/compiler/split.ts` | none | `splitBundle`, `FILE_LIMIT`: moves whole TSTL modules out of an oversized client bundle into `client_N.lua` files (part = `return function(require,__weldId,__weldCleanup) return {modules} end`), returns main-file loader + per-file line segments |
| `packages/compiler/error-map.ts` | package-manager (type) | `mapGeneratedLocation`, `parseGeneratedLocation`: dev metadata + TSTL VLQ source map -> absolute TS path; `kind: 'runtime'` at/before `offset`; throws with actionable messages for unmapped/outside lines |
| `packages/package-manager` (index, manifest, git) | git.ts -> manifest.ts | `resolveProject`, `editDependency`, `readProject` (returns `warningsAsErrors`, `addon`), `workspace`, `projectDirs`, `validateName`, `atomicWrite`, `contained` (symlink-safe containment), `checkout` (timeout, Windows-safe paths), `gitSource` |
| `packages/core/index.ts` | none | SDK: decorators `Addon Gamemode Service Hook Command Server Client Shared Inject Optional`, `Sent`/`Swep` (+ `WeldEntity`/`WeldWeapon`, `EngineBase`), `Signal`, `HookMap` (267 hooks), typed GMod classes (Entity, Player, Vector, ...), 0.5 types (`ConVar`, `TraceInput`, `SoundInfo/Channel`, expanded `Panel`, `DFrame/DButton/DLabel`, `PanelDefinition`), 1.1 class completion (`Weapon`/`NPC`/`Vehicle`/`PhysObj`, `NextBot`, `CSoundPatch`, `CLuaEmitter`, `CNewParticleEffect`, `IMaterial`/`MaterialHandle`, `ITexture`, `IMesh`, `VMatrix`), `File`, Derma controls (`DTextEntry`, `DListView`, `DScrollPanel`, `DComboBox`, `DCheckBox`, `DNumSlider`, `DPropertySheet`, `DModelPanel`, `DHTML`) |
| `packages/core/native.d.ts` | type refs to `./index` | ambient GMod globals (`SERVER`, `CLIENT`, `print`, `__weldCleanup`, `__weldId`, net Write/Read Float/Bool/Vector/Angle, BytesWritten/BytesLeft multi-return, FCVAR_*, isvector/isangle, Create/GetConVar, file, util traces/JSON, sound, timer Adjust/RepsLeft, vgui, dock constants, ispanel) plus complete 1.1 libraries (`team`/`game`/`ents`/`player`/`string`/`table`/`math`/`os`/`http`/`sql`/`cookie`/`util`/`file`, `cam`/`render`/`gui`/`notification`/`language`/`surface`/`vgui`/`spawnmenu`, and sandbox `list`/`undo`/`cleanup`/`scripted_ents`/`weapons`/`physenv`/`navmesh`/`saverestore`/`constraint`/`duplicator`) |
| `packages/network` | core (type: `Vector`, `Angle`, `Player`) | `Network.uint/string/float/bool/vector/angle/array`, `Payload`, flat binary schema, rate limiting, direction toServer/toClient; 1–2 uint/string specialization + general v2 path |
| `packages/drawing` | core (type) | `Screen`/`Draw` helpers, 1.2 `Ui` context, `@Font`/`@HudPaint`/`@HideHud`, hoistable `rgb`/`rgba`, shared font cache and surface-space Ui switching |
| `packages/ui` | core, drawing (type + Ui singleton) | 1.2 client-only Derma classes (`PanelBase`, `DFrame`, `DLabel`, `DButton`, `DTextEntry`, `DListView`, ...), `@Panel`, `Ui.create/open/createRaw` root tracking, `@Surface3D` decorator |
| `packages/runtime/bootstrap.lua` | none (Lua, no npm entry) | per-addon scope, dispose stack, owned hooks/commands, service registry, ABI-2 scheduler, `launch`/`schedule` core; `@weld:section di|scheduler|construct` markers let the compiler tree-shake unused parts (core `launch` retained; `schedule` guards a missing `runScheduler`) |
| `scripts/build-package.mjs`, `tsconfig.package.json` | TypeScript compiler, packages | `prepack` build: compile CLI/compiler/package-manager to JS under ignored `npm-dist/`, copy SDK sources/templates/runtime and package.json; packed files = `bin`, `npm-dist`, docs, READMEs (46 files) |
| `scripts/gmod-api-snapshot.json`, `scripts/gmod-coverage.ts` | typescript | pinned wiki API listing (2026-12-26) and offline declared-surface diff; `pnpm coverage`; exits non-zero on missing non-deprecated/non-excluded names |
| `templates/`, `examples/` | SDK | 4 templates; 15 examples (listed in root `Weld.toml` workspace; `toolbox` is a multi-file addon whose ~111 KB client forces splitting; 0.5 added sent, swep, config, net-v2, derma-panel; 1.0 adds the dogfooding `arena` gamemode) |
| `docs/` | - | user docs (`hooks.md` = hook reference, `bindings.md`, `drawing.md`); 1.0 adds `security.md`, `stability.md`, `migration-1.0.md`, `dogfooding.md`; `design-ui.md` approved and implemented in the working tree (manual client checklist pending); `design-sent-swep.md` approved and implemented (`@Sent`/`@Swep`) |

## Boundaries & invariants
- Realm of file: dir `client|server|shared` or suffix `.client.ts|.server.ts|.shared.ts`; conflict = error; default shared (`docs/realms.md`).
- Decorators `@Client/@Server/@Shared` may narrow, not contradict, containing realm.
- Client<->server runtime imports are errors (transitive); `import type` is allowed; only static imports.
- Shared code ships to both bundles; `if (SERVER)` is not a compile-time split. Final Lua is tested for absence of opposite-realm markers.
- Cross-package runtime import only for declared direct `library` deps; plugins only via `import type` + `@Inject`.
- DI is generated (not reflective): bundled `@Service` direct; external via `@Inject(token, range)` through `_G.WELD_ABI_2` registry; `@Optional` -> undefined; cycles rejected at analysis.
- ABI 2 only: shared `timer.Simple(0)` scheduler, provider-first passes, pending starters cancelled on stop/reload; re-running addon file stops previous instance.
- UI symbols are client-only; `@Panel` classes register through `vgui.Register` and root panels tracked by `Ui` are removed on addon stop/reload; `@Surface3D` hooks are addon-cleanup owned. Interaction and SENT-method surfaces are deferred.
- SENT/SWEP: `@Sent`/`@Swep` classes are shared templates; `analyze` validates them (`scanEntityClass`) and requires reachability from the entry in both realms; registration is programmatic per realm bundle (no `lua/entities`/`lua/weapons` files; verified by acceptance). Not unregistered on addon stop.
- Hook realm is read from `@client`/`@server` JSDoc tags on `HookMap` (no hardcoded sets).
- Release output is byte-reproducible; dev keeps sourcemaps under `.weld/` and `.weld/{client,server}.json` metadata consumed by `weld map-error`.
- `out-dir`/`.weld` must resolve below the real package dir with no symlink on the path (`contained()`); deployment records are written atomically and refuse symlinked `.weld`/record paths.
- Network: payload bounds/malformed/rate-limit checked at receive; sender separation; v2 adds float/bool/Vector/Angle/array (no nested records).

## Hotspots
- `packages/core/native.d.ts`: any top-level import/export breaks global names in TSTL output (`____print`).
- `compiler/graph.ts` (~740 lines): realm analysis, staging copy of bindings, inline `import("@weld/core")` rewriting (regression test in `tests/artifacts.test.ts`), dynamic-loader rejection including ambient `require`/`Function` declarations in `.ts` files.
- `bootstrap.lua` size counts toward the 64 KB client guard; the compiler tree-shakes `di`/`scheduler`/`construct` when unused (a hooks-only addon drops from ~12.9 KB to ~7.2 KB of bundle). Bench client bundle is ~44 KB (the benchmark uses `@Service`, so it keeps every section).
- `registration.ts` <-> `bootstrap.lua` contract: generated code calls bootstrap locals; change both together.
- Package-manager: Git cache, `Weld.lock` pins, long paths, no script execution from deps (`tests/deps.test.ts`).
- `tests/*.test.ts` run with concurrency=1 (shared temp/caches).
- Root `tsconfig.json` excludes core/drawing/network/runtime: `pnpm check` won't type-check SDK sources directly.

## Update checklist
- Did files/exports/deps/entrypoints/realm or ABI boundaries/commands change? Update tables above.
- Do all paths here still exist? (`client.lua`/`server.lua` are generated outputs, not repo files.)
- Bump `last_updated`; keep file <= ~120 lines.
