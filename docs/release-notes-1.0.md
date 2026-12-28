# Weld 1.0.0 release notes

> Historical release record. See [Weld 2.0.0](release-notes-2.0.md) for the current toolchain and migration boundary.

Weld 1.0 is the first stability release. It closes the 0.6–1.0 roadmap, freezes
the public surface and adds the developer-experience, packaging, dogfooding and
security work planned for those versions.

There is **no required migration from 0.5**: the SDK dependency contract stays
`weld-core = "0.1"`, the plugin ABI stays `_G.WELD_ABI_2`, and no manifest key,
decorator or generated directory was renamed. See
[migration-1.0.md](migration-1.0.md).

## Highlights

### Developer experience (0.6)

- **`weld map-error <file>:<line>[:<column>]`** maps a generated Lua stack line
  in a development build back to the TypeScript file, line and column. Runtime
  and generated-wrapper lines are reported as such instead of being guessed.
  Release builds strip source maps and cannot be mapped.
- **Safe `addon.json` metadata.** `[addon]` accepts `title`, `description`,
  `tags`, `ignore` and `preview`. All fields are validated; a preview must be a
  regular PNG/JPEG/WebP file inside the package and is copied into the addon
  root. Defaults reproduce the previous `addon.json` shape.
- **`--warnings-as-errors`** and `[build] warnings-as-errors = true` turn
  compiler warnings into a failed build before any output is written.
- **Smaller runtime.** The embedded bootstrap is split into `di`, `scheduler`
  and `construct` sections that the compiler omits when a bundle does not use
  them. A hooks-only addon bundle dropped from about 12.9 KB to 7.2 KB.
- **Installable Weld.** The root package is publishable from a tarball with an
  explicit file allowlist, not only usable as a source checkout.
- **Windows CI coverage** now includes a Node-only path/build smoke test in
  addition to `pnpm check`.

### Lifecycle (0.7)

- The supported reload/unload contract is documented and tested: one instance
  per package and realm, namespaced hook/command IDs, `onStop` in reverse
  order, pending providers cancelled on stop/reload, stale-consumer
  diagnostics, and `ShutDown` stopping every Weld instance.
- ABI 2 introspection and DI extensions were deliberately **not** added: no
  concrete need was demonstrated, and the roadmap made both conditional.
- `weld dev` remains a deployment loop, not a hot-reload runtime.

### Dogfooding (0.8)

- **`examples/arena`** is a small but real gamemode built the way an outside
  user would: server round state, bundled DI, ConVars, commands, typed
  networking v2 in both directions, a client HUD and a Derma panel, split
  across shared/server/client files. It builds at 48,528 client bytes.
- The friction found while building it is recorded in
  [dogfooding.md](dogfooding.md).

### Stabilization and security (0.9–1.0)

- **Security review** of dependency resolution, lockfiles, generated code and
  the plugin boundary. Two Important and four Minor findings were fixed with
  regression tests; one Minor (global command cleanup) is documented as a
  residual risk. The threat model and non-goals are in
  [security.md](security.md).
- **Frozen surface and SemVer policy** in [stability.md](stability.md), with
  independent product, SDK-contract and ABI version axes.
- **Migration guide** for 0.5, 0.4 and 0.2/0.3 projects in
  [migration-1.0.md](migration-1.0.md).

## Fixed

- `out-dir` containment is no longer lexical only: a symlinked output tree (or
  symlinked ancestor) is rejected, so a committed `dist -> outside` link cannot
  redirect build output or `weld clean`.
- Deployment records are written atomically and refuse symlinked `.weld` or
  record paths; a destination inside the project directory is rejected.
- Ambient `require`/`Function` declarations in a `.ts` file no longer bypass the
  dynamic-loading ban.
- Git fetch has a timeout (`WELD_GIT_TIMEOUT`, default 120 s) instead of
  hanging on a stalled remote.
- Git snapshots reject trailing-dot/space paths on every platform and Windows
  device names and case-insensitive collisions on Windows.

## Verification

- `pnpm check` passes.
- `pnpm test` passes 136 tests, including the new error-map, metadata,
  runtime-selection, containment, package and Windows-path suites.
- `pnpm examples` builds all fourteen examples.
- `pnpm bench` was re-run for the published size and build-time baselines.
- `npm pack --dry-run` reports `weld-gmod-1.0.0` (46 files) with the compiled
  CLI, SDK sources, templates and docs included and no test/example leakage.
- `prepack` builds a runnable JS CLI: a real tarball install in a temporary
  prefix printed `1.0.0`, created a project and built it in release mode. This
  is covered because Node does not strip TypeScript types under
  `node_modules`.
- The server acceptance stand was **not** completed for 1.0 in this
  environment: the Docker addons directory is mounted read-only here, so the
  stand failed before deploying. Its cleanup phase passed (no `weld-acc-*`
  addons left, pre-existing addons intact, clean boot). The recorded server
  evidence is the 0.5 acceptance run; re-run `pnpm acceptance` where the
  addons directory is writable.
- The client side remains the owner's manual checklist; see
  [limitations.md](limitations.md).

## Compatibility

- Frozen: public decorators, `Weld.toml` schema, `Weld.lock` format 1,
  generated addon layout, CLI commands/flags, SDK contract `weld-core = "0.1"`
  and plugin ABI 2.
- Not frozen: generated Lua internals, cache keys, `.weld/` metadata, warning
  wording, and benchmark numbers.
- Node.js 22.18+ is required to build; a built addon needs no Node.js in game.
