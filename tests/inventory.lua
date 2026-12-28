-- Load both compiled realms with isolated globals and a typed packet queue.
return function(api)
    local receivers, serverHooks = {}, {}
    local request, reply, outgoing, incoming, cursor
    local function write(value, width)
        outgoing.bits = outgoing.bits + width
        table.insert(outgoing, { value, width })
    end
    local function read(width)
        cursor = cursor + 1
        assert(incoming[cursor][2] == width)
        return incoming[cursor][1]
    end
    local net = {
        Start = function(name) outgoing = { name = name, bits = 0 } end,
        Receive = function(name, fn) receivers[name] = fn end,
        WriteUInt = write, ReadUInt = read,
        WriteBool = function(value) write(value, 1) end,
        ReadBool = function() return read(1) end,
        SendToServer = function() request = outgoing end,
        Send = function(target) reply = outgoing reply.target = target end,
    }
    -- Minimal SQLite behavior for the queries used by @weld/store. The real
    -- SQLite contract is tested separately with Node's built-in database.
    local function clone(value)
        if type(value) ~= "table" then return value end
        local result = {}
        for key, item in pairs(value) do result[key] = clone(item) end
        return result
    end
    local function starts(text, prefix) return text:sub(1, #prefix) == prefix end
    local state = { schema = {}, meta = {}, items = {}, wallets = {}, jobs = {} }
    local transactionState
    local lastSqlError = ""
    local creates = 0
    local failWrites = false
    local changed = 0
    local sql = {}
    function sql.Begin() transactionState = clone(state) end
    function sql.Commit() transactionState = nil end
    function sql.LastError() return lastSqlError end
    function sql.Query(query)
        if query == "BEGIN" then
            transactionState = clone(state)
        elseif query == "COMMIT" then
            transactionState = nil
        elseif query == "ROLLBACK" and transactionState then
            state = transactionState
            transactionState = nil
        else
            return false
        end
        return {}
    end
    function sql.SetFailWrites(value) failWrites = value end
    function sql.InventoryCreates() return creates end
    function sql.QueryTyped(query, ...)
        local params = { ... }
        if query == "ROLLBACK" then
            if transactionState then state = transactionState; transactionState = nil end
            return {}
        end
        if failWrites and (starts(query, "INSERT") or starts(query, "DELETE") or starts(query, "UPDATE")) then
            lastSqlError = "simulated write failure"
            return false
        end
        if starts(query, "CREATE TABLE IF NOT EXISTS weld_store_schema") then
            return {}
        elseif starts(query, "CREATE TABLE IF NOT EXISTS weld_inventory_meta") then
            creates = creates + 1
            return {}
        elseif starts(query, "CREATE TABLE IF NOT EXISTS weld_inventory_items") then
            return {}
        elseif starts(query, "INSERT OR IGNORE INTO weld_store_schema") then
            if state.schema[params[1]] == nil then state.schema[params[1]] = 0 end
            return {}
        elseif query == "SELECT version FROM weld_store_schema WHERE name = ?" then
            if state.schema[params[1]] == nil then return {} end
            return { { version = state.schema[params[1]] } }
        elseif starts(query, "UPDATE weld_store_schema SET version = ? WHERE name = ?") then
            if state.schema[params[2]] == nil then return false end
            state.schema[params[2]] = params[1]
            return {}
        elseif starts(query, "ALTER TABLE weld_inventory_meta ADD COLUMN wallet") then
            return {}
        elseif query == "SELECT changes() AS n" then
            return { { n = changed } }
        elseif starts(query, "CREATE TABLE weld_inventory_meta_v4") or starts(query, "INSERT INTO weld_inventory_meta_v4")
            or query == "DROP TABLE weld_inventory_meta" or starts(query, "ALTER TABLE weld_inventory_meta_v4") then
            return {}
        elseif starts(query, "ALTER TABLE weld_inventory_meta ADD COLUMN job") then
            return {}
        elseif query == "UPDATE weld_inventory_meta SET version = ?, wallet = ?, job = ? WHERE owner = ? AND version = ?" then
            changed = 0
            local owner = params[4]
            if state.meta[owner] == params[5] then
                state.meta[owner], state.wallets[owner], state.jobs[owner] = params[1], params[2], params[3]
                changed = 1
            end
            return {}
        elseif query == "SELECT version, wallet, job FROM weld_inventory_meta WHERE owner = ?" then
            if state.meta[params[1]] == nil then return {} end
            return { { version = state.meta[params[1]], wallet = state.wallets[params[1]], job = state.jobs[params[1]] } }
        elseif starts(query, "INSERT INTO weld_inventory_meta") then
            if state.meta[params[1]] ~= nil then return false end
            state.meta[params[1]] = 0
            state.wallets[params[1]] = 500
            state.jobs[params[1]] = 0
            return {}
        elseif query == "UPDATE weld_inventory_meta SET version = ?, wallet = ? WHERE owner = ? AND version = ?" then
            changed = 0
            if state.meta[params[3]] == params[4] then
                state.meta[params[3]], state.wallets[params[3]] = params[1], params[2]
                changed = 1
            end
            return {}
        elseif starts(query, "SELECT slot, item FROM weld_inventory_items WHERE owner = ?") then
            local owner = state.items[params[1]]
            if owner == nil then return {} end
            local slots = {}
            for slot in pairs(owner) do slots[#slots + 1] = slot end
            table.sort(slots)
            local rows = {}
            for _, slot in ipairs(slots) do rows[#rows + 1] = { slot = slot, item = owner[slot] } end
            return rows
        elseif starts(query, "INSERT INTO weld_inventory_items") then
            local owner = state.items[params[1]]
            if owner == nil then owner = {}; state.items[params[1]] = owner end
            if owner[params[2]] ~= nil then return false end
            owner[params[2]] = params[3]
            return {}
        elseif starts(query, "INSERT OR REPLACE INTO weld_inventory_items") then
            local owner = state.items[params[1]]
            if owner == nil then owner = {}; state.items[params[1]] = owner end
            owner[params[2]] = params[3]
            return {}
        elseif starts(query, "DELETE FROM weld_inventory_items WHERE owner = ? AND slot = ?") then
            local owner = state.items[params[1]]
            if owner then owner[params[2]] = nil end
            return {}
        end
        lastSqlError = "unexpected query: " .. query
        return false
    end

    local function deliver(packet, sender)
        incoming, cursor = packet, 0
        assert(receivers[packet.name], packet.name)(packet.bits, sender)
        assert(cursor == #packet)
    end
    local humans, payroll, enabled = {}, nil, true
    local function loadRealm(server)
        local env = setmetatable({
            SERVER = server, CLIENT = not server, net = net,
            util = { AddNetworkString = function() end },
        }, { __index = _G })
        env._G = env
        if server then
            env.sql = sql
            env.CreateConVar = function(name)
                assert(name == "weld_inventory_f4")
                return { GetBool = function() return enabled end }
            end
            env.player = { GetHumans = function() return humans end }
            env.timer = {
                Simple = timer.Simple,
                Create = function(_, delay, count, fn)
                    assert(delay == 1 and count == 0)
                    payroll = fn
                end,
                Remove = function() payroll = nil end,
            }
            env.hook = {
                Add = function(name, _, fn) serverHooks[name] = fn end,
                Remove = function(name) serverHooks[name] = nil end,
            }
        end
        env.include = function(path)
            return setfenv(assert(loadfile(api.rootDir .. path)), env)()
        end
        env.include("autorun/weld_dermatest.lua")
        api.flush()
    end
    loadRealm(true)
    loadRealm(false)
    local ply = {
        id = 1, steam = "76561198000000001", alive = true,
        IsFullyAuthenticated = function(self) return not self.pending end,
        IsBot = function(self) return self.bot or false end,
        UserID = function(self) return self.id end,
        SteamID64 = function(self) return self.steam end,
        IsPlayer = function() return true end, Alive = function(self) return self.alive end,
    }
    humans[1] = ply
    api.commands.weld_inventory()
    local frame = assert(vgui.GetAll()[1])
    local cells = frame.cells
    assert(#cells == 100 and not frame.ready)
    frame:PerformLayout(frame.width, frame.height)
    assert(cells[10].y == cells[1].y and cells[11].y > cells[1].y)
    assert(cells[100].y + cells[100].height < frame.refreshButton.y)
    local sync = request
    deliver(sync, ply)
    assert(reply.target == ply and reply.bits == 896)
    deliver(reply)
    assert(frame.ready and cells[1].item == 1 and cells[7].item == 0)
    local drop = cells[7].receive
    drop(cells[7], {cells[1]}, false)
    drop(cells[7], {cells[1], cells[2]}, true)
    drop(cells[7], {frame.refreshButton}, true)
    assert(request == sync)
    drop(cells[7], {cells[1]}, true)
    local move = request
    assert(move.bits == 78 and cells[1].item == 1)
    deliver(move, ply)
    assert(reply.bits == 94 and reply.target == ply)
    deliver(reply)
    assert(cells[7].item == 1 and cells[1].item == 0 and frame.version == 1)
    deliver(move, ply)
    assert(reply.bits == 896 and reply[1][1] == true)
    deliver(reply)
    assert(frame.version == 1 and cells[7].item == 1)
    cells[7]:DoClick()
    cells[2]:DoClick()
    assert(frame.dialog.modal and frame.dialog.children[1].focused and frame.dialog.children[1].tabPosition == 1)
    frame.dialog.children[1]:DoClick()
    assert(request == move and not frame.dialog:IsValid())
    cells[2]:DoClick()
    local accept = frame.dialog.children[2]
    accept:DoClick()
    local swap = request
    accept:DoClick()
    assert(request == swap and swap ~= move)
    deliver(swap, ply)
    deliver(reply)
    assert(cells[7].item == 2 and cells[2].item == 1 and frame.version == 2)
    cells[2]:DoClick()
    cells[1]:DoClick()
    ply.alive = false
    deliver(request, ply)
    assert(reply.bits == 896 and reply[1][1] == true)
    deliver(reply)
    assert(frame.ready and cells[1].item == 0)
    ply.alive = true
    frame.refreshButton:DoClick()
    deliver(request, ply)
    local late = reply
    api.setTime(5)
    frame:Think()
    assert(not frame.ready and frame.refreshButton:IsEnabled())
    frame.refreshButton:DoClick()
    deliver(late)
    assert(not frame.ready)
    deliver(request, ply)
    deliver(reply)
    assert(frame.ready and frame.version == 2)
    -- Another SteamID gets its own rows, not the previous player's layout.
    local owner = ply.steam
    ply.id, ply.steam = 2, "76561198000000002"
    deliver(sync, ply)
    assert(reply.bits == 896 and reply[3][1] == 1)
    ply.id, ply.steam = 1, owner
    deliver(sync, ply)
    assert(reply[3][1] == 0 and reply[4][1] == 1 and reply[9][1] == 2)

    -- A disconnect drops the cache. A fresh server realm must restore the same
    -- SteamID's slots from SQLite without running migration 1 again.
    serverHooks.PlayerDisconnected(ply)
    loadRealm(true)
    assert(sql.InventoryCreates() == 1, "migration 1 ran on an existing schema")
    api.setTime(10)
    deliver(sync, ply)
    assert(reply.bits == 896 and reply[3][1] == 0 and reply[4][1] == 1 and reply[9][1] == 2)

    -- Move item 1 from slot 2 to the empty slot 1 and probe stale revisions.
    cells[1].receive(cells[1], { cells[2] }, true)
    local valid = request
    local from = valid[1][1]
    for _, invalid in ipairs({ 100, 7, 8 }) do
        valid[1][1] = invalid
        deliver(valid, ply)
        assert(reply.bits == 896 and reply[1][1] == true and reply[3][1] == 0)
    end
    valid[1][1] = from
    deliver(valid, ply)
    assert(reply.bits == 94 and reply[6][1] == 3)
    reply[6][1] = 2
    deliver(reply)
    assert(request.bits == 32 and not frame.ready and cells[2].item == 1 and cells[1].item == 0)
    deliver(request, ply)
    deliver(reply)
    assert(frame.ready and frame.version == 3 and cells[1].item == 1 and cells[7].item == 2)

    -- A failed write must preserve both the stored layout and the cached state.
    sql.SetFailWrites(true)
    cells[2].receive(cells[2], { cells[1] }, true)
    local failed = request
    deliver(failed, ply)
    assert(#api.errors == 1 and api.errors[1]:find("Inventory error", 1, true))
    api.errors[1] = nil
    assert(reply.bits == 33 and reply[1][1] == false)
    deliver(reply)
    assert(not frame.ready and frame.version == 3 and cells[1].item == 1 and cells[2].item == 0)
    sql.SetFailWrites(false)
    api.setTime(15)
    frame.refreshButton:DoClick()
    deliver(request, ply)
    deliver(reply)
    assert(frame.ready and frame.version == 3)
    cells[2].receive(cells[2], { cells[1] }, true)
    deliver(request, ply)
    assert(reply.bits == 94 and reply[6][1] == 4)
    deliver(reply)
    assert(frame.version == 4 and cells[2].item == 1 and cells[1].item == 0)
    assert(frame.wallet == 500)
    cells[2]:DoRightClick()
    frame.dialog.children[1]:DoClick()
    assert(cells[2].selected)
    cells[1]:DoRightClick()
    frame.dialog.children[3]:DoClick()
    local before = request
    frame.dialog.children[1]:DoClick()
    assert(request == before and frame.wallet == 500)
    frame.shopButton:DoClick()
    frame.dialog.children[3]:DoClick()
    frame.dialog.children[2]:DoClick()
    local buy = request
    assert(buy.bits == 79 and frame.wallet == 500 and cells[1].item == 0)
    deliver(buy, ply)
    deliver(reply)
    assert(frame.wallet == 300 and cells[1].item == 3 and frame.version == 5)
    deliver(buy, ply)
    assert(reply[1][1] == true and state.wallets[owner] == 300)
    api.setTime(20)
    cells[8]:DoRightClick()
    frame.dialog.children[3]:DoClick()
    frame.dialog.children[2]:DoClick()
    deliver(request, ply)
    deliver(reply)
    assert(frame.wallet == 100 and frame.version == 6 and cells[8].item == 3)
    cells[9]:DoRightClick()
    assert(not frame.dialog.children[3]:IsEnabled())
    frame.dialog.children[1]:DoClick()
    frame.dialog.children[2]:DoClick()
    request[1][1] = 3 -- server must reject an unaffordable purchase
    deliver(request, ply)
    assert(reply[1][1] == true and state.wallets[owner] == 100)
    deliver(reply)
    assert(frame.version == 6 and cells[9].item == 0)
    serverHooks.PlayerDisconnected(ply)
    loadRealm(true)
    api.setTime(25)
    frame.refreshButton:DoClick()
    deliver(request, ply)
    deliver(reply)
    assert(frame.version == 6 and frame.wallet == 100 and cells[8].item == 3)
    -- Reusing UserID cannot restore another session, even with legacy rows.
    state.meta["user:1"] = 4
    for _, guest in ipairs({ {steam="0"}, {steam=""}, {steam=owner,pending=true}, {steam=owner,bot=true} }) do
        setmetatable(guest, { __index = ply })
        deliver(sync, guest)
        assert(reply.target == guest and reply.bits == 33 and reply[1][1] == true)
        deliver(buy, guest)
        assert(reply.bits == 33 and reply[1][1] == true)
    end
    assert(state.meta[owner] == 6 and state.meta["user:1"] == 4)
    -- A different writer advanced the revision. Do not overwrite that state.
    api.setTime(30)
    state.meta[owner] = 7
    cells[9]:DoRightClick()
    frame.dialog.children[2]:DoClick()
    frame.dialog.children[2]:DoClick()
    deliver(request, ply)
    assert(reply.bits == 33 and state.meta[owner] == 7 and state.wallets[owner] == 100)
    assert(#api.errors == 1 and api.errors[1]:find("Inventory revision changed", 1, true))
    api.errors[1] = nil
    deliver(reply)
    frame.refreshButton:DoClick()
    deliver(request, ply)
    deliver(reply)
    assert(frame.ready and frame.version == 7)
    -- Server F4 hook, opt-out, one preview entity, round-trip and payroll.
    enabled = false
    local prev = reply
    serverHooks.ShowSpare2(ply)
    assert(reply == prev)
    enabled = true
    serverHooks.ShowSpare2(ply)
    assert(reply.target == ply and reply.bits == 1)
    deliver(reply)
    frame:PerformLayout(frame.width, frame.height)
    local model = frame.model
    assert(model and model.model and model.fov == 40 and model.camPos and model.lookAt)
    assert(frame.showingJobs and not cells[1].visible and not frame.applyButton:IsEnabled())
    frame.list.grid.pool[2]:DoClick()
    frame.list.grid.pool[3]:DoClick()
    assert(frame.model == model and model.model:find("Group03m") and frame.applyButton:IsEnabled())
    frame.applyButton:DoClick()
    frame.dialog.children[1]:DoClick()
    assert(frame.currentJob == 0)
    frame.applyButton:DoClick()
    frame.dialog.children[2]:DoClick()
    local apply = request
    assert(apply.bits == 72 and frame.currentJob == 0)
    deliver(apply, ply)
    deliver(reply)
    assert(frame.currentJob == 2 and state.jobs[owner] == 2 and frame.version == 8)
    deliver(apply, ply)
    assert(reply[1][1] == true and state.meta[owner] == 8)
    api.setTime(35)
    apply[2][1], apply[3][1] = 8, 7
    deliver(apply, ply)
    assert(reply[1][1] == true and state.jobs[owner] == 2)
    api.setTime(89)
    payroll()
    assert(state.wallets[owner] == 100)
    api.setTime(90)
    payroll()
    assert(reply.target == ply and reply.bits == 48)
    deliver(reply)
    deliver(reply)
    payroll()
    assert(frame.wallet == 190 and frame.version == 9 and state.wallets[owner] == 190)
    frame.inventoryTab:DoClick()
    assert(not model:IsValid() and frame.model == nil and cells[1].visible)
    cells[9]:DoRightClick()
    frame.dialog.children[1]:DoClick()
    frame.dialog.children[2]:DoClick()
    deliver(request, ply)
    deliver(reply)
    assert(frame.wallet == 90 and frame.version == 10 and cells[9].item == 1)
    serverHooks.PlayerDisconnected(ply)
    humans[1] = nil
    api.setTime(160)
    payroll()
    assert(state.wallets[owner] == 90)
    loadRealm(true)
    humans[1] = ply
    payroll()
    api.setTime(220)
    payroll()
    assert(state.wallets[owner] == 180)
    frame.refreshButton:DoClick()
    deliver(request, ply)
    deliver(reply)
    assert(frame.currentJob == 2 and frame.wallet == 180 and frame.version == 11)
    frame.jobsTab:DoClick()
    assert(frame.model.model:find("Group03m"))
    frame.inventoryTab:DoClick()
    ply.alive = false
    api.setTime(280)
    payroll()
    ply.alive = true
    assert(state.wallets[owner] == 180)
    -- A failed payroll write must not permanently stop a restored player's
    -- salary. Back off for five seconds, reload without a menu request, then
    -- resume the regular period (do not replay a potentially committed write).
    sql.SetFailWrites(true)
    api.setTime(340)
    payroll()
    assert(state.wallets[owner] == 180 and #api.errors == 1)
    api.errors[1] = nil
    sql.SetFailWrites(false)
    api.setTime(341)
    payroll()
    assert(state.wallets[owner] == 180 and #api.errors == 0)
    api.setTime(345)
    payroll()
    api.setTime(404)
    payroll()
    assert(state.wallets[owner] == 180)
    api.setTime(405)
    payroll()
    assert(state.wallets[owner] == 270, "payroll did not resume after transient failure")
    -- Reopening the standalone F4 command rebinds the persisted role.
    api.commands.weld_f4()
    api.commands.weld_f4()
    assert(#vgui.GetAll() == 0)
    api.commands.weld_f4()
    frame = vgui.GetAll()[1]
    cells = frame.cells
    deliver(request, ply)
    deliver(reply)
    assert(frame.showingJobs and frame.model.model:find("Group03m") and frame.currentJob == 2)
    frame.inventoryTab:DoClick()
    -- Exercise the GLua failure path, including the bundle-wide write guard.
    sql.SetFailWrites(true)
    local control = sql.Query
    sql.Query = function(statement)
        if statement == "ROLLBACK" then return false end
        return control(statement)
    end
    cells[10]:DoRightClick()
    frame.dialog.children[2]:DoClick()
    frame.dialog.children[2]:DoClick()
    deliver(request, ply)
    assert(#api.errors == 1 and api.errors[1]:find("simulated write failure", 1, true)
        and api.errors[1]:find("ROLLBACK error", 1, true), table.concat(api.errors))
    api.errors[1] = nil
    sql.Query = control
    sql.SetFailWrites(false)
    sql.Query("ROLLBACK")
    deliver(sync, ply)
    assert(#api.errors == 1 and api.errors[1]:find("store disabled", 1, true))
    api.errors[1] = nil
    state.schema.weld_inventory = 5
    loadRealm(true)
    assert(#api.errors == 1 and api.errors[1]:find("newer than supported", 1, true), table.concat(api.errors))
    api.errors[1] = nil
    api.event("ShutDown")
    assert(#vgui.GetAll() == 0)
end
