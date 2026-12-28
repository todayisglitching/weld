# SQLite storage

> Follow the [SQLite guide](../website/storage.md) for a worked migration and transaction. This reference describes the optional server storage contract, dependencies and failure behavior.

`@weld/store` is an optional server-only SDK package for Garry's Mod's local
SQLite database. It adds versioned migrations, synchronous transactions and
typed query helpers around `sql.QueryTyped`. Add `weld-store = "0.1"` to
`Weld.toml` and import `@weld/store` from server code.

GMod's SQLite connection is global to the server Lua state. The database file is
managed by the engine under the game's data directory. The store does not open,
close or configure a connection.

For MySQL, see the [separate MySQLOO path library](../libraries/mysqloo/README.md).
It does not replace SQLite or change inventory persistence.

The inventory example reloads a failed payroll cache after a five-second
backoff, then starts the regular payment period again. This is example-level
recoverability, not transparent query retries; an uncertain write is never
replayed automatically.

## Requirements and limits

- `sql.QueryTyped` must exist. It was added to Garry's Mod on 2025.05.29; older
  servers fail at startup with a clear message. It returns typed values, a table
  when the statement produced no rows, or `false` on error.
- SQLite queries are synchronous. A large query or write blocks the server Lua
  thread. The store has no background queue, retries, pools, timeouts or MySQLOO
  adapter.
- Parameters are bound through `sql.QueryTyped`. Values may be strings, finite
  numbers or booleans. Never compose user input into SQL text, and remember that
  table and column names cannot be bound.
- SQLite has no boolean type; a bound boolean is stored and returned as 1 or 0.
  SQL `NULL` columns are absent from result rows. Add `NULL` literally when
  writing it. Large integers outside Lua's exact range are returned as strings.
- Every `exec`, `all` and `one` call runs one statement. A migration lists
  statements separately. Semicolon-separated scripts are not supported by
  `sql.QueryTyped`.
- The engine owns one SQLite connection. Two realms cannot use this package:
  `@weld/store` is server-only. Do not use client code to read or write the
  database.
- Transaction control uses `sql.Query("BEGIN")`, `sql.Query("COMMIT")` and
  `sql.Query("ROLLBACK")`. A `false` result from any of them is treated as an
  error. A commit is not retried, and the store cannot decide whether an
  operation should be retried after an ambiguous engine failure. Use idempotent
  keys or a follow-up read when confirmation is required. A failed rollback
  reports both errors and blocks subsequent queries and transactions for all
  Database instances in this addon bundle. Other addons and direct SQL calls
  still use the same connection. Check the connection before restarting.
- Schema versions are recorded in `weld_store_schema`. The `Database` name
  identifies that version row, not a separate database or namespace. Use table
  names unique to your addon; another addon can use the same `Database` name and
  collide. All tables share one file.

## Migrations

A database records one version per `Database` name. Migrations are numbered
`1..N` without gaps. `migrate` validates the list, applies each missing step in
its own transaction and returns `N`. Existing steps are never rerun. If the
stored version is newer than the supplied list, the call throws instead of
modifying the database. A migration that throws rolls back its step and stops
the sequence. There are no down migrations.

<!-- #region notes -->
<!-- weld-check -->
```ts
import { Server, Addon } from "@weld/core"
import { Database, type Migration } from "@weld/store"

@Server()
@Addon({ name: "Notes" })
export class Notes {
  onStart() {
    const notes = new Database("weld_notes")
    const migrations: readonly Migration[] = [
      {
        version: 1,
        up: database => {
          database.exec("CREATE TABLE IF NOT EXISTS weld_notes (" +
            "id INTEGER PRIMARY KEY, text TEXT NOT NULL)")
        },
      },
      {
        version: 2,
        up: database => {
          database.exec("ALTER TABLE weld_notes ADD COLUMN created INTEGER NOT NULL DEFAULT 0")
        },
      },
    ]
    notes.migrate(migrations)
    print(notes.one<{ text: string }>("SELECT text FROM weld_notes WHERE id = ?", [1]))
  }
}
```
<!-- #endregion notes -->


Call `migrate` before handling requests that touch the tables. In the inventory
example this happens in `Storage.onStart`, before its network receivers are
registered. `weld_notes` is only an example name; pick a unique prefix.

## Queries and parameters

Inside that server method, after migration:

```ts
notes.exec("INSERT INTO weld_notes (id, text) VALUES (?, ?)", [1, "hello"])
const rows = notes.all<{ id: number; text: string }>(
  "SELECT id, text FROM weld_notes WHERE id = ?", [1])
const first = notes.one<{ text: string }>("SELECT text FROM weld_notes WHERE id = ?", [1])
if (first !== undefined) print(first.text)
```

`all` returns an empty list when nothing matches. `one` returns the first row or
`undefined`. `exec` discards result rows. A failed statement throws an `Error`
with SQLite's last message and the statement; it does not return `false`. A
successful statement that changes no rows is not an error. Check affected rows
with a `SELECT`, or design operations around known primary keys.

The optional `Database` type is a schema group, not an ORM. Queries remain SQL
strings and result interfaces are assertions supplied by the caller. Validate
anything that came from a player before using it to choose a query or table.

## Transactions

```ts
notes.transaction(database => {
  database.exec("INSERT INTO weld_notes (id, text) VALUES (?, ?)", [2, "first"])
  database.exec("INSERT INTO weld_notes (id, text) VALUES (?, ?)", [3, "second"])
})
```

The callback runs synchronously. Returning commits. A thrown value rolls back
and is rethrown. Nested `transaction` calls are rejected. Avoid yielding,
waiting on timers or calling asynchronous APIs inside the callback. If a
migration throws, its transaction has already been rolled back by `migrate`;
do not call `transaction` from a migration callback.

Transaction control uses raw `sql.Query` statements for `BEGIN`, `COMMIT` and
`ROLLBACK` so a `false` return is visible. Only a successful rollback allows reuse after a failed transaction. The store does not retry failed operations.

## Test status

`tests/store.test.ts` exercises migrations, bound values (including SQL
injection text), schema-version checks and rollback against Node's SQLite in this
environment. The inventory schema is also executed against real SQLite there.
That is SQLite semantics, not GMod's `sql` implementation. The mock Lua harness
runs the generated store code and inventory flow under Lua 5.1 and LuaJIT. A live
GMod server has not run this package in the current verification set. See
[limitations.md](limitations.md) and the [inventory example](../examples/inventory/src/storage.server.ts).
