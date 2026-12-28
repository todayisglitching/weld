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

function Vector(x, y, z) return { x = x, y = y, z = z } end
function Angle(p, y, r)
    return {p=p,y=y,r=r,Up=function() return Vector(-1,0,0) end,
        Forward=function() return Vector(0,-1,0) end,Right=function() return Vector(0,0,-1) end}
end
local now = 0
function SysTime() return now end
function FrameTime() return 0.016 end
function ScrW() return 1920 end
function ScrH() return 1080 end
function LocalPlayer() return { Alive = function() return true end } end
function Color(r, g, b, a) return { r = r, g = g, b = b, a = a or 255 } end
local clientConvars = {}
function CreateClientConVar(name, default)
    clientConvars[name] = clientConvars[name] or tonumber(default)
    return { GetFloat = function() return clientConvars[name] end }
end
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
    if self.OnRemove then self:OnRemove() end
    if self.children then
        for i = #self.children, 1, -1 do self.children[i]:Remove() end
    end
end
function common:Close()
    self:SetVisible(false)
    if self.OnClose then self:OnClose() end
    if self.deleteOnClose ~= false then self:Remove() end
end
function common:GetWide() return self.width end
function common:GetTall() return self.height end
function common:GetClassName() return self.className end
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
function common:DoModal() assert(self.popup) self.modal = true end
function common:Droppable(name) self.drag = name end
function common:Receiver(name, fn) assert(name == self.drag) self.receive = fn end
function common:MakePopup() self.popup = true end
function common:SizeToContents() end
function common:SetText(value) self.text = value end
function common:SetTitle(value) self.title = value end
function common:SetDraggable(value) self.draggable = value end
function common:SetDeleteOnClose(value) self.deleteOnClose = value end
function common:IsHovered() return self.hovered end
function common:IsDown() return self.down end
function common:IsEnabled() return self.enabled ~= false end
function common:SetEnabled(value) self.enabled = value end
function common:SetVisible(value) self.visible = value end
function common:IsVisible() return self.visible ~= false end
function common:SetContentAlignment(value) self.alignment = value end
function common:HasFocus() return self.focused == true end
function common:RequestFocus() self.focused = true end
function common:SetTabPosition(value) self.tabPosition = value end
function common:SetPlaceholderColor(value) self.placeholderColor = value end
function common:SetHighlightColor(value) self.highlightColor = value end
function common:SetCursorColor(value) self.cursorColor = value end
function common:SetPaintBackground(value) self.paintBackground = value end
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
function common:GetText() return self.value or self.text or "" end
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
function common:GetChecked() return self.checked end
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
function common:SetFOV(value) self.fov = value end
function common:SetCamPos(value) self.camPos = value end
function common:SetLookAt(value) self.lookAt = value end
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
    DVScrollBar = { parent = "Panel" },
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
baseTables.DTextEntry.Paint = function(self) self.nativePaint = (self.nativePaint or 0) + 1 end

local bar = baseTables.DVScrollBar
function bar:SetUp(height, extent)
    self.limit = math.max(0, extent - height)
    self.visible = self.limit > 0
end
function bar:SetScroll(value) self.scroll = math.max(0, math.min(self.limit, value)) end
function bar:GetScroll() return self.scroll or 0 end
function bar:OnMouseWheeled(delta)
    local old = self:GetScroll()
    self:SetScroll(old - 50 * delta)
    return old ~= self.scroll
end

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
if arg[2] == "inventory" then
    dofile("tests/inventory.lua")({
        rootDir = rootDir, flush = flush, commands = commands, event = event,
        errors = errors, setTime = function(value) now = value end,
    })
    assert(#errors == 0, table.concat(errors, "\n"))
    console("DERMA_LUA_OK")
    return
end
include("autorun/weld_dermatest.lua")
flush()

assert(#errors == 0, "Lua errors during include:\n" .. table.concat(errors, "\n"))
local function findPanel(field, value)
    for _, panel in ipairs(vgui.GetAll()) do
        if panel[field] == value then return panel end
    end
end

local function checkPanels()
assert(commands["derma_mock_open"], "open command was not registered")

-- First open: base Init runs before the derived Init, fields and fonts are set.
commands["derma_mock_open"]()
print = console
assert(hasLine("USER_INIT Test Window"), "unexpected init output:\n" .. table.concat(output, "\n"))
assert(#fontRecords == 1, "expected one @Font registration, got " .. #fontRecords)
assert(fontRecords[1].font == "Roboto" and fontRecords[1].size == 20 and fontRecords[1].weight == 600,
    "unexpected font registration")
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

-- Drop the mock engine's ownership of removed panels. The SDK must not
-- retain one root for every opening during a long session.
local retired = setmetatable({}, { __mode = "v" })
resetOutput()
for i = 1, 1000 do
    commands.derma_mock_open()
    if i == 500 then retired[1] = findPanel("title", "Test Window") end
    allPanels = vgui.GetAll()
end
print = console
collectgarbage("collect")
collectgarbage("collect")
assert(retired[1] == nil, "replaced windows are still retained")
assert(#errors == 0, table.concat(errors, "\n"))

local latest = findPanel("title", "Test Window")
resetOutput()
commands.derma_mock_layout()
assert(hasLine("COLUMN 2 76"))
assert(hasLine("LAYOUT 300 3 90 0") and hasLine("NARROW 140"))
local cells = latest.children
local a, b, c = cells[#cells - 2], cells[#cells - 1], cells[#cells]
assert(a.x == 0 and a.width == 150 and b.x == 160 and b.width == 151)
assert(c.x == 0 and c.y == 50 and c.height == 40)
function ScrW() return 3840 end
function ScrH() return 2160 end
commands.derma_mock_layout()
assert(hasLine("LAYOUT 600 6 90 0"))
function ScrW() return 1280 end
commands.derma_mock_layout()
assert(hasLine("LAYOUT 200 2 90 0"))
latest:Remove()
commands.derma_mock_layout()
assert(hasLine("MISSING"), "Ui.find returned a removed window")
commands.derma_mock_open()
print = console

-- Ui.create root and Ui.createRaw roots are tracked and removed on ShutDown.
local beforeRoot = #vgui.GetAll()
resetOutput()
commands["derma_mock_root"]()
commands["derma_mock_raw"]()
print = console
assert(hasLine("ROOT true"), "Ui.create root was not valid")
assert(hasLine("RAW true"), "Ui.createRaw root was not valid")
assert(#vgui.GetAll() == beforeRoot + 2, "root panels were not tracked")
end

local function checkJobs()
-- Run the actual job preview, including its click handler and resize hook.
function ScrW() return 1920 end
function ScrH() return 1080 end
commands.weld_jobs()
local browser = assert(findPanel("className", "dermatest.JobBrowser"))
assert(browser.width == 800 and browser.height == 360 and browser.deleteOnClose == false)
browser:PerformLayout(browser.width, browser.height)
local viewport = browser.viewport
local scrollbar = viewport.children[1]
local cards = viewport.grid.pool
local filters = browser.filters
local function search(value)
    browser.search:SetValue(value)
    browser.search:OnChange()
end
assert(#cards == 6 and viewport.x == 24 and viewport.y == 82)
assert(cards[3].x + cards[3].width == 724 and cards[4].y == 108)
assert(filters[1].x == 376 and filters[2].x == 498 and filters[3].width == 116)
assert(not browser.favorite.enabled)
local originalText, found = draw.SimpleText, false
draw.SimpleText = function(label, _, x, y)
    if label == browser.result then found = true; assert(x < browser.favorite.x) end
end
browser:Paint(800, 360)
draw.SimpleText = originalText
assert(found)
filters[2]:DoClick()
assert(not scrollbar.visible and cards[3].job == "Врач" and cards[1].width == 242)
search("мЕДИК")
assert(cards[1].job == "Медик" and not cards[2].visible)
search("Механик")
assert(not cards[1].visible and browser.result == "Ничего не найдено")
filters[1]:DoClick()
assert(cards[1].visible and cards[1].job == "Механик")
search("[.*")
assert(not cards[1].visible, "search must treat Lua pattern characters literally")
search("")
assert(cards[3].visible and cards[1].width == 233)
local fill, ink
draw.RoundedBox = function(_, _, _, _, _, color) fill = color end
draw.SimpleText = function(_, _, _, _, color) ink = color end
cards[1]:Paint(100, 40)
assert(fill.r == 33)
cards[1].hovered = true
cards[1]:Paint(100, 40)
assert(fill.r == 33, "hover jumped directly to target")
now = 0.06
cards[1]:Paint(100, 40)
assert(fill.r > 33 and fill.r < 52)
local mid = fill.r
cards[1].hovered = false
cards[1]:Paint(100, 40)
assert(fill.r == mid, "interrupted hover jumped")
now = 0.12
cards[1]:Paint(100, 40)
assert(fill.r > 33 and fill.r < mid)
now = 0.2
cards[1]:Paint(100, 40)
assert(fill.r == 33)
cards[1].hovered = true
cards[1]:Paint(100, 40)
now = 0.4
cards[1]:Paint(100, 40)
assert(fill.r == 52)
-- A different item in the same slot must start without the previous hover.
cards[1].hovered = false
search("Инженер")
cards[1]:Paint(100, 40)
assert(fill.r == 33 and cards[1].job == "Инженер")
search("")
cards[1].down = true
cards[1]:Paint(100, 40)
assert(fill.r == 43)
cards[1]:SetEnabled(false)
cards[1]:Paint(100, 40)
assert(fill.r == 33 and ink.r == 155)
cards[2]:DoClick()
cards[2]:Paint(100, 40)
assert(fill.r == 54)
assert(cards[2].selected and not cards[1].selected and browser.choice:find("Полицейский"))
browser:Paint(browser.width, browser.height)
cards[1]:Paint(cards[1].width, cards[1].height)
local favorite = browser.favorite
assert(favorite.enabled and not favorite.selected)
favorite:DoClick()
assert(favorite.selected and favorite.job == "Убрать")
local toastText
local drawText = draw.SimpleText
draw.SimpleText = function(message, _, _, _, color) toastText = message; ink = color end
now = now + 0.05
browser:PaintOver(800, 360)
assert(toastText == "Добавлено в избранное" and ink.a >= 127 and ink.a <= 128)
now = now + 0.25
browser:PaintOver(800, 360)
assert(ink.a == 255)
filters[3]:DoClick()
assert(cards[1].job == "Полицейский" and cards[1].selected and not cards[2].visible)
favorite:DoClick()
assert(not cards[1].visible and browser.result == "Ничего не найдено")
now = now + 0.2
browser:PaintOver(800, 360)
assert(toastText == "Удалено из избранного")
now = now + 2
toastText = nil
browser:PaintOver(800, 360)
assert(not toastText and browser.toast.message == "")
draw.SimpleText = drawText
favorite:DoClick()
filters[1]:DoClick()
local selection = browser.selection
assert(#selection.changed.listeners == 1)
commands.weld_jobs()
assert(#selection.changed.listeners == 1, "duplicate subscription on show")
browser:Close()
assert(#selection.changed.listeners == 0 and not browser.visible and browser.toast.message == "")
selection:set("Медик")
assert(browser.choice:find("Полицейский"), "hidden window was updated")
commands.weld_jobs()
assert(cards[1].selected and browser.choice:find("Медик"))
local refreshCount = 0
local refresh = viewport.grid.refresh
viewport.grid.refresh = function(self)
    refreshCount = refreshCount + 1
    refresh(self)
end
cards[2]:DoClick()
cards[2]:DoClick()
assert(favorite.selected, "favorite lost after close and reopen")
assert(refreshCount == 1, "unchanged state should not emit")
viewport.grid.refresh = refresh
assert(browser.visible and browser:IsValid() and cards[2].selected)
function ScrW() return 3840 end
function ScrH() return 2160 end
event("OnScreenSizeChanged", 1920, 1080, 3840, 2160)
assert(browser.width == 1600 and browser.height == 720)
browser:PerformLayout(browser.width, browser.height)
assert(viewport.x == 48 and viewport.y == 164 and cards[6].height == 192)

-- 500 rows of three. A partially visible row adds at most three slots.
commands.weld_jobs_stress()
assert(#viewport.grid.items == 1500 and #cards == 6)
assert(viewport:OnMouseWheeled(-1))
assert(#cards == 9 and cards[1].y == -50)
local created = #allPanels
for row = 0, 498 do
    scrollbar:SetScroll(row * 216)
    viewport:Think()
    assert(cards[1].job:find("#" .. (row * 3 + 1) .. "$"))
    assert(not cards[7].visible)
end
assert(#allPanels == created and #cards == 9, "scrolling allocated extra panels")
assert(cards[6].job:find("#1500$"))
cards[6]:DoClick()
assert(browser.choice:find("#1500$") and cards[6].selected)
search("#1500")
assert(scrollbar.scroll == 0 and cards[1].selected and not cards[2].visible)
search("")
assert(not cards[1].selected)
scrollbar:SetScroll(scrollbar.limit)
viewport:Think()
assert(cards[6].selected, "selected job lost after recycling")
commands.weld_jobs()
assert(#viewport.grid.items == 18 and scrollbar.scroll == 0 and not cards[6].selected)

-- Resize through a collapsed viewport and a single-column list. An unchanged
-- scroll position must not rebind cards every frame.
local grid = viewport.grid
grid:layout(0, 0, 200, 60, 8)
assert(not cards[1].visible)
grid:layout(170, 128, 200, 60, 8)
assert(cards[1].width == 146 and cards[2].y == 68 and not cards[3].visible)
local bind = grid.bind
local bindings = 0
grid.bind = function(...) bindings = bindings + 1; return bind(...) end
for i = 1, 120 do viewport:Think() end
assert(bindings == 0)
scrollbar:SetScroll(4)
viewport:Think()
assert(bindings == 0 and cards[1].y == -4)
scrollbar:SetScroll(scrollbar.limit)
viewport:Think()
assert(cards[2].job == "Юрист" and cards[2].y == 68 and bindings == 2)
grid:layout(500, 300, 240, 50, 8)
assert(cards[1].width == 476 and scrollbar.scroll == scrollbar.limit)
search("медик")
assert(cards[1].width == 246 and not scrollbar.visible and not viewport:OnMouseWheeled(-1))
browser:Remove()
assert(#selection.changed.listeners == 0, "removed browser retained a subscription")
local seen = {}
local stopA = selection:watch(function(value)
    if value == "A" then selection:set("B") end
end)
local stopB = selection:watch(function(value) seen[#seen + 1] = value end)
selection:set("A")
assert(#seen == 2 and seen[2] == "B", "stale notification after nested set")
stopA()
stopB()
stopB()
assert(not pcall(function() selection:watch(function() error("bind failed") end) end))
assert(#selection.changed.listeners == 0, "failed initial callback leaked a listener")
local tween = cards[1].skin.hover
tween:snap(0)
tween:to(1, 0, now)
assert(tween:value(now) == 1)
tween:to(0, 1, now)
tween:to(0, 1, now + 0.5)
assert(tween:value(now + 1) == 0, "repeated target postponed the animation")
commands.weld_example_panel()
local window = assert(findPanel("title", "Weld example"))
for _, child in ipairs(window.children) do
    if child.Paint and child.DoClick then
        child:Paint(120, 32)
        assert(fill.r == 33)
        child:DoClick()
    end
end
assert(not window:IsValid(), "themed close button lost its click handler")
commands.weld_ui()
local gallery=assert(findPanel("className","dermatest.Gallery"))
gallery:PerformLayout(gallery.width,gallery.height)
assert(gallery.buttons[1].focused and gallery.buttons[4].y > gallery.buttons[3].y)
surface.DrawLine = function() end
gallery:Paint(gallery.width,gallery.height)
gallery.loading:SetChecked(true)
gallery.loading:Paint(52,26)
gallery:Paint(gallery.width,gallery.height)
gallery.search:SetValue("ПРОФ")
gallery.search:OnChange()
assert(#gallery.matches==1 and gallery.buttons[2].visible and not gallery.buttons[1].visible)
commands.weld_ui_inspect()
gallery:Close()
local eye, fraction, calls=Vector(-42,-24,168),1,0
gui={IsGameUIVisible=function() return false end}
function EyePos() return eye end
function EyeAngles() return {Forward=function() return Vector(1,0,0) end} end
function LocalPlayer() return {} end
util={TraceLine=function() return {Fraction=fraction} end}
function RunConsoleCommand(cmd) assert(cmd=="weld_ui");calls=calls+1 end
commands.weld_sign_use()
assert(calls==1)
fraction=0.25
commands.weld_sign_use()
fraction=1
for _,x in ipairs({-120,15}) do eye.x=x;commands.weld_sign_use() end
eye.x,eye.y=-42,1
commands.weld_sign_use()
assert(calls==1)
end

local function checkScoreboard()
    local players, calls = {}, 0
    for id = 128, 1, -1 do
        players[#players + 1] = {
            id = id, nick = "Player " .. id, ping = 40,
            IsValid = function(self) return self.valid ~= false end,
            UserID = function(self) return self.id end,
            Nick = function(self) return self.nick end,
            Team = function() return 1 end,
            Ping = function(self) return self.ping end,
        }
    end
    player = { GetAll = function() calls = calls + 1; return players end }
    team = { GetName = function() return "Citizens" end }
    commands.weld_scoreboard_stress()
    local frame = assert(findPanel("className", "dermatest.Scoreboard"))
    frame:PerformLayout(frame.width, frame.height)
    local viewport, grid = frame.viewport, frame.viewport.grid
    local bar, rows = viewport.children[1], grid.pool
    assert(#grid.items == 128 and #rows == 11 and calls == 0)
    bar:SetScroll(30)
    viewport:Think()
    assert(#rows == 12)
    local created = #allPanels
    for i = 0, 117 do
        bar:SetScroll(i * 40)
        viewport:Think()
        assert(rows[1].nameLabel.text == "Игрок #" .. (i + 1))
    end
    assert(#rows <= 12 and #allPanels == created, "scoreboard allocated during scrolling")
    assert(rows[11].nameLabel.text == "Игрок #128")
    frame.headers[3]:DoClick()
    assert(grid.items[1].ping == 20 and bar:GetScroll() == 0)
    frame.headers[3]:DoClick()
    assert(grid.items[1].ping == 119 and #allPanels == created)
    frame:Close()
    assert(#vgui.GetAll() == 0)
    commands.weld_scoreboard()
    frame = assert(findPanel("className", "dermatest.Scoreboard"))
    frame:PerformLayout(frame.width, frame.height)
    viewport, grid = frame.viewport, frame.viewport.grid
    bar, rows = viewport.children[1], grid.pool
    assert(calls == 1 and rows[1].nameLabel.text == "Player 1")
    bar:SetScroll(160)
    viewport:Think()
    assert(rows[1].nameLabel.text == "Player 5")
    local count, bind = 0, grid.bind
    grid.bind = function(...) count = count + 1; return bind(...) end
    now = 0.25
    frame:Think()
    assert(calls == 1 and count == 0)
    now = 0.5
    frame:Think()
    assert(calls == 2 and count == 0)
    players[124].ping = 123 -- player 5
    now = 1
    frame:Think()
    assert(bar:GetScroll() == 160 and rows[1].pingLabel.text == "123 ms")
    players[124].valid = false
    now = 1.5
    frame:Think()
    assert(#grid.items == 127 and bar:GetScroll() == 160 and rows[1].nameLabel.text == "Player 6")
    players = {players[128]}
    now = 2
    frame:Think()
    assert(#grid.items == 1 and bar:GetScroll() == 0 and not bar.visible and not rows[2].visible)
    players = {}
    now = 2.5
    frame:Think()
    assert(#grid.items == 0 and not rows[1].visible)
    frame:Close()
    assert(#vgui.GetAll() == 0)
end

local function checkProducts()
    commands.weld_catalog_stress()
    local frame = assert(findPanel("className", "dermatest.ProductCatalog"))
    frame:PerformLayout(frame.width, frame.height)
    local viewport, grid = frame.viewport, frame.viewport.grid
    local bar, cards = viewport.children[1], grid.pool
    assert(#grid.items == 1500 and #cards == 20)
    assert(frame.search.focused and frame.search.tabPosition == 1 and not frame.search.paintBackground)
    local calls = {}
    draw.RoundedBox = function(_, _, _, _, _, fill) calls[#calls+1] = fill.r end
    frame.search:Paint(300, 40)
    assert(#calls == 2 and calls[1] == 54 and calls[2] == 33 and frame.search.nativePaint == 1)
    frame.search.focused = false
    frame.search:Paint(300, 40)
    assert(#calls == 3 and calls[3] == 33 and frame.search.nativePaint == 2)
    bar:SetScroll(80)
    viewport:Think()
    assert(#cards == 24)
    local created = #allPanels
    for row = 0, 369 do
        bar:SetScroll(row * 90)
        viewport:Think()
        assert(cards[1].item.id == row * 4 + 1)
    end
    bar:SetScroll(bar.limit)
    viewport:Think()
    local last
    for _, card in ipairs(cards) do if card.visible then last = card end end
    assert(last.item.id == 1500 and #allPanels == created and #cards == 24)
    last:DoClick()
    assert(frame.selection == 1500)
    frame.search:SetValue("#1500")
    frame.search:OnChange()
    assert(#grid.items == 1 and cards[1].chosen and not cards[2].visible)
    frame.search:OnEnter()
    assert(frame.selection == 1500)
    frame.search:SetValue("вОДА")
    frame.search:OnChange()
    assert(#grid.items == 188 and cards[1].item.id == 1)
    frame.search:OnEnter()
    assert(frame.selection == 1)
    frame.search:SetValue("[.*")
    frame.search:OnChange()
    assert(#grid.items == 0)
    frame.search:SetValue("")
    frame.search:OnChange()
    frame.filters[2]:DoClick()
    assert(#grid.items == 375 and cards[1].chosen)
    frame.filters[1]:DoClick()
    assert(#grid.items == 1500)
    -- Explicit wrapping in a narrow layout, then user-magnified geometry.
    frame:PerformLayout(375, 570)
    assert(frame.filters[4].y > frame.filters[1].y and frame.filters[5].width <= 339)
    clientConvars.weld_catalog_scale = 1.24
    frame:resize()
    frame:PerformLayout(frame.width, frame.height)
    assert(frame.scale == 1.25 and frame.width == 1163 and frame.height == 713 and cards[1].scale == 1.25)
    function ScrW() return 1280 end
    function ScrH() return 720 end
    event("OnScreenSizeChanged", 1920, 1080, 1280, 720)
    frame:PerformLayout(frame.width, frame.height)
    assert(frame.width == 775 and frame.height == 475)
    frame:Close()
    assert(#vgui.GetAll() == 0)
end

if arg[2] == "jobs" then checkJobs()
elseif arg[2] == "scoreboard" then checkScoreboard()
elseif arg[2] == "products" then checkProducts()
else checkPanels() end
event("ShutDown")
print = console
assert(#errors == 0, "Lua errors during ShutDown:\n" .. table.concat(errors, "\n"))
assert(#vgui.GetAll() == 0, "ShutDown cleanup left live panels behind")

console("DERMA_LUA_OK")
