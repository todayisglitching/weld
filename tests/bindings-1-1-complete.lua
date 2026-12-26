-- Execute the completed roadmap 1.1 bindings probe in server and client realms
-- with a mock GMod API. Engine-only behaviour is not asserted here.
local base = assert(arg[1])
local root = base .. "/dist/bindings-1-1-complete/lua/"
local console = print

local output, errors, calls, queue

local function resetPhase()
    output, errors, calls, queue = {}, {}, {}, {}
    print = function(...)
        local parts = {}
        for i = 1, select("#", ...) do parts[#parts + 1] = tostring(select(i, ...)) end
        output[#output + 1] = table.concat(parts, " ")
    end
end

local function hasLine(fragment)
    for _, line in ipairs(output) do
        if line:find(fragment, 1, true) then return true end
    end
    return false
end

local function hasCall(name, check)
    for _, call in ipairs(calls) do
        if call.name == name and (not check or check(call.args)) then return true end
    end
    return false
end

local function endPhase()
    print = console
    assert(#errors == 0, "Lua errors:\n" .. table.concat(errors, "\n"))
end

local function flush()
    for _, fn in ipairs(queue) do fn() end
    queue = {}
end

local function hit(name, ...)
    calls[#calls + 1] = { name = name, args = { ... } }
end

function ErrorNoHalt(message) errors[#errors + 1] = tostring(message) end
function IsValid(value) return value ~= nil end
function SysTime() return 0 end
function Vector(x, y, z) return { x = x, y = y, z = z } end
function Angle(p, y, r) return { p = p, y = y, r = r } end
function Color(r, g, b, a) return { r = r, g = g, b = b, a = a or 255 } end

hook = {
    Add = function(event, id, callback) end,
    Remove = function(event, id) end,
    Run = function() end,
}

timer = {
    Simple = function(_, fn) queue[#queue + 1] = fn end,
    Create = function() end,
    Remove = function() end,
    Exists = function() return false end,
    Adjust = function() return true end,
    RepsLeft = function() return 0 end,
}

concommand = {
    Add = function(name, fn) end,
    Remove = function(name) end,
}

local fileObject
local function newFileObject()
    local file = { content = "", pos = 1, closed = false }
    function file:Write(data)
        hit("file.Write", data)
        self.content = self.content .. data
    end
    function file:Seek(pos) hit("file.Seek", pos); self.pos = pos + 1 end
    function file:Size() hit("file.Size"); return #self.content end
    function file:Flush() hit("file.Flush") end
    function file:Close() hit("file.Close"); self.closed = true end
    function file:Read(length) hit("file.Read", length); return self.content end
    function file:EndOfFile() hit("file.EndOfFile"); return false end
    return file
end

file = {
    Read = function(path) return nil end,
    Write = function(path, content) return true end,
    Append = function(path, content) return true end,
    Delete = function(path) return true end,
    Exists = function(path) return false end,
    Find = function() return {}, {} end,
    CreateDir = function(path) end,
    Size = function(path) return 0 end,
    Time = function() return 0 end,
    IsDir = function(path) return false end,
    Rename = function(oldName, newName) return true end,
    Open = function(fileName, mode, gamePath)
        hit("file.Open", fileName, mode, gamePath)
        fileObject = newFileObject()
        return fileObject
    end,
}

local function newPlayer()
    local weapon = {}
    function weapon:GetWeight() return 5 end
    function weapon:LastShootTime() return 0.5 end
    function weapon:SetLastShootTime(time) hit("weapon.SetLastShootTime", time) end
    function weapon:CallOnClient(name, data) hit("weapon.CallOnClient", name, data) end
    function weapon:HasAmmo() return true end
    local player = {}
    function player:AccountID() return 123 end
    function player:ScreenFade(flags, color, fadeTime, fadeHold) hit("player.ScreenFade", flags, fadeTime, fadeHold) end
    function player:DropNamedWeapon(className, target, velocity) hit("player.DropNamedWeapon", className) end
    function player:SetViewOffset(offset) hit("player.SetViewOffset", offset) end
    function player:GetWeapon(className) hit("player.GetWeapon", className); return weapon end
    return player
end

local entityOne = {}
local phys = {}
function phys:EnableMotion(enable) hit("phys.EnableMotion", enable) end
function phys:GetAABB() hit("phys.GetAABB"); return Vector(0, 0, 0), Vector(1, 1, 1) end
function phys:GetEntity() hit("phys.GetEntity"); return entityOne end


function entityOne:Fire(input, param) hit("entity.Fire", input, param) end
function entityOne:Use(activator) hit("entity.Use", activator) end
function entityOne:AddCallback(hookName, func) hit("entity.AddCallback", hookName) end
function entityOne:WaterLevel() return 2 end
function entityOne:GetPhysicsObject() return phys end

local npcTable = {}
function npcTable:SetViewOffset(offset) hit("npc.SetViewOffset", offset) end
function npcTable:IsInViewCone(pos) hit("npc.IsInViewCone", pos); return true end

local vehicleTable = {}
function vehicleTable:GetSpeed() return 42 end
function vehicleTable:SetHandbrake(enabled) hit("vehicle.SetHandbrake", enabled) end
function vehicleTable:GetVehicleViewPosition() hit("vehicle.GetVehicleViewPosition"); return Vector(0, 0, 0), Angle(0, 0, 0), 10 end

local nextBotTable = {}
function nextBotTable:MoveToPos(pos, options) hit("nextBot.MoveToPos", pos); return "goal" end
function nextBotTable:IsAbleToSee(ent) hit("nextBot.IsAbleToSee", ent); return true end
function nextBotTable:GetLastKnownArea() return {} end

function Entity(id)
    if id == 1 then return entityOne end
    if id == 2 then return npcTable end
    if id == 3 then return vehicleTable end
    if id == 4 then return nextBotTable end
    return { id = id }
end

player = {
    GetAll = function() return {} end,
    GetByID = function(id)
        hit("player.GetByID", id)
        return newPlayer()
    end,
}

game = {
    BuildAmmoTypes = function()
        hit("game.BuildAmmoTypes")
        return {}
    end,
}

math.ease = {
    InQuad = function(fraction) hit("math.ease.InQuad", fraction); return fraction end,
    OutBounce = function(fraction) hit("math.ease.OutBounce", fraction); return fraction end,
}

navmesh = {
    IsLoaded = function() hit("navmesh.IsLoaded"); return true end,
    GetAllNavAreas = function() hit("navmesh.GetAllNavAreas"); return {} end,
}

constraint = {
    Weld = function(ent1, ent2, bone1, bone2, forceLimit, noCollide, deleteEnt1OnBreak)
        hit("constraint.Weld", ent1, ent2, bone1, bone2)
        return ent1
    end,
}

undo = {
    Create = function(name) hit("undo.Create", name) end,
    AddEntity = function(ent) hit("undo.AddEntity", ent) end,
    Finish = function(niceText) hit("undo.Finish", niceText) end,
}

cleanup = {
    Add = function(pl, type_, ent) hit("cleanup.Add", pl, type_, ent) end,
    GetList = function() hit("cleanup.GetList"); return {} end,
}

duplicator = {
    Copy = function(ent, tableToAdd) hit("duplicator.Copy", ent); return {} end,
    IsAllowed = function(classname) hit("duplicator.IsAllowed", classname); return true end,
}

scripted_ents = {
    Get = function(classname) hit("scripted_ents.Get", classname); return {} end,
    GetList = function() return {} end,
}

weapons = {
    Get = function(classname) hit("weapons.Get", classname); return {} end,
    GetList = function() return {} end,
}

physenv = {
    GetGravity = function() hit("physenv.GetGravity"); return Vector(0, 0, -600) end,
    GetAirDensity = function() hit("physenv.GetAirDensity"); return 1 end,
}

saverestore = {
    ReadTable = function(save) hit("saverestore.ReadTable"); return {} end,
}

list = {
    Get = function(identifier) hit("list.Get", identifier); return {} end,
}

util = {
    AddNetworkString = function(name) return 1 end,
    TableToJSON = function() return "JSON" end,
    JSONToTable = function() return {} end,
    TraceLine = function() return { Hit = false } end,
    TraceHull = function() return { Hit = false } end,
    TraceEntity = function() return { Hit = false } end,
    TraceEntityHull = function() return { Hit = false } end,
    IsPlayerSpeaking = function(entIndex)
        hit("util.IsPlayerSpeaking", entIndex)
        return true, 2
    end,
    worldpicker = {
        Start = function(callback)
            hit("util.worldpicker.Start")
            if callback then callback({ Hit = true }) end
        end,
        Active = function() hit("util.worldpicker.Active"); return true end,
        Finish = function(tr) hit("util.worldpicker.Finish", tr) end,
    },
}

local textEntry = {}
function textEntry:SetValue(value) hit("textEntry.SetValue", value) end
function textEntry:GetFloat() return 1.5 end

local frame = {}
function frame:SetTitle(title) hit("frame.SetTitle", title) end

vgui = {
    Create = function(className, parent, name)
        hit("vgui.Create", className)
        if className == "DTextEntry" then return textEntry end
        if className == "DFrame" then return frame end
        return {}
    end,
    GetControlTable = function(panelName) hit("vgui.GetControlTable", panelName); return {} end,
    GetAll = function() hit("vgui.GetAll"); return {} end,
    Register = function(name, panel, base) end,
    GetWorldPanel = function() return {} end,
}

cam = {
    Start3D = function(...) hit("cam.Start3D", ...) end,
    End3D = function(...) hit("cam.End3D", ...) end,
    GetViewMatrix = function() hit("cam.GetViewMatrix"); return {} end,
}

render = {
    SetStencilEnable = function(enabled) hit("render.SetStencilEnable", enabled) end,
}

gui = {
    EnableScreenClicker = function(enabled) hit("gui.EnableScreenClicker", enabled) end,
    MouseX = function() hit("gui.MouseX"); return 100 end,
}

notification = {
    AddProgress = function(id, text, frac) hit("notification.AddProgress", id, text, frac) end,
}

language = {
    GetPhrase = function(phrase) hit("language.GetPhrase", phrase); return "HELLO" end,
}

surface = {
    DrawCircle = function(originX, originY, radius, r, g, b, a) hit("surface.DrawCircle", originX, radius) end,
    SetTextPos = function(x, y) hit("surface.SetTextPos", x, y) end,
}

spawnmenu = {
    GetTools = function() hit("spawnmenu.GetTools"); return {} end,
}

function AddCSLuaFile(name)
    if name then assert(loadfile(root .. name)) end
end

function include(path)
    return assert(loadfile(root .. path))()
end

-- Server realm: File handle, remaining steps 2-4 functions, class completion
-- and sandbox glue.
resetPhase()
SERVER, CLIENT = true, false
_G.WELD_ABI_2 = nil
include("autorun/weld_bindings-1-1-complete.lua")
flush()

assert(hasLine("FILE 5 hello false"), "unexpected File output:\n" .. table.concat(output, "\n"))
assert(hasLine("AMMO table"), "unexpected BuildAmmoTypes output:\n" .. table.concat(output, "\n"))
assert(hasLine("EASE 0.5 0.5"), "unexpected math.ease output:\n" .. table.concat(output, "\n"))
assert(hasLine("ENTITY 2 0 1 owner"), "unexpected Entity output:\n" .. table.concat(output, "\n"))
assert(hasLine("PLAYER 123 5 0.5 true"), "unexpected Player output:\n" .. table.concat(output, "\n"))
assert(hasLine("NPC true"), "unexpected NPC output:\n" .. table.concat(output, "\n"))
assert(hasLine("VEHICLE 42 0 0 10"), "unexpected Vehicle output:\n" .. table.concat(output, "\n"))
assert(hasLine("NEXTBOT goal true area"), "unexpected NextBot output:\n" .. table.concat(output, "\n"))
assert(hasLine("SOUND_CHANGE"), "sound.ChangeVolume did not reach the mock")
assert(hasLine("SOUND mock"), "unexpected CSoundPatch output:\n" .. table.concat(output, "\n"))
assert(hasLine("SOUND_STOP"), "sound.Stop did not reach the mock")
assert(hasLine("SANDBOX areas weld cleanup copy true sent weapon -600 1 save list"),
    "unexpected sandbox output:\n" .. table.concat(output, "\n"))

for _, name in ipairs({
    "file.Open", "file.Write", "file.Seek", "file.Size", "file.Flush", "file.Close", "file.Read", "file.EndOfFile",
    "game.BuildAmmoTypes", "math.ease.InQuad", "math.ease.OutBounce",
    "entity.Fire", "entity.Use", "entity.AddCallback", "phys.EnableMotion", "phys.GetAABB", "phys.GetEntity",
    "player.GetByID", "player.GetWeapon", "player.ScreenFade", "player.DropNamedWeapon", "player.SetViewOffset",
    "weapon.SetLastShootTime", "weapon.CallOnClient", "npc.SetViewOffset", "npc.IsInViewCone",
    "vehicle.SetHandbrake", "vehicle.GetVehicleViewPosition", "nextBot.MoveToPos", "nextBot.IsAbleToSee",
    "navmesh.IsLoaded", "navmesh.GetAllNavAreas", "constraint.Weld", "undo.Create", "undo.AddEntity", "undo.Finish",
    "cleanup.Add", "cleanup.GetList", "duplicator.Copy", "duplicator.IsAllowed", "scripted_ents.Get", "weapons.Get",
    "physenv.GetGravity", "physenv.GetAirDensity", "saverestore.ReadTable", "list.Get",
}) do
    assert(hasCall(name), name .. " was not called")
end
endPhase()

-- Client realm: UI/Derma libraries, client-only util/ents functions and
-- client object completion.
resetPhase()
SERVER, CLIENT = false, true
_G.WELD_ABI_2 = nil
include("autorun/weld_bindings-1-1-complete.lua")
flush()

assert(hasLine("TEXTENTRY 1.5"), "unexpected DTextEntry output:\n" .. table.concat(output, "\n"))
assert(hasLine("WORLDPICK true"), "unexpected worldpicker output:\n" .. table.concat(output, "\n"))
assert(hasLine("CLIENT_LIBS 100 HELLO matrix control panels tools true 2 true"),
    "unexpected client library output:\n" .. table.concat(output, "\n"))
assert(hasLine("EMITTER_ADD smoke"), "CLuaEmitter.Add did not reach the mock")
assert(hasLine("EMITTER_POS"), "CLuaEmitter.SetPos did not reach the mock")
assert(hasLine("EFFECT_CP"), "CNewParticleEffect.SetControlPoint did not reach the mock")
assert(hasLine("EFFECT_RESTART"), "CNewParticleEffect.Restart did not reach the mock")
assert(hasLine("MATERIAL_SET"), "IMaterial.SetTexture did not reach the mock")
assert(hasLine("CLIENT_OBJECTS 0 smoke weld_texture 256 128 1"),
    "unexpected client object output:\n" .. table.concat(output, "\n"))
assert(hasLine("LABEL_TOGGLE") and hasLine("LABEL 1"), "DLabel calls did not reach the mock")
assert(hasLine("BUTTON_IMAGE icon16/add.png") and hasLine("BUTTON true"), "DButton calls did not reach the mock")
assert(hasLine("LIST_COLUMN") and hasLine("LIST_LINE"), "DListView calls did not reach the mock")
assert(hasLine("SCROLL_ITEM") and hasLine("COMBO_CHOICE") and hasLine("CHECK_SET")
    and hasLine("SLIDER_RANGE") and hasLine("SHEET_ADD") and hasLine("MODEL_PANEL") and hasLine("HTML_ALLOW"),
    "Derma calls did not reach the mock:\n" .. table.concat(output, "\n"))

for _, name in ipairs({
    "cam.Start3D", "cam.End3D", "cam.GetViewMatrix", "render.SetStencilEnable", "gui.EnableScreenClicker",
    "gui.MouseX", "notification.AddProgress", "language.GetPhrase", "surface.DrawCircle", "surface.SetTextPos",
    "vgui.Create", "vgui.GetControlTable", "vgui.GetAll", "spawnmenu.GetTools", "util.IsPlayerSpeaking",
    "util.worldpicker.Start", "util.worldpicker.Active", "util.worldpicker.Finish",
    "textEntry.SetValue", "frame.SetTitle",
}) do
    assert(hasCall(name), name .. " was not called")
end
endPhase()

print("BINDINGS_1_1_COMPLETE_OK")
