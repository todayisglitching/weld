-- Execute the compiled network v2 probe addon in a client realm, capture its
-- outgoing fields, then load it in a server realm and replay those fields
-- through the registered receiver. This exercises TSTL output (arrays, boolean
-- results, Vectors and Angles), not the engine's own transport.
local base = assert(arg[1])
local root = base .. "/dist/network-probe/lua/"

SERVER, CLIENT = false, true
local errors, commands, hooks, receivers, queue = {}, {}, {}, {}, {}
local incoming, captured, channel, sent, registered = {}, {}, nil, false, nil
local clock = 0

local function resetWorld()
    commands, hooks, receivers, queue = {}, {}, {}, {}
    captured, channel, sent, incoming = {}, nil, false, {}
end

local function shift(kind, bits)
    local entry = table.remove(incoming, 1)
    assert(entry, "missing " .. kind .. " entry")
    assert(entry.kind == kind, "expected " .. kind .. ", got " .. tostring(entry.kind))
    assert(entry.bits == bits, "expected " .. bits .. " bits, got " .. tostring(entry.bits))
    return entry.value
end

local function record(kind, bits, value)
    captured[#captured + 1] = { kind = kind, bits = bits, value = value }
end

function ErrorNoHalt(message) errors[#errors + 1] = tostring(message) end
function IsValid(obj) return obj ~= nil end
function SysTime() return clock end

-- Real GMod Vector/Angle values are engine userdata, not Lua tables. Use
-- newproxy userdata with indexed components so a TSTL `type(value) == "table"`
-- check (the regression this test guards against) would reject them.
local function makeVector(x, y, z)
    local value = newproxy(true)
    local meta = getmetatable(value)
    meta.__index = { x = x, y = y, z = z }
    meta.__weldVector = true
    return value
end
local function makeAngle(p, y, r)
    local value = newproxy(true)
    local meta = getmetatable(value)
    meta.__index = { p = p, y = y, r = r }
    meta.__weldAngle = true
    return value
end
function Vector(x, y, z) return makeVector(x, y, z) end
function Angle(p, y, r) return makeAngle(p, y, r) end
function isvector(value)
    local meta = type(value) == "userdata" and getmetatable(value)
    return meta ~= nil and meta.__weldVector == true
end
function isangle(value)
    local meta = type(value) == "userdata" and getmetatable(value)
    return meta ~= nil and meta.__weldAngle == true
end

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
}
concommand = {
    Add = function(name, fn) commands[name] = fn end,
    Remove = function(name) commands[name] = nil end,
}
util = {
    AddNetworkString = function(name)
        registered = name
        return 1
    end,
}
local function bitsOf(entries)
    local total = 0
    for _, entry in ipairs(entries) do total = total + entry.bits end
    return total
end

net = {
    BytesLeft = function()
        local bits = bitsOf(incoming) + 6
        return math.ceil(bits / 8), bits
    end,
    Start = function(name)
        channel = name
        captured = {}
        return true
    end,
    WriteUInt = function(value, bits) record("uint", bits, value) end,
    WriteData = function(value, size) record("data", size * 8, value) end,
    WriteFloat = function(value) record("float", 32, value) end,
    WriteBool = function(value) record("bool", 1, value) end,
    WriteVector = function(value) record("vector", 3, value) end,
    WriteAngle = function(value) record("angle", 69, value) end,
    ReadUInt = function(bits) return shift("uint", bits) end,
    ReadData = function(size) return shift("data", size * 8) end,
    ReadFloat = function() return shift("float", 32) end,
    ReadBool = function() return shift("bool", 1) end,
    ReadVector = function() return shift("vector", 3) end,
    ReadAngle = function() return shift("angle", 69) end,
    SendToServer = function() sent = true end,
    Send = function() end,
    Receive = function(name, fn) receivers[name] = fn end,
}

function AddCSLuaFile(name)
    if name then assert(loadfile(root .. name)) end
end

function include(path)
    return assert(loadfile(root .. path))()
end

local function flush()
    for _, fn in ipairs(queue) do fn() end
    queue = {}
end

-- Client realm: the @Command sends the message.
resetWorld()
SERVER, CLIENT = false, true
include("autorun/weld_network-probe.lua")
assert(commands.net_send, "client command was not registered")
commands.net_send()
assert(sent, "net.SendToServer was not called")
assert(channel == "network-probe.types", "unexpected channel " .. tostring(channel))
assert(registered == nil, "client realm registered a network string")
assert(#errors == 0, "client errors: " .. table.concat(errors, "; "))
local entries = captured
captured = {}

-- Server realm: replay the captured fields through the receiver.
resetWorld()
SERVER, CLIENT = true, false
_G.WELD_ABI_2 = nil
incoming = entries
local console = print
local output = {}
print = function(...)
    local parts = {}
    for i = 1, select("#", ...) do parts[#parts + 1] = tostring(select(i, ...)) end
    output[#output + 1] = table.concat(parts, " ")
end
include("autorun/weld_network-probe.lua")
flush()
assert(registered == "network-probe.types", "server did not register the channel")
assert(receivers["network-probe.types"], "server receiver was not registered")
local player = { IsPlayer = function(self) return true end }
local totalBits = bitsOf(entries)
receivers["network-probe.types"](totalBits, player)
print = console

assert(#errors == 0, "server errors: " .. table.concat(errors, "; "))
local line
for _, value in ipairs(output) do
    if value:find("GOT ", 1, true) then line = value end
end
assert(line, "receiver did not log a GOT line")
assert(line:find("GOT 1.5 T 0,0,0 4.5,5.5,6.5 1,2,3 a| 101 9 T", 1, true),
    "unexpected decoded payload: " .. line)
print("NETWORK_V2_LUA_OK")
