-- Execute compiled addon autoruns in Lua 5.1. The mock records engine calls
-- and transports raw fields from client to server, including declared bit sizes.
local base = assert(arg[1])
local root
function include(name)
    return assert(loadfile(root .. name))()
end
-- Server-only call: compile the client file without executing it in this realm.
function AddCSLuaFile(name)
    if name then assert(loadfile(root .. name)) end
end
local function start(name)
    root = base .. "/" .. name .. "/dist/" .. name .. "/lua/"
    include("autorun/weld_" .. name .. ".lua")
end
local function startGamemode(name, folder)
    root = base .. "/" .. name .. "/dist/" .. name .. "/gamemodes/" .. folder .. "/gamemode/"
    include("init.lua")
end

local errors, hooks, queue, commands, receivers = {}, {}, {}, {}, {}
function ErrorNoHalt(message) print(message); table.insert(errors, message) end
hook = {
    Add = function(event, id, callback)
        hooks[event] = hooks[event] or {}
        hooks[event][id] = callback
    end,
    Remove = function(event, id) hooks[event][id] = nil end,
}
local function event(key, ...)
    for _, fn in pairs(assert(hooks[key], key)) do
        local result = fn(...)
        if result ~= nil then return result end
    end
end
timer = { Simple = function(_, fn) table.insert(queue, fn) end }
local function flush()
    for _, fn in ipairs(queue) do fn() end
    queue = {}
    assert(#errors == 0)
end
concommand = {
    Add = function(id, fn) commands[id] = fn end,
    Remove = function(id) commands[id] = nil end,
}
local me, wep = { alive = true, hp = 90 }, {}
local clock = 0
function SysTime() return clock end
function FrameTime() return 0.016 end
function IsValid(obj) return obj == me or obj == wep end
function me:IsPlayer() return self == me end
function me:Alive() return self.alive end
function me:Health() return self.hp end
function me:GetMaxHealth() return 100 end
function me:Armor() return self.armor or 40 end
function me:GetMaxArmor() return 100 end
function me:GetActiveWeapon() return self.weapon end
function me:GetAmmoCount(id) assert(id == 1); return 42 end
function me:ChatPrint(text) self.last = text end
function me:SteamID64() return "123456789" end
function me:HasWeapon(id) return self.weapon ~= nil end
function me:Give(id)
    if id == "weapon_crowbar" then
        if self.blocked then return end
        self.weapon = wep
        return wep
    end
    self.given = self.given or {}
    self.given[id] = true
    return wep
end
function DeriveGamemode() end
function wep:Clip1() return 10 end
function wep:GetPrimaryAmmoType() return 1 end
function wep:GetPrintName() return "Test" end
local screenW, screenH = 1600, 900
function setScreen(w, h) screenW, screenH = w, h end
function LocalPlayer()
    assert(not SERVER, "LocalPlayer called on the server")
    return me
end
function ScrW() return screenW end
function ScrH() return screenH end
function Color(r,g,b,a) return {r=r,g=g,b=b,a=a or 255} end
function Material(path) return { path = path } end

local labels, fonts, rects = {}, 0, 0
local currentFont, drawColor
local recording = true
local records = { fonts = {}, rects = {}, lines = {}, texts = {}, boxes = {}, textures = {} }
local function setRecording(value)
    recording = value
    if not value then drawColor = nil end
end
local function resetRecords()
    records.fonts = {}
    records.rects = {}
    records.lines = {}
    records.texts = {}
    records.boxes = {}
    records.textures = {}
end
local function near(a, b) return math.abs(a - b) < 0.01 end
local function check(value, message)
    assert(value, message)
end
local function colorIs(c, r, g, b, a)
    return c and c.r == r and c.g == g and c.b == b and c.a == (a or 255)
end

surface = {
    CreateFont = function(name, options)
        assert(not SERVER, "CreateFont called on the server")
        assert(options.size > 0)
        fonts = fonts + 1
        table.insert(records.fonts, { name = name, font = options.font, size = options.size, weight = options.weight })
    end,
    SetDrawColor = function(r,g,b,a)
        assert(not SERVER, "SetDrawColor called on the server")
        assert(a and b and g and r)
        if recording then drawColor = { r = r, g = g, b = b, a = a } end
    end,
    DrawRect = function(x,y,w,h)
        assert(not SERVER, "DrawRect called on the server")
        assert(w >= 0 and h > 0)
        rects = rects + 1
        if recording then table.insert(records.rects, { x = x, y = y, w = w, h = h, color = drawColor }) end
    end,
    DrawLine = function(x1,y1,x2,y2)
        assert(not SERVER, "DrawLine called on the server")
        if recording then table.insert(records.lines, { x1 = x1, y1 = y1, x2 = x2, y2 = y2, color = drawColor }) end
    end,
    SetFont = function(name) currentFont = name end,
    GetTextSize = function(text)
        assert(currentFont, "GetTextSize without SetFont")
        return #text * 8, 20
    end,
    SetMaterial = function(material) surface.lastMaterial = material end,
    DrawTexturedRect = function(x,y,w,h)
        assert(not SERVER, "DrawTexturedRect called on the server")
        if recording then table.insert(records.textures, { x = x, y = y, w = w, h = h, color = drawColor }) end
    end,
}
draw = {
    SimpleText = function(text, font, x, y, color, align, yAlign)
        assert(not SERVER, "SimpleText called on the server")
        labels[text] = true
        if recording then table.insert(records.texts, { text = text, font = font, x = x, y = y, color = color, align = align, yAlign = yAlign }) end
    end,
    RoundedBox = function(radius,x,y,w,h,c)
        assert(not SERVER, "RoundedBox called on the server")
        assert(c.a > 0 and w > 0)
        if recording then table.insert(records.boxes, { radius = radius, x = x, y = y, w = w, h = h, color = c }) end
    end,
}

local registered, channel, packet, sent
util = { AddNetworkString = function(id) registered = id end }
net = {
    Start = function(id) channel = id; packet = {} end,
    WriteUInt = function(n,bits) table.insert(packet,{n,bits}) end,
    WriteData = function(data,size) table.insert(packet,{data,size*8}) end,
    SendToServer = function() sent = true end,
    Receive = function(id,fn) receivers[id] = fn end,
    ReadUInt = function(bits)
        local field = table.remove(packet,1)
        assert(bits == field[2])
        return field[1]
    end,
    ReadData = function(size) return net.ReadUInt(size*8) end,
}

SERVER, CLIENT = false, true
start("modern-hud")
flush()
assert(fonts == 2)
assert(#records.fonts == 2)
assert(records.fonts[1].size == 26 and records.fonts[1].weight == 800)
assert(records.fonts[2].size == 14 and records.fonts[2].weight == 600)
local titleFont, labelFont = records.fonts[1].name, records.fonts[2].name
check(hooks.HUDPaint and hooks.HUDShouldDraw and hooks.OnScreenSizeChanged, "HUD hooks registered")

-- @HideHud maps friendly names to engine elements and only hides while alive.
assert(event("HUDShouldDraw", "CHudHealth") == false)
assert(event("HUDShouldDraw", "CHudBattery") == false)
assert(event("HUDShouldDraw", "CHudAmmo") == false)
assert(event("HUDShouldDraw", "CHudCrosshair") == nil)
assert(event("HUDShouldDraw", "Other") == nil)

me.alive = true
me.weapon = nil
me.hp = 90
resetRecords()
event("HUDPaint")
local s = 1600 / 1920
local ox, oy = 32, 1080 - 136
assert(#records.boxes == 1, "health panel rounded box")
local panel = records.boxes[1]
assert(near(panel.x, ox * s) and near(panel.y, oy * s))
assert(near(panel.w, 324 * s) and near(panel.h, 104 * s) and near(panel.radius, 8 * s))
assert(colorIs(panel.color, 14, 20, 32, 235))

assert(#records.rects == 4, "two track and two fill boxes")
assert(near(records.rects[1].x, (ox + 20) * s) and near(records.rects[1].y, (oy + 80) * s))
assert(near(records.rects[1].w, 132 * s) and near(records.rects[1].h, 5 * s))
assert(colorIs(records.rects[1].color, 48, 59, 76))
assert(near(records.rects[2].w, 132 * 0.9 * s))
assert(colorIs(records.rects[2].color, 79, 229, 179))
assert(near(records.rects[3].x, (ox + 172) * s))
assert(colorIs(records.rects[3].color, 48, 59, 76))
assert(near(records.rects[4].w, 132 * 0.4 * s))
assert(colorIs(records.rects[4].color, 102, 171, 255))

assert(#records.texts == 4, "health and armor labels and values")
assert(records.texts[1].text == "HEALTH" and records.texts[1].font == labelFont)
assert(near(records.texts[1].x, (ox + 20) * s) and near(records.texts[1].y, (oy + 14) * s))
assert(colorIs(records.texts[1].color, 79, 229, 179))
assert(records.texts[1].align == 0)
assert(records.texts[2].text == "ARMOR" and records.texts[2].font == labelFont)
assert(near(records.texts[2].x, (ox + 172) * s))
assert(colorIs(records.texts[2].color, 102, 171, 255))
assert(records.texts[3].text == "90" and records.texts[3].font == titleFont)
assert(near(records.texts[3].x, (ox + 20) * s) and near(records.texts[3].y, (oy + 34) * s))
assert(records.texts[4].text == "40" and records.texts[4].font == titleFont)

local beforeRects, beforeTexts, beforeBoxes = #records.rects, #records.texts, #records.boxes
me.alive = false
event("HUDPaint")
assert(#records.rects == beforeRects and #records.texts == beforeTexts and #records.boxes == beforeBoxes)
assert(event("HUDShouldDraw", "CHudHealth") == nil)
me.alive = true

-- Critical state, smoothed values and the weapon panel.
me.weapon = wep
me.hp = 5
resetRecords()
event("HUDPaint")
assert(labels.CRITICAL and labels.Test and labels["10 / 42"])
assert(#records.boxes == 2 and #records.texts == 6 and #records.rects == 4)
local weaponPanel = records.boxes[2]
assert(colorIs(weaponPanel.color, 14, 20, 32, 235))
local rightX = 1920 - 32
assert(near(weaponPanel.x, (rightX - 268) * s) and near(weaponPanel.y, oy * s))
assert(near(weaponPanel.w, 268 * s) and near(weaponPanel.h, 104 * s))
assert(records.texts[1].text == "CRITICAL")
assert(colorIs(records.texts[1].color, 255, 105, 88))
assert(records.texts[5].text == "Test" and records.texts[5].align == 2 and records.texts[5].font == labelFont)
assert(near(records.texts[5].x, (rightX - 20) * s) and near(records.texts[5].y, (oy + 18) * s))
assert(colorIs(records.texts[5].color, 158, 177, 201))
assert(records.texts[6].text == "10 / 42" and records.texts[6].align == 2 and records.texts[6].font == titleFont)
assert(near(records.texts[6].x, (rightX - 20) * s) and near(records.texts[6].y, (oy + 44) * s))
local smoothed = 90 + (5 - 90) * (1 - math.exp(-10 * 0.016))
assert(near(records.rects[2].w, 132 * (smoothed / 100) * s))
assert(colorIs(records.rects[2].color, 255, 105, 88))

-- OnScreenSizeChanged refreshes the px() font sizes and reuses cached fonts.
local fontCount = fonts
setScreen(1280, 720)
resetRecords()
event("OnScreenSizeChanged", 1600, 900, 1280, 720)
assert(#records.fonts == 2 and fonts == fontCount + 2)
assert(records.fonts[1].size == 22 and records.fonts[2].size == 10)
setScreen(1600, 900)
resetRecords()
event("OnScreenSizeChanged", 1280, 720, 1600, 900)
assert(#records.fonts == 0 and fonts == fontCount + 2)
resetRecords()
event("HUDPaint")
assert(#records.boxes == 2)
assert(near(records.boxes[1].x, ox * s) and near(records.boxes[1].y, oy * s))
assert(near(records.boxes[2].x, (rightX - 268) * s))

-- Reloading the addon reuses the shared _G font cache.
local loadedFonts = fonts
event("ShutDown")
resetRecords()
start("modern-hud")
flush()
assert(fonts == loadedFonts and #records.fonts == 0)

me.weapon = nil
start("shop")
flush()
commands.weld_buy()
assert(sent and packet[1][1] == 1 and packet[2][1] == 7 and packet[3][1] == "crowbar")
event("ShutDown")
assert(not commands.weld_buy)
local logged, console = {}, print
print = function(...) logged[#logged + 1] = table.concat({...}, " ") end
start("hello-world")
assert(commands.weld_hello)
commands.weld_hello()
assert(#logged == 2 and logged[1]:find("Hello World loaded", 1, true) and logged[2]:find("Hello from Weld!", 1, true))
print = console
event("ShutDown")
assert(not commands.weld_hello and #errors == 0)
start("hook-showcase")
assert(event("HUDShouldDraw", "CHudCrosshair") == false)
assert(event("HUDShouldDraw", "CHudHealth") == nil)
event("ShutDown")

-- Warm per-frame paths and verify that they allocate no tables/closures.
-- The Lua mock stops recording during the measured window. A table allocated
-- per frame would add at least ~40 bytes x 1000 frames, far above the 4 KB
-- budget; the exact delta is expected to be zero.
hooks = {}
resetRecords()
start("hud-probe")
flush()
local screenLogged, screenPrint = {}, print
print = function(...) screenLogged[#screenLogged + 1] = table.concat({...}, " ") end
commands.hud_probe_screen()
print = screenPrint
assert(#screenLogged == 1 and screenLogged[1] == "1600 900 same no-recurse inherited",
    "Screen live size, inheritance or Ui.raw identity failed: " .. tostring(screenLogged[1]))
resetRecords()
event("HUDPaint")
assert(#records.rects == 3)
assert(#records.lines == 1 and colorIs(records.lines[1].color, 1, 2, 3, 235))
assert(#records.textures == 1 and colorIs(records.textures[1].color, 255, 0, 0, 255))
-- JIT trace bookkeeping is not Lua table allocation; measure the Lua heap with
-- the JIT disabled and restore it afterwards.
local hadJit = type(jit) == "table"
if hadJit then jit.off() end
for _ = 1, 500 do event("HUDPaint") end
setRecording(false)
collectgarbage("collect")
collectgarbage("stop")
local beforeAlloc = collectgarbage("count")
for _ = 1, 1000 do event("HUDPaint") end
local afterAlloc = collectgarbage("count")
collectgarbage("restart")
setRecording(true)
if hadJit then jit.on() end
assert(afterAlloc - beforeAlloc < 4, "warmed Ui paint allocated " .. tostring(afterAlloc - beforeAlloc) .. " KB")
event("ShutDown")

SERVER, CLIENT, WELD_ABI_2 = true, false, nil
hooks = {}
resetRecords()
start("modern-hud")
flush()
assert(not hooks.HUDPaint and not hooks.HUDShouldDraw and not hooks.OnScreenSizeChanged, "server bundle has no HUD handlers")
assert(#records.fonts == 0)
assert(not hooks.ShutDown and not WELD_ABI_2, "empty server realm must not start a managed lifecycle")
start("shop")
flush()
assert(registered == channel)
receivers[channel](80, me)
assert(me.last:find("offline"))
start("shop")
start("economy")
flush()
local function request(amount,item,bits)
    packet = {{amount,8},{#item,16},{item,#item*8}}
    receivers[channel](bits or (24 + #item*8), me)
end
request(1, "crowbar", 79)
request(1, "crowbar", 81)
request(1, "crowbar") -- third packet in one second
assert(not me.weapon)
clock = 1
request(2, "crowbar")
request(1, "other")
assert(not me.weapon)
clock = 2
me.blocked = true
request(1, "crowbar")
assert(me.last:find("declined"))
me.blocked = false
request(1, "crowbar")
assert(me.weapon and me.last:find("75"))
clock = 3
request(1, "crowbar")
assert(me.last:find("already"))
event("ShutDown")
assert(not receivers[channel] and #errors == 0)

start("welcome")
assert(event("PlayerInitialSpawn", me) == nil)
assert(me.last == "Welcome! Today's prize is $250.")
event("ShutDown")

startGamemode("minimal-gamemode", "minimal_gamemode")
event("PlayerInitialSpawn", me)
assert(me.last == "Welcome to minimal-gamemode! You start with a crowbar and a pistol.")
assert(event("PlayerLoadout", me) == true)
assert(me.weapon == wep and me.given and me.given.weapon_pistol)
event("ShutDown")
assert(not receivers[channel] and #errors == 0)

start("hook-showcase")
assert(event("PlayerSay", me, "hello", false) == nil)
assert(event("PlayerSay", me, "!ping", false) == "")
assert(me.last == "pong")
local damage = { IsExplosionDamage = function() return true end, ScaleDamage = function(self, scale) self.scaled = scale end }
assert(event("EntityTakeDamage", me, damage) == nil)
assert(damage.scaled == 0.5)
me.given = nil
assert(event("PlayerLoadout", me) == true)
assert(me.given and me.given.weapon_pistol)
event("ShutDown")
assert(#errors == 0)
