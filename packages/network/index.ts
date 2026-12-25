import type { Angle, Player, Vector } from "../core/index"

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
type ScalarPayload<F> = F extends Base<infer T> ? T : never
type ArrayField<F extends Scalar = Scalar> = Base<ScalarPayload<F>[]> & {
  kind: "array"
  element: F
  max: number
  lengthBits: number
  maxBits: number
}
type Field = Scalar | ArrayField
type Schema = Record<string, Field>
export type Payload<S extends Schema> = {
  [K in keyof S]: S[K] extends Base<infer T> ? T : never
}
type Options = { direction?: "toServer" | "toClient"; perSecond?: number }
type CompiledField = {
  key: string
  kind: Field["kind"]
  bits: number
  max: number
  invalid: string
  field: Field
}
type ReadState = { bits: number }

// Engine encodings measured on the Docker Garry's Mod server with
// net.BytesWritten(): bool 1 bit, float 32, Vector 54, Angle 54.
// Reading/validation below subtracts exactly these widths.
const FLOAT_BITS = 32
const FLOAT32_MAX = 3.4028234663852886e38
const BOOL_BITS = 1
const VECTOR_BITS = 54
const ANGLE_BITS = 54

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
    case "uint": return field.bits
    case "string": return 16 + 8 * field.max
    case "float": return FLOAT_BITS
    case "bool": return BOOL_BITS
    case "vector": return VECTOR_BITS
    case "angle": return ANGLE_BITS
    case "array": return field.lengthBits + field.max * fieldBits(field.element)
  }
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
    case "vector": {
      if (!take(state, VECTOR_BITS)) return
      const value = net.ReadVector()
      return vector(value) ? value : undefined
    }
    case "angle": {
      if (!take(state, ANGLE_BITS)) return
      const value = net.ReadAngle()
      return angle(value) ? value : undefined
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

export namespace Network {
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

  /** Three engine floats (54 bits on the wire as measured with net.BytesWritten). */
  export function vector(): VectorField {
    return { kind: "vector", bits: VECTOR_BITS } as unknown as VectorField
  }

  /** Three engine floats (54 bits on the wire as measured with net.BytesWritten). */
  export function angle(): AngleField {
    return { kind: "angle", bits: ANGLE_BITS } as unknown as AngleField
  }

  /**
   * Bounded array of a scalar field. The length prefix uses the smallest
   * number of bits that can encode `max`; nested arrays and records are not
   * supported. Maximum length is 4096 (the message bit budget still applies).
   */
  export function array<F extends Scalar>(element: F, max: number): ArrayField<F> {
    if (!integer(max, 4096) || max === 0) throw "Expected 1..4096 array elements"
    if (!element || typeof element.kind !== "string") throw "Expected an array element type"
    let lengthBits = 1
    while (2 ** lengthBits - 1 < max) lengthBits++
    const maxBits = lengthBits + max * fieldBits(element)
    return {
      kind: "array", element, max, lengthBits, maxBits,
    } as unknown as ArrayField<F>
  }

  export function message<S extends Schema>(name: string, schema: S, options: Options = {}) {
    const channel = (__forgeId + "." + name).toLowerCase()
    const toServer = options.direction !== "toClient"
    const rate = options.perSecond ?? 5
    if (!integer(rate, 1000) || rate === 0) throw "Expected a positive network rate <= 1000"
    if (name.length === 0 || channel.length > 127 || channels[channel]) throw "Invalid or duplicate channel " + channel
    // Lua pairs() order differs between VMs. Freeze the schema at registration.
    const keys = Object.keys(schema).sort()
    let maxBits = 0
    const fields: CompiledField[] = []
    for (const key of keys) {
      const field = schema[key]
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
      } else if (field.kind === "vector") {
        bits = VECTOR_BITS
      } else if (field.kind === "angle") {
        bits = ANGLE_BITS
      } else {
        bits = field.lengthBits
        max = field.max
      }
      fields.push({ key, kind: field.kind, bits, max, invalid, field })
      maxBits += fieldBits(field)
    }
    if (maxBits === 0 || maxBits > limitBits) throw "Network schema must fit 1..32768 bits"
    channels[channel] = true
    if (SERVER) util.AddNetworkString(channel)
    const start = () => {
      if (net.Start(channel) === false) throw "Unable to start network message " + channel
    }

    let write: (data: Payload<S>) => void
    let read: (bits: number) => Payload<S> | undefined

    // Preserve the 0.4 specialized path for the common uint/string schemas;
    // schemas using any new field kind use the compact general path below.
    const scalarLegacy = fields.every(field => field.kind === "uint" || field.kind === "string")
    if (fields.length <= 2 && scalarLegacy) {
      const two = fields.length === 2
      const f0 = fields[0], f1 = fields[1] ?? f0
      const key0 = f0.key, key1 = f1.key
      const uint0 = f0.kind === "uint", uint1 = f1.kind === "uint"
      const max0 = f0.max, max1 = f1.max
      const bits0 = f0.bits, bits1 = f1.bits
      write = data => {
        const v0 = data[key0 as keyof Payload<S>]
        if (uint0
          ? typeof v0 !== "number" || v0 < 0 || v0 > max0 || v0 !== Math.floor(v0)
          : typeof v0 !== "string" || v0.length > max0) throw f0.invalid
        let v1: number | string = 0
        if (two) {
          v1 = data[key1 as keyof Payload<S>] as unknown as number | string
          if (uint1
            ? typeof v1 !== "number" || v1 < 0 || v1 > max1 || v1 !== Math.floor(v1)
            : typeof v1 !== "string" || v1.length > max1) throw f1.invalid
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
      read = bits => {
        if (!integer(bits, maxBits)) return
        const result: Record<string, number | string> = {}
        bits -= uint0 ? bits0 : 16
        if (bits < 0) return
        if (uint0) {
          const value = net.ReadUInt(bits0)
          if (typeof value !== "number" || value < 0 || value > max0
            || value !== Math.floor(value)) return
          result[key0] = value
        } else {
          const size = net.ReadUInt(16)
          if (typeof size !== "number" || size < 0 || size > max0
            || size !== Math.floor(size) || bits < size * 8) return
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
            if (typeof value !== "number" || value < 0 || value > max1
              || value !== Math.floor(value)) return
            result[key1] = value
          } else {
            const size = net.ReadUInt(16)
            if (typeof size !== "number" || size < 0 || size > max1
              || size !== Math.floor(size) || bits < size * 8) return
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
      write = data => {
        validate(data)
        start()
        const record = data as unknown as Record<string, unknown>
        for (const field of fields) writeField(field.field, record[field.key])
      }
      read = bits => {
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

    let listening = false
    function listen(fn: (this: void, bits: number, sender?: Player) => void) {
      if (listening) throw "Receiver already registered for " + channel
      listening = true
      net.Receive(channel, fn)
      __forgeCleanup(() => net.Receive(channel, undefined))
    }

    return {
      /** @client */
      sendToServer(data: Payload<S>) {
        if (!CLIENT || !toServer) throw "Wrong direction for " + channel
        write(data)
        net.SendToServer()
      },
      /** @server */
      sendToClient(target: Player, data: Payload<S>) {
        if (!SERVER || toServer || !IsValid(target)) throw "Invalid recipient or direction for " + channel
        write(data)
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
          const data = read(bits)
          if (data !== undefined) fn(sender, data)
        })
      },
      /** @client */
      onClient(fn: (this: void, data: Payload<S>) => void) {
        if (!CLIENT || toServer) throw "Wrong direction for " + channel
        listen(bits => {
          const data = read(bits)
          if (data !== undefined) fn(data)
        })
      },
    }
  }
}
