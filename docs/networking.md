# Networking

Declare each channel once at module scope in a shared module so that both ends agree on the schema. The server calls [util.AddNetworkString](https://wiki.facepunch.com/gmod/util.AddNetworkString) automatically. Forge prefixes the channel with the addon ID, inserts a dot and lowercases the result. The SDK limits the resulting name to 127 bytes. Message names should be short stable ASCII identifiers.

```ts
import { Addon, Client, Command, Server } from "@forge/core"
import { Network } from "@forge/network"

const Buy = Network.message("buy", {
  itemId: Network.string(32),
  amount: Network.uint(8)
}, { perSecond: 2 })

@Addon({ name: "Store" })
export class Store {
  @Client()
  @Command("my_buy")
  buy() { Buy.sendToServer({ itemId: "crowbar", amount: 1 }) }

  @Server()
  onStart() {
    Buy.onServer((player, request) => {
      if (!player.Alive() || request.amount !== 1 || request.itemId !== "crowbar") return
      player.chat("Valid request received.")
    })
  }
}
```

For server replies define a separate channel with `{ direction: "toClient" }`, call `sendToClient(player, data)` on the server and register `onClient(data => { ... })` on the client. A wrong direction throws. Only one listener per channel is allowed, as in [net.Receive](https://wiki.facepunch.com/gmod/net.Receive). Register once in a lifecycle method. Stop removes the receiver. The engine retains pooled network string IDs.

## Wire format and limits

Fields are sorted by key once when the message is declared. Keep keys ASCII and identical on both ends. A protocol change requires updating both ends together or choosing a fresh name. The wire carries no field names or schema version.

| Type | Encoding | Bounds |
| --- | --- | --- |
| `Network.uint(n)` | `net.WriteUInt(value, n)` | integer from 0 through 2ⁿ − 1, n from 1 through 32 |
| `Network.string(n)` | 16-bit byte length, then `net.WriteData` for nonempty input | 0 through n bytes, n at most 4094 |
| `Network.float()` | `net.WriteFloat`, IEEE-754 single precision, 32 bits | finite and within ±3.4028234663852886e38; NaN, ±Infinity and out-of-range values are rejected on send and receive |
| `Network.bool()` | `net.WriteBool`, 1 bit | `true` or `false` |
| `Network.vector()` | `net.WriteVector` | finite `x`, `y`, `z`; 54 wire bits as measured with `net.BytesWritten()` |
| `Network.angle()` | `net.WriteAngle` | finite `p`, `y`, `r`; 54 wire bits as measured with `net.BytesWritten()` |
| `Network.array(element, n)` | length prefix with the smallest bit width that can encode `n` (at least 1 bit), then `n` elements | 1 through 4096 elements; `element` is one of the scalar types above; no nested arrays |

`Vector` and `Angle` are engine userdata, not Lua tables; validation uses the
engine's `isvector`/`isangle` predicates and then checks the finite components.
`Network.array(Network.uint(8), 3)` therefore uses 2 length bits, then one 8-bit value per
element. The total schema budget is still 32768 payload bits, so array size and element
width must fit together. Arrays are encoded and decoded in order; every element is
validated before the sender opens a net buffer, and a malformed length or element rejects
the whole packet. Nested records and arrays of arrays are not supported in 0.5; a flat
record with arrays of scalars is the extension point.

Strings are [binary Lua strings](https://wiki.facepunch.com/gmod/binary_string). Embedded zero bytes are preserved. Validate text encoding separately when required. An entire schema must fit 1 through 32768 payload bits. The sender checks all fields before opening a net buffer. The receiver checks the length from the engine before each read, rejects truncated values, oversized lengths and trailing bits, and silently drops malformed packets. A valid purchase above is 80 bits. The SDK applies a per-sender, per-channel, one-second fixed window on the server, defaulting to five attempts. Invalid packets also count. Bursts on both sides of a second boundary remain possible. Forge 0.4 compiles one- and two-field `uint`/`string` schemas into specialized reader/writer paths; schemas using any 0.5 field kind use the general per-field path. All paths keep the same bounds and validation checks. Keep the aggregate budget of all channels below the [engine networking limits](https://wiki.facepunch.com/gmod/Networking_Usage).

The wire format is schema-derived and carries no field names or version. Adding a new field
kind does not change the encoding of older schemas: a `uint`/`string` message sent by a
0.4 addon is read byte-for-byte by 0.5, and old addons keep working. A message whose schema
uses a new kind needs both ends rebuilt together; there is no negotiation or schema
version on the wire. Two old one- and two-field purchases, for example, keep the same
80-bit layout.

```ts
const Move = Network.message("move", {
  pos: Network.vector(),
  look: Network.angle(),
  speed: Network.float(),
  sprint: Network.bool(),
  tags: Network.array(Network.string(16), 4),
})
```

The 32-bit float stores roughly seven significant decimal digits and is limited to the
finite IEEE-754 single-precision range. Values that would round to infinity are rejected
before `net.Start`. It is intended for positions, speeds, scales and other gameplay values;
do not use it as an exact currency or integer counter (use `uint`). Vector and Angle are encoded by the engine's own net
functions; the 54-bit figures above were measured on the Docker Garry's Mod server in the
0.5 run with `net.BytesWritten()` (bool 1 bit, float 32 bits, Vector 54 bits, Angle 54
bits, excluding the message header).

## Server authority

The sender comes from the engine. Validate game state, permissions, prices and transaction outcomes in your server code. Never accept a balance or a player identity from the payload.

In [Shop](../examples/shop/src/index.ts), run `forge_buy` in the client console while alive without a crowbar. [Economy](../examples/economy/src/index.ts) starts with 100 credits per SteamID64 for this Lua session. A successful grant costs 25. An already-owned weapon or missing service results in a chat message. A failed grant refunds the debit. The example uses a synchronous grant callback and in-memory credits. It provides no persistence, cross-process transactions or crash recovery. Test with both addons installed, then restart without Economy to check graceful degradation.
