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
function peer(server: boolean) {
    const source = readFileSync("packages/network/index.ts", "utf8")
    const js = ts.transpileModule(source, { compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
    }}).outputText
    const sdk: { Network: any } = { Network: undefined }
    const names: string[] = []
    const receivers = new Map<string, Receiver | undefined>()
    const cleanups: (() => void)[] = []
    let payload: Entry[] = []
    let channel = ""
    let now = 0
    let startFails = false
    const shift = (kind: string, bits: number) => {
        const entry = payload.shift()
        assert.ok(entry, `missing ${kind}`)
        assert.equal(entry.kind, kind)
        assert.equal(entry.bits, bits)
        return entry
    }
    const net = {
        Start(name: string) {
            if (startFails) return false
            channel = name
            payload = []
            return true
        },
        WriteUInt(value: number, bits: number) { payload.push({ kind: "uint", bits, value }) },
        WriteData(value: string, size: number) { payload.push({ kind: "data", bits: size * 8, value }) },
        WriteFloat(value: number) { payload.push({ kind: "float", bits: 32, value }) },
        WriteBool(value: boolean) { payload.push({ kind: "bool", bits: 1, value }) },
        WriteVector(value: unknown) { payload.push({ kind: "vector", bits: 54, value }) },
        WriteAngle(value: unknown) { payload.push({ kind: "angle", bits: 54, value }) },
        ReadUInt(bits: number) { return shift("uint", bits).value as number },
        ReadData(size: number) { return shift("data", size * 8).value as string },
        ReadFloat() { return shift("float", 32).value as number },
        ReadBool() { return shift("bool", 1).value as boolean },
        ReadVector() { return shift("vector", 54).value },
        ReadAngle() { return shift("angle", 54).value },
        SendToServer() { assert.equal(server, false) },
        Send() { assert.equal(server, true) },
        Receive(name: string, fn?: Receiver) { receivers.set(name, fn) },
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
        exports: sdk, SERVER: server, CLIENT: !server, net,
        util: { AddNetworkString(name: string) { names.push(name) } },
        SysTime: () => now, IsValid: (obj: unknown) => !!obj,
        isvector: isVector, isangle: isAngle,
        __forgeId: "test", __forgeCleanup: (fn: () => void) => cleanups.push(fn),
    })
    const api = sdk.Network
    return {
        api, names, receivers,
        packet() { return { payload, channel } },
        send(channelName: string, entries: Entry[]) {
            payload = entries.map(entry => ({ ...entry }))
            channel = channelName
        },
        deliver(channelName: string, entries: Entry[], bits: number, sender?: { IsPlayer: () => boolean }) {
            payload = entries.map(entry => ({ ...entry }))
            receivers.get(channelName)!(bits, sender)
        },
        tick() { now++ },
        setStartFails(value: boolean) { startFails = value },
        stop() { cleanups.forEach(fn => fn()) },
    }
}

function bitsOf(entries: Entry[]) {
    return entries.reduce((total, entry) => total + entry.bits, 0)
}

test("network v2 encodes sorted float, bool, vector, angle and bounded array fields", () => {
    const server = peer(true), client = peer(false)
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
        f: 1.5, b: true, v: { x: 1, y: 2, z: 3 }, a: { p: 4, y: 5, r: 6 },
        u: 7, s: "hi", nums: [1, 2, 3], names: ["a", ""], flags: [true, false, true],
        vs: [{ x: 1, y: 2, z: 3 }, { x: -1, y: 0, z: 0.5 }],
    }
    message.sendToServer(data)
    const { channel, payload: entries } = client.packet()
    assert.equal(channel, "test.types")
    // Object.keys(schema).sort() order: a, b, f, flags, names, nums, s, u, v, vs.
    const kinds = entries.map(entry => entry.kind)
    assert.deepEqual(kinds, [
        "angle", "bool", "float",
        "uint", "bool", "bool", "bool",
        "uint", "uint", "data", "uint",
        "uint", "uint", "uint", "uint",
        "uint", "data", "uint",
        "vector",
        "uint", "vector", "vector",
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
    received.onServer((_player: unknown, value: unknown) => { delivered = value })
    server.deliver("test.types", entries, bitsOf(entries), sender)
    assert.deepEqual(JSON.parse(JSON.stringify(delivered)), data)
    assert.equal(server.names[0], "test.types")
    client.stop(); server.stop()
})

test("network v2 rejects bad values before net.Start and bad packets on receive", () => {
    const client = peer(false)
    const message = client.api.message("bad", {
        f: client.api.float(), b: client.api.bool(), v: client.api.vector(),
        a: client.api.angle(), s: client.api.string(2),
        nums: client.api.array(client.api.uint(8), 2),
        flags: client.api.array(client.api.bool(), 2),
    })
    const good = {
        f: 1, b: false, v: { x: 0, y: 0, z: 0 }, a: { p: 0, y: 0, r: 0 },
        s: "ok", nums: [1, 2], flags: [true, false],
    }
    const bad = [
        { ...good, f: NaN }, { ...good, f: Infinity }, { ...good, f: "1" },
        { ...good, f: 1e39 }, { ...good, f: -1e39 }, { ...good, f: Number.MAX_VALUE },
        { ...good, b: 1 }, { ...good, v: { x: 1, y: 2 } }, { ...good, v: null },
        { ...good, a: { p: 1, y: 2, z: 3 } }, { ...good, a: { x: 1, y: 2, z: 3 } },
        { ...good, s: "abc" }, { ...good, s: 1 },
        { ...good, nums: [1, 2, 3] }, { ...good, nums: "12" }, { ...good, nums: [1.5] },
        { ...good, flags: [true, 1] }, { ...good, flags: null },
    ]
    for (const value of bad) assert.throws(() => message.sendToServer(value))
    // Rejected payloads must not open or partially fill an outgoing buffer.
    assert.deepEqual(client.packet(), { payload: [], channel: "" })
    message.sendToServer(good)
    client.stop()

    const server = peer(true)
    const receiver = server.api.message("bad", {
        f: server.api.float(), b: server.api.bool(), v: server.api.vector(),
        a: server.api.angle(), s: server.api.string(2),
        nums: server.api.array(server.api.uint(8), 2),
        flags: server.api.array(server.api.bool(), 2),
    })
    const sender = { IsPlayer: () => true }
    const accepted: unknown[] = []
    receiver.onServer((_player: unknown, value: unknown) => accepted.push(value))
    // Valid entries are produced by a client, then corrupted for each case.
    const client2 = peer(false)
    const message2 = client2.api.message("bad", {
        f: client2.api.float(), b: client2.api.bool(), v: client2.api.vector(),
        a: client2.api.angle(), s: client2.api.string(2),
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
    const badFloat = entries.map(entry => ({ ...entry }))
    badFloat[2] = { ...badFloat[2], value: NaN }
    deliver(badFloat)
    const badBool = entries.map(entry => ({ ...entry }))
    badBool[1] = { ...badBool[1], value: 1 }
    deliver(badBool)
    const badVector = entries.map(entry => ({ ...entry }))
    badVector[11] = { ...badVector[11], value: { x: 1, y: 2 } }
    deliver(badVector)
    const badStringLength = entries.map(entry => ({ ...entry }))
    const stringLength = badStringLength.findIndex(entry => entry.kind === "uint" && entry.bits === 16)
    badStringLength[stringLength] = { ...badStringLength[stringLength], value: 3 }
    deliver(badStringLength)
    const badArray = entries.map(entry => ({ ...entry }))
    // Entry 6 is the nums length prefix (keys: a, b, f, flags, nums, s, v).
    badArray[6] = { ...badArray[6], value: 3 }
    deliver(badArray)
    assert.equal(accepted.length, 0)
    deliver(entries, total)
    assert.equal(accepted.length, 1)
    client2.stop(); server.stop()
})

test("network v2 enforces the total schema bit budget and keeps channel naming", () => {
    const client = peer(false)
    assert.throws(() => client.api.array(client.api.uint(8), 0))
    assert.throws(() => client.api.array(client.api.uint(8), 4097))
    assert.throws(() => client.api.message("large", { items: client.api.array(client.api.uint(16), 4096) }))
    const message = client.api.message("array-channel", { items: client.api.array(client.api.uint(8), 5) })
    message.sendToServer({ items: [1, 2] })
    assert.equal(client.packet().channel, "test.array-channel")
    assert.ok(client.names.length === 0) // client does not register a network string
    client.stop()
})

test("network v2 types infer payloads and reject wrong field types", () => {
    const source = `
      import { Network } from "@forge/network"
      import type { Vector, Angle } from "@forge/core"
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
    `
    const probe = resolve("probe.ts")
    const opts: ts.CompilerOptions = {
        moduleResolution: ts.ModuleResolutionKind.Bundler, module: ts.ModuleKind.ESNext,
        strict: true, experimentalDecorators: true, types: [], lib: ["lib.es2020.d.ts"],
        target: ts.ScriptTarget.ES2020, paths: { "@forge/*": [resolve("packages/*/index.ts")] },
    }
    const host = ts.createCompilerHost(opts)
    const get = host.getSourceFile
    host.getSourceFile = (name, target, ...rest) =>
        name === probe ? ts.createSourceFile(name, source, target, true) : get(name, target, ...rest)
    const program = ts.createProgram([probe], opts, host)
    const errors = ts.getPreEmitDiagnostics(program)
    assert.deepEqual(errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")), [])
})

test("network keeps the one/two-field specialized layout and the wide uint/string path", () => {
    const client = peer(false), server = peer(true)
    const one = client.api.message("one", { a: client.api.uint(8) })
    one.sendToServer({ a: 5 })
    assert.deepEqual(client.packet().payload.map(e => [e.kind, e.bits, e.value]), [["uint", 8, 5]])

    const two = client.api.message("two", { item: client.api.string(2), amount: client.api.uint(16) })
    two.sendToServer({ item: "hi", amount: 7 })
    const twoEntries = client.packet().payload
    // Keys sort as amount, item: uint16 value, string length, then the data.
    assert.deepEqual(twoEntries.map(e => e.kind), ["uint", "uint", "data"])
    assert.deepEqual(twoEntries.map(e => e.bits), [16, 16, 16])

    const wide = client.api.message("wide", {
        padding: client.api.uint(4), small: client.api.uint(8), text: client.api.string(2),
    })
    wide.sendToServer({ padding: 1, small: 2, text: "hi" })
    const wideEntries = client.packet().payload
    assert.deepEqual(wideEntries.map(e => e.kind), ["uint", "uint", "uint", "data"])
    assert.deepEqual(wideEntries.map(e => e.bits), [4, 8, 16, 16])

    const received = server.api.message("wide", {
        padding: server.api.uint(4), small: server.api.uint(8), text: server.api.string(2),
    })
    let delivered: unknown
    received.onServer((_player: unknown, value: unknown) => { delivered = value })
    server.deliver("test.wide", wideEntries, bitsOf(wideEntries), { IsPlayer: () => true })
    assert.deepEqual(JSON.parse(JSON.stringify(delivered)), { padding: 1, small: 2, text: "hi" })
    client.stop(); server.stop()
})

test("compiled network v2 addon round-trips new fields under Lua 5.1/LuaJIT", t => {
    const dir = mkdtempSync(join(tmpdir(), "forge netv2 "))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    mkdirSync(join(dir, "src"), { recursive: true })
    writeFileSync(join(dir, "Forge.toml"), `[package]
name = "network-probe"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
forge-core = "0.1"
forge-network = "0.1"
`)
    writeFileSync(join(dir, "src/index.ts"), `
      import { Addon, Client, Command, Logger, Server } from "@forge/core"
      import { Network } from "@forge/network"

      const Types = Network.message("types", {
        f: Network.float(),
        b: Network.bool(),
        v: Network.vector(),
        a: Network.angle(),
        nums: Network.array(Network.uint(8), 3),
        names: Network.array(Network.string(2), 2),
        flags: Network.array(Network.bool(), 4),
      })

      @Client()
      @Addon({ name: "Net client" })
      export class NetClient {
        @Command("net_send")
        send() {
          Types.sendToServer({
            f: 1.5, b: true, v: Vector(1, 2, 3), a: Angle(4, 5, 6),
            nums: [1, 2, 3], names: ["a", ""], flags: [true, false, true],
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
              + nums + " " + names + " " + flags)
          })
        }
      }
    `)
    execFileSync(process.execPath, [resolve("bin/forge.mjs"), "build", "--release"], {
        cwd: dir, stdio: ["ignore", "pipe", "pipe"],
    })
    const interpreters = process.env.FORGE_LUA ? [process.env.FORGE_LUA] : ["lua5.1", "luajit"]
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
    assert.ok(ran, "Install lua5.1 or luajit, or set FORGE_LUA, to run the compiled network probe")
})
