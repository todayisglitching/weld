# Migrating to Weld 1.0

> Use this historical migration only when upgrading pre-1.0 source. For the native-first default and explicit SDK dependencies in the current release, read [Weld 2.0](release-notes-2.0.md).

Weld 1.0 is the stabilization release for the 0.5 line. There is no required
manifest, lockfile, decorator, ABI or addon-layout migration from 0.5. The
SDK dependency contract stays at `weld-core = "0.1"` and the plugin ABI stays at
`_G.WELD_ABI_2`. The 1.0 release makes several optional capabilities available
and freezes the public surface; it does not remove the 0.5 APIs.

## From 0.5.x to 1.0.0

1. Install the 1.0 CLI (from a tarball or a published package, see the README).
2. Run `weld check` and `pnpm test` (or `weld test`) on your project.
3. Optional: add `[build] warnings-as-errors = true` or pass
   `--warnings-as-errors` to turn compiler warnings into a failed build.
4. Optional: use `weld map-error <file>:<line>[:<column>]` on a development
   build to map generated Lua stack lines back to TypeScript.
5. Optional: add `[addon]` metadata and a preview image as described in
   [packages.md](packages.md); defaults are unchanged.

No source code changes are required. Release output can differ in bytes
because the runtime now omits unused sections, but release builds remain
deterministic for a given Weld version. Generated Lua internals are not part of
the compatibility contract.

### Optional additions

- `[addon]` fields in `Weld.toml`: `title`, `description`, `tags`, `ignore`,
  `preview`. They project into `addon.json`; a preview image is copied to the
  addon root. Existing projects keep the previous defaults.
- `[build] warnings-as-errors = true` and the CLI flag of the same name.
- `weld map-error` for development source-map lookup.
- A dogfooding gamemode example (`examples/arena`) and the 1.0 security and
  stability documents.

## From 0.4.x to 1.0.0

0.5 added network v2, everyday GMod bindings, `@Sent`/`@Swep`, five examples and
a number of typed APIs. Projects that use only 0.4 APIs continue to build:

- Networking uint/string schemas keep the old wire format. Schemas using float,
  boolean, Vector, Angle or bounded arrays need both endpoints built with 0.5
  or newer.
- `@Sent`/`@Swep` classes must be shared and reachable from the entry in both
  realms. They are compiler-registered; no `lua/entities` or `lua/weapons`
  shims are generated.
- The 13 examples and the SENT/SWEP design document are in the repository at
  1.0.0. The additional `arena` example is a gamemode.
- The plugin ABI 2 shape is unchanged from 0.4.

## From 0.2/0.3 to 1.0.0

- ABI 1 does not exist in Weld 1.0. Plugins compiled with Weld 0.2 (ABI 1) must
  be rebuilt with a current Weld and redeployed.
- 0.3 bundles that emit ABI 2 are ABI-compatible but lack optional-dependency
  metadata; rebuild them to get the current scheduler behavior.
- `_G.WELD_ABI_2` remains the only global registry. There is no ABI 1 fallback.

## Checks after migrating

```sh
weld doctor
weld check
weld build --release
weld test          # if your project has tests/*.lua
```

If a project depends on a prebuilt plugin, rebuild and redeploy the plugin
with the same Weld 1.0 line, then restart the server. A plugin compiled with an
older ABI 2 build still loads, but rebuilding is the supported path for current
metadata and diagnostics.

## Removed or changed behavior

- No documented 0.5 public API was removed for 1.0.
- No Weld.toml key or lockfile format was renamed.
- No generated addon directory was moved.
- ABI 1 remains removed (since 0.3).
- Client bundles remain subject to the 64,000-byte raw guard.
- Source builds are no longer the only installation path: the root package is
  publishable/installable from a tarball. The source checkout remains supported.

The complete frozen surface and the SemVer rules are in
[stability.md](stability.md).
