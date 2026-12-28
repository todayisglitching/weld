# Optional Weld libraries

Each integration lives in its own directory with a `Weld.toml` of type
`library`. Consumers declare a direct path dependency. Native modules,
credentials and engine-specific loaders belong to the server operator.
The default workspace, SQLite example and SDK need none of these libraries.

- [weld-darkrp](darkrp/README.md) registers shared jobs for DarkRP (optional adapter; no public demo).
- [weld-cami](cami/README.md) provides shared privilege registration and permission checks.
  The [probe](examples/cami-probe/src/index.ts) compares native and CAMI decisions.
- [weld-mysqloo](mysqloo/README.md) provides queued MySQL queries for servers.
- [mysql-probe](examples/mysql-probe/src/index.server.ts) exercises a read-only
  parameterized query. Build it from its own directory.

Keep optional examples under `libraries/examples/` so they can be built with
their own lockfiles. Build the consuming addon to include the library.
