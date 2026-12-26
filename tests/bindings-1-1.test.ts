import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

const fixtureSource = `
  import { Addon, Client, Server } from "@weld/core"

  @Server()
  @Addon({ name: "Bindings11 server" })
  export class Bindings11Server {
    onStart() {
      team.SetUp(1, "Blue", Color(0, 0, 255))
      const teamName = team.GetName(1)
      const teamColor = team.GetColor(1)
      const members = team.GetPlayers(1)
      const memberCount = team.NumPlayers(1)
      team.AddScore(1, 2)
      team.SetScore(1, 10)
      const score = team.GetScore(1)
      const teams = team.GetAllTeams()
      print("TEAM", teamName, teamColor.r, members.length, memberCount, score, teams[1].Name)

      const map = game.GetMap()
      const world = game.GetWorld()
      game.ConsoleCommand("echo hello")
      const timeScale = game.GetTimeScale()
      game.SetTimeScale(1)
      game.CleanUpMap()
      print("GAME", map, world !== undefined ? "world" : "none", timeScale, game.MaxPlayers(), game.SinglePlayer())

      const created = ents.Create("prop_physics")
      const found = ents.FindByClass("player")
      const named = ents.FindByName("target")
      const sphere = ents.FindInSphere(Vector(0, 0, 0), 100)
      const box = ents.FindInBox(Vector(0, 0, 0), Vector(1, 1, 1))
      const all = ents.GetAll()
      const byIndex = ents.GetByIndex(0)
      const entCount = ents.GetCount()
      const [iterator, list, start] = ents.Iterator()
      print("ENTS", created !== undefined ? "ent" : "none", found.length, named.length, sphere.length,
        box.length, all.length, byIndex !== undefined ? "idx" : "none", entCount,
        iterator !== undefined ? "iter" : "none", list.length, start)

      const byId = player.GetByID(1)
      const bySteam = player.GetBySteamID("STEAM_0:0:1")
      const bySteam64 = player.GetBySteamID64("76561197960265728")
      const bots = player.GetBots()
      const humans = player.GetHumans()
      const playerCount = player.GetCount()
      const [playerIterator, playerList, playerStart] = player.Iterator()
      print("PLAYERS", byId !== undefined ? "id" : "none", bySteam !== false ? "steam" : "none",
        bySteam64 !== false ? "steam64" : "none", bots.length, humans.length, playerCount,
        playerIterator !== undefined ? "iter" : "none", playerList.length, playerStart)

      const parts = string.Explode(",", "a,b")
      const split = string.Split("a,b", ",")
      const trim = string.Trim("  hi  ")
      const starts = string.StartsWith("hello", "he")
      const ends = string.EndsWith("hello", "lo")
      const tableText = string.ToTable("abc")
      const comma = string.Comma(1234)
      const [randomValue, randomKey] = table.Random([10, 20])
      const tblCount = table.Count({ a: 1, b: 2 })
      const has = table.HasValue([1, 2], 2)
      const keys = table.GetKeys({ a: 1 })
      const copied = table.Copy({ a: 1 })
      const merged = table.Merge<{ a: number; b?: number }>({ a: 1 }, { b: 2 })
      const shuffled = [1, 2, 3]
      table.Shuffle(shuffled)
      const clamped = math.Clamp(5, 0, 1)
      const rand = math.Rand(0, 1)
      const approach = math.Approach(0, 1, 0.5)
      const remap = math.Remap(0.5, 0, 1, 0, 10)
      const normalized = math.NormalizeAngle(180)
      const rounded = math.Round(1.6)
      const date = os.date("%Y")
      print("STDLIB", parts.length, split[0], trim, starts, ends, tableText.length, comma,
        randomValue, randomKey, tblCount, has, keys.length, copied.a, merged.a, merged.b,
        shuffled.length, clamped, rand, approach, remap, normalized, rounded, date)

      const rows = sql.Query("SELECT 1")
      const row = sql.QueryRow("SELECT 1")
      const value = sql.QueryValue("SELECT 1")
      const escaped = sql.SQLStr("x")
      const lastError = sql.LastError()
      sql.Begin()
      sql.Commit()
      const rowCount = rows !== false && rows !== undefined ? rows.length : -1
      print("SQL", rowCount, row.value, value, escaped, lastError)

      util.Effect("effect", {})
      const inWorld = util.IsInWorld(Vector(0, 0, 0))
      const steamFrom64 = util.SteamIDFrom64("76561197960265728")
      const steamTo64 = util.SteamIDTo64("STEAM_0:0:1")
      const encoded = util.Base64Encode("hi")
      const decoded = util.Base64Decode("aGk=")
      const crc = util.CRC("hi")
      const sha = util.SHA256("hi")
      const contents = util.PointContents(Vector(0, 0, 0))
      print("UTIL", inWorld, steamFrom64, steamTo64, encoded, decoded, crc, sha, contents)
    }
  }

  @Client()
  @Addon({ name: "Bindings11 client" })
  export class Bindings11Client {
    onStart() {
      http.Fetch("https://example.com/fetch", (body, size, headers, code) => {
        print("HTTP_FETCH", body, size, headers.ok, code)
      }, (error) => {
        print("HTTP_FETCH_ERROR", error)
      }, { Accept: "text/plain" })
      http.Post("https://example.com/post", { key: "value" }, (body, size, headers, code) => {
        print("HTTP_POST", body, size, headers.ok, code)
      }, (error) => {
        print("HTTP_POST_ERROR", error)
      }, { "X-Test": "1" })
      const requested = HTTP({
        url: "https://example.com/request",
        method: "GET",
        success: (code, body, headers) => { print("HTTP_REQUEST", code, body, headers.ok) },
        failed: (reason) => { print("HTTP_REQUEST_ERROR", reason) },
      })
      print("HTTP_RESULT", requested)

      cookie.Set("key", "value")
      const cookieString = cookie.GetString("key", "fallback")
      const cookieNumber = cookie.GetNumber("num", 7)
      const missing = cookie.GetString("missing")
      cookie.Delete("key")
      print("COOKIE", cookieString, cookieNumber, missing !== undefined ? "present" : "missing")

      const parts = string.Explode(",", "x,y")
      const keys = table.GetKeys({ client: true })
      const clamped = math.Clamp(2, 0, 1)
      const date = os.date("%Y")
      print("CLIENT_STDLIB", parts.length, keys.length, clamped, date)
    }
  }
`

function fixture(name: string, source: string) {
    const dir = mkdtempSync(join(tmpdir(), "weld bindings11 "))
    mkdirSync(join(dir, "src"))
    writeFileSync(join(dir, "Weld.toml"), `[package]
name = "${name}"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
`)
    writeFileSync(join(dir, "src/index.ts"), source)
    return dir
}

test("roadmap 1.1 bindings type-check, lower per realm and execute under Lua 5.1/LuaJIT", t => {
    const dir = fixture("bindings-1-1", fixtureSource)
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const p = resolveProject(dir, { offline: true })[0]
    const { dir: out } = build(p, { release: true })
    const serverPath = join(out, "lua/weld_bindings-1-1/server.lua")
    const clientPath = join(out, "lua/weld_bindings-1-1/client.lua")
    const server = readFileSync(serverPath, "utf8").replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")")
    const client = readFileSync(clientPath, "utf8").replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")")

    assert.match(server, /team\.SetUp\(1, "Blue", Color\(0, 0, 255\)\)/)
    assert.match(server, /team\.GetName\(1\)/)
    assert.match(server, /game\.ConsoleCommand\("echo hello"\)/)
    assert.match(server, /game\.SetTimeScale\(1\)/)
    assert.match(server, /ents\.Create\("prop_physics"\)/)
    assert.match(server, /ents\.FindInSphere\(Vector\(0, 0, 0\), 100\)/)
    assert.match(server, /player\.GetBySteamID64\("76561197960265728"\)/)
    assert.match(server, /player\.GetBots\(\)/)
    assert.match(server, /string\.Explode\(",", "a,b"\)/)
    assert.match(server, /string\.StartsWith\("hello", "he"\)/)
    assert.match(server, /table\.HasValue\(\{1, 2\}, 2\)/)
    assert.match(server, /math\.Clamp\(5, 0, 1\)/)
    assert.match(server, /os\.date\("%Y"\)/)
    assert.match(server, /sql\.Query\("SELECT 1"\)/)
    assert.match(server, /sql\.QueryRow\("SELECT 1"\)/)
    assert.match(server, /util\.IsInWorld\(Vector\(0, 0, 0\)\)/)
    assert.match(server, /util\.SHA256\("hi"\)/)
    assert.doesNotMatch(server, /http\.Fetch|http\.Post|cookie\.Set/)
    assert.match(client, /http\.Fetch\("https:\/\/example\.com\/fetch"/)
    assert.match(client, /http\.Post\("https:\/\/example\.com\/post", \{key = "value"\}/)
    assert.match(client, /HTTP\(\{/)
    assert.match(client, /cookie\.Set\("key", "value"\)/)
    assert.match(client, /cookie\.GetNumber\("num", 7\)/)
    assert.doesNotMatch(client, /sql\.Query|team\.SetUp|util\.IsInWorld/)

    // luac5.1 -p when available (build also performs this check).
    const syntax = spawnSync("luac5.1", ["-p", serverPath, clientPath], { encoding: "utf8" })
    if ((syntax.error as NodeJS.ErrnoException | undefined)?.code !== "ENOENT") {
        assert.equal(syntax.status, 0, `${syntax.stderr}\\n${syntax.stdout}`)
    }

    const interpreters = process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]
    let ran = 0
    for (const lua of interpreters) {
        const result = spawnSync(lua, ["tests/bindings-1-1.lua", dir], { encoding: "utf8" })
        if (result.error) {
            if ((result.error as NodeJS.ErrnoException).code === "ENOENT") continue
            throw result.error
        }
        assert.equal(result.status, 0, `${lua}: ${result.stderr}\\n${result.stdout}`)
        assert.match(result.stdout, /BINDINGS_1_1_LUA_OK/)
        ran++
    }
    assert.ok(ran, "Install lua5.1 or luajit, or set WELD_LUA, to run the bindings probe")
})

test("roadmap 1.1 server-only bindings are enforced in client code", t => {
    const cases: { name: string; source: string }[] = [
        {
            name: "game-console-command-client",
            source: `
              import { Addon, Client } from "@weld/core";
              @Addon({ name: "bad-game-client" })
              export class Bad {
                @Client() run() { game.ConsoleCommand("echo bad") }
              }
            `,
        },
        {
            name: "ents-create-client",
            source: `
              import { Addon, Client } from "@weld/core";
              @Addon({ name: "bad-ents-client" })
              export class Bad {
                @Client() run() { ents.Create("prop_physics") }
              }
            `,
        },
        {
            name: "util-isinworld-client",
            source: `
              import { Addon, Client } from "@weld/core";
              @Addon({ name: "bad-util-client" })
              export class Bad {
                @Client() run() { util.IsInWorld(Vector(0, 0, 0)) }
              }
            `,
        },
    ]
    for (const c of cases) {
        const dir = fixture(c.name, c.source)
        t.after(() => rmSync(dir, { recursive: true, force: true }))
        const p = resolveProject(dir, { offline: true })[0]
        assert.throws(() => build(p, { check: true }), /Forbidden client access to server member/)
    }
})

test("native declarations stay an ambient script without top-level imports or exports", () => {
    const source = readFileSync(resolve("packages/core/native.d.ts"), "utf8")
    assert.doesNotMatch(source, /^(?:import|export)\b/m)
})
