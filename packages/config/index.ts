// Optional server-only operator configuration. No implicit writes, no secrets
// replication, no loadstring or dynamic code execution.
export interface ConfigField<T> {
  readonly fallback: T
  readonly check: (this: void, value: unknown) => value is T
}
type Schema = Record<string, ConfigField<unknown>>
export type ConfigValue<S extends Schema> = { [K in keyof S]: S[K] extends ConfigField<infer T> ? T : never }
function finite(value: unknown): value is number {
  return typeof value === "number" && value === value && value !== Infinity && value !== -Infinity
}
function field<T>(fallback: T, check: (this: void, value: unknown) => value is T): ConfigField<T> {
  if (!check(fallback)) throw Error("Weld Config: invalid fallback")
  return { fallback, check }
}

/** @server */
export namespace Config {
  /** Byte lengths in GLua. @server */
  export function string(fallback: string, max = 256, min = 0): ConfigField<string> {
    if (
      !finite(min) ||
      !finite(max) ||
      min < 0 ||
      max < min ||
      max > 16384 ||
      min !== Math.floor(min) ||
      max !== Math.floor(max)
    )
      throw Error("Weld Config: invalid string bounds")
    return field(
      fallback,
      (value): value is string => typeof value === "string" && value.length >= min && value.length <= max,
    )
  }
  /** @server */
  export function number(fallback: number, min: number, max: number, whole = false): ConfigField<number> {
    if (!finite(min) || !finite(max) || min > max) throw Error("Weld Config: invalid number bounds")
    return field(
      fallback,
      (value): value is number =>
        finite(value) && value >= min && value <= max && (!whole || value === Math.floor(value)),
    )
  }
  /** @server */
  export function bool(fallback: boolean): ConfigField<boolean> {
    return field(fallback, (value): value is boolean => typeof value === "boolean")
  }
  /** @server */
  export function choice<T extends string>(fallback: T, choices: readonly T[]): ConfigField<T> {
    if (choices.length === 0 || choices.length > 128) throw Error("Weld Config: expected 1..128 choices")
    const allowed = [...choices]
    return field(fallback, (value): value is T => typeof value === "string" && allowed.includes(value as T))
  }
  /** Missing keys use declared defaults; unknown or invalid keys fail closed. @server */
  export function parse<S extends Schema>(schema: S, input?: unknown): ConfigValue<S> {
    if (input !== undefined && (typeof input !== "object" || input === null))
      throw Error("Weld Config: expected an object")
    const source = (input ?? {}) as Record<string, unknown>
    const result: Record<string, unknown> = {}
    for (const key of Object.keys(source))
      if (schema[key] === undefined) throw Error("Weld Config: unknown field " + key)
    for (const key of Object.keys(schema)) {
      const spec = schema[key]
      const value = source[key] === undefined ? spec.fallback : source[key]
      if (!spec.check(value)) throw Error("Weld Config: invalid field " + key)
      result[key] = value
    }
    return result as ConfigValue<S>
  }
  /** Read an operator-owned DATA JSON file. Missing file uses defaults;
   * invalid existing content fails. This never writes or replicates it. @server */
  export function read<S extends Schema>(path: string, schema: S): ConfigValue<S> {
    if (path.length > 128 || path.startsWith("/") || path.includes("//") || !globalStringMatch(path))
      throw Error("Weld Config: expected a relative lower-case DATA .json path")
    const raw = file.Read(path, "DATA")
    if (raw === undefined) {
      if (file.Exists(path, "DATA")) throw Error("Weld Config: cannot read " + path)
      return parse(schema)
    }
    if (raw.length > 65536) throw Error("Weld Config: file exceeds 64 KiB")
    const data = util.JSONToTable<unknown>(raw)
    if (data === undefined) throw Error("Weld Config: invalid JSON in " + path)
    return parse(schema, data)
  }
}
// Avoid Config.string shadowing Lua's string library inside the namespace.
function globalStringMatch(path: string) {
  return string.match(path, "^[a-z0-9_/-]+%.json$") !== undefined
}
