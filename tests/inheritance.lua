-- A subclass without its own constructor inherits the base constructor; its
-- registered instantiation must pass the base constructor's DI arguments.
local base = assert(arg[1])
local root = base .. "/lua/"
local output = {}
local realPrint, captured = print, true
print = function(...)
    if captured then output[#output + 1] = table.concat({...}, " ") else realPrint(...) end
end
local errors = {}
function ErrorNoHalt(message) errors[#errors + 1] = message end
hook = { Add = function() end, Remove = function() end }
timer = {
    Simple = function(_, fn) fn() end,
    Create = function() end,
    Remove = function() end,
}
concommand = { Add = function() end, Remove = function() end }
function include(name) return assert(loadfile(root .. name))() end
function AddCSLuaFile(name) if name then assert(loadfile(root .. name)) end end
SERVER, CLIENT = true, false
include("autorun/forge_inherit.lua")
captured = false
assert(#errors == 0, table.concat(errors, "\n"))
assert(table.concat(output, "\n"):find("INHERIT=83", 1, true), table.concat(output, "\n"))
