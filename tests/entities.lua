-- Execute the compiled SENT/SWEP probe in both realms with a mock engine that
-- records scripted_ents.Register / weapons.Register. Real entity spawning and
-- the engine's Get/merge behaviour are covered by the acceptance stand.
local base = assert(arg[1])
local root = base .. "/dist/ents-probe/lua/"

local errors, hooks, commands, queue
local sents, sweps

local function reset()
    errors, hooks, commands, queue = {}, {}, {}, {}
    sents, sweps = {}, {}
end

function ErrorNoHalt(message) errors[#errors + 1] = tostring(message) end
function IsValid(value) return value ~= nil end
function SysTime() return 0 end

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
util = { AddNetworkString = function() return 1 end }
scripted_ents = {
    Register = function(t, name) sents[#sents + 1] = { t = t, name = name } end,
}
weapons = {
    Register = function(t, name) sweps[#sweps + 1] = { t = t, name = name } end,
}
player = { GetAll = function() return {} end }

function AddCSLuaFile(name)
    if name then assert(loadfile(root .. name)) end
end
function include(path)
    return assert(loadfile(root .. path))()
end

local function load(isServer)
    reset()
    SERVER, CLIENT = isServer, not isServer
    _G.FORGE_ABI_2 = nil
    include("autorun/forge_ents-probe.lua")
    for _, fn in ipairs(queue) do fn() end
    queue = {}
    -- The broken entity's template constructor errors; it must be reported with
    -- its class name and must not stop the other entities from registering.
    local unexpected = {}
    for _, message in ipairs(errors) do
        if not tostring(message):find("forge_test_broken", 1, true) then
            unexpected[#unexpected + 1] = tostring(message)
        end
    end
    assert(#unexpected == 0, "Lua errors:\n" .. table.concat(unexpected, "\n"))
    assert(#errors == 1, "expected one error for forge_test_broken, got " .. #errors)
end

local function only(list, name)
    local found
    for _, entry in ipairs(list) do
        if entry.name == name then
            assert(not found, name .. " registered twice")
            found = entry.t
        end
    end
    return found
end

local function assertCleanTable(t, label)
    for k in pairs(t) do
        assert(type(k) == "string", label .. ": non-string key " .. tostring(k))
        assert(k:sub(1, 4) ~= "____", label .. ": TSTL internal leaked: " .. k)
        assert(k ~= "constructor" and k ~= "__index" and k ~= "prototype",
            label .. ": class internal leaked: " .. k)
    end
end

for _, realm in ipairs({ "server", "client" }) do
    local isServer = realm == "server"
    load(isServer)

    assert(#sents == 1, realm .. ": expected one SENT registration, got " .. #sents)
    assert(#sweps == 1, realm .. ": expected one SWEP registration, got " .. #sweps)
    local crate = assert(only(sents, "forge_test_crate"), realm .. ": crate not registered")
    local gun = assert(only(sweps, "weapon_forge_test_gun"), realm .. ": gun not registered")

    -- Metadata and defaults.
    assert(crate.Base == "base_gmodentity", realm .. ": SENT Base " .. tostring(crate.Base))
    assert(crate.Type == "anim", realm .. ": SENT Type " .. tostring(crate.Type))
    assert(gun.Base == "weapon_base", realm .. ": SWEP Base " .. tostring(gun.Base))
    assert(gun.Type == nil, realm .. ": SWEP must not get a Type")

    -- Own fields and fields flattened from the TypeScript base class.
    assert(crate.PrintName == "Crate" and crate.Spawnable == true, realm .. ": own fields missing")
    assert(crate.Durability == 50, realm .. ": TS base field was not flattened")
    assert(gun.Primary and gun.Primary.ClipSize == 6, realm .. ": SWEP field missing")

    -- Methods: own, inherited from the TS base, and super lowering.
    assert(type(crate.Hello) == "function" and crate.Hello(crate) == "hello",
        realm .. ": TS base method was not flattened")
    assert(crate.Describe(crate) == "crate>base", realm .. ": super.Describe() did not reach the TS base")
    assert(type(crate.Initialize) == "function", realm .. ": Initialize missing")

    -- Realm splitting inside the class.
    if isServer then
        assert(type(crate.Use) == "function" and crate.Use(crate) == "used", "server: Use missing")
        assert(crate.Draw == nil, "server table leaked client method Draw")
        assert(type(gun.PrimaryAttack) == "function" and gun.PrimaryAttack(gun) == "fired",
            "server: PrimaryAttack missing")
    else
        assert(type(crate.Draw) == "function" and crate.Draw(crate) == "drawn", "client: Draw missing")
        assert(crate.Use == nil, "client table leaked server method Use")
        assert(gun.PrimaryAttack == nil, "client table leaked server method PrimaryAttack")
    end

    assert(only(sents, "forge_test_broken") == nil, realm .. ": broken entity was registered")

    assertCleanTable(crate, realm .. " crate")
    assertCleanTable(gun, realm .. " gun")

    -- Re-running the addon file (reload) re-registers without error.
    include("autorun/forge_ents-probe.lua")
    for _, fn in ipairs(queue) do fn() end
    queue = {}
    for _, message in ipairs(errors) do
        assert(tostring(message):find("forge_test_broken", 1, true),
            realm .. " reload errors:\n" .. tostring(message))
    end
    assert(#sents >= 1 and #sweps >= 1, realm .. ": reload did not re-register")
end

print("ENTITIES_LUA_OK")
