# Networking

A typed schema is a contract, not authority. Use `weld add weld-network` in a new project; the server must always enforce gameplay rules. Learn from a working snapshot and a shop request, then add RPC only if the caller needs a reply.

## Send a snapshot

Declare a channel once in shared code. Both ends must use the same schema. With `examples/net-v2` installed, run `weld_example_snapshot` as a player. Check the client log for the speed and score count.

::: details Source: index.ts
<<< @/../examples/net-v2/src/index.ts
:::

## Validate purchases {#purchase}

The client sends a request. The server receives the actual sender separately and checks the item, quantity and ownership. This example uses the [economy service](./services).

::: details Source: index.ts
<<< @/../examples/shop/src/index.ts
:::

## Limits

Keep each schema within 32,768 payload bits. String bounds count bytes. Arrays contain scalar fields or fixed records (depth <=4 including arrays). Versioned messages reject mismatches. Invalid attempts count toward the per-sender, per-channel limit. Changing a schema requires coordinated builds or a new message name.

## Request and reply

`Network.rpc(name, request, response, {version: 1, timeout: 5, maxPending: 16})` returns a client `call(data, callback)` and server `handle((sender, data) => reply)` API. The client can cancel and times out; stale replies are ignored. Server handlers receive the engine sender. RPC is not a durable transaction: use revision checks and database constraints for writes.

## Delayed responses

Use `endpoint.handleAsync((sender, input, reply) => { /* start work */ })`
for server callbacks. Call `reply(value)` once. It returns false for a late
or repeated reply, a changed player session or an unloaded addon. Each endpoint
holds at most `maxPending` slots per session and 1,024 overall. Excess requests
receive no response and time out. Cancelling a client wait cannot undo a write.

## Replication and diagnostics

Declare `Network.replica(name, stateSchema, patchSchema, version)` in shared
code. Use `publish(player, revision, state)` for the first snapshot and
`update(player, revision, patch)` for successive changes. Authorize the recipient
on the server. On the client, `subscribe(reduce, render, refresh)` returns a
function that requests a fresh snapshot through your own refresh callback.
Call it on startup and to retry after a lost refresh. A gap in the 32-bit
revision sequence or an undefined reducer result triggers a single refresh.
Patches are suspended until the snapshot arrives. Reducers return a new state.

Enable `Network.monitor()` locally. `Network.traffic()` returns per-channel
packet counts and bit totals including rejected input. The output measurement
uses the engine's write buffer before send. `Network.monitor(false)` clears
counters and disables measurement.
