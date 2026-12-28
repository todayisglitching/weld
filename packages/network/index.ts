import type { Angle, Player, Vector } from "../core/index"

declare const _G: { __weldRpcSerial?: Record<string, number> }

// A field descriptor carries its payload type only in a phantom property. It is
// erased at runtime; the public functions below attach it with a cast.
type Base<T> = { readonly __payload: T }
type UInt = Base<number> & { kind: "uint"; bits: number; max: number }
type Bytes = Base<string> & { kind: "string"; max: number }
type Float = Base<number> & { kind: "float"; bits: number }
type Bool = Base<boolean> & { kind: "bool"; bits: number }
type VectorField = Base<Vector> & { kind: "vector"; bits: number }
type AngleField = Base<Angle> & { kind: "angle"; bits: number }
type Scalar = UInt | Bytes | Float | Bool | VectorField | AngleField
type FieldPayload<F> = F extends Base<infer T> ? T : never
// Runtime recursive descriptors are separate from the inferred payload to
// keep TypeScript recursion finite at API boundaries.
export interface ArrayDescriptor extends Base<unknown> {
  kind: "array"
  element: Field
  max: number
  lengthBits: number
  maxBits: number
  depth: number
}
export interface RecordDescriptor extends Base<unknown> {
  kind: "record"
  entries: readonly { key: string; field: Field }[]
  maxBits: number
  depth: number
}
export type ArrayField<F extends Field> = Omit<ArrayDescriptor, "__payload"> & Base<FieldPayload<F>[]>
export type RecordField<S extends Schema> = Omit<RecordDescriptor, "__payload"> & Base<Payload<S>>
type Field = Scalar | ArrayDescriptor | RecordDescriptor
type Schema = Record<string, Field>
export type Payload<S extends Schema> = {
  [K in keyof S]: FieldPayload<S[K]>
}
type Options = { direction?: "toServer" | "toClient"; perSecond?: number; version?: number }
export type RpcResult<T> = { ok: true; value: T } | { ok: false; reason: "timeout" | "cancelled" | "busy" }
/** Returns false when already answered, expired, unloaded or disconnected. */
export type RpcReply<T> = (this: void, value: T) => boolean
type RpcOptions = { version?: number; timeout?: number; maxPending?: number; perSecond?: number }
type CompiledField = {
  key: string
  kind: Field["kind"]
  bits: number
  max: number
  invalid: string
  field: Field
}
type ReadState = { bits: number }

const FLOAT_BITS = 32
const FLOAT32_MAX = 3.4028234663852886e38
const BOOL_BITS = 1
// Source WriteBitVec3Coord / WriteBitAngles: three presence flags, then
// at most two flags, sign, 14 integer and 5 fractional bits per component.
// This is a schema budget, never a fixed read width.
const SPATIAL_MAX_BITS = 3 + 3 * (2 + 1 + 14 + 5)

function integer(n: number, max: number): boolean {
  return typeof n === "number" && n >= 0 && n <= max && n === Math.floor(n)
}

function finite(value: unknown): value is number {
  return typeof value === "number" && value === value && value !== Infinity && value !== -Infinity
}

function float32(value: unknown): value is number {
  return finite(value) && value >= -FLOAT32_MAX && value <= FLOAT32_MAX
}

function whole(value: unknown, max: number): value is number {
  return finite(value) && value >= 0 && value <= max && value === Math.floor(value)
}

// Vector and Angle are engine userdata in Garry's Mod, not Lua tables. Use
// the engine's own type predicates; TSTL's typeof check would compare against
// "table" and reject real engine values.
function vector(value: unknown): boolean {
  return isvector(value) && finite(value.x) && finite(value.y) && finite(value.z)
}

function angle(value: unknown): boolean {
  return isangle(value) && finite(value.p) && finite(value.y) && finite(value.r)
}

function fieldBits(field: Field): number {
  switch (field.kind) {
    case "uint":
      return field.bits
    case "string":
      return 16 + 8 * field.max
    case "float":
      return FLOAT_BITS
    case "bool":
      return BOOL_BITS
    case "vector":
    case "angle":
      return SPATIAL_MAX_BITS
    case "array":
    case "record":
      return field.maxBits
  }
}

const maxDepth = 4
function depth(field: Field): number {
  return field.kind === "record" || field.kind === "array" ? field.depth : 0
}

function copyField(field: Field): Field {
  if (field.kind === "array") return { ...field, element: copyField(field.element) }
  if (field.kind === "record")
    return {
      ...field,
      entries: field.entries.map((entry) => ({ key: entry.key, field: copyField(entry.field) })),
    }
  return { ...field }
}

// Validate an entire payload before net.Start so a bad value cannot leave a
// half-written outgoing buffer.
function validateField(field: Field, value: unknown, invalid: string) {
  switch (field.kind) {
    case "uint":
      if (!whole(value, field.max)) throw invalid
      return
    case "string":
      if (typeof value !== "string" || value.length > field.max) throw invalid
      return
    case "float":
      if (!float32(value)) throw invalid
      return
    case "bool":
      if (typeof value !== "boolean") throw invalid
      return
    case "vector":
      if (!vector(value)) throw invalid
      return
    case "angle":
      if (!angle(value)) throw invalid
      return
    case "record": {
      if (typeof value !== "object" || value === null) throw invalid
      const record = value as Record<string, unknown>
      for (const entry of field.entries)
        validateField(entry.field, record[entry.key], invalid + "." + entry.key)
      return
    }
    case "array": {
      if (typeof value !== "object" || value === null) throw invalid
      // unknown[] is required so TSTL emits the array length operator (#list).
      const list = value as unknown[]
      const length = list.length
      if (!whole(length, field.max)) throw invalid
      for (let i = 0; i < length; i++) validateField(field.element, list[i], invalid)
      return
    }
  }
}

function writeField(field: Field, value: unknown) {
  switch (field.kind) {
    case "uint":
      net.WriteUInt(value as number, field.bits)
      return
    case "string": {
      const text = value as string
      net.WriteUInt(text.length, 16)
      if (text.length > 0) net.WriteData(text, text.length)
      return
    }
    case "float":
      net.WriteFloat(value as number)
      return
    case "bool":
      net.WriteBool(value as boolean)
      return
    case "vector":
      net.WriteVector(value as Vector)
      return
    case "angle":
      net.WriteAngle(value as Angle)
      return
    case "record": {
      const record = value as Record<string, unknown>
      for (const entry of field.entries) writeField(entry.field, record[entry.key])
      return
    }
    case "array": {
      const list = value as unknown[]
      net.WriteUInt(list.length, field.lengthBits)
      for (let i = 0; i < list.length; i++) writeField(field.element, list[i])
      return
    }
  }
}

function take(state: ReadState, bits: number): boolean {
  if (state.bits < bits) return false
  state.bits -= bits
  return true
}

// Returns undefined for malformed data. Every supported payload type is a
// number, string, boolean, table, Vector or Angle, so undefined is unambiguous.
function readField(field: Field, state: ReadState): unknown {
  switch (field.kind) {
    case "uint": {
      if (!take(state, field.bits)) return
      const value = net.ReadUInt(field.bits)
      return whole(value, field.max) ? value : undefined
    }
    case "string": {
      if (!take(state, 16)) return
      const size = net.ReadUInt(16)
      if (!whole(size, field.max)) return
      if (!take(state, size * 8)) return
      const value = size === 0 ? "" : net.ReadData(size)
      if (value === undefined || value.length !== size) return
      return value
    }
    case "float": {
      if (!take(state, FLOAT_BITS)) return
      const value = net.ReadFloat()
      return float32(value) ? value : undefined
    }
    case "bool": {
      if (!take(state, BOOL_BITS)) return
      const value = net.ReadBool()
      return typeof value === "boolean" ? value : undefined
    }
    case "vector":
    case "angle": {
      if (state.bits < 3) return
      // The delta excludes any engine padding. Keep the receiver's payload
      // length authoritative for truncation and trailing-bit checks.
      const [, before] = net.BytesLeft()
      const value = field.kind === "vector" ? net.ReadVector() : net.ReadAngle()
      const [, after] = net.BytesLeft()
      const used = before - after
      if (used < 3 || used > SPATIAL_MAX_BITS || !take(state, used)) return
      return (field.kind === "vector" ? vector(value) : angle(value)) ? value : undefined
    }
    case "record": {
      const record: Record<string, unknown> = {}
      for (const entry of field.entries) {
        const value = readField(entry.field, state)
        if (value === undefined) return
        record[entry.key] = value
      }
      return record
    }
    case "array": {
      if (!take(state, field.lengthBits)) return
      const size = net.ReadUInt(field.lengthBits)
      if (!whole(size, field.max)) return
      const list: unknown[] = []
      for (let i = 0; i < size; i++) {
        const item = readField(field.element, state)
        if (item === undefined) return
        list.push(item)
      }
      return list
    }
  }
}

const limitBits = 4096 * 8
const channels: Record<string, boolean> = {}

export interface Traffic {
  sent: number
  received: number
  writtenBits: number
  readBits: number
}

let counters: Record<string, Traffic> | undefined
function measure(channel: string, outgoing: boolean, bits: number) {
  if (!counters) return
  const values = counters[channel] ?? { sent: 0, received: 0, writtenBits: 0, readBits: 0 }
  if (outgoing) {
    values.sent++
    values.writtenBits += bits
  } else {
    values.received++
    values.readBits += bits
  }
  counters[channel] = values
}

export namespace Network {
  /** Opt-in per-addon diagnostic counters. Incoming lengths include rejected packets.
   * Written lengths come from the engine before sending, not transport overhead. */
  export function monitor(enabled = true) {
    counters = enabled ? {} : undefined
  }

  export function traffic(): Record<string, Traffic> {
    const result: Record<string, Traffic> = {}
    if (counters) for (const name of Object.keys(counters)) result[name] = { ...counters[name] }
    return result
  }

  /** Create matching snapshot and delta channels in both realms. Never expose
   * a server read endpoint implicitly. refresh must request an authorized copy. */
  export function replica<S extends Schema, D extends Schema>(
    name: string,
    state: S,
    change: D,
    version = 1,
  ) {
    const revision = uint(32)
    const snapshot = message(
      name + ".snapshot",
      { revision, value: record(state) },
      { version, direction: "toClient" },
    )
    const delta = message(
      name + ".delta",
      { revision, value: record(change) },
      { version, direction: "toClient" },
    )
    type State = Payload<S>
    type Change = Payload<D>
    return {
      /** @server */
      publish(target: Player, revision: number, value: State) {
        snapshot.sendToClient(target, { revision, value })
      },
      /** @server */
      update(target: Player, revision: number, value: Change) {
        delta.sendToClient(target, { revision, value })
      },
      /** Use an immutable reducer. Returning undefined requests a fresh snapshot.
       * @client */
      subscribe(
        reduce: (this: void, before: State, patch: Change) => State | undefined,
        render: (this: void, current: State, revision: number) => void,
        refresh: (this: void) => void,
      ) {
        let current: State | undefined
        let last: number | undefined
        let waiting = false
        const distance = (next: number) => (last === undefined ? 1 : (next - last + 4294967296) % 4294967296)
        const accept = (value: State, revision: number) => {
          current = value
          last = revision
          waiting = false
          render(value, revision)
        }
        const resync = () => {
          waiting = true
          refresh()
        }
        snapshot.onClient((packet) => {
          const diff = distance(packet.revision)
          if (diff < 2147483648 && (diff > 0 || waiting)) accept(packet.value, packet.revision)
        })
        delta.onClient((packet) => {
          const diff = distance(packet.revision)
          if (waiting || diff === 0 || diff >= 2147483648) return
          if (current === undefined || diff !== 1) return resync()
          const value = reduce(current, packet.value)
          if (value === undefined) return resync()
          accept(value, packet.revision)
        })
        return resync
      },
    }
  }

  export function uint(bits: number): UInt {
    if (!integer(bits, 32) || bits === 0) throw "Expected 1..32 bits"
    return { kind: "uint", bits, max: 2 ** bits - 1 } as unknown as UInt
  }

  /** Byte bound, including any embedded NUL or UTF-8 bytes. */
  export function string(max: number): Bytes {
    if (!integer(max, 4094)) throw "Expected 0..4094 bytes"
    return { kind: "string", max } as unknown as Bytes
  }

  /**
   * IEEE-754 single precision float, 32 bits on the wire. Non-finite values
   * (NaN, Infinity) and values outside the finite float32 range are rejected
   * on send and receive.
   */
  export function float(): Float {
    return { kind: "float", bits: FLOAT_BITS } as unknown as Float
  }

  /** One bit on the wire. */
  export function bool(): Bool {
    return { kind: "bool", bits: BOOL_BITS } as unknown as Bool
  }

  /** Native compressed encoding. The schema reserves the worst-case width. */
  export function vector(): VectorField {
    return { kind: "vector", bits: SPATIAL_MAX_BITS } as unknown as VectorField
  }

  /** Native compressed encoding. The schema reserves the worst-case width. */
  export function angle(): AngleField {
    return { kind: "angle", bits: SPATIAL_MAX_BITS } as unknown as AngleField
  }

  /** Bounded fixed-layout record. Keys are sorted, not sent on the wire. */
  export function record<S extends Schema>(schema: S): RecordField<S> {
    const keys = Object.keys(schema).sort()
    if (keys.length === 0 || keys.length > 64) throw "Expected 1..64 record fields"
    let maxBits = 0,
      levels = 0
    const entries = keys.map((key) => {
      const field = copyField(schema[key])
      maxBits += fieldBits(field)
      levels = Math.max(levels, depth(field))
      return { key, field }
    })
    if (maxBits > limitBits || levels + 1 > maxDepth) throw "Record exceeds bit budget or nesting depth (4)"
    return { kind: "record", entries, maxBits, depth: levels + 1 } as unknown as RecordField<S>
  }

  /** Bounded array of scalars or records. No dynamic field names or variants.
   * Maximum length is 4096; every level is included in the message budget. */
  export function array<F extends Scalar | RecordDescriptor>(element: F, max: number): ArrayField<F> {
    if (!integer(max, 4096) || max === 0) throw "Expected 1..4096 array elements"
    if (!element || typeof element.kind !== "string") throw "Expected an array element type"
    if ((element as Field).kind === "array") throw "Arrays of arrays are not supported; use a record field"
    let lengthBits = 1
    while (2 ** lengthBits - 1 < max) lengthBits++
    const maxBits = lengthBits + max * fieldBits(element)
    const levels = depth(element) + 1
    if (levels > maxDepth) throw "Array exceeds nesting depth (4)"
    return {
      kind: "array",
      element: copyField(element),
      max,
      lengthBits,
      maxBits,
      depth: levels,
    } as unknown as ArrayField<F>
  }

  export function message<S extends Schema>(name: string, schema: S, options: Options = {}) {
    const channel = (__weldId + "." + name).toLowerCase()
    const toServer = options.direction !== "toClient"
    const rate = options.perSecond ?? 5
    const version = options.version
    if (version !== undefined && (!integer(version, 65535) || version === 0))
      throw "Expected protocol version 1..65535"
    if (!integer(rate, 1000) || rate === 0) throw "Expected a positive network rate <= 1000"
    if (name.length === 0 || channel.length > 127 || channels[channel])
      throw "Invalid or duplicate channel " + channel
    // Lua pairs() order differs between VMs. Freeze the schema at registration.
    const keys = Object.keys(schema).sort()
    let maxBits = 0
    const fields: CompiledField[] = []
    for (const key of keys) {
      const field = copyField(schema[key])
      const invalid = "Invalid field " + channel + "." + key
      let bits = 0
      let max = 0
      if (field.kind === "uint") {
        bits = field.bits
        max = 2 ** bits - 1
      } else if (field.kind === "string") {
        bits = 16
        max = field.max
      } else if (field.kind === "float") {
        bits = FLOAT_BITS
      } else if (field.kind === "bool") {
        bits = BOOL_BITS
      } else if (field.kind === "vector" || field.kind === "angle") {
        bits = SPATIAL_MAX_BITS
      } else if (field.kind === "array") {
        bits = field.lengthBits
        max = field.max
      }
      fields.push({ key, kind: field.kind, bits, max, invalid, field })
      maxBits += fieldBits(field)
    }
    if (maxBits === 0 || maxBits + (version === undefined ? 0 : 16) > limitBits)
      throw "Network schema must fit 1..32768 bits"
    channels[channel] = true
    if (SERVER) util.AddNetworkString(channel)
    const start = () => {
      if (net.Start(channel) === false) throw "Unable to start network message " + channel
      if (version !== undefined) net.WriteUInt(version, 16)
    }

    let write: (data: Payload<S>) => void
    let read: (bits: number) => Payload<S> | undefined

    // Preserve the 0.4 specialized path for the common uint/string schemas;
    // schemas using any new field kind use the compact general path below.
    const scalarLegacy = fields.every((field) => field.kind === "uint" || field.kind === "string")
    if (fields.length <= 2 && scalarLegacy) {
      const two = fields.length === 2
      const f0 = fields[0],
        f1 = fields[1] ?? f0
      const key0 = f0.key,
        key1 = f1.key
      const uint0 = f0.kind === "uint",
        uint1 = f1.kind === "uint"
      const max0 = f0.max,
        max1 = f1.max
      const bits0 = f0.bits,
        bits1 = f1.bits
      write = (data) => {
        const v0 = data[key0 as keyof Payload<S>]
        if (
          uint0
            ? typeof v0 !== "number" || v0 < 0 || v0 > max0 || v0 !== Math.floor(v0)
            : typeof v0 !== "string" || v0.length > max0
        )
          throw f0.invalid
        let v1: number | string = 0
        if (two) {
          v1 = data[key1 as keyof Payload<S>] as unknown as number | string
          if (
            uint1
              ? typeof v1 !== "number" || v1 < 0 || v1 > max1 || v1 !== Math.floor(v1)
              : typeof v1 !== "string" || v1.length > max1
          )
            throw f1.invalid
        }
        start()
        if (uint0) net.WriteUInt(v0 as number, bits0)
        else {
          const text = v0 as string
          net.WriteUInt(text.length, 16)
          if (text.length > 0) net.WriteData(text, text.length)
        }
        if (two) {
          if (uint1) net.WriteUInt(v1 as number, bits1)
          else {
            const text = v1 as string
            net.WriteUInt(text.length, 16)
            if (text.length > 0) net.WriteData(text, text.length)
          }
        }
      }
      read = (bits) => {
        if (!integer(bits, maxBits)) return
        const result: Record<string, number | string> = {}
        bits -= uint0 ? bits0 : 16
        if (bits < 0) return
        if (uint0) {
          const value = net.ReadUInt(bits0)
          if (typeof value !== "number" || value < 0 || value > max0 || value !== Math.floor(value)) return
          result[key0] = value
        } else {
          const size = net.ReadUInt(16)
          if (
            typeof size !== "number" ||
            size < 0 ||
            size > max0 ||
            size !== Math.floor(size) ||
            bits < size * 8
          )
            return
          bits -= size * 8
          const value = size === 0 ? "" : net.ReadData(size)
          if (value === undefined || value.length !== size) return
          result[key0] = value
        }
        if (two) {
          bits -= uint1 ? bits1 : 16
          if (bits < 0) return
          if (uint1) {
            const value = net.ReadUInt(bits1)
            if (typeof value !== "number" || value < 0 || value > max1 || value !== Math.floor(value)) return
            result[key1] = value
          } else {
            const size = net.ReadUInt(16)
            if (
              typeof size !== "number" ||
              size < 0 ||
              size > max1 ||
              size !== Math.floor(size) ||
              bits < size * 8
            )
              return
            bits -= size * 8
            const value = size === 0 ? "" : net.ReadData(size)
            if (value === undefined || value.length !== size) return
            result[key1] = value
          }
        }
        if (bits === 0) return result as Payload<S>
      }
    } else {
      // General path: one validator/writer/reader per schema, shared field
      // helpers above. Numeric field metadata is prepared once at declaration.
      const validate = (data: Payload<S>) => {
        const record = data as unknown as Record<string, unknown>
        for (const field of fields) validateField(field.field, record[field.key], field.invalid)
      }
      write = (data) => {
        validate(data)
        start()
        const record = data as unknown as Record<string, unknown>
        for (const field of fields) writeField(field.field, record[field.key])
      }
      read = (bits) => {
        if (!integer(bits, maxBits)) return
        const state: ReadState = { bits }
        const result: Record<string, unknown> = {}
        for (const field of fields) {
          const value = readField(field.field, state)
          if (value === undefined) return
          result[field.key] = value
        }
        if (state.bits !== 0) return
        return result as Payload<S>
      }
    }

    const readPacket = (bits: number) => {
      if (version !== undefined) {
        if (!integer(bits, maxBits + 16) || bits < 16 || net.ReadUInt(16) !== version) return undefined
        bits -= 16
      }
      return read(bits)
    }

    let listening = false
    function listen(fn: (this: void, bits: number, sender?: Player) => void) {
      if (listening) throw "Receiver already registered for " + channel
      listening = true
      net.Receive(channel, (bits, sender) => {
        if (counters) measure(channel, false, bits)
        fn(bits, sender)
      })
      __weldCleanup(() => net.Receive(channel, undefined))
    }

    return {
      /** @client */
      sendToServer(data: Payload<S>) {
        if (!CLIENT || !toServer) throw "Wrong direction for " + channel
        write(data)
        if (counters) {
          const [, bits] = net.BytesWritten()
          measure(channel, true, bits)
        }
        net.SendToServer()
      },
      /** @server */
      sendToClient(target: Player, data: Payload<S>) {
        if (!SERVER || toServer || !IsValid(target)) throw "Invalid recipient or direction for " + channel
        write(data)
        if (counters) {
          const [, bits] = net.BytesWritten()
          measure(channel, true, bits)
        }
        net.Send(target)
      },
      /** @server */
      onServer(fn: (this: void, player: Player, data: Payload<S>) => void) {
        if (!SERVER || !toServer) throw "Wrong direction for " + channel
        // Charge malformed packets too. Weak keys release disconnected players.
        const buckets = new WeakMap<Player, { since: number; count: number }>()
        listen((bits, sender) => {
          if (!IsValid(sender) || !sender.IsPlayer()) return
          const now = SysTime()
          let bucket = buckets.get(sender)
          if (!bucket || now - bucket.since >= 1) {
            bucket = { since: now, count: 0 }
            buckets.set(sender, bucket)
          }
          if (++bucket.count > rate) return
          const data = readPacket(bits)
          if (data !== undefined) fn(sender, data)
        })
      },
      /** @client */
      onClient(fn: (this: void, data: Payload<S>) => void) {
        if (!CLIENT || toServer) throw "Wrong direction for " + channel
        listen((bits) => {
          const data = readPacket(bits)
          if (data !== undefined) fn(data)
        })
      },
    }
  }

  /** A bounded request/reply pair. Handler is synchronous; return undefined
   * to decline. Requests are at-most-once within the live server registration,
   * not durable transactions across restart or reload. */
  export function rpc<Q extends Schema, R extends Schema>(
    name: string,
    requestSchema: Q,
    responseSchema: R,
    options: RpcOptions = {},
  ) {
    const timeout = options.timeout ?? 5
    const bound = options.maxPending ?? 16
    if (!finite(timeout) || timeout < 0.1 || timeout > 60 || !integer(bound, 128) || bound === 0)
      throw "RPC requires a timeout of 0.1..60 seconds and 1..128 pending requests"
    const version = options.version ?? 1
    const request = message(
      name + ".request",
      { id: uint(32), value: record(requestSchema) },
      { version, perSecond: options.perSecond },
    )
    const response = message(
      name + ".response",
      { id: uint(32), value: record(responseSchema) },
      { version, direction: "toClient" },
    )
    type Callback = (this: void, result: RpcResult<Payload<R>>) => void
    const pending = new Map<number, Callback>()
    let active = false,
      closed = false
    const key = __weldId + ".rpc." + name.toLowerCase()
    const timerName = (id: number) => key + "." + id
    function deliver(callback: Callback, result: RpcResult<Payload<R>>) {
      try {
        callback(result)
      } catch (error) {
        ErrorNoHalt("[Weld RPC] " + tostring(error) + "\n")
      }
    }
    function finish(id: number, result: RpcResult<Payload<R>>) {
      const callback = pending.get(id)
      if (!callback) return
      pending.delete(id)
      timer.Remove(timerName(id))
      deliver(callback, result)
    }
    function serial() {
      // A sequence retained across client-side hot reloads prevents an old
      // reply from completing a newly allocated request with the same ID.
      const state = _G
      if (!state.__weldRpcSerial) state.__weldRpcSerial = {}
      const values = state.__weldRpcSerial
      let id = ((values[key] ?? 0) % 4294967295) + 1
      while (pending.has(id)) id = (id % 4294967295) + 1
      values[key] = id
      return id
    }
    function activate() {
      if (active) return
      response.onClient((data) => finish(data.id, { ok: true, value: data.value }))
      active = true
      __weldCleanup(() => {
        closed = true
        const ids: number[] = []
        for (const [id] of pending) ids.push(id)
        for (const id of ids) finish(id, { ok: false, reason: "cancelled" })
      })
    }
    type Request = Payload<Q>
    type Response = Payload<R>
    function receive(run: (this: void, sender: Player, id: number, input: Request) => void) {
      if (!SERVER) throw "RPC handlers are server-only"
      const last = new WeakMap<Player, number>()
      request.onServer((sender, packet) => {
        if (packet.id === 0) return
        const previous = last.get(sender)
        if (previous !== undefined) {
          const delta = (packet.id - previous + 4294967295) % 4294967295
          if (delta === 0 || delta > 2147483647) return
        }
        last.set(sender, packet.id)
        try {
          run(sender, packet.id, packet.value)
        } catch (error) {
          ErrorNoHalt("[Weld RPC] " + tostring(error) + "\n")
        }
      })
    }

    return {
      /** @client */
      call(value: Payload<Q>, callback: Callback): (this: void) => void {
        if (!CLIENT || closed) throw "RPC client is unavailable"
        activate()
        if (pending.size >= bound) {
          deliver(callback, { ok: false, reason: "busy" })
          return () => {}
        }
        const id = serial()
        pending.set(id, callback)
        try {
          timer.Create(timerName(id), timeout, 1, () => finish(id, { ok: false, reason: "timeout" }))
          request.sendToServer({ id, value })
        } catch (error) {
          pending.delete(id)
          timer.Remove(timerName(id))
          throw error
        }
        return () => finish(id, { ok: false, reason: "cancelled" })
      },
      /** @server */
      handle(handler: (this: void, sender: Player, value: Request) => Response | undefined) {
        receive((sender, id, input) => {
          const value = handler(sender, input)
          if (value !== undefined && IsValid(sender)) response.sendToClient(sender, { id, value })
        })
      },
      /** A delayed response owns one slot until reply, timeout or unload.
       * Client cancellation only stops waiting. It cannot roll back server work.
       * @server */
      handleAsync(handler: (this: void, sender: Player, value: Request, reply: RpcReply<Response>) => void) {
        const waiting = new Map<string, () => void>()
        const counts = new Map<number, number>()
        receive((sender, id, input) => {
          const session = sender.UserID()
          const count = counts.get(session) ?? 0
          if (count >= bound || waiting.size >= 1024) return
          const token = timerName(id) + "." + session
          if (waiting.has(token)) return
          let open = true
          const release = () => {
            if (!open) return
            open = false
            timer.Remove(token)
            waiting.delete(token)
            const left = (counts.get(session) ?? 1) - 1
            if (left === 0) counts.delete(session)
            else counts.set(session, left)
          }
          counts.set(session, count + 1)
          waiting.set(token, release)
          const deadline = SysTime() + timeout
          try {
            timer.Create(token, timeout, 1, release)
            handler(sender, input, (value) => {
              if (!open) return false
              release()
              if (SysTime() >= deadline || !IsValid(sender) || sender.UserID() !== session) return false
              response.sendToClient(sender, { id, value })
              return true
            })
          } catch (error) {
            release()
            throw error
          }
        })
        __weldCleanup(() => {
          const releases = [...waiting.values()]
          for (const release of releases) release()
        })
      },
    }
  }
}
