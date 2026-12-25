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
    include("autorun/forge_" .. name .. ".lua")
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
function me:Armor() return 40 end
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
function LocalPlayer() return me end
function ScrW() return 1600 end
function ScrH() return 900 end
function Color(r,g,b,a) return {r=r,g=g,b=b,a=a or 255} end
local labels, fonts, rects = {}, 0, 0
surface = {
    CreateFont = function(name, options) assert(options.size > 0); fonts = fonts + 1 end,
    SetDrawColor = function(r,g,b,a) assert(a and b and g and r) end,
    DrawRect = function(x,y,w,h) assert(w >= 0 and h > 0); rects = rects + 1 end,
}
draw = {
    SimpleText = function(text) labels[text] = true end,
    RoundedBox = function(radius,x,y,w,h,c) assert(c.a > 0 and w > 0) end,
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
event("HUDPaint")
assert(labels.HEALTH and labels.ARMOR and rects == 4)
assert(event("HUDShouldDraw","CHudBattery") == false)
assert(event("HUDShouldDraw","Other") == nil)
me.alive = false
event("HUDPaint")
assert(rects == 4)
me.alive = true
me.weapon = wep
me.hp = 5
event("HUDPaint")
event("OnScreenSizeChanged",1600,900)
assert(labels.CRITICAL and labels.Test and labels["10 / 42"] and fonts == 2)
me.weapon = nil
start("shop")
flush()
commands.forge_buy()
assert(sent and packet[1][1] == 1 and packet[2][1] == 7 and packet[3][1] == "crowbar")
event("ShutDown")
assert(not commands.forge_buy)
local logged, console = {}, print
print = function(...) logged[#logged + 1] = table.concat({...}, " ") end
start("hello-world")
assert(commands.forge_hello)
commands.forge_hello()
assert(#logged == 2 and logged[1]:find("Hello World loaded", 1, true) and logged[2]:find("Hello from Forge!", 1, true))
print = console
event("ShutDown")
assert(not commands.forge_hello and #errors == 0)
start("hook-showcase")
assert(event("HUDShouldDraw", "CHudCrosshair") == false)
assert(event("HUDShouldDraw", "CHudHealth") == nil)
event("ShutDown")

SERVER, CLIENT, FORGE_ABI_2 = true, false, nil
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
