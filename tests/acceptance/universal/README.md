# Native + optional + managed engine smoke

These are three independent packages, not gameplay examples, and are not
workspace members. Build with the current source CLI, e.g.:

```sh
cd tests/acceptance/universal/native
node ../../../../bin/weld.mjs build --release --offline
```

Repeat for `optional` and `managed`, and deploy the three output directories
to a **disposable** Garry's Mod installation. Do not copy user data, addon
folders, credentials, or database to the stand; do not interrupt a running
game or existing server. A network-isolated Docker SRCDS can run Sandbox
with stock installed content, internal UDP 27025 and no published port.
Use a real terminal for the Source console; if the sanitized stand lacks
`valve.rc`, issue `map gm_construct` manually.

Expected startup markers:

- `[weld_managed_probe] WELD_MANAGED_ENGINE_OK`
- `WELD_NATIVE_ENGINE_OK`
- `WELD_OPT_ENGINE_OK`

Console commands `weld_native_check` and `weld_managed_check` must emit
`WELD_NATIVE_COMMAND_OK` and `WELD_MANAGED_COMMAND_OK`. Confirm that only
the managed addon creates an entry in the shared ABI:

```text
lua_run print(WELD_ABI_2.stop.weld_managed_probe and not WELD_ABI_2.stop.weld_native_probe and not WELD_ABI_2.stop.weld_opt_probe and "WELD_ABI_BOUNDARY_OK" or "WELD_ABI_BOUNDARY_FAIL")
```

Repeat commands after `changelevel gm_construct`. Count actual emitted
marker lines, not echoed input. All three startup lines, both commands,
ABI boundary and level reload passed in an isolated real SRCDS on
2026-12-28. Network-isolated Steam connection warnings were expected.
These are **server** observations, not proof of actual client delivery,
interactive UI or multiplayer capacity. Client-side execution and split
file maps are independently covered by `tests/standalone.test.ts` in Lua
5.1/LuaJIT; obtain permission before opening a real user's game.

## Actual clean client delivery

The server above may be reached by a real client only when explicitly
authorized. Create an isolated LAN stand, no public bind: if Docker uses
a normal bridge, publish UDP only to loopback and use the actual container
IP if the host port does not work. Keep `sv_lan 1` and no public listing.
Deploy the three original fixtures plus the `live` package:

```sh
# from repository root
(cd tests/acceptance/universal/live && node ../../../../bin/weld.mjs build --release --offline)
node tests/acceptance/universal/generate-client-stress.ts /path/to/nonexistent/test-build-dir
# build each of the generated weld_stress_* projects with
# node /absolute/path/to/weld/bin/weld.mjs build --release --offline --analyze
```

Copy each resulting addon directory to the disposable server only.
Make a separate clean client installation/copy with no preinstalled
addons, cfg, DATA, cache or database from the user's session.
Run real GMod via the platform's installed supported Steam runtime
(in the verified Linux setup, Soldier+Scout and Wayland), using
`-console -condebug -conclearlog -noworkshop -noaddons` and connect
to the isolated LAN address. Keep the client's log separate from the
normal installation. Initial cache/addons must be empty.

The four smoke addons and three generated stress addons must execute
through real client Lua. Wait for the `WELD_REAL_CLIENT_RPC_OK` line and
verify the server's own `WELD_REAL_SERVER_RPC_OK`. Each native stress
payload has a distinct client marker; each server-only marker must be absent
from the client log. The live probe automatically opens a real native Derma
window, checks its text, invokes the button's callback, runs the native
and managed console commands and sends a versioned network request.
Check for error markers. Issue `changelevel gm_construct` on the test server
and require all real client markers again. Do not equate programmatic
panel interaction with visual/manual focus testing or one human with
multiplayer capacity. Free only the test resources afterwards.

Exact observed sizes, counts and limitations are in [live-result.md](live-result.md).
