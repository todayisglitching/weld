local base = assert(arg[1])
local root = base .. "/lua/"
local hooks, commandTable = {}, {}
function include(name) return assert(loadfile(root .. name))() end
function AddCSLuaFile(name) if name then assert(loadfile(root .. name)) end end
function ErrorNoHalt(message) error(message) end
hook = {
    Add = function(event, id, fn) hooks[event] = hooks[event] or {}; hooks[event][id] = fn end,
    Remove = function(event, id) if hooks[event] then hooks[event][id] = nil end end,
}
timer = { Simple = function(_, fn) fn() end, Create = function() end, Remove = function() end }
concommand = { Add = function() end, Remove = function() end }
SERVER, CLIENT = true, false
local messages = {}
local me = {}
function me:Nick() return "Alice" end
function me:Nickname() error("wrong player method") end
function me:Health() return 90 end
function me:ChatPrint(text) messages[#messages + 1] = text end
include("autorun/forge_accessors.lua")
for _, handlers in pairs(hooks.PlayerInitialSpawn) do handlers(me) end
assert(messages[1] == "Hello, Alice!", messages[1])
assert(messages[2] == "Again, Alice.", messages[2])
assert(messages[3] == "HP=90", messages[3])
