import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

function fixture(name: string, source: string) {
  const dir = mkdtempSync(join(tmpdir(), "weld bindings "))
  mkdirSync(join(dir, "src"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname = "${name}"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
  )
  writeFileSync(join(dir, "src/index.ts"), source)
  return dir
}

const serverBindings = `
  import {
    Addon, Hook, Server, type Player, type Weapon, type Entity, type CTakeDamageInfo,
    type NPC, type Vehicle, type PhysObj, type CRecipientFilter, type CUserCmd,
    type CMoveData,
  } from "@weld/core";
  @Addon({ name: "bindings" })
  export class Bindings {
    @Server() @Hook("PlayerInitialSpawn")
    join(player: Player) {
      // Zero-argument getters are readable as properties and callable.
      player.chat("team " + player.Team);
      player.chat("team " + player.Team());
      player.chat("admin " + player.IsAdmin + "/" + player.IsAdmin());
      player.chat("bot " + player.IsBot);
      const connected = player.IsConnected;
      const timingOut = player.IsTimingOut;
      const userID = player.UserID;
      const steamID = player.SteamID;
      const ping = player.Ping();
      const connectedFor = player.TimeConnected;
      print(connected, timingOut, userID, steamID, ping, connectedFor);

      player.SetTeam(1);
      player.Kill();
      player.KillSilent();
      player.Freeze(true);
      player.SetWalkSpeed(250);
      player.SetRunSpeed(500);
      player.SetJumpPower(300);
      player.GiveAmmo(30, "smg1", true);
      player.RemoveAmmo(10, "smg1");
      player.SetFOV(90, 0.5, player);
      player.AllowFlashlight(true);
      player.SetCrouchedWalkSpeed(0.5);
      player.SetMaxSpeed(320);
      player.SetUserGroup("admin");
      const admin = player.IsUserGroup("admin");
      const group = player.GetUserGroup;
      print(player.IsSuperAdmin(), util.GetUserGroups()[player.SteamID()]?.group);
      player.SetObserverMode(1);
      player.Spectate(1);
      player.SetEyeAngles(Angle(0, 90, 0));
      const aim = player.GetAimVector;
      const eyeTrace = player.GetEyeTrace;
      const noCursor = player.GetEyeTraceNoCursor();
      const fov = player.GetFOV;
      const frozen = player.IsFrozen;
      const walk = player.GetWalkSpeed;
      const run = player.GetRunSpeed;
      const crouch = player.GetCrouchedWalkSpeed;
      const max = player.GetMaxSpeed;
      const jump = player.GetJumpPower;
      const observer = player.GetObserverMode;
      const weapons = player.GetWeapons;
      const hands = player.GetHands;
      player.SetHands(hands);
      const viewModel = player.GetViewModel(0);
      const info = player.GetInfo("cl_fov");
      const infoNum = player.GetInfoNum("cl_fov", 90);
      const stored = player.GetPData("rank");
      const typed = player.GetPData("rank", "user");
      player.SetPData("rank", "admin");
      player.RemovePData("rank");
      player.SetActiveWeapon(player.GetWeapon("weapon_crowbar"));
      print(admin, group, aim, eyeTrace.Hit, noCursor.Hit, fov, frozen, walk, run, crouch, max, jump, observer, weapons, viewModel, info, infoNum, stored, typed);

      // Entity getters/setters (Player extends Entity).
      const model = player.GetModel;
      const modelScale = player.GetModelScale;
      const color = player.GetColor;
      const material = player.GetMaterial;
      const collisionGroup = player.GetCollisionGroup;
      const solid = player.GetSolid;
      const gravity = player.GetGravity;
      const velocity = player.GetVelocity;
      const moveType = player.GetMoveType;
      const parent = player.GetParent;
      const owner = player.GetOwner;
      const phys = player.GetPhysicsObject;
      const physCount = player.GetPhysicsObjectCount;
      const center = player.WorldSpaceCenter;
      const eyeAngles = player.EyeAngles;
      const eyePos = player.EyePos();
      print(model, modelScale, color.r, material, collisionGroup, solid, gravity, velocity.x, moveType, parent, owner, phys, physCount, center, eyeAngles.p, eyePos.z);
      player.SetModel("models/props_c17/oildrum001.mdl");
      player.SetModelScale(2, 0);
      player.SetColor(Color(255, 0, 0, 255));
      player.SetMaterial("models/debug/debugwhite");
      player.SetNoDraw(true);
      player.SetCollisionGroup(1);
      player.SetSolid(2);
      player.SetGravity(0.5);
      player.SetVelocity(Vector(0, 0, 100));
      player.SetAngles(Angle(0, 90, 0));
      player.SetParent(undefined);
      player.SetOwner(player);
      player.SetMoveType(0);
      player.SetMaxHealth(200);
      player.TakeDamage(10, player, player);
      player.SetNWString("key", "value");
      player.SetNWInt("ints", 1);
      player.SetNWFloat("floats", 1.5);
      player.SetNWBool("flags", true);
      player.SetNWEntity("owner", player);
      player.SetNWVector("origin", Vector(0, 0, 0));
      const nws = player.GetNWString("key");
      const nwi = player.GetNWInt("ints");
      const nwf = player.GetNWFloat("floats");
      const nwb = player.GetNWBool("flags");
      const nwe = player.GetNWEntity("owner");
      const nwv = player.GetNWVector("origin");
      const bone = player.LookupBone("ValveBiped.Bip01_Head1");
      const [bonePos, boneAng] = player.GetBonePosition(0);
      const matrix = player.GetBoneMatrix(0);
      const matrixPos = matrix.GetTranslation;
      const matrixAng = matrix.GetAngles();
      const matrixIdentity = matrix.IsIdentity;
      const matrixInverse = matrix.GetInverse;
      const field = matrix.GetField(1, 1);
      matrix.SetTranslation(Vector(0, 0, 0));
      print(nws, nwi, nwf, nwb, nwe, nwv, bone, bonePos.x, boneAng.p, matrixPos, matrixAng, matrixIdentity, matrixInverse, field);

      // Weapon methods.
      const weapon = player.GetWeapon("weapon_crowbar");
      const hold = weapon.GetHoldType;
      const nextPrimary = weapon.GetNextPrimaryFire;
      const nextSecondary = weapon.GetNextSecondaryFire;
      const primaryAmmo = weapon.GetPrimaryAmmoType;
      const secondaryAmmo = weapon.GetSecondaryAmmoType;
      const maxClip1 = weapon.GetMaxClip1;
      const maxClip2 = weapon.GetMaxClip2;
      const clip1 = weapon.Clip1;
      const clip2 = weapon.Clip2;
      weapon.SetHoldType("pistol");
      weapon.SetNextPrimaryFire(CurTime() + 1);
      weapon.SetNextSecondaryFire(CurTime() + 2);
      weapon.SetClip1(5);
      weapon.SetClip2(2);
      weapon.SendWeaponAnim(1);
      weapon.PrimaryAttack();
      weapon.SecondaryAttack();
      print(hold, nextPrimary, nextSecondary, primaryAmmo, secondaryAmmo, maxClip1, maxClip2, clip1, clip2);

      // Vector, Angle and Color helpers.
      const vec = Vector(1, 2, 3);
      const dot = vec.Dot(Vector(4, 5, 6));
      const oldDot = vec.DotProduct(Vector(4, 5, 6));
      const cross = vec.Cross(Vector(4, 5, 6));
      vec.Add(Vector(1, 0, 0));
      vec.Sub(Vector(0, 1, 0));
      vec.Mul(2);
      vec.Div(2);
      vec.Normalize();
      const len = vec.Length;
      const lenSqr = vec.LengthSqr;
      const len2d = vec.Length2D;
      const len2dSqr = vec.Length2DSqr;
      const zero = vec.IsZero;
      const normalized = vec.GetNormalized;
      vec.Zero();
      print(dot, oldDot, cross, len, lenSqr, len2d, len2dSqr, zero, normalized);
      const ang = Angle(0, 90, 0);
      ang.Add(Angle(1, 0, 0));
      ang.Sub(Angle(0, 1, 0));
      ang.Mul(2);
      ang.Div(2);
      ang.Normalize();
      ang.RotateAroundAxis(Vector(0, 0, 1), 45);
      const angZero = ang.IsZero;
      const fwd = ang.Forward;
      const right = ang.Right();
      const up = ang.Up;
      ang.Zero();
      print(angZero, fwd, right, up);
      const tint = Color(255, 128, 0, 255);
      const [hue, saturation, brightness] = tint.ToHSV();
      print(hue, saturation, brightness);
    }

    @Server() @Hook("EntityTakeDamage")
    hurt(target: Entity, info: CTakeDamageInfo) {
      const damage = info.GetDamage();
      info.SetDamage(damage * 2);
      const custom = info.GetDamageCustom;
      info.SetDamageCustom(1);
      const force = info.GetDamageForce;
      info.SetDamageForce(force);
      const position = info.GetDamagePosition;
      info.SetDamagePosition(position);
      const reported = info.GetReportedPosition;
      info.SetReportedPosition(reported);
      const max = info.GetMaxDamage;
      info.SetMaxDamage(max);
      const weapon = info.GetWeapon;
      info.SetWeapon(weapon);
      const fall = info.IsFallDamage;
      print(custom, force, position, reported, max, weapon, fall);
    }

    @Server()
    supporting(player: Player, npc: NPC, vehicle: Vehicle, phys: PhysObj,
      filter: CRecipientFilter, cmd: CUserCmd, move: CMoveData) {
      const state = npc.GetNPCState;
      npc.SetNPCState(state);
      const target = npc.GetTarget;
      npc.SetTarget(target);
      const enemy = npc.GetEnemy;
      npc.SetEnemy(enemy, false);
      const squad = npc.GetSquad;
      npc.SetSquad();
      const activity = npc.GetActivity;
      const movement = npc.GetMovementActivity;
      npc.SetMovementActivity(movement);
      npc.SetSchedule(0);
      const driver = vehicle.GetDriver;
      const passenger = vehicle.GetPassenger(0);
      const vehicleClass = vehicle.GetVehicleClass;
      vehicle.SetVehicleClass("prop_vehicle_jeep");
      const wheels = vehicle.GetWheelCount;
      const physAngles = phys.GetAngles;
      const angularVelocity = phys.GetAngleVelocity;
      phys.SetAngles(Angle(0, 0, 0));
      phys.SetAngleVelocity(Vector(0, 0, 0));
      phys.AddAngleVelocity(Vector(0, 0, 0));
      phys.ApplyForceOffset(Vector(0, 0, 0), Vector(0, 0, 0));
      phys.ApplyTorqueCenter(Vector(0, 0, 0));
      const energy = phys.GetEnergy;
      const [linearDamping, angularDamping] = phys.GetDamping();
      phys.SetDamping(linearDamping, angularDamping);
      const massCenter = phys.GetMassCenter;
      const physMaterial = phys.GetMaterial;
      phys.SetMaterial("metal");
      phys.SetMass(10);
      const count = filter.GetCount;
      filter.AddPAS(Vector(0, 0, 0));
      filter.AddPVS(Vector(0, 0, 0));
      filter.AddPlayers([player]);
      filter.AddPlayers(filter);
      filter.RemoveAllPlayers();
      const mouseX = cmd.GetMouseX;
      cmd.SetMouseX(mouseX);
      const mouseY = cmd.GetMouseY();
      cmd.SetMouseY(mouseY);
      const oldAngles = move.GetOldAngles;
      move.SetOldAngles(oldAngles);
      const buttons = move.GetButtons;
      move.SetButtons(buttons);
      const moveAngles = move.GetMoveAngles;
      move.SetMoveAngles(moveAngles);
      print(state, target, enemy, squad, activity, driver, passenger, vehicleClass, wheels, physAngles, angularVelocity, energy, massCenter, physMaterial, count, mouseY);
    }
  }
`

test("Curated GMod bindings type-check and lower getters and methods", (t) => {
  const dir = fixture("bindings", serverBindings)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const { dir: out } = build(p, { release: true })
  const server = readFileSync(join(out, "lua/weld_bindings/server.lua"), "utf8").replace(/\s+/g, " ")

  // Zero-argument getters lower to the same colon call in property and call form.
  assert.equal((server.match(/player:Team\(\)/g) ?? []).length, 2)
  assert.match(server, /player:IsAdmin\(\)/)
  assert.match(server, /player:IsSuperAdmin\(\)/)
  assert.match(server, /player:IsUserGroup\("admin"\)/)
  assert.match(server, /player:GetUserGroup\(\)/)
  assert.match(server, /player:SetUserGroup\("admin"\)/)
  assert.match(server, /util\.GetUserGroups\(\)/)
  assert.doesNotMatch(server, /CAMI|PlayerHasAccess/)
  assert.match(server, /player:IsConnected\(\)/)
  assert.match(server, /player:TimeConnected\(\)/)
  assert.match(server, /player:GetEyeTrace\(\)/)
  assert.match(server, /player:GetVelocity\(\)/)
  assert.match(server, /player:EyeAngles\(\)/)
  assert.match(server, /player:GetModel\(\)/)
  assert.match(server, /player:WorldSpaceCenter\(\)/)
  assert.doesNotMatch(
    server,
    /player\.(Team|IsAdmin|IsConnected|TimeConnected|GetEyeTrace|GetVelocity|EyeAngles|GetModel|WorldSpaceCenter)\b/,
  )

  // Parameterized methods lower to colon calls with their arguments intact.
  assert.match(server, /player:SetTeam\(1\)/)
  assert.match(server, /player:GiveAmmo\(30,\s*"smg1",\s*true\)/)
  assert.match(server, /player:SetModel\("models\/props_c17\/oildrum001\.mdl"\)/)
  assert.match(server, /player:SetColor\(Color\(255, 0, 0, 255\)\)/)
  assert.match(server, /player:SetNWString\("key", "value"\)/)
  assert.match(server, /player:GetNWString\("key"\)/)
  assert.match(server, /player:GetParent\(\)/)
  // Entity:SetBonePosition is client-only, so it is absent from the server bundle.
  assert.doesNotMatch(server, /SetBonePosition/)
  assert.match(server, /player:GetBonePosition\(0\)/)
  assert.match(server, /player:GetBoneMatrix\(0\)/)
  assert.match(server, /matrix:GetTranslation\(\)/)

  // Weapon, support-object and value-type bindings.
  assert.match(server, /weapon:GetHoldType\(\)/)
  assert.match(server, /weapon:SetHoldType\("pistol"\)/)
  assert.match(server, /weapon:SetClip1\(5\)/)
  assert.match(server, /weapon:PrimaryAttack\(\)/)
  assert.match(server, /info:GetDamageCustom\(\)/)
  assert.match(server, /info:SetDamageForce\(force\)/)
  assert.match(server, /npc:SetNPCState\(state\)/)
  assert.match(server, /npc:GetEnemy\(\)/)
  assert.match(server, /vehicle:GetWheelCount\(\)/)
  assert.match(server, /filter:GetCount\(\)/)
  assert.match(server, /filter:AddPAS\(Vector\(0, 0, 0\)\)/)
  assert.match(server, /move:GetButtons\(\)/)
  assert.match(server, /phys:GetDamping\(\)/)
  assert.match(server, /vec:Dot\(Vector\(4, 5, 6\)\)/)
  assert.match(server, /vec:Cross\(Vector\(4, 5, 6\)\)/)
  assert.match(server, /vec:LengthSqr\(\)/)
  assert.match(server, /vec:Normalize\(\)/)
  assert.match(server, /ang:RotateAroundAxis\(\s*Vector\(0, 0, 1\), 45\s*\)/)
  assert.match(server, /ang:IsZero\(\)/)
  assert.match(server, /tint:ToHSV\(\)/)
  assert.doesNotMatch(server, /__weld_/)
})

const clientBindings = `
  import { Addon, Client, Hook, type Player, type Panel } from "@weld/core";
  @Client() @Addon({ name: "bindingsclient" })
  export class BindingsClient {
    @Hook("HUDPaint")
    paint() {
      const player = LocalPlayer();
      player.SetBonePosition(0, Vector(0, 0, 0), Angle(0, 0, 0));
      const eyeAngles = player.EyeAngles;
      const shotgun = player.GetWeapon("weapon_shotgun");
      const hold = shotgun.GetHoldType;
      const [bonePos, boneAng] = player.GetBonePosition(0);
      print(eyeAngles, hold, bonePos, boneAng);
    }
    usePanel(panel: Panel) {
      panel.SetParent(panel);
      panel.SetVisible(true);
      const visible = panel.IsVisible;
      panel.SetEnabled(true);
      const enabled = panel.IsEnabled;
      panel.SetText("inventory");
      const text = panel.GetText;
      const font = panel.GetFont;
      const [width, height] = panel.GetSize();
      panel.SetSize(width, height);
      const [x, y] = panel.GetPos();
      panel.SetPos(x, y);
      panel.SetZPos(1);
      const z = panel.GetZPos;
      panel.SetTooltip("tip");
      const tooltip = panel.GetTooltip;
      panel.SetMouseInputEnabled(true);
      const mouse = panel.IsMouseInputEnabled;
      panel.RequestFocus();
      const focus = panel.HasFocus;
      print(visible, enabled, text, font, z, tooltip, mouse, focus);
    }
  }
`

test("Client-only bindings emit in the client bundle", (t) => {
  const dir = fixture("bindingsclient", clientBindings)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const { dir: out } = build(p, { release: true })
  const client = readFileSync(join(out, "lua/weld_bindingsclient/client.lua"), "utf8").replace(/\s+/g, " ")
  const server = readFileSync(join(out, "lua/weld_bindingsclient/server.lua"), "utf8")
  assert.match(client, /player:SetBonePosition\(\s*0,\s*Vector\(0, 0, 0\),\s*Angle\(0, 0, 0\)\s*\)/)
  assert.match(client, /player:EyeAngles\(\)/)
  assert.match(client, /shotgun:GetHoldType\(\)/)
  assert.match(client, /panel:SetText\("inventory"\)/)
  assert.match(client, /panel:IsVisible\(\)/)
  assert.match(client, /panel:GetSize\(\)/)
  assert.match(client, /panel:GetPos\(\)/)
  assert.match(client, /panel:GetTooltip\(\)/)
  assert.match(client, /panel:RequestFocus\(\)/)
  assert.doesNotMatch(client, /__weld_/)
  assert.doesNotMatch(server, /SetBonePosition|panel:SetText|SetVisible/)
})

test("Realm tags on new accessors and methods are enforced", (t) => {
  const cases: { name: string; source: string; error: RegExp }[] = [
    {
      name: "server-api-client",
      error: /Forbidden client access to server member (SetTeam|TimeConnected)/,
      source: `
        import { Addon, Client, type Player } from "@weld/core";
        @Addon({ name: "bad-realm-client" })
        export class Bad {
          @Client() run(player: Player) {
            player.SetTeam(1);
            print(player.TimeConnected);
          }
        }
      `,
    },
    {
      name: "client-api-server",
      error: /Forbidden server access to client member (SetBonePosition|SetVisible)/,
      source: `
        import { Addon, Server, type Player, type Panel } from "@weld/core";
        @Addon({ name: "bad-realm-server" })
        export class Bad {
          @Server() run(player: Player, panel: Panel) {
            player.SetBonePosition(0, Vector(0, 0, 0), Angle(0, 0, 0));
            panel.SetVisible(true);
          }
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

test("native user groups require a missing SteamID check and stay server-only", (t) => {
  const cases = [
    {
      realm: "Server",
      body: 'print(util.GetUserGroups()["STEAM_0:1:99"].group)',
      error: /possibly 'undefined'/,
    },
    {
      realm: "Client",
      body: "print(util.GetUserGroups())",
      error: /Forbidden client access to server.*GetUserGroups/,
    },
    {
      realm: "Client",
      body: 'ply.SetUserGroup("admin")',
      error: /Forbidden client access to server.*SetUserGroup/,
    },
  ]
  for (const { realm, body, error } of cases) {
    const dir = fixture(
      "usergroups",
      `
      import { Addon, ${realm}, type Player } from "@weld/core"
      @Addon({ name: "groups" })
      export class Groups {
        @${realm}() run(ply: Player) { ${body} }
      }
    `,
    )
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    assert.throws(() => build(resolveProject(dir, { offline: true })[0], { check: true }), error)
  }
})
