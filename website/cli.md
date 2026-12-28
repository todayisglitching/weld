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

Release builds remove mapping metadata. A runtime location can point into generated code.

## Check size

The client guard is 64,000 bytes per file. Weld splits at module boundaries. Break up a single oversized module. When runtime and registration dominate, review the number of registered classes. Use `--locked --offline` in CI after caching dependencies.
