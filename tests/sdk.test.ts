import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import ts from "typescript"

type Player = { IsPlayer: () => boolean }
type Receiver = (bits: number, sender?: Player) => void
type Data = { item: string; amount: number }
interface Channel<D = Data> {
  sendToServer(data: D): void
  sendToClient(target: Player, data: D): void
  onServer(fn: (sender: Player, data: D) => void): void
  onClient(fn: (data: D) => void): void
}
interface Api {
  uint(bits: number): { kind: "uint" }
  string(max: number): { kind: "string" }
  message<S extends Record<string, { kind: "uint" | "string" }>>(
    name: string,
    schema: S,
    options?: { direction?: string; perSecond?: number },
  ): Channel<{ [K in keyof S]: S[K]["kind"] extends "uint" ? number : string }>
}

// Independent JS execution catches logic errors even before the Lua build.
// The Lua test separately verifies generated calling conventions and byte lengths.
function peer(server: boolean) {
  const source = readFileSync("packages/network/index.ts", "utf8")
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText
  const sdk = {} as { Network: Api }
  const names: string[] = []
  const receivers = new Map<string, Receiver | undefined>()
  const cleanups: (() => void)[] = []
  let payload: (string | number)[] = []
  let channel = ""
  let now = 0
  let startFails = false
  const net = {
    Start(name: string) {
      if (startFails) return false
      channel = name
      payload = []
      return true
    },
    WriteUInt(value: number, bits: number) {
      payload.push(bits, value)
    },
    WriteData(value: string, length: number) {
      payload.push(length, value)
    },
    ReadUInt(bits: number) {
      assert.equal(payload.shift(), bits)
      return payload.shift()
    },
    ReadData(bytes: number) {
      assert.equal(payload.shift(), bytes)
      return payload.shift()
    },
    SendToServer() {
      assert.equal(server, false)
    },
    Send() {
      assert.equal(server, true)
    },
    Receive(name: string, fn?: Receiver) {
      receivers.set(name, fn)
    },
  }
  runInNewContext(js, {
    exports: sdk,
    SERVER: server,
    CLIENT: !server,
    net,
    util: {
      AddNetworkString(name: string) {
        names.push(name)
      },
    },
    SysTime: () => now,
    IsValid: (obj: unknown) => !!obj,
    __weldId: "test",
    __weldCleanup: (fn: () => void) => cleanups.push(fn),
  })
  const api = sdk.Network
  const schema = server
    ? { amount: api.uint(8), item: api.string(5) }
    : { item: api.string(5), amount: api.uint(8) }
  const up = api.message("BUY", schema, { perSecond: 2 })
  const down = api.message("result", schema, { direction: "toClient" })
  return {
    names,
    receivers,
    up,
    down,
    api,
    packet() {
      return { payload, channel }
    },
    deliver(name: string, bits: number, values: (string | number)[], sender?: Player) {
      payload = [...values]
      receivers.get(name)!(bits, sender)
    },
    tick() {
      now++
    },
    setStartFails(value: boolean) {
      startFails = value
    },
    stop() {
      cleanups.forEach((fn) => fn())
    },
  }
}

test("binary schema sorts keys, validates bounds before net.Start and enforces direction", () => {
  const server = peer(true),
    client = peer(false)
  assert.deepEqual(server.names, ["test.buy", "test.result"])
  assert.deepEqual(client.names, [])
  const sender = { IsPlayer: () => true }
  const request = { item: "a\0b", amount: 255 }
  client.up.sendToServer(request)
  const { channel, payload } = client.packet()
  assert.equal(channel, "test.buy")
  assert.deepEqual(payload, [8, 255, 16, 3, 3, "a\0b"])
  for (const amount of [-1, 0.1, 256, Infinity, NaN])
    assert.throws(() => client.up.sendToServer({ item: "", amount }))
  assert.throws(() => client.up.sendToServer({ item: "123456", amount: 1 }))
  assert.equal(client.packet().payload, payload)
  assert.throws(() => client.down.sendToServer(request))
  assert.throws(() => server.up.sendToServer(request))
  assert.throws(() => server.up.sendToClient(sender, request))
  let delivered = 0
  server.up.onServer((who, data) => {
    assert.equal(who, sender)
    assert.deepEqual({ ...data }, request)
    delivered++
  })
  server.deliver(channel, 48, payload, sender)
  assert.equal(delivered, 1)
  assert.throws(() => server.up.onServer(() => {}))
  server.down.sendToClient(sender, { item: "", amount: 0 })
  client.down.onClient((data) => {
    assert.deepEqual({ ...data }, { item: "", amount: 0 })
    delivered++
  })
  client.deliver("test.result", 24, server.packet().payload)
  assert.equal(delivered, 2)
  server.stop()
  assert.equal(server.receivers.get(channel), undefined)
})

test("bad packets are rejected and charged to the correct sender", () => {
  const server = peer(true)
  const a = { IsPlayer: () => true },
    b = { IsPlayer: () => true }
  const accepted: Player[] = []
  server.up.onServer((who) => accepted.push(who))
  const valid = [8, 1, 16, 0]
  for (const [bits, packet] of [
    [0, []],
    [65, []],
    [24, [8, 1, 16, 10]],
    [32, [8, 1, 16, 1, 1, ""]],
    [32, valid],
    [24, [8, 256]],
    [31, [8, 1, 16, 1]],
  ] as const) {
    server.deliver("test.buy", bits, [...packet], a)
    server.tick()
  }
  server.deliver("test.buy", 24, valid)
  server.deliver("test.buy", 24, valid, { IsPlayer: () => false })
  server.deliver("test.buy", 0, [], a)
  server.deliver("test.buy", 24, valid, a)
  server.deliver("test.buy", 24, valid, a)
  server.deliver("test.buy", 24, valid, b)
  server.tick()
  server.deliver("test.buy", 24, valid, a)
  assert.deepEqual(accepted, [a, b, a])
  const api = server.api
  assert.throws(() => api.message("buy", { x: api.uint(8) }))
  assert.throws(() => api.uint(0))
  assert.throws(() => api.uint(33))
  assert.throws(() => api.string(4095))
  assert.throws(() => api.message("large", { a: api.uint(1), b: api.string(4094) }))
})

test("network send reports net.Start failure before writing", () => {
  const server = peer(true),
    client = peer(false)
  const sender = { IsPlayer: () => true }
  const wideUp = client.api.message("wide", {
    a: client.api.uint(8),
    b: client.api.string(4),
    c: client.api.uint(4),
  })
  const wideDown = server.api.message(
    "wide",
    { a: server.api.uint(8), b: server.api.string(4), c: server.api.uint(4) },
    { direction: "toClient" },
  )

  client.setStartFails(true)
  assert.throws(
    () => client.up.sendToServer({ item: "", amount: 1 }),
    (error: unknown) => String(error).includes("Unable to start network message test.buy"),
  )
  assert.throws(
    () => wideUp.sendToServer({ a: 1, b: "", c: 2 }),
    (error: unknown) => String(error).includes("Unable to start network message test.wide"),
  )
  assert.deepEqual(client.packet(), { payload: [], channel: "" })

  server.setStartFails(true)
  assert.throws(
    () => server.down.sendToClient(sender, { item: "", amount: 1 }),
    (error: unknown) => String(error).includes("Unable to start network message test.result"),
  )
  assert.throws(
    () => wideDown.sendToClient(sender, { a: 1, b: "", c: 2 }),
    (error: unknown) => String(error).includes("Unable to start network message test.wide"),
  )
  assert.deepEqual(server.packet(), { payload: [], channel: "" })
})

import { mkdtempSync, cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { execFileSync, spawnSync } from "node:child_process"

test("compiled examples run in the mock engine: HUD, services, network, commands and gamemode hooks", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld sdk "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const name of [
    "economy",
    "shop",
    "modern-hud",
    "hello-world",
    "shared-library",
    "welcome",
    "minimal-gamemode",
    "hook-showcase",
  ]) {
    const cwd = join(dir, name)
    for (const item of ["Weld.toml", "src"]) {
      cpSync(join("examples", name, item), join(cwd, item), { recursive: true })
    }
    execFileSync(process.execPath, [resolve("bin/weld.mjs"), "build", "--release"], {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
    })
  }
  // A tiny addon whose warmed paint path is measured for allocation.
  const probe = join(dir, "hud-probe")
  mkdirSync(join(probe, "src"), { recursive: true })
  writeFileSync(
    join(probe, "Weld.toml"),
    `[package]
name = "hud-probe"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
weld-drawing = "0.1"
`,
  )
  writeFileSync(
    join(probe, "src/index.ts"),
    `import { Addon, Client, Command, type Player } from "@weld/core"
import { Anchor, Draw, Font, HudPaint, Screen, Ui, rgb, rgba, type FontId } from "@weld/drawing"

@Client()
class DerivedScreen extends Screen {}

@Client()
@Addon({ name: "HUD Allocation Probe" })
export class HudProbe {
  @Font("Roboto", 16, 500) label!: FontId
  private color = rgb(255, 255, 255)
  private numericColor = rgba(1 + 0, 2, 3, 235)
  private hexColor = rgba("#" + "ff0000")
  private material = Material("probe")

  @HudPaint()
  paint(_me: Player, ui: Ui) {
    ui.at(Anchor.TopLeft, 10, 10)
    ui.box(0, 0, 100, 20, this.color)
    ui.line(0, 0, 10, 10, this.numericColor)
    ui.image(this.material, 0, 0, 16, 16, this.hexColor)
    ui.text("probe", 4, 20, this.color, this.label)
    ui.bar(0, 40, 100, 4, 0.5, this.color, this.color)
    ui.textWidth("probe", this.label)
    ui.textHeight(this.label)
    ui.smooth(0, 1)
  }

  @Command("hud_probe_screen")
  probeScreen() {
    print(Screen.width, Screen.height, Ui.raw === Draw ? "same" : "different",
      (Screen as any).missing == undefined ? "no-recurse" : "bad",
      DerivedScreen.scale(16) === Screen.scale(16) ? "inherited" : "broken")
  }
}
`,
  )
  execFileSync(process.execPath, [resolve("bin/weld.mjs"), "build", "--release"], {
    cwd: probe,
    stdio: ["ignore", "pipe", "pipe"],
  })
  // Execute the generated addons in every Lua 5.1-compatible runtime available
  // in this environment. WELD_LUA selects a single interpreter explicitly.
  const interpreters = process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]
  let ran = 0
  for (const lua of interpreters) {
    const result = spawnSync(lua, ["tests/sdk.lua", dir], { stdio: ["ignore", "pipe", "pipe"] })
    if (result.error) {
      if ((result.error as NodeJS.ErrnoException).code === "ENOENT") continue
      throw result.error
    }
    assert.equal(result.status, 0, `${lua}: ${result.stderr.toString()}`)
    ran++
  }
  assert.ok(ran, "Install lua5.1 or luajit, or set WELD_LUA, to run compiled examples")
})

test("strict SDK infers payloads and validates hook arguments", () => {
  const source = `
      import { Hook, type Player } from "@weld/core"
      import { Network } from "@weld/network"
      const ping = Network.message("ping", { amount: Network.uint(8), item: Network.string(32) })
      // @ts-expect-error missing item
      ping.sendToServer({ amount: 1 })
      // @ts-expect-error amount must be numeric
      ping.sendToServer({ amount: "1", item: "hi" })
      ping.onServer((player, data) => {
        player.chat(data.item)
        // @ts-expect-error unknown payload property
        player.chat(data.extra)
      })
      class Handlers {
        // @ts-expect-error HUDPaint passes no player
        @Hook("HUDPaint")
        draw(p: Player) {}
        // @ts-expect-error typo
        @Hook("HODPaint")
        typo() {}
        @Hook("PlayerInitialSpawn")
        hello(p: Player) { p.chat("Hello") }
      }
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
  const program = ts.createProgram(
    [probe, ...["economy", "modern-hud"].map((x) => resolve("examples", x, "src/index.ts"))],
    opts,
    host,
  )
  const errors = ts.getPreEmitDiagnostics(program)
  assert.deepEqual(
    errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n")),
    [],
  )
})

test("drawing caches fonts and materials and scales to viewport", () => {
  const draw = ts.transpileModule(readFileSync("packages/drawing/draw.ts", "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText
  const screen = ts.transpileModule(readFileSync("packages/drawing/screen.ts", "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText
  const sdk = {} as {
    Draw: {
      font(key: string, family: string, size: number): string
      material(path: string): object
      measure(value: string): { width: number; height: number }
    }
  }
  const raw: Record<string, unknown> = {}
  let fonts = 0
  let materials = 0
  runInNewContext(draw, {
    exports: sdk,
    __weldId: "hud",
    ScrW: () => 960,
    ScrH: () => 600,
    _G: {},
    require: (id: string) => (id === "./raw" ? { raw } : undefined),
    Material: () => {
      materials++
      return {}
    },
    surface: {
      CreateFont() {
        fonts++
      },
      SetFont() {},
      GetTextSize() {
        return [56, 20]
      },
    },
  })
  const screenSdk = {} as {
    Screen: {
      scale(px: number): number
      anchor(x: number, y: number, dx: number, dy: number): { x: number; y: number }
      smooth(from: number, to: number, speed: number, dt: number): number
    }
  }
  runInNewContext(screen, {
    exports: screenSdk,
    ScrW: () => 960,
    ScrH: () => 600,
    FrameTime: () => 0.01,
    setmetatable(target: object) {
      return target
    },
  })
  for (let i = 0; i < 10; i++) {
    assert.equal(sdk.Draw.font("heading", "Roboto", 18), "hud.heading")
    sdk.Draw.material("icon.png")
  }
  assert.equal(fonts, 1)
  assert.equal(sdk.Draw.font("heading", "Roboto", 24), "hud.heading")
  assert.equal(fonts, 2)
  assert.equal(sdk.Draw.font("heading", "Roboto", 24), "hud.heading")
  assert.equal(fonts, 2)
  assert.equal(sdk.Draw.font("heading", "Roboto", 18), "hud.heading")
  assert.equal(fonts, 2)
  assert.equal(sdk.Draw.font("caption", "Roboto", 18), "hud.caption")
  assert.equal(fonts, 3)
  assert.equal(sdk.Draw.font("caption", "Roboto", 18), "hud.caption")
  assert.equal(fonts, 3)
  assert.equal(materials, 1)
  assert.deepEqual({ ...sdk.Draw.measure("sample") }, { width: 56, height: 20 })
  assert.equal(raw.font, sdk.Draw.font)
  assert.equal(raw.measure, sdk.Draw.measure)
  assert.equal(screenSdk.Screen.scale(16), 8)
  assert.deepEqual({ ...screenSdk.Screen.anchor(1, 0.5, -12, 4) }, { x: 948, y: 304 })
  const step = (x: number, dt: number) => screenSdk.Screen.smooth(x, 100, 8, dt)
  assert.ok(Math.abs(step(step(0, 0.1), 0.1) - step(0, 0.2)) < 0.00001)
})
