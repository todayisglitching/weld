-- Exercise the compiled probe against the pinned upstream CAMI implementation.
local base = arg[1] .. "/lua/"
local upstream = "libraries/cami/runtime/weld-cami/lua/autorun/sh_cami.lua"
local privilege, override
local commands, hooks, timers, errors = {}, {}, {}, {}
function capture(value) privilege = value end
function ErrorNoHalt(message) errors[#errors + 1] = message end
function include(name) return assert(loadfile(base .. name))() end
function AddCSLuaFile(name) assert(loadfile(base .. name)) end
function IsValid(p) return p ~= nil and not p.gone end
function table.Copy(source)
    local result = {}
    for key, value in pairs(source) do
        result[key] = type(value) == "table" and table.Copy(value) or value
    end
    return result
end
hook = {
    Add = function(name, _, fn) hooks[name] = fn end,
    Remove = function(name) hooks[name] = nil end,
    Call = function(name, fallback, ...)
        if name == "CAMI.PlayerHasAccess" and override then
            local handled = override(...)
            if handled ~= nil then return handled end
        end
        if fallback and fallback[name] then return fallback[name](fallback, ...) end
    end,
}
timer = {
    Create = function(id, seconds, count, fn)
        assert(seconds == 5 and count == 1)
        timers[id] = fn
    end,
    Remove = function(id) timers[id] = nil end,
}
concommand = {
    Add = function(name, fn) commands[name] = fn end,
    Remove = function(name) commands[name] = nil end,
}
local function player(id)
    return {
        id = id,
        IsPlayer = function() return true end,
        UserID = function(self) return self.id end,
        IsAdmin = function(self) return self.admin == true end,
        ChatPrint = function(self, msg) self.last = msg end,
    }
end

local function start(server)
    SERVER, CLIENT, CAMI, WELD_ABI_2 = server, not server, nil, nil
    include("autorun/weld_cami-probe.lua")
    assert(privilege and privilege.name == "cami-probe.inspect", table.concat(errors))
end
local actor, target = player(1), player(2)
local allowed, status, calls = nil, nil, 0
local function answer(ok, reason)
    allowed, status, calls = ok, reason, calls + 1
end
start(false)
assert(not commands.weld_cami_probe)
dofile(upstream)
hooks.Initialize()
assert(CAMI.GetPrivilege(privilege.name).MinAccess == "admin")
hooks.ShutDown()
start(true)
privilege:check(actor, answer)
assert(not allowed and status == "unavailable")
dofile(upstream)
hooks.Initialize()
local registered = CAMI.GetPrivilege(privilege.name)
assert(registered and registered.MinAccess == "admin")
commands.weld_cami_probe(actor)
assert(actor.last == "IsAdmin=false | CAMI=false (denied)", actor.last)
actor.admin = true
commands.weld_cami_probe(actor)
assert(actor.last == "IsAdmin=true | CAMI=true (allowed)", actor.last)
actor.gone = true
privilege:check(actor, answer)
assert(status == "invalid" and not allowed)
actor.gone = false
local pending
override = function(p, name, cb, other)
    assert(p == actor and name == privilege.name and other == target)
    pending = cb
    return true
end
local before = calls
privilege:check(actor, answer, target)
assert(calls == before and next(timers))
pending(false)
pending(true)
assert(not allowed and calls == before + 1 and not next(timers))
actor.admin = false
privilege:check(actor, answer, target)
pending(true)
assert(allowed and status == "allowed")
privilege:check(actor, answer, target)
pending("yes")
assert(not allowed and status == "denied")
privilege:check(actor, answer, target)
target.id = 3
pending(true)
assert(not allowed and status == "invalid")
privilege:check(actor, answer, target)
actor.gone = true
pending(true)
assert(not allowed and status == "invalid")
actor.gone = false
privilege:check(actor, answer, target)
local _, timeout = next(timers)
timeout()
pending(true)
assert(not allowed and status == "timeout" and not next(timers))
local cancel = privilege:check(actor, answer, target)
cancel()
before = calls
pending(true)
assert(calls == before and not next(timers))
privilege:check(actor, answer, target)
CAMI.RegisterPrivilege({Name=privilege.name, MinAccess="user"})
pending(true)
assert(not allowed and status == "unavailable" and not privilege:register())
CAMI.RegisterPrivilege(registered)
assert(privilege:register())
override = function() error("admin provider unavailable") end
privilege:check(actor, answer)
assert(not allowed and status == "unavailable" and not next(timers))
override = function(_, _, cb) pending = cb return true end
for i=1,129 do privilege:check(actor, answer) end
assert(status == "busy" and not allowed)
before = calls
include("autorun/weld_cami-probe.lua")
pending(true)
assert(calls == before and not next(timers))
assert(CAMI.GetPrivilege(privilege.name) == registered)
privilege:check(actor, answer)
hooks.ShutDown()
pending(true)
assert(calls == before and not next(timers) and not commands.weld_cami_probe)
assert(#errors == 0, table.concat(errors))
print("CAMI_LUA_OK")
