# Actual client acceptance — 2026-12-28

Environment: isolated stock Sandbox dedicated SRCDS and separate actual
GMod x86-64 client from a clean disposable copy. No user addons/config/data/
cache were copied. The user's existing stopped server was not changed.
The client used the existing Soldier+Scout Steam runtime and Wayland
configuration; launch directly outside that runtime did not produce
a usable window. One real connected human, zero bots.

| Native client target | Lua files | Actual client bytes | Largest Lua file | Executed payload |
| --- | ---: | ---: | ---: | ---: |
| 500 KB | 11 | 527,125 | 54,898 | 517,000 |
| 2 MB | 43 | 2,042,088 | 58,629 | 2,021,000 |
| 5 MB | 107 | 5,072,170 | 63,994 | 5,029,000 |

All files are ≤64,000 bytes. Native stress output contains no managed ABI;
server-only marker absent from every client file, client-only marker
absent from server output. Client's local addons directory remained empty.
The actual transferred client code executed all three expected payloads
successfully on connect and a second time after `changelevel gm_construct`.

Actual markers observed **twice**:

- `WELD_STRESS_500K_CLIENT_OK 517000`
- `WELD_STRESS_2M_CLIENT_OK 2021000`
- `WELD_STRESS_5M_CLIENT_OK 5029000`
- `WELD_REAL_CLIENT_CONNECTED`
- `WELD_NATIVE_COMMAND_OK`
- `WELD_MANAGED_COMMAND_OK`
- `WELD_REAL_DERMA_CLICK_OK`, `WELD_REAL_DERMA_OK 1280 720`
- `WELD_REAL_CLIENT_RPC_OK` and corresponding server `WELD_REAL_SERVER_RPC_OK`

Native, managed and optional i18n initialization markers succeeded in both
realms. No `[ERROR]`, `[Weld/` or RPC failure markers on either side.
Actual native Derma creation, text assertion and programmatic button callback
passed; this is not a manual keyboard/mouse UX or screenshot review.
The RPC round trip used a versioned array of records, result 42.
The isolated server smoke also confirmed the managed-only ABI entry.
Full repository regression immediately before live tests: **208/208**, no
failure, cancellation or skip. This is one-client acceptance, not proof of
64/128-player capacity, client frame-time, traffic, native MySQLOO/CAMI or
4K UI visual/focus results. No public release or production server changes.

All temporary client/server resources were freed after acceptance.
