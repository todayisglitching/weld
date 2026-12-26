import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

const fixtureSource = `
  import {
    Addon, Client, Server,
    type CLuaEmitter, type CNewParticleEffect, type CSoundPatch, type DButton, type DCheckBox,
    type DComboBox, type DHTML, type DLabel, type DListView, type DModelPanel, type DNumSlider,
    type DPropertySheet, type DScrollPanel, type DTextEntry, type IMaterial, type IMesh,
    type ITexture, type NextBot, type NPC, type Panel, type Vehicle, type VMatrix,
  } from "@weld/core"

  @Server()
  @Addon({ name: "Bindings11 complete server" })
  export class CompleteServer {
    onStart() {
      const handle = file.Open("weld_complete.txt", "w", "DATA")
      if (handle !== undefined) {
        handle.Write("hello")
        handle.Seek(0)
        const size = handle.Size()
        handle.Flush()
        handle.Close()
        const read = handle.Read(5)
        const atEnd = handle.EndOfFile()
        print("FILE", size, read, atEnd)
      }
      const ammoTypes = game.BuildAmmoTypes()
      print("AMMO", ammoTypes !== undefined ? "table" : "none")
      print("EASE", math.ease.InQuad(0.5), math.ease.OutBounce(0.5))

      const ent = Entity(1)
      ent.Fire("smoke", "1")
      ent.Use(ent)
      ent.AddCallback("smoke", () => undefined)
      const water = ent.WaterLevel
      const phys = ent.GetPhysicsObject()
      phys.EnableMotion(true)
      const [mins, maxs] = phys.GetAABB()
      const physOwner = phys.GetEntity
      print("ENTITY", water, mins !== undefined ? mins.x : 0, maxs.x,
        physOwner !== undefined ? "owner" : "none")

      const ply = player.GetByID(1)
      const accountId = ply.AccountID
      ply.ScreenFade(0, undefined, 0.3, 0)
      ply.DropNamedWeapon("weapon_crowbar")
      ply.SetViewOffset(Vector(0, 0, 0))
      const weapon = ply.GetWeapon("weapon_crowbar")
      const weight = weapon.GetWeight
      const lastShoot = weapon.LastShootTime
      weapon.SetLastShootTime(0)
      weapon.CallOnClient("weld_ping")
      const hasAmmo = weapon.HasAmmo
      print("PLAYER", accountId, weight, lastShoot, hasAmmo)

      const npc = Entity(2) as unknown as NPC
      npc.SetViewOffset(Vector(0, 0, 0))
      const inCone = npc.IsInViewCone(Vector(0, 0, 0))
      print("NPC", inCone)

      const vehicle = Entity(3) as unknown as Vehicle
      const speed = vehicle.GetSpeed
      vehicle.SetHandbrake(true)
      const [viewPos, viewAngles, viewFov] = vehicle.GetVehicleViewPosition()
      print("VEHICLE", speed, viewPos.x, viewAngles.p, viewFov)

      const nextBot = Entity(4) as unknown as NextBot
      const destination = nextBot.MoveToPos(Vector(0, 0, 0), {})
      const sees = nextBot.IsAbleToSee(ent)
      const lastArea = nextBot.GetLastKnownArea()
      print("NEXTBOT", destination, sees, lastArea !== undefined ? "area" : "none")

      const sound = {
        ChangeVolume: () => { print("SOUND_CHANGE") },
        GetSoundName: () => "mock",
        Stop: () => { print("SOUND_STOP") },
      } as unknown as CSoundPatch
      sound.ChangeVolume(0.5)
      const soundName = sound.GetSoundName
      sound.Stop()
      print("SOUND", soundName)

      navmesh.IsLoaded()
      const navAreas = navmesh.GetAllNavAreas()
      const welded = constraint.Weld(ent, ent, 0, 0)
      undo.Create("weld")
      undo.AddEntity(ent)
      undo.Finish()
      const cleanupList = cleanup.GetList()
      cleanup.Add(ply, "weld", ent)
      const copied = duplicator.Copy(ent)
      const allowed = duplicator.IsAllowed("prop_physics")
      const sentDef = scripted_ents.Get("prop_physics")
      const weaponDef = weapons.Get("weapon_crowbar")
      const gravity = physenv.GetGravity()
      const airDensity = physenv.GetAirDensity()
      const saveTable = saverestore.ReadTable({})
      const listed = list.Get("weapons")
      print("SANDBOX", navAreas !== undefined ? "areas" : "none", welded !== undefined ? "weld" : "none",
        cleanupList !== undefined ? "cleanup" : "none", copied !== undefined ? "copy" : "none", allowed,
        sentDef !== undefined ? "sent" : "none", weaponDef !== undefined ? "weapon" : "none",
        gravity.z, airDensity, saveTable !== undefined ? "save" : "none", listed !== undefined ? "list" : "none")
    }
  }

  @Client()
  @Addon({ name: "Bindings11 complete client" })
  export class CompleteClient {
    onStart() {
      cam.Start3D()
      const viewMatrix = cam.GetViewMatrix()
      cam.End3D()
      render.SetStencilEnable(true)
      gui.EnableScreenClicker(true)
      const mouseX = gui.MouseX()
      notification.AddProgress("weld", "Working", 0.5)
      const phrase = language.GetPhrase("hello")
      surface.DrawCircle(10, 10, 5, 255, 0, 0)
      surface.SetTextPos(1, 2)
      const control = vgui.GetControlTable("DFrame")
      const allPanels = vgui.GetAll()
      const frame = vgui.Create("DFrame")
      frame.SetTitle("Weld")
      const entry = vgui.Create("DTextEntry")
      if (entry !== undefined) {
        entry.SetValue("hello")
        print("TEXTENTRY", entry.GetFloat)
      }
      const toolMenu = spawnmenu.GetTools()
      const speaking = util.IsPlayerSpeaking(1)
      util.worldpicker.Start((tr) => { print("WORLDPICK", tr.Hit) })
      const pickerActive = util.worldpicker.Active()
      util.worldpicker.Finish({ Hit: false })
      print("CLIENT_LIBS", mouseX, phrase, viewMatrix !== undefined ? "matrix" : "none",
        control !== undefined ? "control" : "none", allPanels !== undefined ? "panels" : "none",
        toolMenu !== undefined ? "tools" : "none", speaking[0], speaking[1], pickerActive)

      const emitter = {
        Add: (_self: unknown, material: string, position: any) => { print("EMITTER_ADD", material) },
        SetPos: () => { print("EMITTER_POS") },
        GetPos: () => Vector(0, 0, 0),
      } as unknown as CLuaEmitter
      emitter.Add("smoke", Vector(0, 0, 0))
      emitter.SetPos(Vector(0, 0, 0))
      const emitterPos = emitter.GetPos
      const effect = {
        SetControlPoint: () => { print("EFFECT_CP") },
        GetEffectName: () => "smoke",
        Restart: () => { print("EFFECT_RESTART") },
      } as unknown as CNewParticleEffect
      effect.SetControlPoint(0, Vector(0, 0, 0))
      const effectName = effect.GetEffectName
      effect.Restart()

      const texture = { GetName: () => "weld_texture", Width: () => 128 } as unknown as ITexture
      const material = {
        GetTexture: () => texture,
        SetTexture: () => { print("MATERIAL_SET") },
        Width: () => 256,
      } as unknown as IMaterial
      const baseTexture = material.GetTexture("$basetexture")
      material.SetTexture("$basetexture", texture)
      const materialWidth = material.Width
      const mesh = {
        Draw: () => { print("MESH_DRAW") },
        DrawSkinned: () => { print("MESH_SKINNED") },
        BuildFromTriangles: () => { print("MESH_BUILD") },
      } as unknown as IMesh
      mesh.Draw()
      const matrix = {
        SetTranslation: () => { print("MATRIX_SET") },
        GetScale: () => Vector(1, 1, 1),
        GetInverseTR: () => matrix,
      } as unknown as VMatrix
      matrix.SetTranslation(Vector(0, 0, 0))
      const scale = matrix.GetScale
      print("CLIENT_OBJECTS", emitterPos.x, effectName, baseTexture.GetName(), materialWidth,
        texture.Width, scale.x)

      const label = {
        Toggle: () => { print("LABEL_TOGGLE") },
        GetBright: () => 1,
      } as unknown as DLabel
      label.Toggle()
      print("LABEL", label.GetBright)
      const button = {
        IsDown: () => true,
        SetImage: (_self: unknown, img?: string) => { print("BUTTON_IMAGE", img ?? "none") },
      } as unknown as DButton
      button.SetImage("icon16/add.png")
      print("BUTTON", button.IsDown)
      const listView = {
        AddColumn: () => { print("LIST_COLUMN") },
        AddLine: () => { print("LIST_LINE") },
        GetLines: () => ({ a: 1 }),
      } as unknown as DListView
      listView.AddColumn("Name", 1)
      listView.AddLine("one", "two")
      const scroll = { AddItem: () => { print("SCROLL_ITEM") } } as unknown as DScrollPanel
      scroll.AddItem(undefined as unknown as Panel)
      const combo = { AddChoice: () => { print("COMBO_CHOICE") } } as unknown as DComboBox
      combo.AddChoice("one", { value: 1 }, true)
      const check = { SetChecked: () => { print("CHECK_SET") } } as unknown as DCheckBox
      check.SetChecked(true)
      const slider = { SetMinMax: () => { print("SLIDER_RANGE") } } as unknown as DNumSlider
      slider.SetMinMax(0, 10)
      const sheet = { AddSheet: () => { print("SHEET_ADD") } } as unknown as DPropertySheet
      sheet.AddSheet("Tab", undefined as unknown as Panel)
      const modelPanel = { SetModel: () => { print("MODEL_PANEL") } } as unknown as DModelPanel
      modelPanel.SetModel("models/props_c17/oildrum001.mdl")
      const html = { SetAllowLua: () => { print("HTML_ALLOW") } } as unknown as DHTML
      html.SetAllowLua(true)
    }
  }
`

function fixture(name: string, source: string) {
    const dir = mkdtempSync(join(tmpdir(), "weld bindings11 complete "))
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

function compact(text: string) {
    return text.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")")
}

test("completed roadmap 1.1 bindings type-check, lower and execute under Lua 5.1/LuaJIT", t => {
    const dir = fixture("bindings-1-1-complete", fixtureSource)
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const p = resolveProject(dir, { offline: true })[0]
    const { dir: out } = build(p, { release: true })
    const serverPath = join(out, "lua/weld_bindings-1-1-complete/server.lua")
    const clientPath = join(out, "lua/weld_bindings-1-1-complete/client.lua")
    const server = compact(readFileSync(serverPath, "utf8"))
    const client = compact(readFileSync(clientPath, "utf8"))

    assert.match(server, /file\.Open\("weld_complete\.txt", "w", "DATA"\)/)
    assert.match(server, /:Write\("hello"\)/)
    assert.match(server, /:Seek\(0\)/)
    assert.match(server, /file\.Open\([^)]*\)/)
    assert.match(server, /game\.BuildAmmoTypes\(\)/)
    assert.match(server, /math\.ease\.InQuad\(0\.5\)/)
    assert.match(server, /ent:Fire\("smoke", "1"\)/)
    assert.match(server, /ent:Use\(ent\)/)
    assert.match(server, /ent:WaterLevel\(\)/)
    assert.match(server, /ply:AccountID\(\)/)
    assert.match(server, /ply:ScreenFade\(0, nil, 0\.3, 0\)/)
    assert.match(server, /weapon:GetWeight\(\)/)
    assert.match(server, /weapon:CallOnClient\("weld_ping"\)/)
    assert.match(server, /npc:SetViewOffset\(Vector\(0, 0, 0\)\)/)
    assert.match(server, /vehicle:GetSpeed\(\)/)
    assert.match(server, /nextBot:MoveToPos\(Vector\(0, 0, 0\), \{\}\)/)
    assert.match(server, /sound:ChangeVolume\(0\.5\)/)
    assert.match(server, /sound:GetSoundName\(\)/)
    assert.match(server, /navmesh\.GetAllNavAreas\(\)/)
    assert.match(server, /constraint\.Weld\(ent, ent, 0, 0\)/)
    assert.match(server, /duplicator\.Copy\(ent\)/)
    assert.match(server, /physenv\.GetGravity\(\)/)
    assert.match(server, /saverestore\.ReadTable\(\{\}\)/)
    assert.doesNotMatch(server, /render\.SetStencilEnable|cam\.Start3D|notification\.AddProgress/)

    assert.match(client, /cam\.Start3D\(\)/)
    assert.match(client, /render\.SetStencilEnable\(true\)/)
    assert.match(client, /gui\.EnableScreenClicker\(true\)/)
    assert.match(client, /notification\.AddProgress\("weld", "Working", 0\.5\)/)
    assert.match(client, /language\.GetPhrase\("hello"\)/)
    assert.match(client, /surface\.DrawCircle\(10, 10, 5, 255, 0, 0\)/)
    assert.match(client, /vgui\.Create\("DTextEntry"\)/)
    assert.match(client, /spawnmenu\.GetTools\(\)/)
    assert.match(client, /util\.IsPlayerSpeaking\(1\)/)
    assert.match(client, /util\.worldpicker\.Start\(/)
    assert.match(client, /util\.worldpicker\.Active\(\)/)
    assert.match(client, /label:GetBright\(\)/)
    assert.match(client, /material:Width\(\)/)
    assert.doesNotMatch(client, /constraint\.Weld|navmesh\.GetAllNavAreas|game\.BuildAmmoTypes/)

    const syntax = spawnSync("luac5.1", ["-p", serverPath, clientPath], { encoding: "utf8" })
    if ((syntax.error as NodeJS.ErrnoException | undefined)?.code !== "ENOENT") {
        assert.equal(syntax.status, 0, `${syntax.stderr}\\n${syntax.stdout}`)
    }

    const interpreters = process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]
    let ran = 0
    for (const lua of interpreters) {
        const result = spawnSync(lua, ["tests/bindings-1-1-complete.lua", dir], { encoding: "utf8" })
        if (result.error) {
            if ((result.error as NodeJS.ErrnoException).code === "ENOENT") continue
            throw result.error
        }
        assert.equal(result.status, 0, `${lua}: ${result.stderr}\\n${result.stdout}`)
        assert.match(result.stdout, /BINDINGS_1_1_COMPLETE_OK/)
        ran++
    }
    assert.ok(ran, "Install lua5.1 or luajit, or set WELD_LUA, to run the complete bindings probe")
})

test("completed roadmap 1.1 class and UI realm tags are enforced", t => {
    const cases: { name: string; source: string; error: RegExp }[] = [
        {
            name: "constraint-on-client",
            error: /Forbidden client access to server member/,
            source: `
              import { Addon, Client } from "@weld/core";
              @Addon({ name: "bad-constraint-client" })
              export class Bad {
                @Client() run() { constraint.Weld(Entity(1), Entity(2), 0, 0) }
              }
            `,
        },
        {
            name: "render-on-server",
            error: /Forbidden server access to client member/,
            source: `
              import { Addon, Server } from "@weld/core";
              @Addon({ name: "bad-render-server" })
              export class Bad {
                @Server() run() { render.SetStencilEnable(true) }
              }
            `,
        },
        {
            name: "entity-server-method-on-client",
            error: /Forbidden client access to server member/,
            source: `
              import { Addon, Client } from "@weld/core";
              @Addon({ name: "bad-entity-client" })
              export class Bad {
                @Client() run() { Entity(1).Fire("smoke", "1") }
              }
            `,
        },
        {
            name: "panel-client-getter-on-server",
            error: /Forbidden server access to client member/,
            source: `
              import { Addon, Server, type Panel } from "@weld/core";
              @Addon({ name: "bad-panel-server" })
              export class Bad {
                @Server() run(panel: Panel) { print(panel.GetWide) }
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
