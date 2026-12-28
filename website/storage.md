# SQLite storage

**Goal:** save notes or player data across server restarts. Begin with a migration, then try a successful transaction and a failed one. This is the optional `weld-store` package, not a requirement of every addon.

`@weld/store` adds typed SQLite access for server code: versioned migrations,
synchronous transactions and bound parameters through GMod's `sql.QueryTyped`.
Add `weld-store = "0.1"` to `Weld.toml` and import `@weld/store` only from a
server file, or inside an `@Server()` method.

The package is an optional SDK, separate from the client drawing and UI modules.

## First migration

Create the database in the server method that owns its lifecycle. `migrate`
creates the version table, applies missing steps and returns the latest version.
Each migration runs in its own transaction.

<!--@include: ../docs/storage.md#notes-->

Call `migrate` before serving requests that use the tables. Upgrade a schema by
adding migration 3; never edit migration 1 after release. A stored version newer
than the build's list is refused.

## API

| Call | Behavior |
| --- | --- |
| `new Database(name)` | Names the schema record. It does not open a new connection. |
| `migrate(migrations)` | Runs pending migrations numbered 1..N. Returns the latest version. |
| `exec(query, params?)` | Runs one statement; throws on an SQLite error. |
| `all<T>(query, params?)` | Returns all rows, or an empty list. |
| `one<T>(query, params?)` | Returns the first row, or `undefined`. |
| `transaction(callback)` | Commits on return, rolls back on a throw, rejects nesting. |

Use `?` placeholders for every value from a player. Strings, finite numbers and
booleans are accepted. Table and column names cannot be bound; never take them
from player input. SQL `NULL` is written literally and is absent from returned
rows.

```ts
notes.exec("INSERT INTO weld_notes (id, text) VALUES (?, ?)", [1, "hello"])
const row = notes.one<{ text: string }>("SELECT text FROM weld_notes WHERE id = ?", [1])
if (row !== undefined) print(row.text)
```

## Transactions

```ts
notes.transaction(database => {
  database.exec("INSERT INTO weld_notes (id, text) VALUES (?, ?)", [2, "one"])
  database.exec("INSERT INTO weld_notes (id, text) VALUES (?, ?)", [3, "two"])
})
```

The callback must not yield or wait for a timer. A duplicate primary key or
another failed statement rolls back both inserts. After a successful rollback the database can be used again.
A failed rollback reports both errors and disables every `Database` in this addon bundle.
Check the shared SQLite connection before restarting. The transaction is atomic only on one server Lua
state; there is no retry queue.

## Limits

- Requires `sql.QueryTyped` from GMod 2025.05.29 or newer.
- For MySQL use the [separate MySQLOO library](./mysqloo).
- Each database is shared by all addons. The `Database` name separates schema
  versions only. Pick unique table names and test upgrades with real data.
- Every query blocks the server Lua thread. Keep writes short and measure large
  migrations on a real server.
- This package was checked against Node's SQLite and the Lua mock harness, not a
  live GMod server. See [inventory](./inventory) for a working end-to-end addon.
