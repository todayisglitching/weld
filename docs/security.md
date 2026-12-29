# Security review and threat model

> Weld builds source; it is not an addon sandbox. Read the [package walkthrough](../website/packages.md) and this threat model before taking dependencies from a new source.

Weld is a build-time tool and a generated GLua runtime. It is not an anti-cheat
system, a sandbox, a plugin registry with signatures or a runtime package
manager. This document records the protections and remaining risks in Weld 2.0.

## Trust model

- A developer runs `weld` on a project they control and on path/Git
  dependencies they choose to trust. Dependencies are source code; review them.
- A path dependency is live source. A Git dependency is materialized from Git
  objects into a local cache. Weld never runs dependency install scripts,
  checkout filters or hooks.
- The built addon runs with the same authority as any other Lua addon in
  Garry's Mod. `_G.WELD_ABI_2`, hook IDs and command names are coordination
  conventions, not a security boundary.
- The build machine and `$WELD_HOME/git` object store are trusted local state. Extracted checkout files are verified against
  the pinned Git object IDs on reuse. A local attacker who can change the compiler,
  Git object store, or build process itself is outside this trust boundary.
- End users need no Node.js, TypeScript or Weld runtime. A built addon contains
  ordinary Lua and assets.

## Controls in 2.0

| Area | Control |
| --- | --- |
| Git dependency URLs | Only HTTPS and local repositories; HTTPS URLs with embedded credentials, query strings or fragments are rejected; protocol allowlist is set for Git. |
| Git revisions | Revision names are syntax-limited and may not contain `..`; resolved revisions are full 40-character SHA-1 pins in `Weld.lock`. |
| Git materialization | Only regular files from Git objects are extracted. Symlinks, submodules, special files, `.git` path components and escaping paths are rejected. No checkout hooks or install scripts run. |
| Cache limits and integrity | Git tree listing is bounded (8 MiB) and blob batch output is bounded (64 MiB). Cached regular files are verified against pinned blob IDs; additions, symlinks, deletions and changes are rejected. |
| Workspace/path containment | Workspace members, entries, outputs and path dependencies must resolve inside their allowed roots; real paths are checked to reject symlink escapes. |
| Assets | Only regular files under the supported asset directories are copied. Links, hidden files, scripts and unknown top-level asset kinds are rejected. |
| Build output | Output is assembled in a temporary directory and swapped atomically; existing unmanaged or edited output is not overwritten. Release output is deterministic. |
| Deployment | The destination must be a Weld-owned unchanged folder or absent; symlinks/special files and overlapping paths are rejected. |
| Manifest metadata | `[addon]` fields are type- and length-validated. A preview image must be a regular file inside the package; paths are resolved with containment checks. |
| Generated code | User code is statically compiled. Dynamic `import()`, global `eval`, `Function` and `require` are rejected (including aliased/parenthesized references). |
| Realm split | Cross-realm runtime imports and dynamic loading are rejected at analysis time; emitted Lua is marker-tested for opposite-realm code. |
| Plugin boundary | ABI 2 has one narrow registry. Duplicate providers/commands fail. Required services are version-checked. Optional services can be absent. |
| Secrets | Git command output is not forwarded to the user except remapped compiler/Git errors. The acceptance stand filters console output and never prints rcon/password lines. Weld does not read `.env` or credentials. |

## Historical review findings

The 1.0 review covered `packages/package-manager`, `packages/compiler`,
`packages/cli`, `packages/runtime/bootstrap.lua`, generated output and the
preview/package metadata paths. Two Important and five Minor findings were
found. Both Important findings and four Minor findings were fixed with
regression tests; the remaining Minor (global command namespace cleanup) is
documented as a residual risk:

| # | Severity | Finding | Fix |
| --- | --- | --- | --- |
| 1 | Important | `out-dir` containment was lexical only; a symlinked output tree could redirect writes (and `weld clean` removal) outside the project. | `contained()` in `manifest.ts` rejects any symbolic link on the output/metadata path and requires the resolved directory to stay below the real package directory. Covered by `tests/containment.test.ts`. |
| 2 | Important | Deployment records were written through a plain `writeFileSync`, so a symlinked `.weld/deployed` entry could overwrite an arbitrary file; the overlap check was asymmetric. | `deploy.ts` rejects symlinked `.weld`/record paths, writes records through a temp file plus rename, and rejects destinations inside the project. Covered by `tests/cli.test.ts`. |
| 3 | Minor | The dynamic-loading ban could be bypassed by `declare function require(...)` in a `.ts` file. | `dynamicReference()` in `syntax.ts` treats any declaration without a runtime value as the global loader. Covered by `tests/realms.test.ts`. |
| 4 | Minor | Git fetch had no timeout, so a stalled remote could hang the build. | `git()` in `git.ts` sets a timeout (`WELD_GIT_TIMEOUT`, default 120 s) and a 64 MiB buffer. |
| 5 | Minor | Git extraction accepted Windows reserved device names, trailing dots/spaces and case-insensitive collisions. | `unsafeSegment()` and the Windows collision check in `git.ts`. Covered by `tests/deps.test.ts`. |
| 6 | Minor | `concommand.Remove` on cleanup could remove another addon's command. | Documented as a global namespace residual risk; command collisions are reported at startup. |
| 7 | Minor | Recursive asset enumeration could traverse a symlinked directory before rejecting it (a build denial-of-service; no content escape). | `tree()` in `compiler/index.ts` now walks explicitly and rejects links/special files before descending. Covered by `tests/artifacts.test.ts`. |

Residual risks are listed below rather than presented as solved.

## Residual risks and deliberate non-goals

- **No signatures or trust chain.** `Weld.lock` pins Git revisions but is not
  cryptographically signed. Anyone who can edit a manifest, lockfile or the
  dependency cache can change what is built.
- **Source review is required.** Weld reduces build-time and runtime footguns;
  it does not sandbox Lua. A malicious dependency or addon can call engine APIs,
  read data files, register hooks and use `net`.
- **ABI registry is global and mutable.** Any installed Lua addon can read or
  alter `_G.WELD_ABI_2`. Do not treat server authority or service identity as a
  security boundary.
- **Client-side code is visible to clients.** Realm splitting removes server
  code from client bundles, but anything shipped to a client can be inspected
  by that client. Do not embed secrets in client code, assets or config.
- **No public registry.** Bare dependency names are rejected. There is no
  registry signature, moderation or namespace ownership mechanism.
- **Command names are global.** A Weld addon checks for a taken command at
  startup, but if another addon replaces the command later, Weld's cleanup
  removes whatever currently uses that name. Prefix command names with the
  addon/package name and do not share names with other addons.
- **No anti-cheat or auth layer.** Networking validates shape, bounds, realm
  direction and rate limits against a local schema. Peers do not negotiate
  schema versions. Matching lengths alone cannot establish compatibility.
  Server code must enforce game-state authority.
- **Engine and OS are out of scope.** Weld relies on Garry's Mod's Lua VM and
  on Node.js/Git behavior. OS-level malware, compromised game binaries and
  compromised build machines are outside Weld's guarantee.
- **No supply-chain scanning.** `pnpm audit` and similar checks belong to the
  project using Weld; Weld does not bundle a vulnerability scanner.

## Reporting and review procedure

Security-sensitive changes should be reviewed against this threat model and
covered by a regression test in `tests/`. Reports should include the Weld
version, the command and manifest needed to reproduce, and whether the issue
requires an untrusted dependency, a malicious addon or a compromised build
machine. The acceptance stand may be used for engine evidence, but it must not
print secrets or leave temporary addons behind.

See [stability.md](stability.md) for the frozen compatibility surface and
[limitations.md](limitations.md) for behavior that is intentionally manual.
