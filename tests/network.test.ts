import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { execFileSync, spawnSync } from "node:child_process"
import ts from "typescript"

type Entry = { kind: string; bits: number; value: unknown }
type Receiver = (bits: number, sender?: { IsPlayer: () => boolean }) => void

// Execute packages/network/index.ts as plain JS with a mock net library that
// records and replays the exact engine calls. It catches validation and wire
// ordering mistakes without needing the engine.
function peer(server: boolean, globals: Record<string, unknown> = {}) {
  const source = readFileSync("packages/network/index.ts", "utf8")
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText
  const sdk: { Network: any } = { Network: undefined }
  const names: string[] = []
  const receivers = new Map<string, Receiver | undefined>()
  const cleanups: (() => void)[] = []
  let payload: Entry[] = []
  let channel = ""
  let now = 0
  let startFails = false
  let target: unknown
  const timers = new Map<string, { due: number; fn: () => void }>()
  const shift = (kind: string, bits?: number) => {
    const entry = payload.shift()
    assert.ok(entry, `missing ${kind}`)
    assert.equal(entry.kind, kind)
    if (bits !== undefined) assert.equal(entry.bits, bits)
    return entry
  }
  const net = {
    Start(name: string) {
      if (startFails) return false
      channel = name
      payload = []
      return true
    },
    WriteUInt(value: number, bits: number) {
      payload.push({ kind: "uint", bits, value })
    },
    WriteData(value: string, size: number) {
      payload.push({ kind: "data", bits: size * 8, value })
    },
    WriteFloat(value: number) {
      payload.push({ kind: "float", bits: 32, value })
    },
    WriteBool(value: boolean) {
      payload.push({ kind: "bool", bits: 1, value })
    },
    WriteVector(value: unknown) {
      payload.push({ kind: "vector", bits: 54, value })
    },
    WriteAngle(value: unknown) {
      payload.push({ kind: "angle", bits: 54, value })
    },
    ReadUInt(bits: number) {
      return shift("uint", bits).value as number
    },
    ReadData(size: number) {
      return shift("data", size * 8).value as string
    },
    ReadFloat() {
      return shift("float", 32).value as number
    },
    ReadBool() {
      return shift("bool", 1).value as boolean
    },
    BytesWritten() {
      const bits = bitsOf(payload)
      return [Math.ceil(bits / 8), bits]
    },
    BytesLeft() {
      const bits = bitsOf(payload) + 6
      return [Math.ceil(bits / 8), bits]
    },
    ReadVector() {
      return shift("vector").value
    },
    ReadAngle() {
      return shift("angle").value
    },
    SendToServer() {
      assert.equal(server, false)
    },
    Send(ply: unknown) {
      assert.equal(server, true)
      target = ply
    },
    Receive(name: string, fn?: Receiver) {
      receivers.set(name, fn)
    },
  }
  const isVector = (value: unknown) => {
    if (typeof value !== "object" || value === null) return false
    const v = value as { x?: unknown; y?: unknown; z?: unknown }
    return typeof v.x === "number" && typeof v.y === "number" && typeof v.z === "number"
  }
  const isAngle = (value: unknown) => {
    if (typeof value !== "object" || value === null) return false
    const v = value as { p?: unknown; y?: unknown; r?: unknown }
    return typeof v.p === "number" && typeof v.y === "number" && typeof v.r === "number"
  }
  runInNewContext(js, {
    exports: sdk,
    SERVER: server,
    CLIENT: !server,
    net,
    _G: globals,
    tostring: String,
    ErrorNoHalt: (message: string) => {
      throw Error(message)
    },
    timer: {
      Create(name: string, seconds: number, _reps: number, fn: () => void) {
        timers.set(name, { due: now + seconds, fn })
      },
      Remove(name: string) {
        timers.delete(name)
      },
    },
    util: {
      AddNetworkString(name: string) {
        names.push(name)
      },
    },
    SysTime: () => now,
    IsValid: (obj: unknown) => !!obj,
    isvector: isVector,
    isangle: isAngle,
    __weldId: "test",
    __weldCleanup: (fn: () => void) => cleanups.push(fn),
  })
  const api = sdk.Network
  return {
    api,
    names,
    receivers,
    timers,
    target() {
      return target
    },
    packet() {
      return { payload, channel }
    },
    send(channelName: string, entries: Entry[]) {
      payload = entries.map((entry) => ({ ...entry }))
      channel = channelName
    },
    deliver(channelName: string, entries: Entry[], bits: number, sender?: { IsPlayer: () => boolean }) {
      payload = entries.map((entry) => ({ ...entry }))
      receivers.get(channelName)!(bits, sender)
    },
    tick() {
      now++
      for (const [name, value] of [...timers])
        if (value.due <= now) {
          timers.delete(name)
          value.fn()
        }
    },
    setStartFails(value: boolean) {
      startFails = value
    },
    stop() {
      cleanups.forEach((fn) => fn())
    },
  }
}

function bitsOf(entries: Entry[]) {
  return entries.reduce((total, entry) => total + entry.bits, 0)
}

test("network v2 encodes sorted float, bool, vector, angle and bounded array fields", () => {
  const server = peer(true),
    client = peer(false)
  const schema = {
    f: client.api.float(),
    b: client.api.bool(),
    v: client.api.vector(),
    a: client.api.angle(),
    u: client.api.uint(8),
    s: client.api.string(4),
    nums: client.api.array(client.api.uint(8), 3),
    names: client.api.array(client.api.string(2), 2),
    flags: client.api.array(client.api.bool(), 4),
    vs: client.api.array(client.api.vector(), 2),
  }
  const message = client.api.message("types", schema)
  const data = {
    f: 1.5,
    b: true,
    v: { x: 1, y: 2, z: 3 },
    a: { p: 4, y: 5, r: 6 },
    u: 7,
    s: "hi",
    nums: [1, 2, 3],
    names: ["a", ""],
    flags: [true, false, true],
    vs: [
      { x: 1, y: 2, z: 3 },
      { x: -1, y: 0, z: 0.5 },
    ],
  }
  message.sendToServer(data)
  const { channel, payload: entries } = client.packet()
  assert.equal(channel, "test.types")
  // Object.keys(schema).sort() order: a, b, f, flags, names, nums, s, u, v, vs.
  const kinds = entries.map((entry) => entry.kind)
  assert.deepEqual(kinds, [
    "angle",
    "bool",
    "float",
    "uint",
    "bool",
    "bool",
    "bool",
    "uint",
    "uint",
    "data",
    "uint",
    "uint",
    "uint",
    "uint",
    "uint",
    "uint",
    "data",
    "uint",
    "vector",
    "uint",
    "vector",
    "vector",
  ])
  assert.equal(entries[3].bits, 3) // array(bools, 4) length prefix
  assert.equal(entries[3].value, 3)
  assert.equal(entries[7].bits, 2) // array(strings, 2) length prefix
  assert.equal(entries[8].bits, 16)
  assert.equal(entries[10].bits, 16)
  assert.equal(entries[11].bits, 2) // array(uints, 3) length prefix
  assert.equal(entries[19].bits, 2) // array(vectors, 2) length prefix

  // The server schema uses the same wire order and decodes the same payload.
  const serverSchema = {
    f: server.api.float(),
    b: server.api.bool(),
    v: server.api.vector(),
    a: server.api.angle(),
    u: server.api.uint(8),
    s: server.api.string(4),
    nums: server.api.array(server.api.uint(8), 3),
    names: server.api.array(server.api.string(2), 2),
    flags: server.api.array(server.api.bool(), 4),
    vs: server.api.array(server.api.vector(), 2),
  }
  const received = server.api.message("types", serverSchema)
  const sender = { IsPlayer: () => true }
  let delivered: any
  received.onServer((_player: unknown, value: unknown) => {
    delivered = value
  })
  server.deliver("test.types", entries, bitsOf(entries), sender)
  assert.deepEqual(JSON.parse(JSON.stringify(delivered)), data)
  // Mixed native widths, including array elements, with padding in BytesLeft.
  const mixed = entries.map((entry) => ({ ...entry }))
  mixed[0].bits = 3
  mixed[0].value = { p: 0, y: 0, r: 0 }
  mixed[18].bits = 69
  mixed[18].value = { x: 1.5, y: 2.25, z: 3.125 }
  mixed[21].bits = 28
  delivered = undefined
  server.deliver("test.types", mixed, bitsOf(mixed) - 1, sender)
  server.deliver("test.types", mixed, bitsOf(mixed) + 1, sender)
  assert.equal(delivered, undefined)
  server.deliver("test.types", mixed, bitsOf(mixed), sender)
  assert.deepEqual(JSON.parse(JSON.stringify(delivered)), { ...data, a: mixed[0].value, v: mixed[18].value })
  assert.equal(server.names[0], "test.types")
  client.stop()
  server.stop()
})

test("network v2 rejects bad values before net.Start and bad packets on receive", () => {
  const client = peer(false)
  const message = client.api.message("bad", {
    f: client.api.float(),
    b: client.api.bool(),
    v: client.api.vector(),
    a: client.api.angle(),
    s: client.api.string(2),
    nums: client.api.array(client.api.uint(8), 2),
    flags: client.api.array(client.api.bool(), 2),
  })
  const good = {
    f: 1,
    b: false,
    v: { x: 0, y: 0, z: 0 },
    a: { p: 0, y: 0, r: 0 },
    s: "ok",
    nums: [1, 2],
    flags: [true, false],
  }
  const bad = [
    { ...good, f: NaN },
    { ...good, f: Infinity },
    { ...good, f: "1" },
    { ...good, f: 1e39 },
    { ...good, f: -1e39 },
    { ...good, f: Number.MAX_VALUE },
    { ...good, b: 1 },
    { ...good, v: { x: 1, y: 2 } },
    { ...good, v: null },
    { ...good, a: { p: 1, y: 2, z: 3 } },
    { ...good, a: { x: 1, y: 2, z: 3 } },
    { ...good, s: "abc" },
    { ...good, s: 1 },
    { ...good, nums: [1, 2, 3] },
    { ...good, nums: "12" },
    { ...good, nums: [1.5] },
    { ...good, flags: [true, 1] },
    { ...good, flags: null },
  ]
  for (const value of bad) assert.throws(() => message.sendToServer(value))
  // Rejected payloads must not open or partially fill an outgoing buffer.
  assert.deepEqual(client.packet(), { payload: [], channel: "" })
  message.sendToServer(good)
  client.stop()

  const server = peer(true)
  const receiver = server.api.message("bad", {
    f: server.api.float(),
    b: server.api.bool(),
    v: server.api.vector(),
    a: server.api.angle(),
    s: server.api.string(2),
    nums: server.api.array(server.api.uint(8), 2),
    flags: server.api.array(server.api.bool(), 2),
  })
  const sender = { IsPlayer: () => true }
  const accepted: unknown[] = []
  receiver.onServer((_player: unknown, value: unknown) => accepted.push(value))
  // Valid entries are produced by a client, then corrupted for each case.
  const client2 = peer(false)
  const message2 = client2.api.message("bad", {
    f: client2.api.float(),
    b: client2.api.bool(),
    v: client2.api.vector(),
    a: client2.api.angle(),
    s: client2.api.string(2),
    nums: client2.api.array(client2.api.uint(8), 2),
    flags: client2.api.array(client2.api.bool(), 2),
  })
  message2.sendToServer(good)
  const entries = client2.packet().payload
  const total = bitsOf(entries)
  const deliver = (items: Entry[], bits = bitsOf(items)) => {
    server.deliver("test.bad", items, bits, sender)
    server.tick() // fresh rate-limit window so every malformed shape is read
  }
  deliver(entries, total - 1) // truncated by one bit
  deliver(entries, total + 1) // trailing bit
  deliver(entries, 100000) // oversized length
  deliver(entries.slice(0, -1)) // truncated before the last field
  const badFloat = entries.map((entry) => ({ ...entry }))
  badFloat[2] = { ...badFloat[2], value: NaN }
  deliver(badFloat)
  const badBool = entries.map((entry) => ({ ...entry }))
  badBool[1] = { ...badBool[1], value: 1 }
  deliver(badBool)
  const badVector = entries.map((entry) => ({ ...entry }))
  badVector[11] = { ...badVector[11], value: { x: 1, y: 2 } }
  deliver(badVector)
  const badStringLength = entries.map((entry) => ({ ...entry }))
  const stringLength = badStringLength.findIndex((entry) => entry.kind === "uint" && entry.bits === 16)
  badStringLength[stringLength] = { ...badStringLength[stringLength], value: 3 }
  deliver(badStringLength)
  const badArray = entries.map((entry) => ({ ...entry }))
  // Entry 6 is the nums length prefix (keys: a, b, f, flags, nums, s, v).
  badArray[6] = { ...badArray[6], value: 3 }
  deliver(badArray)
  assert.equal(accepted.length, 0)
  deliver(entries, total)
  assert.equal(accepted.length, 1)
  client2.stop()
  server.stop()
})

test("network v2 enforces the total schema bit budget and keeps channel naming", () => {
  const client = peer(false)
  assert.throws(() => client.api.array(client.api.uint(8), 0))
  assert.throws(() => client.api.array(client.api.uint(8), 4097))
  assert.throws(() => client.api.message("large", { items: client.api.array(client.api.uint(16), 4096) }))
  assert.throws(() =>
    client.api.message("large-vectors", { items: client.api.array(client.api.vector(), 475) }),
  )
  const message = client.api.message("array-channel", { items: client.api.array(client.api.uint(8), 5) })
  message.sendToServer({ items: [1, 2] })
  assert.equal(client.packet().channel, "test.array-channel")
  assert.ok(client.names.length === 0) // client does not register a network string
  client.stop()
})

test("versioned records and arrays preserve sorted layouts and reject invalid packets", () => {
  const client = peer(false),
    server = peer(true)
  const schema = (api: any) => ({
    rows: api.array(api.record({ label: api.string(4), id: api.uint(8) }), 3),
    meta: api.record({ n: api.uint(8), ok: api.bool() }),
  })
  const send = client.api.message("records", schema(client.api), { version: 3 })
  const receive = server.api.message("records", schema(server.api), { version: 3 })
  const value = {
    rows: [
      { id: 8, label: "a" },
      { id: 9, label: "" },
    ],
    meta: { n: 2, ok: true },
  }
  let received: unknown
  const sender = { IsPlayer: () => true }
  receive.onServer((_ply: unknown, data: unknown) => {
    received = data
  })
  for (const bad of [
    { ...value, rows: [{ id: 256, label: "a" }] },
    { ...value, meta: { n: 2 } },
    { ...value, rows: [{ id: 1, label: "long!" }] },
  ])
    assert.throws(() => send.sendToServer(bad))
  assert.deepEqual(client.packet().payload, [])
  send.sendToServer(value)
  const packet = client.packet().payload
  assert.deepEqual(
    packet.map((e) => [e.kind, e.bits, e.value]),
    [
      ["uint", 16, 3],
      ["uint", 8, 2],
      ["bool", 1, true],
      ["uint", 2, 2],
      ["uint", 8, 8],
      ["uint", 16, 1],
      ["data", 8, "a"],
      ["uint", 8, 9],
      ["uint", 16, 0],
    ],
  )
  const wrongVersion = packet.map((e) => ({ ...e }))
  wrongVersion[0].value = 2
  server.deliver("test.records", wrongVersion, bitsOf(packet), sender)
  server.deliver("test.records", packet, bitsOf(packet) - 1, sender)
  server.deliver("test.records", packet, bitsOf(packet) + 1, sender)
  assert.equal(received, undefined)
  server.deliver("test.records", packet, bitsOf(packet), sender)
  assert.deepEqual(JSON.parse(JSON.stringify(received)), value)
  assert.throws(() => client.api.message("badversion", { n: client.api.uint(8) }, { version: 65536 }))
  assert.throws(() => client.api.record({}))
  let nested = client.api.record({ n: client.api.uint(1) })
  for (let i = 0; i < 3; i++) nested = client.api.record({ nested })
  assert.throws(() => client.api.record({ nested }), /depth/)
  const original = client.api.uint(8)
  const immutable = client.api.record({ n: original })
  original.max = 0
  original.bits = 1
  const snap = client.api.message("copied", { r: immutable })
  immutable.entries[0].field.max = 0
  snap.sendToServer({ r: { n: 8 } })
  assert.deepEqual(
    client.packet().payload.map((e) => [e.bits, e.value]),
    [[8, 8]],
  )
  client.stop()
  server.stop()
})

test("RPC bounds pending work, isolates senders, ignores replay and stale replies, cancels and times out", () => {
  const global = {}
  const client = peer(false, global),
    server = peer(true)
  const endpoint = (api: any) =>
    api.rpc(
      "echo",
      { n: api.uint(8) },
      { value: api.uint(16) },
      { timeout: 1, maxPending: 2, version: 4, perSecond: 20 },
    )
  const a = endpoint(client.api),
    b = endpoint(server.api)
  const firstSender = { IsPlayer: () => true },
    secondSender = { IsPlayer: () => true }
  let handled = 0
  b.handle((ply: unknown, value: any) => {
    assert.ok(ply === firstSender || ply === secondSender)
    handled++
    return { value: value.n * 2 }
  })
  const results: any[] = []
  const call = (value: number) => {
    const cancel = a.call({ n: value }, (result: any) => results.push(result))
    return { cancel, packet: client.packet().payload }
  }
  const first = call(5),
    second = call(9)
  const decode = (packet: Entry[], sender = firstSender) => {
    server.deliver("test.echo.request", packet, bitsOf(packet), sender)
    assert.equal(server.target(), sender)
    return server.packet().payload
  }
  const reply1 = decode(first.packet),
    reply2 = decode(second.packet)
  server.deliver("test.echo.request", first.packet, bitsOf(first.packet), firstSender)
  assert.equal(handled, 2)
  decode(first.packet, secondSender)
  assert.equal(handled, 3)
  a.call({ n: 1 }, (r: any) => results.push(r))
  const respond = (packet: Entry[]) => client.deliver("test.echo.response", packet, bitsOf(packet))
  respond(reply2)
  respond(reply1)
  respond(reply1)
  assert.deepEqual(JSON.parse(JSON.stringify(results)), [
    { ok: false, reason: "busy" },
    { ok: true, value: { value: 18 } },
    { ok: true, value: { value: 10 } },
  ])
  assert.equal(client.timers.size, 0)
  const cancelled = call(3)
  cancelled.cancel()
  cancelled.cancel()
  respond(decode(cancelled.packet))
  assert.equal(results.at(-1).reason, "cancelled")
  const timed = call(4)
  const late = decode(timed.packet)
  client.tick()
  respond(late)
  assert.equal(results.at(-1).reason, "timeout")
  assert.throws(() => a.call({ n: 999 }, () => {}))
  assert.equal(client.timers.size, 0)
  const inFlight = call(7)
  const old = decode(inFlight.packet)
  client.stop()
  assert.equal(results.at(-1).reason, "cancelled")
  const reloaded = peer(false, global)
  const next = endpoint(reloaded.api)
  let complete: any
  next.call({ n: 8 }, (r: any) => {
    complete = r
  })
  const fresh = reloaded.packet().payload
  assert.notEqual(fresh[1].value, inFlight.packet[1].value)
  reloaded.deliver("test.echo.response", old, bitsOf(old))
  assert.equal(complete, undefined)
  const newReply = decode(fresh)
  reloaded.deliver("test.echo.response", newReply, bitsOf(newReply))
  assert.equal((complete as any)?.value?.value, 16)
  reloaded.stop()
  server.stop()
})

test("network v2 types infer payloads and reject wrong field types", () => {
  const source = `
      import { Network } from "@weld/network"
      import type { Vector, Angle } from "@weld/core"
      declare const v: Vector
      declare const a: Angle
      const msg = Network.message("types", {
        f: Network.float(),
        b: Network.bool(),
        v: Network.vector(),
        a: Network.angle(),
        flags: Network.array(Network.bool(), 2),
        nums: Network.array(Network.uint(8), 4),
        names: Network.array(Network.string(8), 2),
      })
      // @ts-expect-error float is numeric
      msg.sendToServer({ f: "1", b: true, v, a, flags: [true], nums: [1], names: ["a"] })
      msg.sendToServer({ f: 1, b: true, v, a, flags: [true], nums: [1], names: ["a"] })
      msg.onServer((_player, data) => {
        const f: number = data.f
        const b: boolean = data.b
        const vv: Vector = data.v
        const aa: Angle = data.a
        const flags: boolean[] = data.flags
        const nums: number[] = data.nums
        const names: string[] = data.names
        void f; void b; void vv; void aa; void flags; void nums; void names
      })
      // @ts-expect-error nested arrays are not supported
      const nested = Network.array(Network.array(Network.uint(8), 2), 2)
      void nested
      const records = Network.message("records", { rows: Network.array(Network.record({ id: Network.uint(8), ok: Network.bool() }), 4) }, { version: 2 })
      records.sendToServer({ rows: [{ id: 1, ok: true }] })
      // @ts-expect-error missing boolean in a record
      records.sendToServer({ rows: [{ id: 1 }] })
      records.onServer((_, data) => { const id: number = data.rows[0].id; void id })
      const rpc = Network.rpc("echo",{n:Network.uint(8)},{value:Network.string(8)})
      rpc.handle((_,input)=>({value:String(input.n)}))
      rpc.call({n:1},result=>{if(result.ok){const s:string=result.value.value;void s}})
      // @ts-expect-error invalid RPC request
      rpc.call({n:"1"},()=>{})
    `
  const probe = resolve("probe.ts")
  const opts: ts.CompilerOptions = {
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    module: ts.ModuleKind.ESNext,
    strict: true,
    experimentalDecorators: true,
    types: [],
    lib: ["lib.es2020.d.ts"],
    target: ts.ScriptTarget.ES2020,
    paths: { "@weld/*": [resolve("packages/*/index.ts")] },
  }
  const host = ts.createCompilerHost(opts)
  const get = host.getSourceFile
  host.getSourceFile = (name, target, ...rest) =>
    name === probe ? ts.createSourceFile(name, source, target, true) : get(name, target, ...rest)
  const program = ts.createProgram([probe], opts, host)
  const errors = ts.getPreEmitDiagnostics(program)
  assert.deepEqual(
    errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n")),
    [],
  )
})

test("network keeps the one/two-field specialized layout and the wide uint/string path", () => {
  const client = peer(false),
    server = peer(true)
  const one = client.api.message("one", { a: client.api.uint(8) })
  one.sendToServer({ a: 5 })
  assert.deepEqual(
    client.packet().payload.map((e) => [e.kind, e.bits, e.value]),
    [["uint", 8, 5]],
  )

  const two = client.api.message("two", { item: client.api.string(2), amount: client.api.uint(16) })
  two.sendToServer({ item: "hi", amount: 7 })
  const twoEntries = client.packet().payload
  // Keys sort as amount, item: uint16 value, string length, then the data.
  assert.deepEqual(
    twoEntries.map((e) => e.kind),
    ["uint", "uint", "data"],
  )
  assert.deepEqual(
    twoEntries.map((e) => e.bits),
    [16, 16, 16],
  )

  const wide = client.api.message("wide", {
    padding: client.api.uint(4),
    small: client.api.uint(8),
    text: client.api.string(2),
  })
  wide.sendToServer({ padding: 1, small: 2, text: "hi" })
  const wideEntries = client.packet().payload
  assert.deepEqual(
    wideEntries.map((e) => e.kind),
    ["uint", "uint", "uint", "data"],
  )
  assert.deepEqual(
    wideEntries.map((e) => e.bits),
    [4, 8, 16, 16],
  )

  const received = server.api.message("wide", {
    padding: server.api.uint(4),
    small: server.api.uint(8),
    text: server.api.string(2),
  })
  let delivered: unknown
  received.onServer((_player: unknown, value: unknown) => {
    delivered = value
  })
  server.deliver("test.wide", wideEntries, bitsOf(wideEntries), { IsPlayer: () => true })
  assert.deepEqual(JSON.parse(JSON.stringify(delivered)), { padding: 1, small: 2, text: "hi" })
  client.stop()
  server.stop()
})

test("compiled network v2 addon round-trips new fields under Lua 5.1/LuaJIT", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld netv2 "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, "src"), { recursive: true })
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]
name = "network-probe"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
weld-network = "0.1"
`,
  )
  writeFileSync(
    join(dir, "src/index.ts"),
    `
      import { Addon, Client, Command, Logger, Server } from "@weld/core"
      import { Network } from "@weld/network"

      const Types = Network.message("types", {
        f: Network.float(),
        b: Network.bool(),
        v: Network.vector(),
        a: Network.angle(),
        nums: Network.array(Network.uint(8), 3),
        names: Network.array(Network.string(2), 2),
        flags: Network.array(Network.bool(), 4),
        rows: Network.array(Network.record({id: Network.uint(8), ok: Network.bool()}), 2),
      }, {version: 7})

      @Client()
      @Addon({ name: "Net client" })
      export class NetClient {
        @Command("net_send")
        send() {
          Types.sendToServer({
            f: 1.5, b: true, v: Vector(0, 0, 0), a: Angle(4.5, 5.5, 6.5),
            nums: [1, 2, 3], names: ["a", ""], flags: [true, false, true], rows: [{id:9,ok:true}],
          })
        }
      }

      @Server()
      @Addon({ name: "Net server" })
      export class NetServer {
        onStart() {
          Types.onServer((_player, data) => {
            let flags = ""
            for (const flag of data.flags) flags += flag ? "1" : "0"
            let nums = ""
            for (const value of data.nums) nums += (nums.length > 0 ? "," : "") + value
            let names = ""
            for (const value of data.names) names += (names.length > 0 ? "|" : "") + value
            Logger.info("GOT " + data.f + " " + (data.b ? "T" : "F") + " "
              + data.v.x + "," + data.v.y + "," + data.v.z + " "
              + data.a.p + "," + data.a.y + "," + data.a.r + " "
              + nums + " " + names + " " + flags + " " + data.rows[0].id + " " + (data.rows[0].ok ? "T" : "F"))
          })
        }
      }
    `,
  )
  execFileSync(process.execPath, [resolve("bin/weld.mjs"), "build", "--release"], {
    cwd: dir,
    stdio: ["ignore", "pipe", "pipe"],
  })
  const interpreters = process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]
  let ran = 0
  for (const lua of interpreters) {
    const result = spawnSync(lua, ["tests/network-v2.lua", dir], { encoding: "utf8" })
    if (result.error) {
      if ((result.error as NodeJS.ErrnoException).code === "ENOENT") continue
      throw result.error
    }
    assert.equal(result.status, 0, `${lua}: ${result.stderr}\n${result.stdout}`)
    assert.match(result.stdout, /NETWORK_V2_LUA_OK/)
    ran++
  }
  assert.ok(ran, "Install lua5.1 or luajit, or set WELD_LUA, to run the compiled network probe")
})

test("compiled RPC request lifecycle runs through two isolated Lua realms", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld rpc "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, "src"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname="rpc-probe"\nversion="0.1.0"\ntype="addon"\nentry="src/index.ts"\n\n[dependencies]\nweld-core="0.1"\nweld-network="0.1"\n`,
  )
  writeFileSync(
    join(dir, "src/index.ts"),
    `
import { Addon, Client, Server, Command, type Player } from "@weld/core"
import { Network } from "@weld/network"
const Wallet=Network.replica("balance",{total:Network.uint(16)},{add:Network.uint(8)})
const Delayed=Network.rpc("later",{n:Network.uint(8)},{value:Network.uint(16)},{timeout:1,maxPending:1,perSecond:100})
const Echo=Network.rpc("echo",{n:Network.uint(8)},{value:Network.uint(16)},{timeout:1,maxPending:2,perSecond:100})
@Client() @Addon({name:"client"}) export class C {
  private n=0
  private cancel?: (this:void)=>void
  onStart(){
    Wallet.subscribe((state,patch)=>({total:state.total+patch.add}),
      state=>print("balance "+state.total),()=>print("resync"))
  }
  @Command("rpc_call") call(){this.cancel=Echo.call({n:++this.n},result=>print("RPC "+(result.ok?String(result.value.value):result.reason)))}
  @Command("rpc_later") later(){Delayed.call({n:3}, result=>print(result.ok?"DELAYED "+result.value.value:result.reason))}
  @Command("rpc_cancel") stop(){this.cancel?.()}
}
@Server() @Addon({name:"server"}) export class S {
  private reply?: (this:void,value:{value:number})=>boolean
  @Command("rpc_publish") publish(ply:Player){Wallet.publish(ply,1,{total:5})}
  @Command("rpc_update") update(ply:Player){Wallet.update(ply,2,{add:4})}
  @Command("rpc_finish") finish(){print(this.reply?.({value:42})?"sent":"ignored")}
  onStart(){
    Delayed.handleAsync((_,input,reply)=>{this.reply=reply})
    Echo.handle((_,input)=>{print("HANDLED");return {value:input.n*2}})}
}
`,
  )
  execFileSync(process.execPath, [resolve("bin/weld.mjs"), "build", "--release"], {
    cwd: dir,
    stdio: ["ignore", "pipe", "pipe"],
  })
  for (const vm of process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]) {
    const result = spawnSync(vm, ["tests/rpc.lua", dir], { encoding: "utf8" })
    assert.ifError(result.error)
    assert.equal(result.status, 0, vm + ": " + result.stderr + result.stdout)
    assert.match(result.stdout, /RPC_LUA_OK/)
  }
})

test("replication orders patches across wrap, coalesces gaps, and counts traffic only when enabled", () => {
  const server = peer(true),
    client = peer(false)
  const channel = (api: any) => api.replica("wallet", { balance: api.uint(16) }, { add: api.uint(8) })
  const writer = channel(server.api),
    reader = channel(client.api)
  const data: number[] = []
  let gaps = 0
  const refresh = reader.subscribe(
    (state: { balance: number }, change: { add: number }) => ({ balance: state.balance + change.add }),
    (state: { balance: number }) => data.push(state.balance),
    () => gaps++,
  )
  const deliver = () => {
    const { payload, channel } = server.packet()
    client.deliver(channel, payload, bitsOf(payload))
  }
  const ply = {}
  writer.update(ply, 1, { add: 4 })
  deliver()
  assert.equal(gaps, 1)
  assert.equal(Object.keys(client.api.traffic()).length, 0)
  server.api.monitor()
  client.api.monitor()
  writer.publish(ply, 4294967295, { balance: 10 })
  deliver()
  writer.update(ply, 0, { add: 5 })
  deliver()
  deliver()
  writer.update(ply, 2, { add: 10 })
  deliver()
  deliver()
  assert.equal(gaps, 2)
  writer.publish(ply, 2, { balance: 40 })
  deliver()
  writer.publish(ply, 1, { balance: 20 })
  deliver()
  assert.deepEqual(data, [10, 15, 40])
  const stats = client.api.traffic()["test.wallet.delta"]
  assert.equal(stats.received, 4)
  assert.equal(stats.readBits, 224)
  assert.equal(server.api.traffic()["test.wallet.delta"].writtenBits, 112)
  refresh()
  assert.equal(gaps, 3)
  client.api.monitor(false)
  server.api.monitor(false)
  assert.equal(Object.keys(client.api.traffic()).length, 0)
})
