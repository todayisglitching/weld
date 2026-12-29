# Weld 2.0 roadmap

Weld 2.0.0 compiles TypeScript addons and gamemodes to GLua. The compiler
works independently of the managed SDK, examples and gameplay integrations.
This page tracks remaining work. See the [release record](release-notes-2.0.md)
for the scope of completed tests and the [validation history](work-queue-2.0.md)
for development checkpoints.

## Available in 2.0

| Area | Shipped capabilities | Reference |
| --- | --- | --- |
| Projects | Native addon by default, optional managed template, explicit SDK dependencies, path and Git libraries, workspaces | [Getting started](getting-started.md), [packages](packages.md) |
| Compiler | Strict TypeScript, static realms, split client modules and registration, release builds with private maps | [Architecture](architecture.md), [CLI](cli.md) |
| Runtime | Optional managed lifecycle, DI, ABI 2, GM overrides, scripted entities and weapons | [Services](dependency-injection.md), [gamemodes](gamemode-methods.md), [entities](design-sent-swep.md) |
| SDK | Reproducible core generation, hook reference, class reports, targeted Wiki imports | [SDK workflow](bindings.md#maintaining-the-sdk) |
| Data | Versioned records, RPC, replication, traffic counters, SQLite migrations, configuration and localization | [Networking](networking.md), [storage](storage.md) |
| Client | HUD, Derma controls, virtual lists, animation helpers, class-level 3D2D and fixed-plane picking | [Drawing](drawing.md), [UI](../website/ui.md) |
| Optional integrations | CAMI, DarkRP and MySQLOO libraries | [Libraries](../libraries/README.md) |

## Open work

- **SDK correctness.** Compare reviewed declarations with current Wiki pages.
  Check optional arguments, nil returns, realms and multi-return calls in Lua
  fixtures. Name coverage alone cannot establish signature correctness.
- **Client input and rendering.** Run the [UI checklist](design-ui.md) at
  720p, 1080p, ultrawide and 4K. Record keyboard focus, Cyrillic text, native
  dragging, camera framing, font reuse and resolution changes.
- **3D2D.** Define the lifecycle and authority model before adding SENT-method
  surfaces or server actions. Fixed-plane picking currently tests geometry.
- **Network and storage.** Exercise late joins, reconnects, delayed replies,
  conflicting writes and recovery after storage failures. Run the optional
  driver and administrator adapters with their actual third-party dependencies.
- **Performance.** Measure frame time, traffic, allocations and active controls
  with real clients. Synthetic 128-row lists exercise recycling. They provide
  no multiplayer capacity measurement.
- **Portability.** Run the full Lua-backed suite and interactive editor
  workflows on Windows in addition to the existing CI smoke checks.

## Compatibility and scope

Keep the native template independent of managed startup. Measure changes to
bundle size with the [benchmarks](performance.md). Preserve the SDK contract,
plugin ABI and migration policy in [stability](stability.md). Separate test
fixtures and experimental gameplay projects from the distributable toolchain.

## Earlier milestones

The [1.0 release record](release-notes-1.0.md) and [legacy migration guide](migration-1.0.md)
cover earlier projects. The 1.1 bindings and 1.2 UI work are included in 2.0.
The [Arena case study](dogfooding.md) records the gamemode evaluation.
