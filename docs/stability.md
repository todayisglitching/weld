# Weld stability policy

> Read the [release notes](release-notes-2.0.md) alongside this policy. Product version, SDK dependency contract and plugin ABI are independent compatibility axes.

Weld 1.0.0 freezes the public surfaces that addon authors, plugin authors and
project tooling depend on. The product version, the bundled SDK dependency
contract and the plugin ABI are versioned independently; this document defines
which changes are allowed where.

## Version axes

| Axis | Current 2.0 value | Meaning |
| --- | --- | --- |
| Weld product | `2.0.0` | CLI behavior, compiler, manifests, generated addon layout and docs |
| SDK dependency contract | `weld-core = "0.1"` (SDK `0.1.0`) | The manifest requirement resolved by `weld` for the bundled `@weld/*` modules |
| Plugin ABI | `_G.WELD_ABI_2` | The runtime registry shared by independently built addons and plugins |

A Weld product upgrade does not automatically change either of the other two
axes. A breaking SDK or ABI change requires its own version bump, a migration
note and documentation.

## Frozen public surface

These are covered by SemVer for Weld 1.x:

- The decorators and runtime helpers exported by `@weld/core`:
  `Addon`, `Gamemode`, `Service`, `Hook`, `Command`, `Server`, `Client`,
  `Shared`, `Inject`, `Optional`, `Sent`, `Swep`, `WeldEntity`, `WeldWeapon`,
  `Logger`, `Timers`, `Hooks`, `Signal`, `multi` and the public SDK types and
  GMod bindings.
- The public APIs of `@weld/network` and `@weld/drawing`, and the built-in
  types of the GMod SDK.
- The CLI command names and their documented flags and exit codes, including
  `new`, `init`, `add`, `remove`, `update`, `tree`, `install`, `build`,
  `check`, `dev`, `watch`, `test`, `clean`, `doctor`, `inspect`, `map-error`
  and `--version`.
- The `Weld.toml` tables and keys documented in
  [packages.md](packages.md), including `[package]`, `[dependencies]`,
  `[build]`, `[addon]` and `[dev]`.
- `Weld.lock` format `1` and its deterministic JSON shape.
- The generated addon layout: the autorun loader, `client.lua`/`server.lua`,
  gamemode files and `addon.json`.
- The plugin ABI 2 registry fields and lifecycle contract.
- The static realm rule, strict TypeScript compilation, the 64,000-byte client
  guard and the supported Node.js floor (22.18).

The following are deliberately **not** frozen as a compatibility contract:

- generated Lua identifiers, helper names, comments, whitespace and exact byte
  layout (release output remains deterministic for a given Weld version);
- cache keys, `.weld/` metadata and source-map internals;
- warning message wording, warning codes and the exact formatting of
  `weld inspect`/`weld map-error` output;
- benchmark numbers and generated bundle sizes;
- the internal file layout of `packages/`.

Code may rely on documented user-facing behavior, not on internal generated
names.

## SemVer policy

- **Patch** releases fix bugs, security issues, diagnostics and performance
  without changing the frozen surface.
- **Minor** releases add backward-compatible decorators, SDK members, CLI
  flags, manifest keys, ABI fields or generated capabilities. Existing projects
  continue to build without edits. New manifest keys default to the 1.0
  behavior.
- **Major** releases may remove or change frozen behavior. Deprecations are
  documented in the release notes and kept for at least one minor release
  where feasible.
- A change to the plugin ABI registry shape is a new ABI version, not a silent
  edit to `_G.WELD_ABI_2`. ABI 1 does not return.
- A breaking change to the SDK dependency contract bumps the contract version
  (`weld-core = "0.1"` to the next contract) and ships with a migration note.
  The product version does not force an SDK or ABI bump.

## ABI 2 at 1.0

`_G.WELD_ABI_2` has `services`, `stop`, `commands`, `pending`, `sequence`,
`scheduled` and `shuttingDown`. Additive fields are possible in a minor
release; existing fields keep their meaning. The ABI is a plugin coordination
mechanism, not a security boundary or a sandbox. Any Lua addon can inspect or
mutate the registry.

The supported lifecycle contract is:

- each bundle owns one instance per package and realm;
- hooks and commands use namespaced IDs and are removed on stop;
- re-including an addon file stops the previous instance first;
- `onStop` runs in reverse registration order when an addon is stopped;
- pending providers are cancelled on stop/reload;
- a stopping provider reports consumers that still hold its service;
- `ShutDown` stops all Weld instances;
- registration of scripted entities/weapons is persistent and is not removed on
  addon stop (the engine has no unregister API).

## Compatibility evidence

The release gate for 1.x is `pnpm check`, `pnpm test`, `pnpm examples` and the
benchmark/public-size record. Engine-touching changes require a server
acceptance run. Client-only behavior that cannot be automated stays on the
manual checklist in [limitations.md](limitations.md).

See [migration-1.0.md](migration-1.0.md) for the transition from 0.x and
[release-notes-1.0.md](release-notes-1.0.md) for the 1.0 contents.

## 2.0: native defaults and optional libraries

New `weld new` add-ons use a plain TS template. `weld new --sdk` preserves
the managed decorator template. Existing sources and manifests are not
rewritten. New projects require explicit SDK imports in their manifest;
legacy manifests without `build.sdk-dependencies` keep import compatibility.
The managed ABI remains 2; code which never needs managed registration or
cleanup omits it entirely. Raw engine callbacks are not managed by Weld;
restart a running game once when migrating a formerly managed addon to raw.
