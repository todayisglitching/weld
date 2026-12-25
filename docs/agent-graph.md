# Agent graph (Forge 0.4.1 + 0.5 in progress)
last_updated: 2026-12-25
Format: `path -> key symbols -> role/invariants`. `[uncertain]` = not verified in code.

## Entrypoints & Pipeline
- `bin/forge.mjs` -> imports `packages/cli/index.ts` (runs on import; `package.json` bin `forge`).
- CLI: `packages/cli/index.ts` parses args (`node:util parseArgs`); cmds new/init/add/remove/update/tree/install/build/check/dev/watch/test/clean/doctor/inspect.
- 1 manifest: `readProject` (`package-manager/manifest.ts`) parses `Forge.toml` (smol-toml).
- 2 resolve: `resolveProject` (`package-manager/index.ts`) -> path/Git deps, workspaces, `Forge.lock` (format 1), `--locked`/`--offline`.
- 3 analyze: `analyze()` (`compiler/graph.ts`) -> TS program, realm classification, import checks, warnings `W-*`, per-realm transformed trees.
- 4 register: `registration()` (`compiler/registration.ts`) -> generated DI/hook/command/lifecycle/ABI-2 code per realm.
- 5 emit: `build()` (`compiler/index.ts`) -> TSTL `luaBundle` + `runtime/bootstrap.lua` -> `client.lua`/`server.lua`; `luac5.1 -p` check; 64,000-byte client guard; cache; atomic addon dir swap.
- 6 deploy/watch: `cli/deploy.ts` (`addonsPath`, `deploy`), `cli/watch.ts` (`watch`).
- Scaffold: `cli/scaffold.ts` (`scaffold`) <- `templates/{addon,gamemode,library,plugin}/index.ts`.
- Tests: `tests/*.test.ts` (+ `*.lua` mock engine); `tests/entities.test.ts` + `tests/entities.lua` for `@Sent`/`@Swep` validation and generated registration; `tests/network.test.ts` + `tests/network-v2.lua` for networking v2; `tests/api.test.ts` + `tests/api.lua` for everyday API bindings; `tests/acceptance/run.ts` (Docker server, fixtures in `tests/acceptance/fixtures/`; main fixture also runs `forge_acc_api` (FCVAR/flags) and `forge_acc_entities` (SENT/SWEP spawn/Use/Give/PrimaryAttack via `src/entities.ts`); temp addons `forge-acc-*` only); `tests/benchmarks/`.

## Module Map
| module | deps | responsibility |
|---|---|---|
| `packages/cli` (index, deploy, scaffold, watch) | compiler, package-manager (`Project` type, `validateName`) | commands, scaffolding, deploy to GMod addons dir, watch |
| `packages/compiler/graph.ts` | package-manager (type), registration | `analyze`, `configure`, `packages` path, `decorators`, `fail`, `symbol`, `inspectType`, `CompilerWarning`, `Realm` |
| `packages/compiler/registration.ts` | graph.ts | `registration`: emits per-realm registration/DI/ABI metadata and the inline SENT/SWEP helper (`__forgeEntityRegister`, `EntityRegistration`) |
| `packages/compiler/index.ts` | graph.ts, package-manager (type), runtime file | `build`, `clean`, `remapTstlErrors`, re-exports `configure`; content-hash cache (retention 8) |
| `packages/package-manager` (index, manifest, git) | git.ts -> manifest.ts | `resolveProject`, `editDependency`, `readProject`, `workspace`, `projectDirs`, `validateName`, `atomicWrite`, `checkout`, `gitSource` |
| `packages/core/index.ts` | none | SDK: decorators `Addon Gamemode Service Hook Command Server Client Shared Inject Optional`, `Sent`/`Swep` (+ `ForgeEntity`/`ForgeWeapon`, `EngineBase`), `Signal`, `HookMap` (267 hooks), typed GMod classes (Entity, Player, Vector, ...), 0.5 types (`ConVar`, `TraceInput`, `SoundInfo/Channel`, expanded `Panel`, `DFrame/DButton/DLabel`, `PanelDefinition`) |
| `packages/core/native.d.ts` | type refs to `./index` | ambient GMod globals (`SERVER`, `CLIENT`, `print`, `__forgeCleanup`, `__forgeId`, net Write/Read Float/Bool/Vector/Angle, BytesWritten/BytesLeft multi-return, FCVAR_*, isvector/isangle, Create/GetConVar, file, util traces/JSON, sound, timer Adjust/RepsLeft, vgui, dock constants, ispanel) |
| `packages/network` | core (type: `Vector`, `Angle`, `Player`) | `Network.uint/string/float/bool/vector/angle/array`, `Payload`, flat binary schema, rate limiting, direction toServer/toClient; 1–2 uint/string specialization + general v2 path |
| `packages/drawing` | core (type) | `Screen` immediate-mode HUD helpers (surface/draw) |
| `packages/runtime/bootstrap.lua` | none (Lua, no npm entry) | per-addon scope, dispose stack, owned hooks/commands, service registry, ABI-2 scheduler; embedded in every bundle |
| `templates/`, `examples/` | SDK | 4 templates; 13 examples (listed in root `Forge.toml` workspace; 0.5 adds sent, swep, config, net-v2, derma-panel) |
| `docs/` | - | user docs (`hooks.md` = hook reference, `bindings.md`); `design-ui.md` proposal (not implemented); `design-sent-swep.md` approved and implemented (`@Sent`/`@Swep`) |

## Boundaries & invariants
- Realm of file: dir `client|server|shared` or suffix `.client.ts|.server.ts|.shared.ts`; conflict = error; default shared (`docs/realms.md`).
- Decorators `@Client/@Server/@Shared` may narrow, not contradict, containing realm.
- Client<->server runtime imports are errors (transitive); `import type` is allowed; only static imports.
- Shared code ships to both bundles; `if (SERVER)` is not a compile-time split. Final Lua is tested for absence of opposite-realm markers.
- Cross-package runtime import only for declared direct `library` deps; plugins only via `import type` + `@Inject`.
- DI is generated (not reflective): bundled `@Service` direct; external via `@Inject(token, range)` through `_G.FORGE_ABI_2` registry; `@Optional` -> undefined; cycles rejected at analysis.
- ABI 2 only: shared `timer.Simple(0)` scheduler, provider-first passes, pending starters cancelled on stop/reload; re-running addon file stops previous instance.
- SENT/SWEP: `@Sent`/`@Swep` classes are shared templates; `analyze` validates them (`scanEntityClass`) and requires reachability from the entry in both realms; registration is programmatic per realm bundle (no `lua/entities`/`lua/weapons` files; verified by acceptance). Not unregistered on addon stop.
- Hook realm is read from `@client`/`@server` JSDoc tags on `HookMap` (no hardcoded sets).
- Release output is byte-reproducible; dev keeps sourcemaps under `.forge/`.
- Network: payload bounds/malformed/rate-limit checked at receive; sender separation; v2 adds float/bool/Vector/Angle/array (no nested records).

## Hotspots
- `packages/core/native.d.ts`: any top-level import/export breaks global names in TSTL output (`____print`).
- `compiler/graph.ts` (619 lines): realm analysis, staging copy of bindings, inline `import("@forge/core")` rewriting (regression test in `tests/artifacts.test.ts`).
- `bootstrap.lua` size counts toward 64 KB client guard (~11.1 KB now, measured 2026-12-25). Bench client bundle is 44,118 B (ForgeEntity/ForgeWeapon add ~348 B everywhere).
- `registration.ts` <-> `bootstrap.lua` contract: generated code calls bootstrap locals; change both together.
- Package-manager: Git cache, `Forge.lock` pins, long paths, no script execution from deps (`tests/deps.test.ts`).
- `tests/*.test.ts` run with concurrency=1 (shared temp/caches).
- Root `tsconfig.json` excludes core/drawing/network/runtime: `pnpm check` won't type-check SDK sources directly.

## Update checklist
- Did files/exports/deps/entrypoints/realm or ABI boundaries/commands change? Update tables above.
- Do all paths here still exist? (`client.lua`/`server.lua` are generated outputs, not repo files.)
- Bump `last_updated`; keep file <= ~120 lines.
