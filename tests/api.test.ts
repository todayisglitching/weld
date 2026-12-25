import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { execFileSync, spawnSync } from "node:child_process"
import { resolve } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

const probe = `
  import { Addon, Client, Command, Logger, Server, type DFrame } from "@forge/core"

  @Server()
  @Addon({ name: "API server" })
  export class ApiServer {
    @Server()
    @Command("api_probe_server")
    probe() {
      const flags = FCVAR_ARCHIVE + FCVAR_REPLICATED + FCVAR_NOTIFY
      const cv = CreateConVar("forge_api_value", "1", flags, "Acceptance value", 0, 10)
      cv.SetInt(2)
      const read = GetConVar("forge_api_value")
      const value = read !== undefined ? read.GetInt() : 0
      const number = GetConVarNumber("forge_api_value", 0)
      const text = GetConVarString("forge_api_value", "0")
      const exists = ConVarExists("forge_api_value")
      Logger.info("API_CV " + value + " " + number + " " + text + " " + (exists ? "yes" : "no"))

      const json = util.TableToJSON({ answer: 42 }, true)
      const table = util.JSONToTable<{ answer: number }>(json ?? "{}")
      const trace = util.TraceLine({ start: Vector(0, 0, 0), endpos: Vector(0, 0, 100), mask: 1, ignoreworld: true })
      const hull = util.TraceHull({ start: Vector(0, 0, 0), endpos: Vector(0, 0, 100), mins: Vector(-1, -1, -1), maxs: Vector(1, 1, 1) })
      const entityTrace = util.TraceEntity({ start: Vector(0, 0, 0), endpos: Vector(0, 0, 100) }, Entity(1))
      Logger.info("API_UTIL " + (table !== undefined ? table.answer : 0) + " "
        + (trace.Hit ? "1" : "0") + " " + (hull.Hit ? "1" : "0") + " " + (entityTrace.Hit ? "1" : "0"))

      const data = file.Read("forge_api.json", "DATA")
      const ok = file.Write("forge_api.json", json)
      file.Append("forge_api.json", "\\n")
      const found = file.Exists("forge_api.json", "DATA")
      const size = file.Size("forge_api.json", "DATA")
      const time = file.Time("forge_api.json", "DATA")
      const isDir = file.IsDir("forge_api.json", "DATA")
      const [files, dirs] = file.Find("*.json", "DATA", "nameasc")
      file.CreateDir("forge_api")
      file.Rename("forge_api.json", "forge_api.bak")
      file.Delete("forge_api.bak", "DATA")
      Logger.info("API_FILE " + (data !== undefined ? "y" : "n") + " " + (ok ? "y" : "n") + " "
        + (found ? "y" : "n") + " " + size + " " + time + " " + (isDir ? "y" : "n") + " "
        + files.length + " " + dirs.length)

      sound.Play("ambient/water/water_1.wav", Vector(0, 0, 0), 75, 100, 1)
      sound.Add({
        name: "forge_api_sound", channel: 0, volume: [0.5, 1], level: 75, pitch: [90, 110],
        sound: "sound/forge.wav",
      })
      timer.Adjust("forge_api_timer", 2)
      const reps = timer.RepsLeft("forge_api_timer")
      Logger.info("API_MISC " + reps)
    }

    @Server()
    onStart() {
      const bot = player.GetAll()[1]
      if (bot !== undefined) {
        sound.Play("ambient/water/water_2.wav", bot.GetPos(), 75, 100, 1)
      }
    }
  }

  @Client()
  @Addon({ name: "API client" })
  export class ApiClient {
    onStart() {
      const frame = vgui.Create("DFrame")
      frame.SetTitle("Forge API")
      frame.SetSize(320, 200)
      frame.Center()
      frame.MakePopup()
      frame.Dock(FILL)
      frame.DockMargin(4, 4, 4, 4)
      frame.DockPadding(8, 8, 8, 8)
      frame.InvalidateLayout()
      frame.SetBackgroundColor(Color(10, 20, 30, 255))
      const label = vgui.Create("DLabel", frame)
      label.SetText("Hello")
      label.SetTextColor(Color(255, 255, 255))
      label.Dock(TOP)
      const button = vgui.Create("DButton", frame)
      button.SetText("Close")
      button.Dock(BOTTOM)
      button.DoClick = () => { frame.Remove() }
      button.SetIcon("icon16/cross.png")
      button.DoClick()
      vgui.Register("forge_api_panel", {
        Init() { this.SetText("custom") },
        Paint(width, height) { print(width, height) },
        PerformLayout(width, height) { print(width, height) },
      }, "DPanel")
      const custom = vgui.Create<DFrame>("forge_api_panel")
      if (custom !== undefined) print(custom.GetName())
      const cv = CreateClientConVar("forge_api_client", "1", true, false)
      print(cv.GetInt())
      sound.PlayFile("sound/forge.wav", "mono", (channel, code, name) => {
        if (code === 0 && channel !== undefined) channel.Play()
        print(code, name ?? "")
      })
      print(ispanel(frame))
    }
  }
`

function fixture(name: string, source: string) {
    const dir = mkdtempSync(join(tmpdir(), "forge api "))
    mkdirSync(join(dir, "src"))
    writeFileSync(join(dir, "Forge.toml"), `[package]
name = "${name}"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
forge-core = "0.1"
`)
    writeFileSync(join(dir, "src/index.ts"), source)
    return dir
}

test("everyday API bindings lower per realm and execute under Lua 5.1/LuaJIT", t => {
    const dir = fixture("api-probe", probe)
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    execFileSync(process.execPath, [resolve("bin/forge.mjs"), "build", "--release"], {
        cwd: dir, stdio: ["ignore", "pipe", "pipe"],
    })
    const server = readFileSync(join(dir, "dist/api-probe/lua/forge_api-probe/server.lua"), "utf8")
    const client = readFileSync(join(dir, "dist/api-probe/lua/forge_api-probe/client.lua"), "utf8")

    // Server realm keeps only server-side API calls.
    assert.match(server, /CreateConVar\(/)
    assert.match(server, /GetConVar\("forge_api_value"\)/)
    assert.ok(server.includes('local files, dirs = file.Find("*.json", "DATA", "nameasc")'))
    assert.match(server, /util\.TraceLine\(/)
    assert.match(server, /util\.TraceHull\(/)
    assert.match(server, /util\.TraceEntity\(/)
    assert.match(server, /sound\.Play\(/)
    assert.match(server, /timer\.Adjust\(/)
    assert.doesNotMatch(server, /vgui\.Create|sound\.PlayFile|CreateClientConVar/)
    // Client realm keeps only client-side API calls and typed Derma calls.
    assert.match(client, /vgui\.Create\("DFrame"\)/)
    assert.match(client, /vgui\.Register\(/)
    assert.match(client, /Init = function\(self\)/)
    assert.match(client, /Paint = function\(self, width, height\)/)
    assert.match(client, /frame:Dock\(FILL\)/)
    assert.match(client, /CreateClientConVar\(/)
    assert.match(client, /sound\.PlayFile\(/)
    assert.match(client, /ispanel\(frame\)/)
    assert.doesNotMatch(client, /CreateConVar\(|file\.Read|util\.TraceLine|timer\.Adjust/)

    const interpreters = process.env.FORGE_LUA ? [process.env.FORGE_LUA] : ["lua5.1", "luajit"]
    let ran = 0
    for (const lua of interpreters) {
        const result = spawnSync(lua, ["tests/api.lua", dir], { encoding: "utf8" })
        if (result.error) {
            if ((result.error as NodeJS.ErrnoException).code === "ENOENT") continue
            throw result.error
        }
        assert.equal(result.status, 0, `${lua}: ${result.stderr}\\n${result.stdout}`)
        assert.match(result.stdout, /API_LUA_OK/)
        ran++
    }
    assert.ok(ran, "Install lua5.1 or luajit, or set FORGE_LUA, to run the API probe")
})

test("realm tags on everyday API bindings are enforced", t => {
    const cases: { name: string; source: string; error: RegExp }[] = [
        {
            name: "server-convar-on-client",
            error: /Forbidden client access to server member/,
            source: `
              import { Addon, Client } from "@forge/core";
              @Addon({ name: "bad-convar" })
              export class Bad {
                @Client() run() { CreateConVar("bad_realm", "1") }
              }
            `,
        },
        {
            name: "vgui-on-server",
            error: /Forbidden server access to client member/,
            source: `
              import { Addon, Server } from "@forge/core";
              @Addon({ name: "bad-vgui" })
              export class Bad {
                @Server() run() { const frame = vgui.Create("DFrame"); frame.SetTitle("bad") }
              }
            `,
        },
        {
            name: "dock-constant-on-server",
            error: /Forbidden server access to client member/,
            source: `
              import { Addon, Server } from "@forge/core";
              @Addon({ name: "bad-dock" })
              export class Bad {
                @Server() run() { print(FILL) }
              }
            `,
        },
        {
            name: "sound-file-on-server",
            error: /Forbidden server access to client member/,
            source: `
              import { Addon, Server } from "@forge/core";
              @Addon({ name: "bad-sound" })
              export class Bad {
                @Server() run() { sound.PlayFile("sound/test.wav") }
              }
            `,
        },
        {
            name: "client-convar-on-server",
            error: /Forbidden server access to client member/,
            source: `
              import { Addon, Server } from "@forge/core";
              @Addon({ name: "bad-client-convar" })
              export class Bad {
                @Server() run() { CreateClientConVar("bad_client_realm", "1") }
              }
            `,
        },
    ]
    for (const c of cases) {
        const dir = fixture(c.name, c.source)
        t.after(() => rmSync(dir, { recursive: true, force: true }))
        const p = resolveProject(dir, { offline: true })[0]
        assert.throws(() => build(p, { check: true }), c.error)
    }
})

test("everyday API declarations match the engine's return and argument shapes", t => {
    const dir = fixture("api-shapes", `
      import { Addon, Client, Server, type DFrame } from "@forge/core"
      @Addon({ name: "api shapes" })
      export class ApiShapes {
        @Server()
        server() {
          const [bytes, bits] = net.BytesWritten()
          const [files, dirs] = file.Find("*.json", "DATA", "nameasc")
          file.Delete("x.json", "DATA")
          file.CreateDir("dir")
          const adjusted: boolean = timer.Adjust("x", 1, 2, () => {})
          sound.Add({
            name: "x", sound: "y.wav", volume: [0.5, 1], pitch: [90, 110],
            pitchstart: 100, pitchend: 100,
          })
          print(bytes, bits, files.length, dirs.length, adjusted)
        }
        @Client()
        client() {
          const panel = vgui.Create<DFrame>("x")
          if (panel !== undefined) panel.SetTitle("x")
          const definition = vgui.Register("x", { Init() {} }, "DPanel")
          sound.PlayFile("sound/y.wav", "mono", (channel, code, name) => {
            if (code === 0 && channel !== undefined) channel.Play()
            print(code, name ?? "")
          })
          print(definition)
        }
      }
    `)
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const p = resolveProject(dir, { offline: true })[0]
    assert.doesNotThrow(() => build(p, { check: true }))
})
