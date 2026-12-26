-- Execute the Derma probe in a mock VGUI engine. The mock models base-first
-- Init, panel children/removal, tracked roots and addon ShutDown cleanup.
local base = assert(arg[1])
local rootDir = base .. "/dist/dermatest/lua/"
local console = print

local errors, output, hooks, queue, commands = {}, {}, {}, {}, {}
local allPanels, defs, baseTables, baseInfo = {}, {}, {}, {}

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

function ErrorNoHalt(message)
    errors[#errors + 1] = tostring(message)
end

function IsValid(obj)
    if obj == nil then return false end
    if type(obj) == "table" and obj.IsValid then return obj:IsValid() end
    return true
end

function SysTime() return 0 end
function FrameTime() return 0.016 end
function ScrW() return 1920 end
function ScrH() return 1080 end
function LocalPlayer() return { Alive = function() return true end } end
function Color(r, g, b, a) return { r = r, g = g, b = b, a = a or 255 } end
function Material(path) return { path = path } end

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

local fontRecords = {}
surface = {
    CreateFont = function(name, options)
        fontRecords[#fontRecords + 1] = {
            name = name, font = options.font, size = options.size, weight = options.weight,
        }
    end,
    SetDrawColor = function(r, g, b, a) end,
    DrawRect = function(x, y, w, h) end,
    SetFont = function(font) end,
    GetTextSize = function(text) return #text * 8, 16 end,
}
draw = {
    SimpleText = function() end,
    RoundedBox = function() end,
}

local common = {}
local function setter(field)
    return function(self, value) self[field] = value end
end
function common:Remove()
    if self.removed then return end
    self.removed = true
    if self.children then
        for i = #self.children, 1, -1 do self.children[i]:Remove() end
    end
end
function common:IsValid() return not self.removed end
function common:GetName() return self.name end
function common:SetName(name) self.name = name end
function common:GetParent() return self.parentPanel end
function common:SetParent(parent)
    self.parentPanel = parent
    if parent and parent.children then parent.children[#parent.children + 1] = self end
end
function common:SetSize(w, h) self.width, self.height = w, h end
function common:SetPos(x, y) self.x, self.y = x, y end
function common:GetSize() return self.width or 0, self.height or 0 end
function common:GetPos() return self.x or 0, self.y or 0 end
function common:Center() self.centered = true end
function common:InvalidateLayout() self.layoutInvalidated = (self.layoutInvalidated or 0) + 1 end
function common:MakePopup() self.popup = true end
function common:SizeToContents() end
function common:SetText(value) self.text = value end
function common:SetTitle(value) self.title = value end
function common:SetEnabled(value) self.enabled = value end
function common:SetVisible(value) self.visible = value end
function common:SetTitleVisible(value) self.titleVisible = value end
function common:Dock(value) self.dock = value end
function common:DockMargin(a, b, c, d) self.dockMargin = { a, b, c, d } end
function common:DockPadding(a, b, c, d) self.dockPadding = { a, b, c, d } end
function common:SetAlpha(value) self.alpha = value end
function common:SetFont(value) self.font = value end
function common:SetTextColor(value) self.textColor = value end
function common:SetBackgroundColor(value) self.backgroundColor = value end
function common:SetZPos(value) self.zPos = value end
function common:SetTooltip(value) self.tooltip = value end
function common:SetMouseInputEnabled(value) self.mouseInputEnabled = value end
function common:SetKeyboardInputEnabled(value) self.keyboardInputEnabled = value end
function common:SetCursor(value) self.cursor = value end
function common:SetImage(value) self.image = value end
function common:SetMaterial(value) self.material = value end
function common:SetImageColor(value) self.imageColor = value end
function common:SetKeepAspect(value) self.keepAspect = value end
function common:SetValue(value) self.value = value end
function common:SetNumeric(value) self.numeric = value end
function common:SetPlaceholderText(value) self.placeholderText = value end
function common:SetEditable(value) self.editable = value end
function common:SetMultiSelect(value) self.multiSelect = value end
function common:SetSortable(value) self.sortable = value end
function common:SetHideHeaders(value) self.hideHeaders = value end
function common:SetHeaderHeight(value) self.headerHeight = value end
function common:SetDataHeight(value) self.dataHeight = value end
function common:SetSortItems(value) self.sortItems = value end
function common:SetChecked(value) self.checked = value end
function common:SetMin(value) self.min = value end
function common:SetMax(value) self.max = value end
function common:SetDecimals(value) self.decimals = value end
function common:SetDefaultValue(value) self.defaultValue = value end
function common:SetFraction(value) self.fraction = value end
function common:SetPadding(value) self.padding = value end
function common:SetCanvas(value) self.canvas = value end
function common:SetIcon(value) self.icon = value end
function common:SetImage(value) self.image = value end
function common:SetModel(value) self.model = value end
function common:AddLine(...)
    self.lines = self.lines or {}
    self.lines[#self.lines + 1] = { ... }
    return {}
end
function common:AddColumn(...)
    self.columns = self.columns or {}
    self.columns[#self.columns + 1] = { ... }
end

baseInfo = {
    Panel = {},
    EditablePanel = { parent = "Panel" },
    DPanel = { parent = "Panel" },
    DFrame = { parent = "EditablePanel" },
    DLabel = { parent = "Panel" },
    DButton = { parent = "DLabel" },
    DTextEntry = { parent = "Panel" },
    DScrollPanel = { parent = "DPanel" },
    DListView = { parent = "DPanel" },
    DComboBox = { parent = "DButton" },
    DCheckBox = { parent = "DButton" },
    DNumSlider = { parent = "Panel" },
    DImage = { parent = "DPanel" },
    DProgress = { parent = "Panel" },
    DPropertySheet = { parent = "Panel" },
    DModelPanel = { parent = "DButton" },
    DHTML = { parent = "Panel" },
}
for name in pairs(baseInfo) do baseTables[name] = {} end
baseTables.Panel = common
baseTables.DFrame.Init = function(self) self.baseInit = (self.baseInit or 0) + 1 end
baseTables.DFrame.Paint = function(self, w, h) self.basePainted = true end
baseTables.DFrame.SetTitle = function(self, title) self.title = title end

local function chainFor(name)
    local chain = {}
    local function add(current)
        local info = baseInfo[current]
        if not info then return end
        if info.parent then add(info.parent) end
        chain[#chain + 1] = current
    end
    add(name)
    return chain
end

local function copyMembers(target, source)
    for key, value in pairs(source) do
        if type(key) == "string" and string.sub(key, 1, 2) ~= "__" and key ~= "constructor" then
            target[key] = value
        end
    end
end

vgui = {
    Register = function(name, table, base)
        defs[name] = { table = table, base = base or "Panel" }
        return table
    end,
    GetControlTable = function(name)
        if defs[name] then return defs[name].table end
        return baseTables[name]
    end,
    Exists = function(name)
        return defs[name] ~= nil or baseTables[name] ~= nil
    end,
    GetAll = function()
        local list = {}
        for _, panel in ipairs(allPanels) do
            if panel:IsValid() then list[#list + 1] = panel end
        end
        return list
    end,
    Create = function(className, parent, name)
        local definition = defs[className]
        local baseName = definition and definition.base or className
        local chain = chainFor(baseName)
        local panel = { removed = false, children = {}, className = className, name = name }
        for _, baseClass in ipairs(chain) do
            if baseTables[baseClass] then copyMembers(panel, baseTables[baseClass]) end
        end
        if definition then copyMembers(panel, definition.table) end
        if parent then
            panel.parentPanel = parent
            parent.children[#parent.children + 1] = panel
        end
        allPanels[#allPanels + 1] = panel
        for _, baseClass in ipairs(chain) do
            local baseTable = baseTables[baseClass]
            if baseTable and baseTable.Init then baseTable.Init(panel) end
        end
        if definition and definition.table.Init then definition.table.Init(panel) end
        return panel
    end,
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
include("autorun/weld_dermatest.lua")
flush()

assert(#errors == 0, "Lua errors during include:\n" .. table.concat(errors, "\n"))
assert(commands["derma_mock_open"], "open command was not registered")

-- First open: base Init runs before the derived Init, fields and fonts are set.
commands["derma_mock_open"]()
print = console
assert(hasLine("USER_INIT Test Window"), "unexpected init output:\n" .. table.concat(output, "\n"))
assert(#fontRecords == 1, "expected one @Font registration, got " .. #fontRecords)
assert(fontRecords[1].font == "Roboto" and fontRecords[1].size == 20 and fontRecords[1].weight == 600,
    "unexpected font registration")
local function findPanel(field, value)
    for _, panel in ipairs(vgui.GetAll()) do
        if panel[field] == value then return panel end
    end
end
local root = findPanel("title", "Test Window")
assert(root, "the @Panel window was not created by Ui.open")
assert(root.baseInit == 1, "base Init did not run exactly once")
assert(root.width == 300 and root.height == 200, "size tuple lowering failed")
assert(root.centered, "this.center() did not reach the engine base")
root:Paint(100, 50)
assert(root.basePainted, "super.paint did not delegate to the engine base")
assert(#root.children == 3, "expected DLabel, DButton and Ui.create children")
local textByValue = {}
for _, child in ipairs(root.children) do textByValue[child.text or ""] = child end
assert(textByValue.Hello and textByValue.Buy and textByValue.Extra, "add/Ui.create props were not applied")
assert(textByValue.Hello.dock == 4 and textByValue.Buy.dock == 5 and textByValue.Extra.dock == 2,
    "Dock enum props were not applied")
resetOutput()
textByValue.Buy.DoClick(textByValue.Buy)
textByValue.Extra.DoClick(textByValue.Extra)
print = console
assert(hasLine("BUY 1"), "onClick callback did not reach buy()")
assert(hasLine("EXTRA"), "Ui.create callback did not reach the mock")

-- Second open replaces the previous tracked instance; fonts stay cached.
commands["derma_mock_open"]()
print = console
assert(not root:IsValid(), "Ui.open did not remove the previous instance")
local second = findPanel("title", "Test Window")
assert(second and second ~= root, "Ui.open did not create a new instance")
local liveWindows = 0
for _, panel in ipairs(vgui.GetAll()) do
    if panel.title == "Test Window" then liveWindows = liveWindows + 1 end
end
assert(liveWindows == 1, "only one Ui.open window should be live")
assert(#fontRecords == 1, "the shared font cache should reuse the font across opens")

-- Ui.create root and Ui.createRaw roots are tracked and removed on ShutDown.
local beforeRoot = #vgui.GetAll()
resetOutput()
commands["derma_mock_root"]()
commands["derma_mock_raw"]()
print = console
assert(hasLine("ROOT true"), "Ui.create root was not valid")
assert(hasLine("RAW true"), "Ui.createRaw root was not valid")
assert(#vgui.GetAll() == beforeRoot + 2, "root panels were not tracked")

event("ShutDown")
print = console
assert(#errors == 0, "Lua errors during ShutDown:\n" .. table.concat(errors, "\n"))
assert(#vgui.GetAll() == 0, "ShutDown cleanup left live panels behind")

console("DERMA_LUA_OK")
