# Dogfooding: the Arena gamemode

Weld 0.8 asks for real addons or a small gamemode built with Weld as an outside
user would. [`examples/arena`](../examples/arena) is that gamemode. It is
deliberately small, but it is a complete round loop rather than a scaffold:
server-authoritative state, replicated configuration, typed client/server
messages, a HUD and a Derma panel.

Everything in this document was checked with the real compiler in this
repository. The example has **not** been run in a live Garry's Mod server or
client; see [Results](#results) and [Deliberately left out](#deliberately-left-out).

## What was built

`arena` is a `gamemode` package with a shared entry and three realm areas:

| Path | Realm | Job |
| --- | --- | --- |
| `src/index.ts` | shared | Imports the server and client modules so both bundles register their classes. |
| `src/shared/protocol.ts` | shared | Networking v2 declarations shared by both ends. |
| `src/shared/format.ts` | shared | Time and phase formatting used by server chat, HUD and panel. |
| `src/server/state.ts` | server | `ArenaState` service: round timer, scores, ConVars, readiness, snapshots. |
| `src/server/game.ts` | server | `ArenaGame` gamemode: hooks, commands, network receiver and validation. |
| `src/client/hud.ts` | client | `ArenaHud`: typed receiver, `HUDPaint` HUD, client commands and Derma panel. |

### Gameplay

- The match alternates between a waiting lobby, an active round and a short
  round-over pause. A timer ticks once per second.
- Players ready up during the waiting phase. When every connected human is
  ready, the lobby countdown is shortened to three seconds.
- During an active round, player deaths are scored for the attacker who is a
  valid player. Reaching `arena_score_limit` eliminations ends the round; the
  round timer ending also ends it.
- Scores reset every round. Round state survives nothing; this is an in-memory
  example.
- `arena_status` prints the round, phase, remaining time, score limit, ready
  count and current top players.
- `arena_reset` resets the match for admins or the server console.
- `arena_ready` is a client console command that sends a readiness request.
- `arena_panel` opens a small Derma panel showing the same state and a ready
  button.

### Weld features exercised

- **Gamemode output**: the compiler emits `gamemodes/arena/` with the generated
  `.txt`, `init.lua`, `cl_init.lua`, server bundle and client bundle.
- **Realms**: runtime imports stay within a realm. `src/index.ts` uses
  side-effect imports of the server and client modules; the compiler drops the
  opposite-realm import from each bundle. Type-only imports and shared modules
  work across the split.
- **Bundled DI**: `ArenaGame` injects the single `ArenaState` service through
  its constructor. No external plugin or ABI registry lookup is used.
- **Lifecycle**: `ArenaState.onStart` owns the clock; the generated cleanup
  removes it when the instance stops.
- **ConVars**: `arena_round_seconds` and `arena_score_limit` are replicated and
  announced, with min/max bounds. The example calls `GetConVar` before
  `CreateConVar` so a reload reuses the existing engine ConVar.
- **Server hooks**: `PlayerInitialSpawn`, `PlayerLoadout` and `PlayerDeath`.
- **Commands**: server commands and delegated client commands, including an
  admin/server-console guard.
- **Networking v2**: a `toClient` snapshot with `uint`, `string` and bounded
  `array` fields, and a `toServer` readiness request with `uint` and `bool`.
  Readiness is rate limited to four packets per second.
- **Server authority**: scores are incremented only inside the server
  `PlayerDeath` hook. A client request carries only a boolean readiness flag
  and the round it saw; the server re-checks the sender, the round and the
  current phase. Client payloads never carry score, identity or a score limit.
- **Client typed receiver and HUD**: `Snapshot.onClient` updates the HUD.
  `HUDPaint` uses `@weld/drawing` to render the round, timer, limit, ready
  count and top players.
- **Derma**: a `DFrame` with `DLabel`s and a `DButton` callback.

## Actual friction found

These are things that cost time or produced output during this task, not a
wish list.

1. **A loop variable shadowed the global `player` namespace.** In
   `src/server/state.ts`, `for (const player of player.GetAll())` is valid
   TypeScript-looking code but fails strict compilation with `TS7022` and
   `TS2448` because the loop binding shadows the namespace used in its own
   initializer. Renaming the loop binding to `ply` fixed it. This is a normal
   TypeScript error, but an easy one to hit when the domain object and the GMod
   namespace share a name.
2. **The shared entry produces two expected realm warnings.** Importing
   `./server/game` and `./client/hud` from the shared entry causes
   `W-SIDE-EFFECT-DROPPED` for the opposite realm in each bundle. The behavior
   is documented and correct, but it is the only warning output from a
   clean build/check. A multi-file gamemode has no warning-free way to say
   "these are my two realm entry points" today.
3. **ConVar creation needs reload-conscious boilerplate.** Because engine
   ConVars outlive a Lua state and the docs warn that a reload can re-run the
   module, the example wraps `GetConVar`/`CreateConVar` in a helper. That is
   correct for the documented lifecycle, but every addon with a ConVar has to
   write the same small helper.
4. **The client guard is real but has less headroom than the source suggests.**
   The release client bundle for this small HUD, panel and receiver is
   53,248 bytes after the 1.2 size pass (48,528 bytes at 1.0), against the
   64,000-byte guard. The embedded runtime and bootstrap take a large share;
   the budget is not a concern for this example, but a larger client feature
   would require splitting. No attempt was made to hide or raise the guard.
5. **The Derma callback documentation drifted from observed behavior.**
   `docs/bindings.md` says assigning `button.DoClick = ...` emits the advisory
   `W-METHOD-VALUE` warning. In this build the warning was not emitted, which
   matches the explicit regression test
   (`tests/warnings.test.ts`: "Assigning a panel callback such as DoClick does
   not warn as a method value"). The example keeps the engine callback style
   and does not claim a warning. Only `docs/dogfooding.md` records this; the
   bindings doc was left untouched because this task's file scope is limited.

## Fixes made in the example

- Renamed the shadowing `player` loop bindings in `ArenaState` to `ply`.
- Reused existing ConVars with `GetConVar` before `CreateConVar`.
- Clamped outgoing payload fields to their declared network bounds (round,
  seconds, scores, counts, names) so a long-running server or an oddly long
  nickname cannot make a snapshot send throw.
- Added a guard against starting a round twice from the kill path and against
  counting a player's own death as their kill.
- Removed the false comment claiming the Derma callback assignment warns; the
  observed behavior and the existing warning test agree that it does not.
- Kept all shared code realm-safe: no `if (SERVER)`/`if (CLIENT)` branching in
  shared files. Realm-specific behavior lives in realm files.

## Results

Run from the repository root:

```
node --test tests/examples.test.ts
```

Result: **2 tests pass, 0 fail**. This runs the real compiler check for every
example, including `arena`, and for every template.

Run from `examples/arena`:

```
node ../../bin/weld.mjs check
node ../../bin/weld.mjs build --release
```

Result: check succeeds; release build writes `dist/arena`. The client bundle is
**53,248 bytes** after the 1.2 size pass (2026-12-27; 48,528 bytes at 1.0), under the 64,000-byte guard. The generated client bundle has
no `ArenaState`, `CreateConVar` or `PlayerDeath` markers, and the server bundle
does not contain the client HUD/panel code.

The build/check output contains exactly the two expected
`W-SIDE-EFFECT-DROPPED` warnings described above. No TypeScript errors or
other compiler warnings were produced.

## Deliberately left out

- No live Garry's Mod server or client run, and no mock-engine execution of
  this example. The verification here is the real compiler check and release
  build. The output gamemode derives from `sandbox` and depends on the engine's
  normal spawn, respawn and weapon behavior.
- No arena map, spawn points, geometry, teams, classes or loadout stripping.
- No custom respawn timer, round freeze, or preventing players from joining a
  round mid-flight. `PlayerLoadout` simply gives a crowbar and pistol.
- No persistence or database; scores and readiness vanish on stop/reload.
- No admin menu, chat-command hook, localization or UTF-8-safe nickname
  handling. `Network.string(32)` is a byte bound, so a long or multibyte
  nickname is truncated at a byte boundary for display.
- No `float`, `Vector` or `Angle` fields in this example's schemas. The arena
  state has no spatial payload to justify them; `examples/net-v2` covers those
  kinds.
- No client-side prediction or optimistic UI. The HUD reflects the last
  snapshot from the server.
- No client bundle splitting or runtime section trimming. The example stays
  under the existing guard as built.
- No automatic `OnScreenSizeChanged` font sizing; the HUD uses fixed fonts and
  layout.
- No live reload validation of ConVars, timers or Derma panels. The example
  follows the documented cleanup and ConVar reuse patterns, but this task did
  not exercise a running reload.
