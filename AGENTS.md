# AGENTS.md

Weld 2.0: TypeScript -> Lua (GLua) toolchain for Garry's Mod addons/gamemodes (strict TS, realm split, DI, plugin ABI 2).
Stack: Node >=22.18 (runs `.ts` directly, no build step), pnpm, TypeScript 5.9.3, TypeScriptToLua 1.34.0, smol-toml, semver; Lua 5.1/LuaJIT for tests.

## Start here
- Read `docs/agent-graph.md` FIRST. Do not scan the whole repo; open only files the graph points to.
- Deeper docs (read on demand, don't duplicate): `docs/architecture.md` (pipeline), `docs/realms.md`, `docs/dependency-injection.md`, `docs/packages.md`, `docs/cli.md`, `docs/limitations.md`.
- State/history: `DEVELOPMENT.md`. `docs/design-ui.md` is the approved UI design; HUD, Derma and class-level 3D2D are implemented in this working tree, with a successful client session reported by the owner. See §16 for individual regression checks.

## Skills / rules (names only; invoke via Skill tool)
- Repo-local skills: none (`.agents/`, `.codex/` are empty).
- Plugin `superpowers`: `writing-plans` + `executing-plans` (multi-step work), `test-driven-development` (features/bugfixes), `systematic-debugging` (failures), `verification-before-completion` (before claiming done), `requesting-code-review`.
- Built-in: `/code-review`, `/simplify`.

## Quick checks after edits
- Documentation site: `pnpm --dir website install --frozen-lockfile`, then `pnpm docs:build` (EN/RU parity, VitePress, links). Use `pnpm docs:dev` or `pnpm docs:preview`. GitHub Pages deploys from the default branch via `.github/workflows/pages.yml`.
- `pnpm check` — `tsc --noEmit` (covers cli, compiler, package-manager, tests only).
- `pnpm test` — `node --test` on `tests/*.test.ts` (needs `lua5.1`, `luajit`; concurrency=1). `tests/store.test.ts` uses Node's built-in SQLite when available and skips those cases otherwise.
- Single: `node --test tests/<name>.test.ts`.
- Standard GMod APIs belong directly in the Weld SDK. Third-party APIs such as CAMI stay optional. `node --test tests/cami.test.ts` exercises the pinned Lua implementation in mock realms.
- Optional integrations live under `libraries/<name>/` as standalone Weld libraries. Keep native binaries and credentials outside the repo. `node --test tests/mysqloo.test.ts` uses a mock driver. Build the read-only example in `libraries/examples/mysql-probe` with `node ../../../bin/weld.mjs build --release --offline --locked`.
- `pnpm examples` — release build of the 16-example workspace (`Weld.toml`).
- `pnpm coverage` — offline roadmap 1.1 coverage report against the pinned wiki snapshot (`scripts/gmod-api-snapshot.json`); non-zero on missing non-deprecated/non-excluded names.
- `pnpm bench` — benchmarks (`tests/benchmarks/run.ts`); only for perf/size changes.
- `pnpm bench:ui` — minimal HUD/Derma/Surface3D bundle-size probe (`tests/benchmarks/ui.ts`).
- `pnpm bench:large` — real 0.5/2/5 MB synthetic TS builds, deterministic output, both Lua VMs and source maps (offline; no live game).
- `pnpm acceptance` — real GMod Docker server; mutates it. Run only if the user asks.
- CI (`.github/workflows/ci.yml`): `pnpm check` + `pnpm test` (Linux), `pnpm check` (Windows).
- `packages/core`, `drawing`, `network`, `ui`, `store`, `config`, `i18n` are SDK sources compiled into user projects; they are NOT in root `tsconfig.json` — verify via tests/examples build. `@weld/store` is server-only and needs `sql.QueryTyped` (GMod 2025.05.29+).

## Hard rules
- Realms: `client`/`server`/`shared` are a compile-time split; never add cross-realm runtime imports, dynamic `import()`/`eval`/`require`.
- `packages/core/native.d.ts` must stay an ambient script: no top-level `import`/`export` (breaks TSTL global names, e.g. `print`).
- Each client Lua file is limited to 64,000 bytes (`FILE_LIMIT` in `packages/compiler/split.ts`); oversized clients are split by module; large generated registration also splits into `*_reg_N.lua` files, sharing a private per-launch table. Bootstrap and one indivisible TS module still have limits.
- Plugin ABI is 2 only (`_G.WELD_ABI_2`); ABI changes need a version/compat decision, not a silent edit.
- SDK dependency contract `weld-core = "0.1"`: don't bump casually.
- Don't commit unless asked. Never edit `Weld.lock`/`pnpm-lock.yaml` by hand.

## Keeping the graph current (MANDATORY)
If you add/remove/rename a file, change exports, dependencies, entrypoints, module/realm boundaries, ABI, or build/test commands, you MUST update `docs/agent-graph.md` (and `AGENTS.md` if needed) in the same iteration, before finishing the task.
Do NOT update the graph for small internal fixes that change no structure or contract.
Also bump `last_updated` in the graph when you edit it.
