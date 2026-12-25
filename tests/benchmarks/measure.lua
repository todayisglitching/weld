-- Benchmark engine calls with a small deterministic Lua-side API.
-- The same observer and input changes run on both paths of each pair.
SERVER, CLIENT = false, true
local player = { hp = 90 }
function player:Health() return self.hp end
function LocalPlayer() return player end
local width, packet
surface = { DrawRect = function(_, _, w, _) width = w end }
net = {
    Start = function(name) packet = 0 end,
    WriteUInt = function(value, bits) packet = packet + value + bits end,
    WriteData = function(data, bytes) packet = packet + #data + bytes end,
    SendToServer = function() end,
}
function PacketSum() return packet end
local compiled = {}
function ForgeCase(name, fn) compiled[name] = fn end
function ErrorNoHalt(err) error(err) end
hook = {
    Add = function(event, id, callback)
        if event == "HUDPaint" then compiled.hud = callback end
    end,
    Remove = function() end,
}
timer = { Simple = function(_, fn) fn() end }
local baselineOnly = arg[1] == "--baseline"
if not baselineOnly then
    local root = assert(arg[1]) .. "/lua/"
    function include(file) return assert(loadfile(root .. file))() end
    include("autorun/forge_bench.lua")
end

local hand = {}
local counter = {}
counter.__index = counter
function counter:next() return self.value + 1 end
local bench = {score = {}}
function bench.score:apply(i) return i * 3 + 5 end
function hand.player() return player:Health() end
function hand.hud() surface.DrawRect(10, 20, LocalPlayer():Health(), 10) end
function hand.math(i) return math.floor((i * 3 + 7) / 4) end
function hand.class(i) return setmetatable({value = i}, counter):next() end
function hand.service(i) return bench.score:apply(i) end
function hand.event(i)
    local callbacks, result = {}, 0
    callbacks[1] = function(value) result = value end
    for _, listener in ipairs(callbacks) do listener(i) end
    return result
end
local function send(data)
    local v, text = data.amount, data.item
    if type(v) ~= "number" or v < 0 or v > 255 or v ~= math.floor(v)
        or type(text) ~= "string" or #text > 32 then error("bad field") end
    net.Start("bench.buy")
    net.WriteUInt(v, 8)
    net.WriteUInt(#text, 16)
    net.WriteData(text, #text)
    net.SendToServer()
end
function hand.net(i)
    send({amount = i % 256, item = "medkit"})
    return PacketSum()
end

local function loop(name, fn, n)
    local sum = 0
    if name == "hud" then
        for i = 1, n do
            player.hp = i % 100
            width = nil
            fn()
            sum = sum + width
        end
    elseif name == "player" then
        for i = 1, n do
            player.hp = i % 100
            sum = sum + fn(i)
        end
    else
        for i = 1, n do sum = sum + fn(i) end
    end
    return sum
end
local function sample(name, fn, n)
    collectgarbage("collect")
    collectgarbage("stop")
    local initial = collectgarbage("count")
    local start = os.clock()
    local sum = loop(name, fn, n)
    local elapsed = os.clock() - start
    local delta = collectgarbage("count") - initial
    collectgarbage("restart")
    return elapsed * 1e9 / n, delta * 1024 / n, sum
end
local function median(samples)
    table.sort(samples)
    return samples[math.floor(#samples/2)+1]
end
print((jit and jit.version or _VERSION) .. "  median of 7 runs")
-- Separate untimed probe. Count distinct tables passed through setmetatable.
-- Plain table literals and allocations elided by LuaJIT are outside this metric.
local function probe(name, fn)
    local original, seen, count = setmetatable, {}, 0
    setmetatable = function(obj, mt)
        if not seen[obj] then count, seen[obj] = count + 1, true end
        return original(obj,mt)
    end
    loop(name,fn,100)
    setmetatable = original
    return count/100
end
print("case\tpath\titerations\tns/op\tB/op\tmetatables/op\tchecksum")
for _, name in ipairs({"player","hud","math","class","service","event","net"}) do
    local n = (name == "event" or name == "net" or name == "class") and 20000 or 300000
    local expected = loop(name, hand[name], n)
    local paths = {{"hand",hand[name],{},{} }}
    if not baselineOnly then
        local fn = assert(compiled[name], "missing generated " .. name)
        paths[2] = {"forge",fn,{},{} }
    end
    for _, case in ipairs(paths) do
        assert(loop(name,case[2],10000) == loop(name,hand[name],10000),name)
    end
    for repetition = 1, 7 do
        for j = 1,#paths do
            local case = paths[(j + repetition) % #paths + 1]
            local time, bytes, sum = sample(name,case[2],n)
            assert(sum == expected, "checksum differs: " .. name)
            case[3][repetition],case[4][repetition] = time,bytes
        end
    end
    for _, case in ipairs(paths) do
        print(string.format("%s\t%s\t%d\t%.2f\t%.2f\t%.2f\t%.0f",name,case[1],n,median(case[3]),median(case[4]),probe(name,case[2]),expected))
    end
end
