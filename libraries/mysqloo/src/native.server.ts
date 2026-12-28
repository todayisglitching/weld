// The server operator loads the binary outside Weld. These signatures describe
// the MySQLOO 9.7.6 subset used here. Dot callbacks receive explicit arguments.
interface Operation {
  start(): void
  onError: (this: void, operation: unknown, reason: string) => void
  onAborted: (this: void) => void
}

export type Row = Record<string, string | number | undefined>

export interface Prepared extends Operation {
  setNumber(index: number, value: number): void
  setString(index: number, value: string): void
  setBoolean(index: number, value: boolean): void
  setNull(index: number): void
  affectedRows(): number
  onSuccess: (this: void, query: Prepared, rows?: Row[]) => void
}

interface Transaction extends Operation {
  addQuery(query: Prepared): void
  onSuccess: (this: void) => void
}

export interface Connection {
  setAutoReconnect(enabled: boolean): void
  setMultiStatements(enabled: boolean): void
  setCharacterSet(name: string): boolean
  connect(): void
  disconnect(wait: boolean): void
  prepare(sql: string): Prepared
  createTransaction(): Transaction
  onConnected: (this: void, connection: Connection) => void
  onConnectionFailed: (this: void, connection: Connection, reason: string) => void
}

interface Driver {
  VERSION: string
  connect(
    this: void,
    host: string,
    user: string,
    password: string,
    database: string,
    port: number,
  ): Connection
}

declare const mysqloo: Driver | undefined

export function nativeDriver() {
  return mysqloo
}
