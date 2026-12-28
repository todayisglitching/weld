import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import ts from "typescript"
import {
  widenJobId,
  addJob,
  addWallet,
  inventoryTableStatements,
  updateEmployment,
  updateMeta,
} from "../examples/inventory/src/schema.ts"

let sqlite: typeof import("node:sqlite") | undefined
try {
  sqlite = await import("node:sqlite")
} catch {
  // Node.js 22 builds before sqlite was unflagged skip this real-engine check.
}

type StoreDatabase = {
  migrate(migrations: readonly { version: number; up: (database: StoreDatabase) => void }[]): number
  exec(query: string, params?: readonly unknown[]): void
  all<T = Record<string, unknown>>(query: string, params?: readonly unknown[]): T[]
  one<T = Record<string, unknown>>(query: string, params?: readonly unknown[]): T | undefined
  transaction<T>(callback: (database: StoreDatabase) => T): T
}

function loadStore(sql: unknown): { Database: new (name: string) => StoreDatabase } {
  const source = readFileSync("packages/store/index.ts", "utf8")
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText
  const module = { exports: {} as Record<string, unknown> }
  // The runtime SDK uses Lua's string.byte/len for schema-name validation.
  const luaString = {
    len(value: string) {
      return Buffer.byteLength(value)
    },
    byte(value: string, index: number) {
      return [Buffer.from(value, "utf8")[index - 1]]
    },
  }
  runInNewContext(code, { module, exports: module.exports, sql, string: luaString })
  return module.exports as unknown as { Database: new (name: string) => StoreDatabase }
}

// Mirrors the engine contract: QueryTyped accepts bound values and returns
// false on SQLite errors; sql.Begin/Commit bracket a transaction.
function adapter(database: import("node:sqlite").DatabaseSync) {
  let lastError = ""
  return {
    QueryTyped(query: string, ...params: unknown[]) {
      try {
        const statement = database.prepare(query)
        if (statement.columns().length === 0) {
          statement.run(...(params as never[]))
          return []
        }
        return statement.all(...(params as never[])).map((row) => ({ ...row }))
      } catch (error) {
        lastError = (error as Error).message
        return false
      }
    },
    LastError() {
      return lastError
    },
    Query(query: string) {
      try {
        database.prepare(query).run()
        return []
      } catch (error) {
        lastError = (error as Error).message
        return false
      }
    },
    Begin() {
      database.exec("BEGIN")
    },
    Commit() {
      database.exec("COMMIT")
    },
  }
}

test("Store migrates a real SQLite database, binds values and survives reopening", { skip: !sqlite }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld store "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, "store.sqlite")
  const raw = new sqlite!.DatabaseSync(path)
  t.after(() => raw.close())
  const { Database } = loadStore(adapter(raw))
  const opened = new Database("probe")
  let applied = 0
  const migrations = [
    {
      version: 1,
      up: (database: StoreDatabase) => {
        applied++
        database.exec("CREATE TABLE probe_items (id INTEGER PRIMARY KEY, name TEXT NOT NULL)")
      },
    },
    {
      version: 2,
      up: (database: StoreDatabase) => {
        applied++
        database.exec("ALTER TABLE probe_items ADD COLUMN amount INTEGER NOT NULL DEFAULT 0")
      },
    },
  ]
  assert.equal(opened.migrate(migrations), 2)
  const injected = "x'); DROP TABLE probe_items; --"
  opened.exec("INSERT INTO probe_items (id, name, amount) VALUES (?, ?, ?)", [1, injected, 4])
  assert.deepEqual(opened.one("SELECT name, amount FROM probe_items WHERE id = ?", [1]), {
    name: injected,
    amount: 4,
  })
  assert.equal(
    (raw.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name = 'probe_items'").get() as { n: number })
      .n,
    1,
  )
  assert.throws(
    () => opened.exec("INSERT INTO probe_items (id, name) VALUES (1, 'duplicate')"),
    /SQLite query failed: UNIQUE constraint failed/,
  )

  const reopened = new sqlite!.DatabaseSync(path)
  t.after(() => reopened.close())
  const { Database: Second } = loadStore(adapter(reopened))
  const second = new Second("probe")
  assert.equal(second.migrate(migrations), 2, "reopen should keep schema version")
  assert.equal(applied, 2, "applied migrations must not run twice")
  assert.deepEqual(second.one("SELECT name FROM probe_items WHERE id = ?", [1]), { name: injected })
})

test(
  "Store rejects invalid schemas, newer databases, bad numbers and nested transactions",
  { skip: !sqlite },
  (t) => {
    const dir = mkdtempSync(join(tmpdir(), "weld store "))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const raw = new sqlite!.DatabaseSync(join(dir, "store.sqlite"))
    t.after(() => raw.close())
    const { Database } = loadStore(adapter(raw))
    assert.throws(() => new Database("Bad"), /invalid schema name/)
    assert.throws(() => new Database("a-b"), /invalid schema name/)
    assert.throws(() => new Database("a".repeat(42)), /invalid schema name/)
    assert.throws(
      () => new Database("order").migrate([{ version: 2, up() {} }]),
      /numbered 1\.\.N; expected 1 but found 2/,
    )
    const database = new Database("limits")
    database.migrate([
      {
        version: 1,
        up: (value) => {
          value.exec("CREATE TABLE limit_items (id INTEGER PRIMARY KEY)")
        },
      },
    ])
    assert.throws(() => database.migrate([]), /newer than supported/)
    assert.throws(() => database.exec("SELECT ?", [NaN]), /invalid SQL parameter/)
    assert.throws(() => database.exec("SELECT ?", [Infinity]), /invalid SQL parameter/)
    assert.throws(
      () =>
        database.transaction(() => {
          database.transaction(() => {})
        }),
      /nested transactions are not supported/,
    )
    database.exec("INSERT INTO limit_items (id) VALUES (?)", [1])
    database.transaction((value) => {
      value.exec("INSERT INTO limit_items (id) VALUES (?)", [2])
    })
    assert.equal(database.one<{ n: number }>("SELECT count(*) AS n FROM limit_items")!.n, 2)
  },
)

test(
  "Store rolls back thrown callbacks and failed statements, then accepts another transaction",
  { skip: !sqlite },
  (t) => {
    const dir = mkdtempSync(join(tmpdir(), "weld store "))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const raw = new sqlite!.DatabaseSync(join(dir, "store.sqlite"))
    t.after(() => raw.close())
    const { Database } = loadStore(adapter(raw))
    const database = new Database("rollback")
    database.migrate([
      {
        version: 1,
        up: (value) => {
          value.exec("CREATE TABLE rollback_items (id INTEGER PRIMARY KEY, note TEXT NOT NULL)")
        },
      },
    ])
    assert.throws(
      () =>
        database.transaction((value) => {
          value.exec("INSERT INTO rollback_items (id, note) VALUES (?, ?)", [1, "discard"])
          throw Error("stop")
        }),
      /stop/,
    )
    assert.equal(database.all("SELECT id FROM rollback_items").length, 0)

    database.exec("INSERT INTO rollback_items (id, note) VALUES (?, ?)", [1, "keep"])
    assert.throws(
      () =>
        database.transaction((value) => {
          value.exec("INSERT INTO rollback_items (id, note) VALUES (?, ?)", [2, "valid"])
          value.exec("INSERT INTO rollback_items (id, note) VALUES (?, ?)", [1, "duplicate"])
        }),
      /UNIQUE constraint failed/,
    )
    assert.deepEqual(database.all("SELECT id FROM rollback_items ORDER BY id"), [{ id: 1 }])

    // A failed statement must not leave the wrapper stuck inside a transaction.
    database.transaction((value) => {
      value.exec("INSERT INTO rollback_items (id, note) VALUES (?, ?)", [3, "after"])
    })
    assert.deepEqual(database.all("SELECT id FROM rollback_items ORDER BY id"), [{ id: 1 }, { id: 3 }])
  },
)

test("inventory schema rejects out-of-range slots and items in real SQLite", { skip: !sqlite }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld store "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const raw = new sqlite!.DatabaseSync(join(dir, "inventory.sqlite"))
  t.after(() => raw.close())
  const { Database } = loadStore(adapter(raw))
  const database = new Database("inventory")
  database.migrate([
    {
      version: 1,
      up: (value) => {
        for (const statement of inventoryTableStatements(100, 6)) value.exec(statement)
      },
    },
  ])
  database.exec("INSERT INTO weld_inventory_meta (owner, version) VALUES (?, ?)", ["76561198000000001", 0])
  database.exec("INSERT INTO weld_inventory_items (owner, slot, item) VALUES (?, ?, ?)", [
    "76561198000000001",
    6,
    2,
  ])
  database.exec("INSERT OR REPLACE INTO weld_inventory_items (owner, slot, item) VALUES (?, ?, ?)", [
    "76561198000000001",
    6,
    5,
  ])
  assert.deepEqual(
    database.all("SELECT slot, item FROM weld_inventory_items WHERE owner = ? ORDER BY slot", [
      "76561198000000001",
    ]),
    [{ slot: 6, item: 5 }],
  )
  assert.throws(
    () =>
      database.exec("INSERT INTO weld_inventory_items (owner, slot, item) VALUES (?, ?, ?)", [
        "76561198000000001",
        100,
        1,
      ]),
    /CHECK constraint failed/,
  )
  assert.throws(
    () =>
      database.exec("INSERT INTO weld_inventory_items (owner, slot, item) VALUES (?, ?, ?)", [
        "76561198000000001",
        7,
        7,
      ]),
    /CHECK constraint failed/,
  )
  database.exec("DELETE FROM weld_inventory_items WHERE owner = ? AND slot = ?", ["76561198000000001", 6])
  assert.equal(
    database.all("SELECT slot FROM weld_inventory_items WHERE owner = ?", ["76561198000000001"]).length,
    0,
  )
})

test("Store detects a failed COMMIT, rolls back and stays usable", { skip: !sqlite }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld store "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const raw = new sqlite!.DatabaseSync(join(dir, "store.sqlite"))
  t.after(() => raw.close())
  const base = adapter(raw)
  let failCommit = false
  const sql = {
    ...base,
    Query(query: string) {
      if (query === "COMMIT" && failCommit) return false
      return base.Query(query)
    },
  }
  const { Database } = loadStore(sql)
  const database = new Database("commit")
  database.migrate([
    {
      version: 1,
      up: (value) => {
        value.exec("CREATE TABLE commit_items (id INTEGER PRIMARY KEY)")
      },
    },
  ])
  failCommit = true
  assert.throws(
    () =>
      database.transaction((value) => {
        value.exec("INSERT INTO commit_items (id) VALUES (?)", [1])
      }),
    /SQLite COMMIT failed/,
  )
  assert.equal(database.all("SELECT id FROM commit_items").length, 0)
  failCommit = false
  database.transaction((value) => {
    value.exec("INSERT INTO commit_items (id) VALUES (?)", [2])
  })
  assert.deepEqual(database.all("SELECT id FROM commit_items ORDER BY id"), [{ id: 2 }])
})

test("failed rollback reports both errors and stops this store bundle", () => {
  for (const throws of [false, true]) {
    const { Database } = loadStore({
      Query(query: string) {
        if (query !== "ROLLBACK") return undefined
        if (throws) throw Error("rollback unavailable")
        return false
      },
      LastError: () => "rollback unavailable",
      QueryTyped: () => [],
    })
    const db = new Database("first")
    const other = new Database("second")
    assert.throws(
      () =>
        db.transaction(() => {
          throw Error("write failed")
        }),
      /write failed.*ROLLBACK.*rollback unavailable/,
    )
    assert.throws(() => other.exec("SELECT 1"), /disabled/)
    assert.throws(() => db.transaction(() => 1), /disabled/)
  }
})

test(
  "inventory upgrades populated v1, charges once and rolls back a failed grant",
  { skip: !sqlite },
  (t) => {
    const raw = new sqlite!.DatabaseSync(":memory:")
    t.after(() => raw.close())
    const { Database } = loadStore(adapter(raw))
    const db = new Database("inventory")
    const v1 = {
      version: 1,
      up(value: StoreDatabase) {
        for (const statement of inventoryTableStatements(100, 6)) value.exec(statement)
      },
    }
    db.migrate([v1])
    db.exec("INSERT INTO weld_inventory_meta (owner, version) VALUES ('alice', 7)")
    db.exec("INSERT INTO weld_inventory_items VALUES ('alice', 0, 3)")
    db.migrate([v1, { version: 2, up: (value) => value.exec(addWallet) }])
    const meta = () => db.one("SELECT version, wallet FROM weld_inventory_meta WHERE owner = 'alice'")
    assert.deepEqual(meta(), { version: 7, wallet: 500 })
    const charge = (slot: number) =>
      db.transaction((value) => {
        value.exec(updateMeta, [8, 400, "alice", 7])
        assert.equal(value.one("SELECT changes() AS n")?.n, 1, "stale revision")
        value.exec("INSERT INTO weld_inventory_items VALUES ('alice', ?, 1)", [slot])
      })
    assert.throws(() => charge(0), /UNIQUE/)
    assert.deepEqual(meta(), { version: 7, wallet: 500 })
    charge(1)
    assert.throws(() => charge(2), /stale revision/)
    assert.deepEqual(meta(), { version: 8, wallet: 400 })
    assert.throws(() => db.exec("UPDATE weld_inventory_meta SET wallet = -1"), /CHECK/)
  },
)

test("employment migration preserves v2 wallet and rejects stale payroll", { skip: !sqlite }, (t) => {
  const raw = new sqlite!.DatabaseSync(":memory:")
  t.after(() => raw.close())
  const { Database } = loadStore(adapter(raw))
  const db = new Database("inventory")
  const v1 = {
    version: 1,
    up(value: StoreDatabase) {
      for (const statement of inventoryTableStatements(100, 6)) value.exec(statement)
    },
  }
  const v2 = { version: 2, up: (value: StoreDatabase) => value.exec(addWallet) }
  db.migrate([v1, v2])
  db.exec("INSERT INTO weld_inventory_meta (owner, version, wallet) VALUES ('alice', 9, 310)")
  db.migrate([v1, v2, { version: 3, up: (value) => value.exec(addJob) }])
  const meta = () => db.one("SELECT version, wallet, job FROM weld_inventory_meta WHERE owner = 'alice'")
  assert.deepEqual(meta(), { version: 9, wallet: 310, job: 0 })
  db.exec(updateEmployment, [10, 310, 2, "alice", 9])
  db.exec(updateEmployment, [11, 400, 2, "alice", 10])
  db.exec(updateEmployment, [12, 490, 2, "alice", 10])
  assert.equal(db.one("SELECT changes() AS n")?.n, 0)
  assert.deepEqual(meta(), { version: 11, wallet: 400, job: 2 })
  db.migrate([
    v1,
    v2,
    { version: 3, up: (value) => value.exec(addJob) },
    {
      version: 4,
      up: (value) => {
        for (const sql of widenJobId) value.exec(sql)
      },
    },
  ])
  assert.deepEqual(meta(), { version: 11, wallet: 400, job: 2 })
  db.exec("UPDATE weld_inventory_meta SET job = 255")
  assert.equal(meta()?.job, 255)
  assert.throws(() => db.exec("UPDATE weld_inventory_meta SET job = 256"), /CHECK/)
  assert.throws(() => db.exec("UPDATE weld_inventory_meta SET job = -1"), /CHECK/)
})
