-- Execute the compiled everyday-API probe in server and client realms with a
-- mock GMod API. Engine-only behaviour (real ConVar storage, real Derma layout,
-- real traces) is not asserted here; the type/lowering tests and the engine
-- acceptance stand cover what can be automated on the server.
local base = assert(arg[1])
local root = base .. "/dist/api-probe/lua/"
local console = print

local output, errors, commands, hooks, queue
local convars, files, dirs, soundPlays, soundAdds, soundFilePlays, channelPlayed
local adjusted, panels, removedCount, registered, clientConvars, lastPanel

local function resetPhase()
    output, errors, commands, hooks, queue = {}, {}, {}, {}, {}
    convars, files, dirs = {}, {}, {}
    soundPlays, soundAdds, soundFilePlays, channelPlayed = {}, {}, {}, false
    adjusted, panels, registered, clientConvars = {}, {}, {}, {}
    removedCount, lastPanel = 0, nil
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

local function endPhase()
    print = console
    assert(#errors == 0, "Lua errors:\n" .. table.concat(errors, "\n"))
end

local function flush()
    for _, fn in ipairs(queue) do fn() end
    queue = {}
end

local function makeConVar(name, value, flags, help, min, max)
    local c = {
        name = name, value = tostring(value), default = tostring(value),
        flags = flags or 0, help = help or "", min = min or 0, max = max or 0,
    }
    function c:GetName() return self.name end
    function c:GetString() return self.value end
    function c:GetInt() return math.floor(tonumber(self.value) or 0) end
    function c:GetFloat() return tonumber(self.value) or 0 end
    function c:GetBool() return (tonumber(self.value) or 0) ~= 0 end
    function c:GetDefault() return self.default end
    function c:GetMin() return self.min end
    function c:GetMax() return self.max end
    function c:GetHelpText() return self.help end
    function c:GetFlags() return self.flags end
    function c:SetString(value) self.value = tostring(value) end
    function c:SetInt(value) self.value = tostring(value) end
    function c:SetFloat(value) self.value = tostring(value) end
    function c:SetBool(value) self.value = value and "1" or "0" end
    return c
end

function ErrorNoHalt(message) errors[#errors + 1] = tostring(message) end
function IsValid(value) return value ~= nil end
function SysTime() return 0 end
function Entity(id) return { id = id } end
function Vector(x, y, z) return { x = x, y = y, z = z } end
function Angle(p, y, r) return { p = p, y = y, r = r } end
function Color(r, g, b, a) return { r = r, g = g, b = b, a = a or 255 } end

hook = {
    Add = function(event, id, callback)
        hooks[event] = hooks[event] or {}
        hooks[event][id] = callback
    end,
    Remove = function(event, id)
        if hooks[event] then hooks[event][id] = nil end
    end,
}

timer = {
    Simple = function(_, fn) queue[#queue + 1] = fn end,
    Create = function() end,
    Remove = function() end,
    Exists = function() return false end,
    Adjust = function(id, delay) adjusted[id] = delay end,
    RepsLeft = function(id) if adjusted[id] ~= nil then return 1 end return 0 end,
}

concommand = {
    Add = function(name, fn) commands[name] = fn end,
    Remove = function(name) commands[name] = nil end,
}

CreateConVar = function(name, defaultValue, flags, help, min, max)
    local c = makeConVar(name, defaultValue, flags, help, min, max)
    convars[name] = c
    return c
end
GetConVar = function(name) return convars[name] end
GetConVarNumber = function(name, defaultValue)
    local c = convars[name]
    if c then return c:GetFloat() end
    return defaultValue or 0
end
GetConVarString = function(name, defaultValue)
    local c = convars[name]
    if c then return c:GetString() end
    return defaultValue or ""
end
ConVarExists = function(name) return convars[name] ~= nil end
CreateClientConVar = function(name, defaultValue, shouldSave, userInfo)
    local c = makeConVar(name, defaultValue)
    clientConvars[name] = { convar = c, default = defaultValue, shouldSave = shouldSave, userInfo = userInfo }
    return c
end

file = {
    Read = function(path) return files[path] end,
    Write = function(path, content) files[path] = content; return true end,
    Append = function(path, content) files[path] = (files[path] or "") .. content; return true end,
    Delete = function(path) files[path] = nil; return true end,
    Exists = function(path) return files[path] ~= nil or dirs[path] == true end,
    Find = function()
        local list = {}
        for name in pairs(files) do list[#list + 1] = name end
        table.sort(list)
        return list, {}
    end,
    CreateDir = function(path) dirs[path] = true; return true end,
    Size = function(path) local content = files[path]; if content then return #content end return -1 end,
    Time = function() return 123 end,
    IsDir = function(path) return dirs[path] == true end,
    Rename = function(oldName, newName) files[newName] = files[oldName]; files[oldName] = nil; return true end,
}

util = {
    AddNetworkString = function(name) return 1 end,
    TableToJSON = function() return "JSON" end,
    JSONToTable = function() return { answer = 42 } end,
    TraceLine = function() return { Hit = false } end,
    TraceHull = function() return { Hit = false } end,
    TraceEntity = function() return { Hit = false } end,
    TraceEntityHull = function() return { Hit = false } end,
}

sound = {
    Play = function(name, position, level, pitch, volume)
        soundPlays[#soundPlays + 1] = {
            name = name, position = position, level = level, pitch = pitch, volume = volume,
        }
    end,
    Add = function(info) soundAdds[#soundAdds + 1] = { name = info.name, info = info } end,
    PlayFile = function(path, flags, callback)
        soundFilePlays[#soundFilePlays + 1] = { path = path, flags = flags }
        local channel = {
            Play = function(self) self.played = true; channelPlayed = true end,
            Stop = function() end,
            IsValid = function() return true end,
            IsPlaying = function(self) return self.played == true end,
        }
        if callback then callback(channel, 0, nil) end
    end,
}

player = { GetAll = function() return {} end }

function ispanel(value) return type(value) == "table" and value.__panel == true end

local function newPanel(name, parent)
    local p = {
        __panel = true, name = name, parent = parent, text = "", title = "",
        width = 0, height = 0, x = 0, y = 0, removed = false, dock = nil,
        margins = nil, padding = nil, icon = nil, color = nil, textColor = nil,
    }
    function p:SetTitle(value) self.title = value end
    function p:SetSize(width, height) self.width = width; self.height = height end
    function p:GetSize() return self.width, self.height end
    function p:SetPos(x, y) self.x = x; self.y = y end
    function p:GetPos() return self.x, self.y end
    function p:Center() self.centered = true end
    function p:MakePopup() self.popup = true end
    function p:Dock(dock) self.dock = dock end
    function p:DockMargin(left, top, right, bottom) self.margins = { left, top, right, bottom } end
    function p:DockPadding(left, top, right, bottom) self.padding = { left, top, right, bottom } end
    function p:InvalidateLayout() self.layoutInvalidated = true end
    function p:SetBackgroundColor(color) self.color = color end
    function p:SetTextColor(color) self.textColor = color end
    function p:SetText(value) self.text = value end
    function p:GetText() return self.text end
    function p:SetIcon(icon) self.icon = icon end
    function p:GetName() return self.name end
    function p:Remove() self.removed = true; removedCount = removedCount + 1 end
    function p:IsValid() return not self.removed end
    function p:IsVisible() return not self.removed end
    function p:SetVisible(visible) self.visible = visible end
    function p:DoClick() end
    return p
end

vgui = {
    Create = function(className, parent)
        local panel = newPanel(className, parent)
        local reg = registered[className]
        if reg and reg.panel.Init then reg.panel.Init(panel) end
        panels[#panels + 1] = panel
        lastPanel = panel
        return panel
    end,
    Register = function(name, panel, base) registered[name] = { panel = panel, base = base } end,
    GetWorldPanel = function() return newPanel("GModWorldPanel", nil) end,
}

FILL, LEFT, RIGHT, TOP, BOTTOM, NODOCK = 1, 2, 3, 4, 5, 0
FCVAR_ARCHIVE, FCVAR_REPLICATED, FCVAR_NOTIFY = 128, 8192, 256

function AddCSLuaFile(name)
    if name then assert(loadfile(root .. name)) end
end

function include(path)
    return assert(loadfile(root .. path))()
end

-- Server realm: create/read ConVars, use file/util/sound/timer APIs.
resetPhase()
SERVER, CLIENT = true, false
_G.FORGE_ABI_2 = nil
include("autorun/forge_api-probe.lua")
flush()
assert(commands.api_probe_server, "server command was not registered")
commands.api_probe_server()

assert(hasLine("API_CV 2 2 2 yes"), "unexpected ConVar output:\n" .. table.concat(output, "\n"))
assert(hasLine("API_UTIL 42 0 0 0"), "unexpected util output:\n" .. table.concat(output, "\n"))
assert(hasLine("API_FILE n y y 5 123 n 1 0"), "unexpected file output:\n" .. table.concat(output, "\n"))
assert(hasLine("API_MISC 1"), "unexpected timer output:\n" .. table.concat(output, "\n"))
local cv = convars["forge_api_value"]
assert(cv, "CreateConVar did not register the convar")
assert(cv.flags == 8576, "expected archive+replicated+notify flags, got " .. tostring(cv.flags))
assert(cv.help == "Acceptance value" and cv.min == 0 and cv.max == 10, "convar metadata was not forwarded")
assert(#soundPlays == 1 and soundPlays[1].name == "ambient/water/water_1.wav",
    "server sound.Play was not called")
assert(soundPlays[1].position.x == 0 and soundPlays[1].level == 75
    and soundPlays[1].pitch == 100 and soundPlays[1].volume == 1, "sound.Play arguments were wrong")
assert(#soundAdds == 1 and soundAdds[1].name == "forge_api_sound"
    and soundAdds[1].info.sound == "sound/forge.wav", "sound.Add was not called")
assert(adjusted["forge_api_timer"] == 2, "timer.Adjust was not called")
endPhase()

-- Client realm: typed Derma calls, custom panel registration, client ConVar and
-- sound.PlayFile. The vgui mock records calls; real rendering is manual.
resetPhase()
SERVER, CLIENT = false, true
_G.FORGE_ABI_2 = nil
include("autorun/forge_api-probe.lua")
flush()
local reg = registered["forge_api_panel"]
assert(reg and reg.base == "DPanel" and reg.panel, "vgui.Register did not keep the panel definition")
assert(reg.panel.Paint and reg.panel.PerformLayout, "custom panel methods were not emitted")
reg.panel.Paint(lastPanel, 100, 50)
reg.panel.PerformLayout(lastPanel, 100, 50)

assert(#panels == 4, "expected frame, label, button and custom panels, got " .. tostring(#panels))
local frame, label, button, custom = panels[1], panels[2], panels[3], panels[4]
assert(frame.name == "DFrame" and frame.title == "Forge API" and frame.width == 320 and frame.height == 200,
    "DFrame setup was not lowered")
assert(frame.dock == FILL and frame.margins[1] == 4 and frame.padding[4] == 8
    and frame.layoutInvalidated and frame.centered and frame.popup, "DFrame layout calls were not lowered")
assert(label.name == "DLabel" and label.text == "Hello" and label.dock == TOP, "DLabel setup was not lowered")
assert(button.name == "DButton" and button.text == "Close" and button.dock == BOTTOM
    and button.icon == "icon16/cross.png", "DButton setup was not lowered")
assert(frame.removed and removedCount == 1, "DButton.DoClick assignment did not remove the frame")
assert(custom.name == "forge_api_panel" and custom.text == "custom", "custom panel Init did not run")
assert(clientConvars["forge_api_client"] and clientConvars["forge_api_client"].default == "1"
    and clientConvars["forge_api_client"].shouldSave == true, "CreateClientConVar was not called")
assert(#soundFilePlays == 1 and soundFilePlays[1].path == "sound/forge.wav"
    and soundFilePlays[1].flags == "mono" and channelPlayed, "sound.PlayFile was not called")
assert(hasLine("forge_api_panel") and hasLine("true") and hasLine("100 50"),
    "unexpected client output:\n" .. table.concat(output, "\n"))
endPhase()
print("API_LUA_OK")
