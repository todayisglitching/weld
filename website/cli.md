# CLI and troubleshooting

## Common commands

| Command | Result |
| --- | --- |
| `weld doctor` | Check Node, Git, Lua and project paths |
| `weld init` | Configure an existing project and preserve its entry |
| `weld tree` | Inspect resolved dependencies |
| `weld check` | Validate both realms without replacing output |
| `weld build --release --analyze` | Measure generated files, runtime, registration and modules |
| `weld watch` | Rebuild on changes |
| `weld dev --addons-dir /path/to/garrysmod/addons` | Watch and deploy to a test installation |

## Map a Lua error

Use a development build matching the failure. Keep its `.weld` directory. Pass the file and line from the console.

```sh
weld build
weld map-error lua/weld_hello-world/client.lua:120
```

Release builds remove mapping metadata by default; use `--keep-maps` to preserve a private archive. A runtime location can point into generated code.

## Check size

The client guard is 64,000 bytes per file. Weld splits at module boundaries and can move generated registrations into `client_reg_N.lua` files. Break up a single oversized module. When runtime and registration dominate, review the number of registered classes. Use `--locked --offline` in CI after caching dependencies.

## A repeatable release build

```sh
weld build --release --locked --offline --keep-maps
```

This works when the lockfile and cached Git data are present. Save the build ID printed by the command next to the deployed version. The private `.weld/release-maps/<id>` archive stays outside the distributed addon. Use `weld map-error --build-id <id> <file>:<line>` with that ID when reporting a Lua error from a release build.

## What to do when something fails

| Symptom | Next step |
| --- | --- |
| `weld: command not found` | Run `npm install -g weld-gmod` and check that the global npm bin directory is on `PATH`. |
| TypeScript cannot find `@weld/network` | Run `weld add weld-network` in the consumer, then rebuild. |
| `--offline` cannot resolve a Git dependency | Populate the dependency cache first, then repeat with `--locked --offline`. |
| Addon already exists / was modified | Choose an isolated test addon directory; do not overwrite unmanaged output. |
| Build succeeds but the game still shows old code | Check the deployed path and file timestamps. Client Auto Refresh has limits, especially for dynamic includes and changed chunk topology; reconnect or change map to load new code. |

`weld clean` removes generated project output and cache only, not the deployed addon. See [packages](./packages) for dependency resolution and the [first addon](./start) for deployment.
