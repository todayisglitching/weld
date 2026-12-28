-- Execute the Surface3D probe in a mock client engine. The mock models cam
-- stacks, vector/angle math, eye position and the shared Ui drawing context.
local base = assert(arg[1])
local rootDir = base .. "/dist/surfacetest/lua/"
local console = print

local errors, output, hooks, commands = {}, {}, {}, {}
local camStarts, camEnds, camIgnoreZ = {}, {}, {}
local drawRects, drawnTexts = {}, {}

local function resetOutput()
    output = {}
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

local function flush()
    for _, fn in ipairs(queue) do fn() end
    queue = {}
end

local function event(key, ...)
    local list = assert(hooks[key], key)
    for _, fn in pairs(list) do
        local result = fn(...)
        if result ~= nil then return result end
    end
end

queue = {}

function ErrorNoHalt(message)
    errors[#errors + 1] = tostring(message)
end

function IsValid(obj)
    return obj ~= nil
end

function SysTime() return 0 end
function FrameTime() return 0.016 end
function ScrW() return 1920 end
function ScrH() return 1080 end
function LocalPlayer() return { Alive = function() return true end } end
function Color(r, g, b, a) return { r = r, g = g, b = b, a = a or 255 } end
function EyePos() return Vector(0, 0, 0) end
function EyeAngles() return Angle(0, 0, 0) end

function Vector(x, y, z)
    local v = { x = x or 0, y = y or 0, z = z or 0 }
    function v:DistToSqr(other)
        local dx, dy, dz = self.x - other.x, self.y - other.y, self.z - other.z
        return dx * dx + dy * dy + dz * dz
    end
    function v:GetNormalized() return self end
    function v:Angle() return Angle(0, 0, 0) end
    return setmetatable(v, {
        __sub = function(a, b) return Vector(a.x - b.x, a.y - b.y, a.z - b.z) end,
        __add = function(a, b) return Vector(a.x + b.x, a.y + b.y, a.z + b.z) end,
        __mul = function(a, b)
            if type(a) == "number" then return Vector(a * b.x, a * b.y, a * b.z) end
            return Vector(a.x * b, a.y * b, a.z * b)
        end,
    })
end

function Angle(p, y, r)
    local a = { p = p or 0, y = y or 0, r = r or 0 }
    function a:Up() return Vector(0, 0, 1) end
    function a:Forward() return Vector(1, 0, 0) end
    function a:Right() return Vector(0, 1, 0) end
    function a:RotateAroundAxis(axis, degrees)
        self.rotations = (self.rotations or 0) + 1
        return self
    end
    return a
end

cam = {
    Start3D2D = function(pos, ang, scale)
        camStarts[#camStarts + 1] = { pos = pos, ang = ang, scale = scale }
    end,
    End3D2D = function()
        camEnds[#camEnds + 1] = true
    end,
    IgnoreZ = function(flag)
        camIgnoreZ[#camIgnoreZ + 1] = flag
    end,
}

surface = {
    CreateFont = function() end,
    SetDrawColor = function() end,
    DrawRect = function(x, y, w, h)
        drawRects[#drawRects + 1] = { x = x, y = y, w = w, h = h }
    end,
    DrawLine = function() end,
    DrawTexturedRect = function() end,
    SetMaterial = function() end,
    SetFont = function() end,
    GetTextSize = function(text) return #text * 8, 16 end,
}
draw = {
    RoundedBox = function() end,
    SimpleText = function(value, font, x, y)
        drawnTexts[#drawnTexts + 1] = { value = value, font = font, x = x, y = y }
    end,
}

hook = {
    Add = function(name, id, fn)
        hooks[name] = hooks[name] or {}
        hooks[name][id] = fn
    end,
    Remove = function(name, id)
        if hooks[name] then hooks[name][id] = nil end
    end,
}

timer = {
    Simple = function(_, fn) queue[#queue + 1] = fn end,
}
concommand = {
    Add = function(name, fn) commands[name] = fn end,
    Remove = function(name) commands[name] = nil end,
}

function include(path)
    return assert(loadfile(rootDir .. path))()
end
function AddCSLuaFile(name)
    if name then assert(loadfile(rootDir .. name)) end
end

SERVER, CLIENT = false, true
_G.WELD_ABI_2 = nil
resetOutput()
include("autorun/weld_surfacetest.lua")
flush()
assert(#errors == 0, "Lua errors during include:\n" .. table.concat(errors, "\n"))
assert(commands["surface_fail"], "surface commands were not registered")

-- Translucent pass: GoodSign and BrokenSign draw; FarSign and HiddenSign cull.
event("PostDrawTranslucentRenderables", false, false, false)
print = console
assert(hasLine("PAINT 400 200"), "surface Ui space did not report surface pixels")
assert(#camStarts == 2, "expected two near translucent surfaces, got " .. #camStarts)
assert(#camEnds == 2, "Start3D2D/End3D2D calls are unbalanced")
local scales = {}
for _, start in ipairs(camStarts) do
    scales[#scales + 1] = start.scale
    assert(start.pos ~= nil and start.ang ~= nil, "Start3D2D did not receive a position and angle")
end
assert(scales[1] == 0.1 and scales[2] == 0.05 or scales[1] == 0.05 and scales[2] == 0.1,
    "surface scales were not constant width / pixels.x")
assert(#camIgnoreZ == 4 and camIgnoreZ[1] and not camIgnoreZ[2] and camIgnoreZ[3] and not camIgnoreZ[4],
    "ignoreZ was not set and restored around the surface")
assert(#drawRects == 1 and drawRects[1].x == 5 and drawRects[1].y == 5 and
    drawRects[1].w == 10 and drawRects[1].h == 10,
    "Ui surface drawing was not at scale 1")

-- Opaque billboard pass: yaw-only view-facing angle and no IgnoreZ calls.
local ignoreBefore = #camIgnoreZ
resetOutput()
event("PostDrawOpaqueRenderables", false, false, false)
print = console
assert(hasLine("BILLBOARD 240 120"), "billboard Ui space did not report surface pixels")
assert(#camStarts == 3 and #camEnds == 3, "opaque surface did not balance Start3D2D/End3D2D")
local billboard = camStarts[3]
assert(billboard.scale == 0.1 and billboard.ang.p == 0 and billboard.ang.rotations == 2,
    "player-facing orientation did not run the yaw-only billboard recipe")
assert(#camIgnoreZ == ignoreBefore, "ignoreZ=false should not touch cam.IgnoreZ")

-- The HUD pass after a surface restores the reference viewport and scale.
resetOutput()
event("HUDPaint")
print = console
assert(hasLine("HUD 1920 1080"), "Ui state was not restored after the surface hook")

-- Error recovery: paint errors still close the surface and cam stack.
camStarts, camEnds, camIgnoreZ = {}, {}, {}
commands["surface_fail"]()
resetOutput()
local ok, err = pcall(event, "PostDrawTranslucentRenderables", false, false, false)
print = console
assert(not ok, "the broken surface should report its paint error")
assert(tostring(err):find("surface paint failed", 1, true), "unexpected surface error: " .. tostring(err))
assert(#camStarts == #camEnds and #camStarts >= 1,
    "error recovery left Start3D2D/End3D2D unbalanced")
local trueCount, falseCount = 0, 0
for _, flag in ipairs(camIgnoreZ) do
    if flag then trueCount = trueCount + 1 else falseCount = falseCount + 1 end
end
assert(trueCount > 0 and trueCount == falseCount, "error recovery left IgnoreZ enabled")
resetOutput()
event("HUDPaint")
print = console
assert(hasLine("HUD 1920 1080"), "Ui state was not restored after a paint error")
commands["surface_clear"]()

event("ShutDown")
print = console
assert(#errors == 0, "Lua errors during ShutDown:\n" .. table.concat(errors, "\n"))
assert(next(hooks.PostDrawTranslucentRenderables or {}) == nil, "surface hook was not removed on ShutDown")
assert(next(hooks.PostDrawOpaqueRenderables or {}) == nil, "opaque surface hook was not removed on ShutDown")
console("SURFACE_LUA_OK")
