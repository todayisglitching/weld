-- Load the generated addon twice, then verify that manual hooks/timers are
-- namespaced, owned by the addon and removed by its ShutDown lifecycle.
local base = assert(arg[1])
local root = base .. "/lua/"
function include(name) return assert(loadfile(root .. name))() end
function AddCSLuaFile(name) if name then assert(loadfile(root .. name)) end end
local errors = {}
function ErrorNoHalt(message) errors[#errors + 1] = message end
local hooks, hookCount, timers, timerCount = {}, 0, {}, 0
hook = {
    Add = function(event, id, fn)
        hooks[event] = hooks[event] or {}
        hookCount = hookCount + 1
        hooks[event][id] = fn
    end,
    Remove = function(event, id)
        if hooks[event] and hooks[event][id] then
            hooks[event][id] = nil
            hookCount = hookCount - 1
        end
    end,
}
timer = {
    Create = function(id, delay, repetitions, fn)
        timers[id] = { delay = delay, repetitions = repetitions, fn = fn }
        timerCount = timerCount + 1
    end,
    Remove = function(id)
        if timers[id] then
            timers[id] = nil
            timerCount = timerCount - 1
        end
    end,
}
concommand = { Add = function() end, Remove = function() end }
SERVER, CLIENT = true, false
local function shutdown()
    for _, fn in pairs(assert(hooks.ShutDown, "ShutDown hook")) do fn() end
end
include("autorun/forge_owned.lua")
assert(hooks.Think and hooks.Think["owned.manual"], "manual hook registered")
assert(timers["owned.tick"] and timers["owned.tick"].repetitions == 0, "manual timer registered")
assert(hookCount == 2 and timerCount == 1, "one owned hook and timer")
assert(loadfile(root .. "forge_owned/server.lua"))()
assert(hookCount == 2 and timerCount == 1, "reload does not duplicate registrations")
assert(hooks.Think["owned.manual"] and timers["owned.tick"], "reload restores registrations")
shutdown()
assert(hookCount == 0 and timerCount == 0 and next(timers) == nil, "owned resources removed")
for _, event in pairs(hooks) do assert(next(event) == nil, "owned hook removed") end
assert(#errors == 0, table.concat(errors, "\n"))
