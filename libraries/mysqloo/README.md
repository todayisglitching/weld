# weld-mysqloo 0.1.0

Optional Weld server library for [MySQLOO 9.7.6](https://github.com/FredyH/MySQLOO/releases/tag/9.7.6).
The native driver is a separate server installation. The existing inventory
addon continues to use SQLite. No SDK registration or database conversion occurs.

For a sibling addon at `addons/demo` and this library at `libraries/mysqloo`:

```toml
[dependencies]
weld-core = "0.1"
weld-mysqloo = { path = "../../libraries/mysqloo", version = "^0.1" }
```

Import `MySQL` from `"weld-mysqloo"` in a `.server.ts` file. One instance
owns one lazy connection. Reuse it and call `close()` when finished.
Shutdown also closes live instances. There is no pool.

See the [English](../../website/mysqloo.md) or [Russian](../../website/ru/mysqloo.md)
installation guide and the [read-only probe](../examples/mysql-probe/src/index.server.ts).
The optional [receipts.sql](receipts.sql) table is needed only for
`transactionOnce` and `receipt`. Install it on the writer before using those methods.
