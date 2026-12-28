import { nativeDriver, type Connection, type Prepared, type Row } from "./native.server"

export interface ConnectionOptions {
  host: string
  user: string
  password: string
  database: string
  port?: number
}

// An actual nil would truncate a Lua array, losing later parameters.
export const SQL_NULL = { kind: "null" } as const
export type Value = string | number | boolean | typeof SQL_NULL
export interface Statement {
  sql: string
  params: readonly Value[]
}
export type Failure =
  | "config"
  | "module"
  | "connect"
  | "invalid"
  | "full"
  | "closed"
  | "expired"
  | "aborted"
  | "query"
  | "unknown"
export type Result<T extends object = Row> =
  | { ok: true; id: number; rows: T[]; affected: number }
  | { ok: false; id: number; code: Failure }
type Callback<T extends object> = (this: void, result: Result<T>) => void
interface Task {
  id: number
  statements: Statement[]
  batch: boolean
  done: Callback<Row>
  deadline: number
  sent: boolean
  attempts: number
}

const live = new Set<MySQL>()
let sequence = 0
let stopping = false
__weldCleanup(() => {
  stopping = true
  for (const client of live) client.close()
  live.clear()
})

function notify(task: Task, result: Result) {
  try {
    task.done(result)
  } catch (error) {
    ErrorNoHalt("[weld-mysqloo] callback failed for request " + task.id + "\n")
  }
}

function valid(config: ConnectionOptions) {
  return (
    typeof config.host === "string" &&
    config.host.length > 0 &&
    typeof config.user === "string" &&
    config.user.length > 0 &&
    typeof config.database === "string" &&
    config.database.length > 0 &&
    typeof config.password === "string" &&
    (config.port === undefined || (Number.isInteger(config.port) && config.port > 0 && config.port <= 65535))
  )
}

function prepare(db: Connection, statement: Statement): Prepared {
  const query = db.prepare(statement.sql)
  let i = 1
  for (const value of statement.params) {
    if (typeof value === "string") query.setString(i, value)
    else if (typeof value === "boolean") query.setBoolean(i, value)
    else if (typeof value === "number") query.setNumber(i, value)
    else query.setNull(i)
    i++
  }
  return query
}

/** One lazy connection. FIFO, at most 64 outstanding tasks, 15s end-to-end.
 * @server
 */
export class MySQL {
  private db?: Connection
  private active?: Task
  private queue: Task[] = []
  private closed = false
  private serial = 0
  private timerId = ""
  private options: ConnectionOptions

  constructor(options: ConnectionOptions) {
    this.options = { ...options }
  }

  query<T extends object = Row>(sql: string, params: readonly Value[], done: Callback<T>) {
    return this.submit([{ sql, params }], false, done as unknown as Callback<Row>)
  }

  /** Only the transaction callback runs. Its rows and affected count are empty/zero. */
  transaction(statements: readonly Statement[], done: Callback<Row>) {
    return this.submit(statements, true, done)
  }

  /** A unique receipt is inserted before the writes, in the same InnoDB transaction.
   * Install receipts.sql first. Use a stable, server-issued key for the same operation.
   * DDL, implicit commits and nontransactional tables break this contract. */
  transactionOnce(key: string, statements: readonly Statement[], done: Callback<Row>) {
    if (key.length === 0 || string.len(key) > 128 || statements.length === 0 || statements.length > 31)
      return this.submit([], true, done)
    const guard = { sql: "INSERT INTO weld_mysqloo_receipts (operation_id) VALUES (?)", params: [key] }
    return this.submit([guard, ...statements], true, done)
  }

  /** Read on the writer after an uncertain result. An absent row can still be in flight. */
  receipt(key: string, done: Callback<{ found: number }>) {
    return this.query("SELECT 1 AS found FROM weld_mysqloo_receipts WHERE operation_id = ?", [key], done)
  }

  private submit(statements: readonly Statement[], batch: boolean, done: Callback<Row>) {
    const id = ++this.serial
    const task: Task = { id, batch, done, statements: [], deadline: SysTime() + 15, sent: false, attempts: 0 }
    const reject = (code: Failure) => {
      notify(task, { ok: false, id, code })
      return id
    }
    if (this.closed || stopping) return reject("closed")
    if (!valid(this.options)) return reject("config")
    if (this.queue.length + (this.active ? 1 : 0) >= 64) return reject("full")
    if (statements.length === 0 || statements.length > 32) return reject("invalid")
    for (const statement of statements) {
      if (statement.sql.length === 0 || statement.params.length > 128) return reject("invalid")
      const params: Value[] = []
      for (const value of statement.params) {
        if (typeof value === "number") {
          if (!Number.isFinite(value)) return reject("invalid")
        } else if (typeof value !== "string" && typeof value !== "boolean" && value !== SQL_NULL) {
          return reject("invalid")
        }
        params.push(value)
      }
      task.statements.push({ sql: statement.sql, params })
    }
    live.add(this)
    this.queue.push(task)
    this.pump()
    return id
  }

  private pump() {
    if (this.closed || this.active || this.queue.length === 0) return
    const task = this.queue.shift()!
    this.active = task
    sequence++
    this.timerId = __weldId + ".mysql." + sequence
    const remaining = task.deadline - SysTime()
    if (remaining <= 0) {
      this.finish(task, "expired")
      return
    }
    timer.Create(this.timerId, remaining, 1, () => {
      if (this.active === task) this.stop(task.sent ? "unknown" : "expired")
    })
    if (this.db) this.execute(task, this.db)
    else this.connect(task)
  }

  private connect(task: Task) {
    const driver = nativeDriver()
    if (!driver || String(driver.VERSION) !== "9" || typeof driver.connect !== "function") {
      this.stop("module")
      return
    }
    const cfg = this.options
    task.attempts++
    try {
      const db = driver.connect(cfg.host, cfg.user, cfg.password, cfg.database, cfg.port ?? 3306)
      this.db = db
      db.setAutoReconnect(false)
      db.setMultiStatements(false)
      db.onConnectionFailed = () => {
        if (this.active !== task || this.db !== db) return
        this.db = undefined
        if (task.attempts >= 2) {
          this.stop("connect")
          return
        }
        timer.Create(this.timerId + ".retry", 1, 1, () => {
          if (this.active === task && !this.db) this.connect(task)
        })
      }
      db.onConnected = () => {
        if (this.active !== task || this.db !== db || task.sent) return
        try {
          if (!db.setCharacterSet("utf8mb4")) {
            this.stop("connect")
            return
          }
        } catch (error) {
          this.stop("connect")
          return
        }
        // The native database retains its callbacks. Release the first task's closure.
        db.onConnected = () => {}
        db.onConnectionFailed = () => {}
        this.execute(task, db)
      }
      db.connect()
    } catch (error) {
      this.stop("connect")
    }
  }

  private execute(task: Task, db: Connection) {
    if (SysTime() >= task.deadline) {
      this.finish(task, "expired")
      return
    }
    try {
      const aborted = () => this.finish(task, "aborted")
      const failed = () => this.finish(task, "query")
      if (task.batch) {
        const tx = db.createTransaction()
        for (const statement of task.statements) tx.addQuery(prepare(db, statement))
        tx.onSuccess = () => this.finish(task)
        tx.onError = failed
        tx.onAborted = aborted
        task.sent = true
        tx.start()
      } else {
        const query = prepare(db, task.statements[0])
        query.onSuccess = (q, rows) => {
          if (this.active === task) this.finish(task, undefined, rows, q.affectedRows())
        }
        query.onError = failed
        query.onAborted = aborted
        task.sent = true
        query.start()
      }
    } catch (error) {
      if (task.sent) this.stop("unknown")
      else this.finish(task, "invalid")
    }
  }

  private finish(task: Task, code?: Failure, rows: Row[] = [], affected = 0) {
    if (this.active !== task) return
    timer.Remove(this.timerId)
    this.active = undefined
    if (code) notify(task, { ok: false, id: task.id, code })
    else notify(task, { ok: true, id: task.id, rows, affected })
    this.pump()
  }

  close() {
    this.stop(this.active?.sent ? "unknown" : "closed")
  }

  private stop(code: Failure) {
    if (this.closed) return
    this.closed = true
    live.delete(this)
    if (this.timerId !== "") {
      timer.Remove(this.timerId)
      timer.Remove(this.timerId + ".retry")
    }
    const db = this.db
    const active = this.active
    this.active = undefined
    this.db = undefined
    if (db) {
      try {
        db.disconnect(false)
      } catch (error) {
        ErrorNoHalt("[weld-mysqloo] disconnect failed\n")
      }
    }
    if (active) notify(active, { ok: false, id: active.id, code })
    for (const task of this.queue) notify(task, { ok: false, id: task.id, code: "closed" })
    this.queue = []
  }
}
