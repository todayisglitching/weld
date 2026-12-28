# Networking

> Start with [the networking walkthrough](../website/network.md) for actual snapshot and shop source. This detailed reference covers wire bounds, rate limits and RPC behavior; gameplay authorization remains server-owned.

Declare each channel once at module scope in a shared module so that both ends agree on the schema. The server calls [util.AddNetworkString](https://wiki.facepunch.com/gmod/util.AddNetworkString) automatically. Weld prefixes the channel with the addon ID, inserts a dot and lowercases the result. The SDK limits the resulting name to 127 bytes. Message names should be short stable ASCII identifiers.

<!-- weld-check -->
```ts
import { Addon, Client, Command, Server } from "@weld/core"
import { Network } from "@weld/network"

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
| `Network.vector()` | `net.WriteVector` | finite `x`, `y`, `z`; native compression, 69 bits reserved |
| `Network.angle()` | `net.WriteAngle` | finite `p`, `y`, `r`; native compression, 69 bits reserved |
| `Network.array(element, n)` | length prefix with the smallest bit width that can encode `n` (at least 1 bit), then that many elements | 0 through `n` elements, with `n` from 1 through 4096; `element` is a scalar or record; no arrays of arrays |

`Vector` and `Angle` are engine userdata, not Lua tables; validation uses the
engine's `isvector`/`isangle` predicates and then checks the finite components.
`Network.array(Network.uint(8), 3)` therefore uses 2 length bits, then one 8-bit value per
element. The total schema budget is still 32768 payload bits, so array size and element
width must fit together. Arrays are encoded and decoded in order; every element is
validated before the sender opens a net buffer, and a malformed length or element rejects
the whole packet. `Network.record({ ... })` encodes a fixed sorted-key record,
including arrays of records and nested records. Each record has 1–64 keys;
composite nesting is limited to 4, and every field counts toward the 32,768-bit
budget. The schema descriptors are copied at definition and registration.
Arrays of arrays, optional fields and dynamic keys are not supported.

Strings are [binary Lua strings](https://wiki.facepunch.com/gmod/binary_string). Embedded zero bytes are preserved. Validate text encoding separately when required. An entire schema must fit 1 through 32768 payload bits. The sender checks all fields before opening a net buffer. The receiver checks fixed widths or the minimum compressed width before each read and accounts for actual consumption, rejects truncated values, oversized lengths and trailing bits, and silently drops malformed packets. A valid purchase above is 80 bits. The SDK applies a per-sender, per-channel, one-second fixed window on the server, defaulting to five attempts. Invalid packets also count. Bursts on both sides of a second boundary remain possible. Weld compiles one- and two-field `uint`/`string` schemas into specialized reader/writer paths; schemas using other field types use the general per-field path. All paths keep the same bounds and validation checks. Keep the aggregate budget of all channels below the [engine networking limits](https://wiki.facepunch.com/gmod/Networking_Usage).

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
do not use it as an exact currency or integer counter (use `uint`).

Vector and Angle keep their native wire format. The receiver measures
the difference in the bit count returned by [net.BytesLeft](https://wiki.facepunch.com/gmod/net.BytesLeft)
before and after each read. On 2026-12-27 the Docker GMod server produced
the following deltas in the second return value of `net.BytesWritten()`.
The probe aborted the message without sending it.

| Components | Vector | Angle |
| --- | ---: | ---: |
| (0, 0, 0) | 3 bits | 3 bits |
| (1, 1, 1) | 54 bits | 54 bits |
| (1.5, 1.5, 1.5) | 69 bits | 69 bits |

These measurements cover the writer. Testing the reader in the engine requires
a peer sending an actual packet. The schema budget reserves 69 bits per value, including
array elements, based on the [Source coordinate encoding](https://github.com/ValveSoftware/source-sdk-2013/blob/master/src/tier1/bitbuf.cpp#L588-L680).
Large schemas that previously fit using 54 bits may need a smaller array limit.
For example, a single array of vectors can declare at most 474 entries
within the payload budget. Rebuild both ends to update their receivers.
[Native vector compression](https://wiki.facepunch.com/gmod/net.WriteVector)
can lose precision. Use separate float fields when that matters.

## Server authority

The sender comes from the engine. Validate game state, permissions, prices and transaction outcomes in your server code. Never accept a balance or a player identity from the payload.

In [Shop](../examples/shop/src/index.ts), run `weld_buy` in the client console while alive without a crowbar. [Economy](../examples/economy/src/index.ts) starts with 100 credits per SteamID64 for this Lua session. A successful grant costs 25. An already-owned weapon or missing service results in a chat message. A failed grant refunds the debit. The example uses a synchronous grant callback and in-memory credits. It provides no persistence, cross-process transactions or crash recovery. Test with both addons installed, then restart without Economy to check graceful degradation.


## Protocol versions and requests

`Network.message("catalog", schema, {version: 2})` adds a 16-bit unsigned
version before the payload; mismatches are dropped. Without this option,
existing scalar/array packets are byte-identical. No version negotiation is
performed. Version both ends together or change the channel name.

```ts
const Catalog = Network.rpc("catalog", { page: Network.uint(8) }, {
  rows: Network.array(Network.record({ id: Network.uint(16), name: Network.string(32) }), 20),
}, { version: 1, timeout: 5, maxPending: 16, perSecond: 4 })
// Server: register once. `sender` is authenticated by the engine (still
// validate game permissions); a reply is directed only to that sender.
Catalog.handle((_sender, request) => ({ rows: [{ id: request.page, name: "Demo" }] }))
// Client: call in a client method. The response is a typed discriminated union.
const cancel = Catalog.call({ page: 0 }, result => {
  if (result.ok) print(result.value.rows.length)
  else print(result.reason)
})
```

RPC uses two versioned messages, a client sequence (preserved across Lua
refresh) and a bounded pending table (1–128). Timeout is 0.1–60 game-time
seconds; callback reasons are `timeout`, `cancelled`, `busy`. The returned
function cancels the local pending response; it does not undo a server action.
An invalid request throws before opening a net buffer. Replies can arrive out
of order; unknown, duplicate or late replies are ignored. The server rejects
repeated/stale IDs per sender in the live registration, but does not cache or
retry results. Handlers are synchronous; returning `undefined` declines the
request. A map reload, disconnect or crash invalidates transport guarantees;
use durable request IDs, revisions and SQLite/MySQLOO transactions for writes.
