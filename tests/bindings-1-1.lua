-- Execute the roadmap 1.1 bindings probe in server and client realms with a
-- mock GMod API. Engine-only behaviour is not asserted here; the type/lowering
-- checks and the generated-Lua syntax check cover the compile side.
local base = assert(arg[1])
local root = base .. "/dist/bindings-1-1/lua/"
local console = print

local output, errors, calls, queue
local cookieStore

local function resetPhase()
    output, errors, calls, queue = {}, {}, {}, {}
    cookieStore = {}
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
function Entity(id) return { id = id } end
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
}

util = {
    AddNetworkString = function(name) return 1 end,
    TableToJSON = function() return "JSON" end,
    JSONToTable = function() return {} end,
    TraceLine = function() return { Hit = false } end,
    TraceHull = function() return { Hit = false } end,
    TraceEntity = function() return { Hit = false } end,
    TraceEntityHull = function() return { Hit = false } end,
    Effect = function(effectName, effectData, allowOverride, filter)
        hit("util.Effect", effectName, effectData, allowOverride, filter)
    end,
    IsInWorld = function(position)
        hit("util.IsInWorld", position)
        return true
    end,
    SteamIDFrom64 = function(id)
        hit("util.SteamIDFrom64", id)
        return "STEAM_0:0:1"
    end,
    SteamIDTo64 = function(id)
        hit("util.SteamIDTo64", id)
        return "76561197960265728"
    end,
    Base64Encode = function(str, inline)
        hit("util.Base64Encode", str, inline)
        return "aGk="
    end,
    Base64Decode = function(str)
        hit("util.Base64Decode", str)
        return "hi"
    end,
    CRC = function(str)
        hit("util.CRC", str)
        return "123"
    end,
    SHA256 = function(str)
        hit("util.SHA256", str)
        return "abc"
    end,
    PointContents = function(position)
        hit("util.PointContents", position)
        return 1
    end,
}

player = {
    GetAll = function() return {} end,
    GetHumans = function()
        hit("player.GetHumans")
        return { { __player = true }, { __player = true } }
    end,
    GetByID = function(id)
        hit("player.GetByID", id)
        return { __player = true }
    end,
    GetBySteamID = function(id)
        hit("player.GetBySteamID", id)
        return { __player = true }
    end,
    GetBySteamID64 = function(id)
        hit("player.GetBySteamID64", id)
        return false
    end,
    GetBots = function()
        hit("player.GetBots")
        return { { __player = true } }
    end,
    GetCount = function()
        hit("player.GetCount")
        return 4
    end,
    Iterator = function()
        hit("player.Iterator")
        return function() end, { { __player = true } }, 0
    end,
}

team = {
    SetUp = function(index, name, color, joinable)
        hit("team.SetUp", index, name, color, joinable)
    end,
    GetName = function(index)
        hit("team.GetName", index)
        return "Team" .. tostring(index)
    end,
    GetColor = function(index)
        hit("team.GetColor", index)
        return { r = 255, g = 0, b = 255, a = 255 }
    end,
    GetScore = function(index)
        hit("team.GetScore", index)
        return 9
    end,
    AddScore = function(index, increment) hit("team.AddScore", index, increment) end,
    SetScore = function(index, score) hit("team.SetScore", index, score) end,
    GetPlayers = function(index)
        hit("team.GetPlayers", index)
        return { { __player = true } }
    end,
    NumPlayers = function(index)
        hit("team.NumPlayers", index)
        return 3
    end,
    SetSpawnPoint = function(index, classes) hit("team.SetSpawnPoint", index, classes) end,
    GetAllTeams = function()
        hit("team.GetAllTeams")
        return { [1] = { Name = "Blue", Score = 10, Joinable = true, Color = { r = 0, g = 0, b = 255, a = 255 } } }
    end,
    Joinable = function(index) hit("team.Joinable", index); return true end,
    TotalDeaths = function(index) hit("team.TotalDeaths", index); return 0 end,
    TotalFrags = function(index) hit("team.TotalFrags", index); return 0 end,
    BestAutoJoinTeam = function() hit("team.BestAutoJoinTeam"); return 1 end,
    Valid = function(index) hit("team.Valid", index); return true end,
}

game = {
    GetMap = function()
        hit("game.GetMap")
        return "gm_mock"
    end,
    GetWorld = function()
        hit("game.GetWorld")
        return { __world = true }
    end,
    MaxPlayers = function()
        hit("game.MaxPlayers")
        return 16
    end,
    SinglePlayer = function()
        hit("game.SinglePlayer")
        return false
    end,
    ConsoleCommand = function(command)
        hit("game.ConsoleCommand", command)
    end,
    CleanUpMap = function(...)
        hit("game.CleanUpMap", ...)
    end,
    GetTimeScale = function()
        hit("game.GetTimeScale")
        return 1.5
    end,
    SetTimeScale = function(scale)
        hit("game.SetTimeScale", scale)
    end,
    GetIPAddress = function()
        hit("game.GetIPAddress")
        return "127.0.0.1"
    end,
}

ents = {
    Create = function(className)
        hit("ents.Create", className)
        return { __ent = true, class = className }
    end,
    FindByClass = function(className)
        hit("ents.FindByClass", className)
        return { { __ent = true } }
    end,
    FindByName = function(name)
        hit("ents.FindByName", name)
        return { { __ent = true } }
    end,
    FindInSphere = function(origin, radius)
        hit("ents.FindInSphere", origin, radius)
        return { { __ent = true } }
    end,
    FindInBox = function(mins, maxs)
        hit("ents.FindInBox", mins, maxs)
        return { { __ent = true } }
    end,
    FindInCone = function(origin, normal, range, angleCos)
        hit("ents.FindInCone", origin, normal, range, angleCos)
        return { { __ent = true } }
    end,
    GetAll = function()
        hit("ents.GetAll")
        return { { __ent = true } }
    end,
    GetByIndex = function(index)
        hit("ents.GetByIndex", index)
        return { __ent = true }
    end,
    GetCount = function()
        hit("ents.GetCount")
        return 5
    end,
    Iterator = function()
        hit("ents.Iterator")
        return function() end, { { __ent = true } }, 0
    end,
}

string.Explode = function(separator, str, withPattern)
    hit("string.Explode", separator, str, withPattern)
    return { "a", "b" }
end
string.Split = function(input, separator)
    hit("string.Split", input, separator)
    return { "x", "y" }
end
string.Trim = function(inputString, char)
    hit("string.Trim", inputString, char)
    return "trimmed"
end
string.StartsWith = function(inputStr, start)
    hit("string.StartsWith", inputStr, start)
    return true
end
string.EndsWith = function(str, ending)
    hit("string.EndsWith", str, ending)
    return false
end
string.ToTable = function(str)
    hit("string.ToTable", str)
    return { "a", "b", "c" }
end
string.Comma = function(value, separator)
    hit("string.Comma", value, separator)
    return "1,234"
end

table.Random = function(haystack)
    hit("table.Random", haystack)
    return haystack[2], 2
end
table.Count = function(tbl)
    hit("table.Count", tbl)
    return 2
end
table.HasValue = function(tbl, value)
    hit("table.HasValue", tbl, value)
    return value == 2
end
table.Shuffle = function(target)
    hit("table.Shuffle", target)
    target[1], target[2] = target[2], target[1]
end
table.Copy = function(original)
    hit("table.Copy", original)
    local copy = {}
    for key, value in pairs(original) do copy[key] = value end
    return copy
end
table.Merge = function(destination, source, forceOverride)
    hit("table.Merge", destination, source, forceOverride)
    for key, value in pairs(source) do destination[key] = value end
    return destination
end
table.GetKeys = function(tab)
    hit("table.GetKeys", tab)
    local keys = {}
    for key in pairs(tab) do keys[#keys + 1] = key end
    return keys
end

math.Clamp = function(input, min, max)
    hit("math.Clamp", input, min, max)
    if input < min then return min end
    if input > max then return max end
    return input
end
math.Rand = function(min, max)
    hit("math.Rand", min, max)
    return 0.5
end
math.Approach = function(current, target, change)
    hit("math.Approach", current, target, change)
    return target
end
math.Remap = function(value, inMin, inMax, outMin, outMax)
    hit("math.Remap", value, inMin, inMax, outMin, outMax)
    return outMin + (value - inMin) * (outMax - outMin) / (inMax - inMin)
end
math.NormalizeAngle = function(angle)
    hit("math.NormalizeAngle", angle)
    return angle
end
math.Round = function(value, decimals)
    hit("math.Round", value, decimals)
    return 2
end

os.date = function(format, time)
    hit("os.date", format, time)
    return "2026"
end

sql = {
    Query = function(query)
        hit("sql.Query", query)
        return { { value = 1 } }
    end,
    QueryRow = function(query, row)
        hit("sql.QueryRow", query, row)
        return { value = "row" }
    end,
    QueryValue = function(query)
        hit("sql.QueryValue", query)
        return "42"
    end,
    SQLStr = function(str, bNoQuotes)
        hit("sql.SQLStr", str, bNoQuotes)
        return "'x'"
    end,
    LastError = function()
        hit("sql.LastError")
        return "no-error"
    end,
    Begin = function() hit("sql.Begin") end,
    Commit = function() hit("sql.Commit") end,
    QueryTyped = function(query, ...) hit("sql.QueryTyped", query, ...); return {} end,
    IndexExists = function(name) hit("sql.IndexExists", name); return false end,
    TableExists = function(name) hit("sql.TableExists", name); return true end,
}

http = {
    Fetch = function(url, onSuccess, onFailure, headers)
        hit("http.Fetch", url, headers and headers.Accept)
        if onSuccess then onSuccess("fetch-body", 10, { ok = true }, 200) end
    end,
    Post = function(url, parameters, onSuccess, onFailure, headers)
        hit("http.Post", url, parameters.key, headers and headers["X-Test"])
        if onSuccess then onSuccess("post-body", 9, { ok = true }, 201) end
    end,
}

function HTTP(parameters)
    hit("HTTP", parameters.url, parameters.method)
    if parameters.success then parameters.success(200, "request-body", { ok = true }) end
    return true
end

cookie = {
    Set = function(key, value)
        hit("cookie.Set", key, value)
        cookieStore[key] = value
    end,
    GetString = function(name, default)
        hit("cookie.GetString", name, default)
        if cookieStore[name] ~= nil then return cookieStore[name] end
        return default
    end,
    GetNumber = function(name, default)
        hit("cookie.GetNumber", name, default)
        return default
    end,
    Delete = function(key)
        hit("cookie.Delete", key)
        cookieStore[key] = nil
    end,
}

function AddCSLuaFile(name)
    if name then assert(loadfile(root .. name)) end
end

function include(path)
    return assert(loadfile(root .. path))()
end

-- Server realm: team, game, ents, player completion, standard-library
-- extensions, SQL and util additions.
resetPhase()
SERVER, CLIENT = true, false
_G.WELD_ABI_2 = nil
include("autorun/weld_bindings-1-1.lua")
flush()

assert(hasLine("TEAM Team1 255 1 3 9 Blue"), "unexpected team output:\n" .. table.concat(output, "\n"))
assert(hasLine("GAME gm_mock world 1.5 16 false"), "unexpected game output:\n" .. table.concat(output, "\n"))
assert(hasLine("ENTS ent 1 1 1 1 1 idx 5 iter 1 0"), "unexpected ents output:\n" .. table.concat(output, "\n"))
assert(hasLine("PLAYERS id steam none 1 2 4 iter 1 0"), "unexpected player output:\n" .. table.concat(output, "\n"))
assert(hasLine("STDLIB 2 x trimmed true false 3 1,234 20 2 2 true 1 1 1 2 3 1 0.5 1 5 180 2 2026"),
    "unexpected stdlib output:\n" .. table.concat(output, "\n"))
assert(hasLine("SQL 1 row 42 'x' no-error"), "unexpected sql output:\n" .. table.concat(output, "\n"))
assert(hasLine("UTIL true STEAM_0:0:1 76561197960265728 aGk= hi 123 abc 1"),
    "unexpected util output:\n" .. table.concat(output, "\n"))

assert(hasCall("team.SetUp", function(args)
    return args[1] == 1 and args[2] == "Blue" and args[3] ~= nil and args[3].b == 255
end), "team.SetUp was not called with the expected arguments")
assert(hasCall("team.GetName", function(args) return args[1] == 1 end), "team.GetName was not called")
assert(hasCall("team.GetAllTeams"), "team.GetAllTeams was not called")
assert(hasCall("game.ConsoleCommand", function(args) return args[1] == "echo hello" end),
    "game.ConsoleCommand was not called")
assert(hasCall("game.SetTimeScale", function(args) return args[1] == 1 end), "game.SetTimeScale was not called")
assert(hasCall("game.CleanUpMap"), "game.CleanUpMap was not called")
assert(hasCall("ents.Create", function(args) return args[1] == "prop_physics" end), "ents.Create was not called")
assert(hasCall("ents.FindInSphere", function(args) return args[1].x == 0 and args[2] == 100 end),
    "ents.FindInSphere was not called")
assert(hasCall("ents.FindInBox"), "ents.FindInBox was not called")
assert(hasCall("ents.Iterator"), "ents.Iterator was not called")
assert(hasCall("player.GetByID", function(args) return args[1] == 1 end), "player.GetByID was not called")
assert(hasCall("player.GetBySteamID", function(args) return args[1] == "STEAM_0:0:1" end),
    "player.GetBySteamID was not called")
assert(hasCall("player.GetBots"), "player.GetBots was not called")
assert(hasCall("player.GetHumans"), "player.GetHumans was not called")
assert(hasCall("player.Iterator"), "player.Iterator was not called")
assert(hasCall("string.Explode", function(args) return args[1] == "," and args[2] == "a,b" end),
    "string.Explode was not called")
assert(hasCall("string.Split", function(args) return args[1] == "a,b" and args[2] == "," end),
    "string.Split was not called")
assert(hasCall("string.Trim"), "string.Trim was not called")
assert(hasCall("string.StartsWith"), "string.StartsWith was not called")
assert(hasCall("string.EndsWith"), "string.EndsWith was not called")
assert(hasCall("string.ToTable"), "string.ToTable was not called")
assert(hasCall("table.Random"), "table.Random was not called")
assert(hasCall("table.Count"), "table.Count was not called")
assert(hasCall("table.HasValue"), "table.HasValue was not called")
assert(hasCall("table.Shuffle"), "table.Shuffle was not called")
assert(hasCall("table.Copy"), "table.Copy was not called")
assert(hasCall("table.Merge", function(args) return args[1].a == 1 and args[2].b == 2 end),
    "table.Merge was not called")
assert(hasCall("table.GetKeys"), "table.GetKeys was not called")
assert(hasCall("math.Clamp", function(args) return args[1] == 5 and args[2] == 0 and args[3] == 1 end),
    "math.Clamp was not called")
assert(hasCall("math.Rand"), "math.Rand was not called")
assert(hasCall("math.Approach"), "math.Approach was not called")
assert(hasCall("math.Remap"), "math.Remap was not called")
assert(hasCall("math.NormalizeAngle"), "math.NormalizeAngle was not called")
assert(hasCall("math.Round"), "math.Round was not called")
assert(hasCall("os.date", function(args) return args[1] == "%Y" end), "os.date was not called")
assert(hasCall("sql.Query", function(args) return args[1] == "SELECT 1" end), "sql.Query was not called")
assert(hasCall("sql.QueryRow", function(args) return args[1] == "SELECT 1" end), "sql.QueryRow was not called")
assert(hasCall("sql.QueryValue", function(args) return args[1] == "SELECT 1" end), "sql.QueryValue was not called")
assert(hasCall("sql.SQLStr", function(args) return args[1] == "x" end), "sql.SQLStr was not called")
assert(hasCall("sql.LastError"), "sql.LastError was not called")
assert(hasCall("sql.Begin"), "sql.Begin was not called")
assert(hasCall("sql.Commit"), "sql.Commit was not called")
assert(hasCall("util.Effect", function(args) return args[1] == "effect" end), "util.Effect was not called")
assert(hasCall("util.IsInWorld", function(args) return args[1].x == 0 end), "util.IsInWorld was not called")
assert(hasCall("util.SteamIDFrom64"), "util.SteamIDFrom64 was not called")
assert(hasCall("util.SteamIDTo64"), "util.SteamIDTo64 was not called")
assert(hasCall("util.Base64Encode"), "util.Base64Encode was not called")
assert(hasCall("util.Base64Decode"), "util.Base64Decode was not called")
assert(hasCall("util.CRC"), "util.CRC was not called")
assert(hasCall("util.SHA256", function(args) return args[1] == "hi" end), "util.SHA256 was not called")
assert(hasCall("util.PointContents"), "util.PointContents was not called")
endPhase()

-- Client realm: HTTP, cookies and the shared standard-library extensions.
resetPhase()
SERVER, CLIENT = false, true
_G.WELD_ABI_2 = nil
include("autorun/weld_bindings-1-1.lua")
flush()

assert(hasLine("HTTP_FETCH fetch-body 10 true 200"), "unexpected HTTP Fetch output:\n" .. table.concat(output, "\n"))
assert(hasLine("HTTP_POST post-body 9 true 201"), "unexpected HTTP Post output:\n" .. table.concat(output, "\n"))
assert(hasLine("HTTP_REQUEST 200 request-body true"), "unexpected HTTP output:\n" .. table.concat(output, "\n"))
assert(hasLine("HTTP_RESULT true"), "unexpected HTTP result output:\n" .. table.concat(output, "\n"))
assert(hasLine("COOKIE value 7 missing"), "unexpected cookie output:\n" .. table.concat(output, "\n"))
assert(hasLine("CLIENT_STDLIB 2 1 1 2026"), "unexpected client stdlib output:\n" .. table.concat(output, "\n"))

assert(hasCall("http.Fetch", function(args) return args[1] == "https://example.com/fetch" and args[2] == "text/plain" end),
    "http.Fetch was not called with the expected arguments")
assert(hasCall("http.Post", function(args)
    return args[1] == "https://example.com/post" and args[2] == "value" and args[3] == "1"
end), "http.Post was not called with the expected arguments")
assert(hasCall("HTTP", function(args) return args[1] == "https://example.com/request" and args[2] == "GET" end),
    "HTTP was not called with the expected arguments")
assert(hasCall("cookie.Set", function(args) return args[1] == "key" and args[2] == "value" end),
    "cookie.Set was not called")
assert(hasCall("cookie.GetString", function(args) return args[1] == "key" and args[2] == "fallback" end),
    "cookie.GetString was not called")
assert(hasCall("cookie.GetNumber", function(args) return args[1] == "num" and args[2] == 7 end),
    "cookie.GetNumber was not called")
assert(hasCall("cookie.Delete", function(args) return args[1] == "key" end), "cookie.Delete was not called")
assert(hasCall("string.Explode", function(args) return args[1] == "," and args[2] == "x,y" end),
    "client string.Explode was not called")
assert(hasCall("table.GetKeys"), "client table.GetKeys was not called")
assert(hasCall("math.Clamp", function(args) return args[1] == 2 end), "client math.Clamp was not called")
endPhase()

print("BINDINGS_1_1_LUA_OK")
