local base = arg[1] .. "/lua/"
local event = "loadCustomDarkRPItems"
local callback, register
function capture(fn) register = fn end
function include(name) return assert(loadfile(base .. name))() end
function AddCSLuaFile(name) assert(loadfile(base .. name)) end
function Color(r,g,b) return {r=r,g=g,b=b} end
hook = {
    Add = function(name, id, fn)
        if name == "ShutDown" then return end
        assert(name == event and type(id) == "string" and not callback)
        callback = fn
    end,
    Remove = function(name) if name == event then callback = nil end end,
}
local function load() include("autorun/weld_darkrp-jobs.lua") end
for _, server in ipairs({true,false}) do
    SERVER, CLIENT, WELD_ABI_2, DarkRP, callback = server, not server, nil, nil, nil
    load()
    assert(callback() == nil)
    local calls, jobs = 0, {}
    DarkRP = {
        createJob = function(name, def)
            assert(name == "Курьер" and def.team == nil)
            assert(def.command == "weldcourier" or def.command == "abc")
            assert(def.admin == 0 and def.vote == (def.command == "abc") and def.hasLicense == false)
            assert(def.color.g == 161 and def.salary == 60 and def.max == 4)
            assert(def.category == "Other" and #def.weapons == 0)
            calls = calls + 1
            def.team = calls
            jobs[def.command] = def
            return calls
        end,
        getJobByCommand = function(cmd) return jobs[cmd], 123 end,
    }
    assert(callback() == nil and calls == 1)
    assert(callback() == nil and calls == 1)
    load()
    assert(callback() == nil and calls == 1)
    local sample = jobs.weldcourier
    local function job(cmd, salary)
        local result = {}
        for k,v in pairs(sample) do result[k] = v end
        result.team = nil
        result.name, result.command, result.salary = "Курьер", cmd, salary or 60
        return result
    end
    local blank = job("newjob")
    blank.name = "   "
    assert(not pcall(register, {blank}))
    for _, batch in ipairs({{job("bad cmd")}, {job("abc",-1)}, {job("abc"),job("abc")},
                             {job("voteabc"),job("abc")}}) do
        if batch[1].command == "voteabc" then batch[2].vote = true end
        assert(not pcall(register, batch))
    end
    local voted = job("abc")
    voted.vote = true
    register({voted})
    voted.command = "changed"
    assert(not pcall(register, {job("voteabc")}))
    jobs.voteabc = {team=88}
    jobs.weldcourier = {team=77}
    assert(callback() == nil and calls == 1 and jobs.weldcourier.team == 77)
    jobs = {}
    assert(callback() == nil and calls == 3 and jobs.abc.vote)
    assert(callback() == nil and calls == 3)
end
print("DARKRP_LUA_OK")
