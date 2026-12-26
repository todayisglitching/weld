-- Each include owns its module cache, instances and disposal stack.
local abi = _G.WELD_ABI_2
if not abi then
    abi = {}
    _G.WELD_ABI_2 = abi
end
-- Older bundles may have created the shared registry with only a subset of the
-- fields. Fill in every missing field while preserving existing values.
abi.services = abi.services or {}
abi.stop = abi.stop or {}
abi.commands = abi.commands or {}
abi.pending = abi.pending or {}
if abi.sequence == nil then abi.sequence = 0 end
if abi.scheduled == nil then abi.scheduled = false end
if abi.shuttingDown == nil then abi.shuttingDown = false end
if abi.stop[__weldId] then abi.stop[__weldId]() end
local stack, alive = {}, true
local pendingEntry
local function __weldCleanup(dispose)
    stack[#stack + 1] = dispose
end
local function report(err)
    ErrorNoHalt("[Weld/" .. __weldId .. "] " .. tostring(err) .. "\n")
end
local function stop()
    if not alive then return end
    alive = false
    if pendingEntry then
        if abi.pending[__weldId] == pendingEntry then abi.pending[__weldId] = nil end
        pendingEntry = nil
    end
    if abi.stop[__weldId] == stop then abi.stop[__weldId] = nil end
    for i = #stack, 1, -1 do
        local ok, err = pcall(stack[i])
        if not ok then report(err) end
    end
    stack = {}
end
abi.stop[__weldId] = stop
local function listen(event, key, callback)
    local id = "weld/" .. __weldId .. "/" .. key
    hook.Add(event, id, callback)
    __weldCleanup(function() hook.Remove(event, id) end)
end
listen("ShutDown", "stop", function()
    abi.shuttingDown = true
    stop()
end)
local function command(name, callback)
    name = name:lower()
    if abi.commands[name] then error("Duplicate command: " .. name) end
    if concommand.GetTable and concommand.GetTable()[name] then error("Command taken: " .. name) end
    concommand.Add(name, callback)
    abi.commands[name] = true
    __weldCleanup(function() abi.commands[name] = nil; concommand.Remove(name) end)
end
-- @weld:section di begin
local function publish(key, version, instance)
    if abi.services[key] then error("Duplicate provider: " .. key) end
    local entry = {version = version, instance = instance, consumers = {}}
    abi.services[key] = entry
    __weldCleanup(function()
        if abi.services[key] ~= entry then return end
        abi.services[key] = nil
        if abi.shuttingDown then return end
        local consumers = {}
        for id, count in pairs(entry.consumers or {}) do
            if count > 0 then consumers[#consumers + 1] = id end
        end
        if #consumers > 0 then
            table.sort(consumers)
            report("Service \"" .. key .. "\" was removed while still used by: " .. table.concat(consumers, ", ") .. "; reload those addons")
        end
    end)
end
local function trackConsumer(service)
    if not service.consumers then service.consumers = {} end
    service.consumers[__weldId] = (service.consumers[__weldId] or 0) + 1
    __weldCleanup(function()
        local consumers = service.consumers
        if not consumers then return end
        local count = (consumers[__weldId] or 0) - 1
        if count > 0 then
            consumers[__weldId] = count
        else
            consumers[__weldId] = nil
        end
    end)
end
local function inject(key, range, optional)
    local service = abi.services[key]
    if service then
        local a,b,c = unpack(service.version)
        for _,accept in ipairs(range) do
            if accept(a,b,c) then
                trackConsumer(service)
                return service.instance
            end
        end
    end
    if not optional then error("Missing or incompatible plugin: " .. key) end
    return nil
end
-- @weld:section di end
-- A deferred addon is started only when every required external service is
-- present with a compatible version. Optional injections are not startup gates;
-- they are recorded separately so an optional consumer can wait for an expected
-- pending provider's startup attempt and still resolve to nil when it is absent
-- or incompatible.
-- @weld:section scheduler begin
local function satisfies(service, requirement)
    if not service then return false end
    local a,b,c = unpack(service.version)
    for _,accept in ipairs(requirement.predicate) do
        if accept(a,b,c) then return true end
    end
    return false
end
local function unmet(entry)
    local missing = {}
    for _,requirement in ipairs(entry.requirements) do
        if not satisfies(abi.services[requirement.token], requirement) then
            local label = requirement.token
            if requirement.range then label = label .. " (" .. requirement.range .. ")" end
            missing[#missing + 1] = label
        end
    end
    return missing
end
local function pendingList()
    local list = {}
    for _,entry in pairs(abi.pending) do list[#list + 1] = entry end
    table.sort(list, function(a, b) return a.sequence < b.sequence end)
    return list
end
local function isProvider(entry)
    return entry.provides and #entry.provides > 0
end
local function provides(entry, token)
    for _,provided in ipairs(entry.provides or {}) do
        if provided == token then return true end
    end
    return false
end
-- True when another pending provider declares the token. That provider may
-- still fail or publish an incompatible version; waiting only defers the nil
-- decision until its startup attempt has happened.
local function expectedProvider(token, self)
    for _,entry in pairs(abi.pending) do
        if entry ~= self and isProvider(entry) and provides(entry, token) then return true end
    end
    return false
end
-- Optional dependencies never gate startup on absence or on an already
-- published incompatible service. They wait only while an expected provider is
-- pending and nothing has been published for the token yet.
local function optionalBlocked(entry)
    for _,requirement in ipairs(entry.optionals or {}) do
        if not abi.services[requirement.token] and expectedProvider(requirement.token, entry) then
            return true
        end
    end
    return false
end
-- A required dependency that is not satisfied and cannot be supplied by any
-- pending provider will never become ready. Failing it early preserves the
-- required diagnostic and lets optional consumers stop waiting for it.
local function doomed(entry)
    for _,requirement in ipairs(entry.requirements) do
        if not satisfies(abi.services[requirement.token], requirement) then
            -- A published service blocks a later duplicate provider, so an
            -- incompatible version cannot be replaced in this pass.
            if abi.services[requirement.token] then return true end
            if not expectedProvider(requirement.token, entry) then return true end
        end
    end
    return false
end
local function start(entry)
    abi.pending[entry.id] = nil
    entry.start()
end
-- Each pass starts ready providers first, then ready consumers. Optional waits
-- only order provider-to-provider startup; they are abandoned when they would
-- stall every start. Doomed required entries fail first so optional waiters can
-- resolve to nil. Required cycles keep their existing failure diagnostics.
local function runScheduler()
    while true do
        local progress = false
        while true do
            local started = false
            for _,entry in ipairs(pendingList()) do
                if abi.pending[entry.id] == entry and isProvider(entry) and #unmet(entry) == 0 and not optionalBlocked(entry) then
                    start(entry)
                    started = true
                    progress = true
                end
            end
            if not started then break end
        end
        for _,entry in ipairs(pendingList()) do
            if abi.pending[entry.id] == entry and not isProvider(entry) and #unmet(entry) == 0 and not optionalBlocked(entry) then
                start(entry)
                progress = true
            end
        end
        if not progress then
            local failed = false
            for _,entry in ipairs(pendingList()) do
                if abi.pending[entry.id] == entry and #unmet(entry) > 0 and doomed(entry) then
                    local missing = unmet(entry)
                    abi.pending[entry.id] = nil
                    entry.fail("Missing or incompatible plugin: " .. table.concat(missing, ", "))
                    failed = true
                end
            end
            if not failed then
                local blocked
                -- Prefer providers: starting one can satisfy required work.
                for _,entry in ipairs(pendingList()) do
                    if abi.pending[entry.id] == entry and isProvider(entry) and #unmet(entry) == 0 and optionalBlocked(entry) then
                        blocked = entry
                        break
                    end
                end
                if not blocked then
                    for _,entry in ipairs(pendingList()) do
                        if abi.pending[entry.id] == entry and not isProvider(entry) and #unmet(entry) == 0 and optionalBlocked(entry) then
                            blocked = entry
                            break
                        end
                    end
                end
                if not blocked then break end
                start(blocked)
            end
        end
    end
    local list = pendingList()
    for _,entry in ipairs(list) do
        if abi.pending[entry.id] == entry then
            local missing = unmet(entry)
            abi.pending[entry.id] = nil
            if #missing == 0 then
                entry.fail("Startup did not complete")
            else
                entry.fail("Missing or incompatible plugin: " .. table.concat(missing, ", "))
            end
        end
    end
end
-- @weld:section scheduler end
local function schedule()
    if abi.scheduled then return end
    abi.scheduled = true
    timer.Simple(0, function()
        abi.scheduled = false
        -- Tree-shaken bundles without external injections omit runScheduler;
        -- they also always pass deferred=false and empty metadata, so the
        -- deferred branch in launch() is unreachable there.
        if runScheduler then runScheduler() end
    end)
end
local function launch(factory, deferred, requirements, provides, optionals)
    local function run()
        if not alive then return end
        local ok, err = xpcall(factory, debug.traceback)
        if not ok then stop(); report(err) end
    end
    requirements = requirements or {}
    optionals = optionals or {}
    if not deferred and #requirements == 0 and #optionals == 0 then
        run()
        return
    end
    abi.sequence = abi.sequence + 1
    local entry = {
        id = __weldId,
        sequence = abi.sequence,
        requirements = requirements,
        provides = provides or {},
        optionals = optionals,
        start = function() run() end,
        fail = function(message) report(message); stop() end,
    }
    pendingEntry = entry
    abi.pending[__weldId] = entry
    -- All addons with an external injection (required or optional) wait for
    -- every autorun file, so optional providers from other addons can appear.
    schedule()
end
-- @weld:section construct begin
local function construct(class, ...)
    local instance = setmetatable({}, class.prototype)
    instance:____constructor(...)
    return instance
end
-- @weld:section construct end
