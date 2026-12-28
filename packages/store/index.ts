// Typed access to Garry's Mod's local SQLite database. The engine API is
// synchronous and Lua is single-threaded, so migrations and transactions are
// synchronous too. Parameter binding uses sql.QueryTyped (GMod 2025.05.29+),
// which avoids building SQL from user-controlled strings.

/** Values accepted by sql.QueryTyped. SQL NULL is written literally in SQL. */
export type SqlValue = string | number | boolean

/** One row returned by sql.QueryTyped. SQLite NULL columns are absent. */
export type SqlRow = { [column: string]: SqlValue }

/** A forward-only schema step. Versions must start at 1 and be consecutive. */
export interface Migration {
  version: number
  /** Runs inside a transaction. Use an arrow so `this` is not captured. */
  up: (this: void, database: Database) => void
}

const SCHEMA_TABLE = "weld_store_schema"
// All Database instances bundled into this addon share the engine connection.
let active = false
let disabled = false
function ensureUsable() {
  if (disabled) fail("store disabled after failed ROLLBACK; check the SQLite connection before restarting")
}

function validName(name: string) {
  const bytes = string.len(name)
  if (bytes < 1 || bytes > 41) return false
  const [first] = string.byte(name, 1)
  if (first < 97 || first > 122) return false
  for (let i = 2; i <= bytes; i++) {
    const [code] = string.byte(name, i)
    if ((code >= 97 && code <= 122) || (code >= 48 && code <= 57) || code === 95) continue
    return false
  }
  return true
}

function finiteNumber(value: number) {
  return value === value && value !== Infinity && value !== -Infinity
}

function fail(message: string): never {
  throw Error("Weld Store: " + message)
}

/**
 * A named schema in GMod's SQLite database. All addons share one SQLite file;
 * `name` separates their schema versions in `weld_store_schema`, not their
 * tables. Use unique table names or prefixes.
 *
 * Requires `sql.QueryTyped` (GMod 2025.05.29 or newer). The connection is owned
 * by the engine; there is no close, pool, retry or asynchronous queue.
 * @server
 */
export class Database {
  /** Create on the server before `migrate`. Construction performs no queries. */
  constructor(readonly name: string) {
    if (!validName(name)) fail("invalid schema name " + name)
  }

  private query<T extends object>(query: string, params: readonly SqlValue[]): T[] {
    ensureUsable()
    if (typeof sql.QueryTyped !== "function")
      fail("sql.QueryTyped is unavailable; update Garry's Mod to 2025.05.29 or newer")
    for (const value of params) {
      if (typeof value === "string" || typeof value === "boolean") continue
      if (typeof value !== "number" || !finiteNumber(value)) fail("invalid SQL parameter " + String(value))
    }
    const rows = sql.QueryTyped(query, ...params)
    if (rows === false) {
      const detail = sql.LastError()
      fail("SQLite query failed" + (detail !== "" ? ": " + detail : "") + " [" + query + "]")
    }
    return rows as T[]
  }

  /** Execute one statement without reading rows. Throws when SQLite rejects it. */
  exec(query: string, params: readonly SqlValue[] = []): void {
    this.query(query, params)
  }

  private control(statement: string) {
    if (sql.Query(statement) === false)
      fail("SQLite " + statement + " failed" + (sql.LastError() !== "" ? ": " + sql.LastError() : ""))
  }

  /** Return every result row. Use an interface for typed columns. */
  all<T extends object = SqlRow>(query: string, params: readonly SqlValue[] = []): T[] {
    return this.query<T>(query, params)
  }

  /** Return the first result row, or undefined when the result is empty. */
  one<T extends object = SqlRow>(query: string, params: readonly SqlValue[] = []): T | undefined {
    return this.query<T>(query, params)[0]
  }

  /**
   * Run a synchronous callback atomically. Commits on return, rolls back on a
   * thrown value and rethrows that value. Nested transactions are rejected.
   * The callback must not yield, wait for a timer or call external async APIs.
   */
  transaction<T>(callback: (this: void, database: Database) => T): T {
    ensureUsable()
    if (active) fail("nested transactions are not supported")
    active = true
    let begun = false
    let result: T
    try {
      this.control("BEGIN")
      begun = true
      result = callback(this)
      this.control("COMMIT")
    } catch (error) {
      if (begun) {
        try {
          this.control("ROLLBACK")
        } catch (rollbackError) {
          disabled = true
          active = false
          fail(String(error) + " / ROLLBACK error: " + String(rollbackError))
        }
      }
      active = false
      throw error
    }
    active = false
    return result
  }

  private currentVersion(): number {
    const row = this.one<{ version: number }>("SELECT version FROM " + SCHEMA_TABLE + " WHERE name = ?", [
      this.name,
    ])
    if (row === undefined) fail("schema record missing for " + this.name)
    const version = row.version
    if (typeof version !== "number" || version < 0 || version !== Math.floor(version))
      fail("invalid stored schema version for " + this.name)
    return version
  }

  /**
   * Apply missing migrations in order and return the resulting version.
   * Versions must be 1..N without gaps. A database newer than this build is
   * rejected instead of being modified. Each migration commits separately.
   */
  migrate(migrations: readonly Migration[]): number {
    for (let i = 0; i < migrations.length; i++) {
      const migration = migrations[i]
      if (migration.version !== i + 1)
        fail("migrations must be numbered 1..N; expected " + (i + 1) + " but found " + migration.version)
      if (typeof migration.up !== "function") fail("migration " + migration.version + " has no up function")
    }
    this.exec(
      "CREATE TABLE IF NOT EXISTS " +
        SCHEMA_TABLE +
        " (name TEXT PRIMARY KEY NOT NULL, version INTEGER NOT NULL)",
    )
    this.exec("INSERT OR IGNORE INTO " + SCHEMA_TABLE + " (name, version) VALUES (?, 0)", [this.name])
    const current = this.currentVersion()
    const latest = migrations.length
    if (current > latest)
      fail("database schema " + current + " is newer than supported version " + latest + " for " + this.name)
    for (const migration of migrations) {
      if (migration.version <= current) continue
      this.transaction((database) => {
        migration.up(database)
        database.exec("UPDATE " + SCHEMA_TABLE + " SET version = ? WHERE name = ?", [
          migration.version,
          this.name,
        ])
      })
    }
    return latest
  }
}
