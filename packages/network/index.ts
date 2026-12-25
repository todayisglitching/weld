import type { Player } from "../core/index"

type UInt = { kind: "uint"; bits: number }
type Bytes = { kind: "string"; max: number }
type Field = UInt | Bytes
type CompiledField = { key: string; kind: Field["kind"]; bits: number; max: number; invalid: string }
type Schema = Record<string, Field>
export type Payload<S extends Schema> = { [K in keyof S]: S[K] extends UInt ? number : string }
type Options = { direction?: "toServer" | "toClient"; perSecond?: number }

function integer(n: number, max: number): boolean {
  return typeof n === "number" && n >= 0 && n <= max && n === Math.floor(n)
}

const limitBits = 4096 * 8
const channels: Record<string, boolean> = {}

export namespace Network {
  export function uint(bits: number): UInt {
    if (!integer(bits, 32) || bits === 0) throw "Expected 1..32 bits"
    return { kind: "uint", bits }
  }

  /** Byte bound, including any embedded NUL or UTF-8 bytes. */
  export function string(max: number): Bytes {
    if (!integer(max, 4094)) throw "Expected 0..4094 bytes"
    return { kind: "string", max }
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
      if (field.kind === "uint") {
        const bits = uint(field.bits).bits
        fields.push({ key, kind: "uint", bits, max: 2 ** bits - 1, invalid })
        maxBits += bits
      } else {
        const max = string(field.max).max
        fields.push({ key, kind: "string", bits: 16, max, invalid })
        maxBits += 16 + 8 * max
      }
    }
    if (maxBits === 0 || maxBits > limitBits) throw "Network schema must fit 1..32768 bits"
    channels[channel] = true
    if (SERVER) util.AddNetworkString(channel)
    const start = () => {
      if (net.Start(channel) === false) throw "Unable to start network message " + channel
    }

    let write: (data: Payload<S>) => void
    let read: (bits: number) => Payload<S> | undefined

    if (fields.length <= 2) {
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
          v1 = data[key1 as keyof Payload<S>]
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
      // Larger schemas reuse one closure per field instead of re-reading field kinds.
      const validators: ((data: Payload<S>) => void)[] = []
      const writers: ((data: Payload<S>) => void)[] = []
      for (const field of fields) {
        const key = field.key as keyof Payload<S>
        if (field.kind === "uint") {
          const max = field.max
          const bits = field.bits
          validators.push(data => {
            const value = data[key]
            if (typeof value !== "number" || value < 0 || value > max || value !== Math.floor(value))
              throw field.invalid
          })
          writers.push(data => net.WriteUInt(data[key] as number, bits))
        } else {
          const max = field.max
          validators.push(data => {
            const value = data[key]
            if (typeof value !== "string" || value.length > max) throw field.invalid
          })
          writers.push(data => {
            const value = data[key] as string
            net.WriteUInt(value.length, 16)
            if (value.length > 0) net.WriteData(value, value.length)
          })
        }
      }
      write = data => {
        // Validate the entire packet before touching GMod's single outgoing buffer.
        for (const validate of validators) validate(data)
        start()
        for (const writer of writers) writer(data)
      }
      read = bits => {
        if (!integer(bits, maxBits)) return
        const result: Record<string, number | string> = {}
        for (const field of fields) {
          bits -= field.kind === "uint" ? field.bits : 16
          if (bits < 0) return
          if (field.kind === "uint") {
            const value = net.ReadUInt(field.bits)
            if (typeof value !== "number" || value < 0 || value > field.max
              || value !== Math.floor(value)) return
            result[field.key] = value
          } else {
            const size = net.ReadUInt(16)
            if (typeof size !== "number" || size < 0 || size > field.max
              || size !== Math.floor(size) || bits < size * 8) return
            bits -= size * 8
            const value = size === 0 ? "" : net.ReadData(size)
            if (value === undefined || value.length !== size) return
            result[field.key] = value
          }
        }
        if (bits === 0) return result as Payload<S>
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
      }
    }
  }
}
