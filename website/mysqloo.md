# MySQL with MySQLOO

Use this only when an external MySQL database is part of your server design. For a first addon prefer [SQLite](./storage). The safe first experiment is the read-only probe below; no write deployment is claimed verified.

`libraries/mysqloo` is a separate server library. Only addons that declare
`weld-mysqloo` include it. [SQLite](./storage) and the [F4 example](./inventory)
keep their existing storage. There is no automatic conversion.

## Install the native driver

1. Run `lua_run print(jit.os, jit.arch)` in the server console. Choose the
   matching **server process** build from [MySQLOO 9.7.6](https://github.com/FredyH/MySQLOO/releases/tag/9.7.6).
2. Put one binary in `garrysmod/lua/bin/` on the server. Keep the original name.
   Facepunch documents this [separate installation](https://wiki.facepunch.com/gmod/Global.require).
3. Load the module in the server console for this session with
   `lua_run require("mysqloo")`. For subsequent starts the administrator can
   put the literal line `require("mysqloo")` in
   `garrysmod/lua/autorun/server/00_mysqloo.lua`. Run the probe after loading.
   Weld uses the existing global `mysqloo` and ships no native loader.
4. Verify with `lua_run print(mysqloo and mysqloo.VERSION)`. Expect `9`.
   On Windows check the matching Visual C++ runtime if loading fails.

| Server | File |
| --- | --- |
| Windows x86 | `gmsv_mysqloo_win32.dll` |
| Windows x64 | `gmsv_mysqloo_win64.dll` |
| Linux x86 | `gmsv_mysqloo_linux.dll` |
| Linux x64 | `gmsv_mysqloo_linux64.dll` |

Both Linux builds also end in `.dll`. See the [driver instructions](https://github.com/FredyH/MySQLOO/blob/9.7.6/README.md).
Never send a driver or credentials to clients.

## Read-only probe

From the repository root, after installing Weld dependencies:

```sh
cd libraries/examples/mysql-probe
node ../../../bin/weld.mjs build --release --offline --locked
```

Copy `dist/mysql-probe` into `garrysmod/addons/`. Create
`garrysmod/data/weld/mysql.json` privately on the server. Use a dedicated
account with minimal privileges and an existing database. Keep the file
out of the project and limit its read permissions. The adapter does not
configure TLS verification. Use loopback or a protected tunnel.

```json
{"host":"127.0.0.1","port":3306,"user":"weld_probe","password":"REPLACE_LOCALLY","database":"weld"}
```

Start the server, load the module and run `weld_mysql_probe` in the
server console. Expected output is `[MySQL] OK`. The probe reads configuration
on demand and runs only `SELECT ? AS marker`. It ignores player calls.

## Use from a server addon

The path is relative to the consumer's manifest. Here is the full probe.

::: details Source: Weld.toml
<<< @/../libraries/examples/mysql-probe/Weld.toml
:::

::: details Source: index.server.ts
<<< @/../libraries/examples/mysql-probe/src/index.server.ts
:::

Use one long-lived `MySQL` per connection. Pass values as parameters.
Keep SteamID64 and other exact large integers as strings. Use `SQL_NULL`
from the library for SQL NULL. Type arguments describe expected rows without runtime validation.

```ts
db.query<{ balance: number }>(
    "SELECT balance FROM accounts WHERE owner = ?", [steamId64], result => {
        if (!result.ok) return print(result.id, result.code)
        print(result.id, result.rows[0]?.balance)
    })
```

## Transactions and receipts

`transaction(statements, done)` submits one native transaction. Only its final
callback runs. On success it returns empty rows and zero affected count.
For replay protection install the following optional table once as a schema administrator.

::: details Source: receipts.sql
<<< @/../libraries/mysqloo/receipts.sql
:::

```ts
db.transactionOnce(orderKey, [
    { sql: "INSERT INTO grants (owner, item) VALUES (?, ?)", params: [steamId64, item] },
], result => {
    if (!result.ok) print(result.id, result.code)
})
```

Use a globally unique, server-issued operation key of 1–128 bytes.
Reuse that key only for the same operation. The first statement inserts the key.
A duplicate fails before the business statements. Use only transactional InnoDB
DML. Avoid DDL, implicit commits and external effects. A zero-row update is
a successful SQL statement. Enforce business conditions inside the database.

After an ambiguous result, use `db.receipt(orderKey, callback)` on an open connection
to the writer. A returned row confirms the transaction committed. An empty
result may mean the original request is still in flight. Never retry with
a new key. Keep receipts for at least as long as a request can be replayed.

## Limits and failures

- FIFO, one active task, 64 total, 32 statements per transaction (31 plus a receipt),
  128 parameters per statement. Local errors may call the callback immediately.
- The library retries initial connection failure once after one second.
  Native automatic reconnect and multiple statements are disabled. No SQL replay.
- The 15-second deadline includes queue time. Timers depend on game ticks.
  A timeout does not cancel a running MySQL statement. Driver initialization
  sets `utf8mb4` before the first query. No explicit `wait()` or `ping()` calls.
- Each result carries a connection-local request ID. `config`, `module`, `invalid`
  and `full` indicate input, installation or queue problems. `connect` indicates
  connection failure. `expired` means the task was not dispatched. `closed` means
  the client stopped. `aborted` and `query` report native failures. `unknown`
  means a dispatched task lost confirmation. Reconcile uncertain writes before retrying.
- Create a new client after connection failure, active timeout or close.
  Application callbacks should not initiate new work during shutdown.
- The Lua tests simulate driver events. Native GMod and MySQL integration is
  still unverified. Run the probe before deploying writes.
