# AGENTS.md

Forge 0.4.1: TypeScript -> Lua (GLua) toolchain for Garry's Mod addons/gamemodes (strict TS, realm split, DI, plugin ABI 2).
Stack: Node >=22.18 (runs `.ts` directly, no build step), pnpm, TypeScript 5.9.3, TypeScriptToLua 1.34.0, smol-toml, semver; Lua 5.1/LuaJIT for tests.

## Start here
- Read `docs/agent-graph.md` FIRST. Do not scan the whole repo; open only files the graph points to.
- Deeper docs (read on demand, don't duplicate): `docs/architecture.md` (pipeline), `docs/realms.md`, `docs/dependency-injection.md`, `docs/packages.md`, `docs/cli.md`, `docs/limitations.md`.
- State/history: `DEVELOPMENT.md`. `docs/design-ui.md` is a proposal only (not implemented).

## Skills / rules (names only; invoke via Skill tool)
- Repo-local skills: none (`.agents/`, `.codex/` are empty).
- Plugin `superpowers`: `writing-plans` + `executing-plans` (multi-step work), `test-driven-development` (features/bugfixes), `systematic-debugging` (failures), `verification-before-completion` (before claiming done), `requesting-code-review`.
- Built-in: `/code-review`, `/simplify`.

## Quick checks after edits
- `pnpm check` — `tsc --noEmit` (covers cli, compiler, package-manager, tests only).
- `pnpm test` — `node --test` on `tests/*.test.ts` (needs `lua5.1`, `luajit`; concurrency=1).
- Single: `node --test tests/<name>.test.ts`.
- `pnpm examples` — release build of the 13-example workspace (`Forge.toml`).
- `pnpm bench` — benchmarks (`tests/benchmarks/run.ts`); only for perf/size changes.
- `pnpm acceptance` — real GMod Docker server; mutates it. Run only if the user asks.
- CI (`.github/workflows/ci.yml`): `pnpm check` + `pnpm test` (Linux), `pnpm check` (Windows).
- `packages/core`, `drawing`, `network` are SDK sources compiled into user projects; they are NOT in root `tsconfig.json` — verify via tests/examples build.

## Hard rules
- Realms: `client`/`server`/`shared` are a compile-time split; never add cross-realm runtime imports, dynamic `import()`/`eval`/`require`.
- `packages/core/native.d.ts` must stay an ambient script: no top-level `import`/`export` (breaks TSTL global names, e.g. `print`).
- Client Lua bundle limit is 64,000 bytes (`packages/compiler/index.ts`); bootstrap growth costs it.
- Plugin ABI is 2 only (`_G.FORGE_ABI_2`); ABI changes need a version/compat decision, not a silent edit.
- SDK dependency contract `forge-core = "0.1"`: don't bump casually.
- Don't commit unless asked. Never edit `Forge.lock`/`pnpm-lock.yaml` by hand.

## Keeping the graph current (MANDATORY)
If you add/remove/rename a file, change exports, dependencies, entrypoints, module/realm boundaries, ABI, or build/test commands, you MUST update `docs/agent-graph.md` (and `AGENTS.md` if needed) in the same iteration, before finishing the task.
Do NOT update the graph for small internal fixes that change no structure or contract.
Also bump `last_updated` in the graph when you edit it.
