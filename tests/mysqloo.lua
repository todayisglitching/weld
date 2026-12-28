-- Compiled addon, deterministic native driver events. No MySQL credentials or network.
local base = arg[1] .. "/lua/"
SERVER, CLIENT = true, false
local commands, hooks, timers, errors = {}, {}, {}, {}
local now, reads = 0, 0
local console, messages = print, {}
function print(message) messages[#messages + 1] = message end
function ErrorNoHalt(message) errors[#errors + 1] = message end
function SysTime() return now end
function IsValid(ply) return ply ~= nil end
function include(name) return assert(loadfile(base .. name))() end
function AddCSLuaFile(name) assert(loadfile(base .. name)) end
hook = {
    Add = function(name, _, fn) hooks[name] = fn end,
    Remove = function(name) hooks[name] = nil end,
}
concommand = {
    Add = function(name, fn) commands[name] = fn end,
    Remove = function(name) commands[name] = nil end,
}
timer = {
    Create = function(id, seconds, count, fn)
        assert(count == 1)
        timers[id] = { at = now + seconds, fn = fn }
    end,
    Remove = function(id) timers[id] = nil end,
}
local function advance(seconds)
    now = now + seconds
    local ready = {}
    for id, event in pairs(timers) do
        if event.at <= now then ready[id] = event end
    end
    for id, event in pairs(ready) do
        if timers[id] == event then
            timers[id] = nil
            event.fn()
        end
    end
end
local config = {host="localhost", user="probe", password="do-not-print", database="test"}
file = {Read = function(path, source)
    assert(path == "weld/mysql.json" and source == "DATA")
    reads = reads + 1
    return "{}"
end}
util = {JSONToTable = function() return config end}
local mysql, null
function capture(class, value) mysql, null = class, value end
local function new(options)
    local obj = setmetatable({}, mysql.prototype)
    obj:____constructor(options or config)
    return obj
end
local connections, started = {}, {}
local function connect(host, user, password, database, port)
    assert(host == config.host and user == config.user and password == config.password)
    assert(database == config.database and port == 3306)
    local db = {}
    connections[#connections + 1] = db
    function db:setAutoReconnect(flag) self.reconnect = flag end
    function db:setMultiStatements(flag) self.multi = flag end
    function db:connect() assert(self.multi == false and self.reconnect == false) end
    function db:setCharacterSet(name) return name == "utf8mb4" end
    function db:disconnect(wait) assert(wait == false and not self.closed) self.closed = true end
    local function operation()
        local op = {}
        function op:start() started[#started + 1] = self end
        return op
    end
    function db:prepare(sql)
        local q = operation()
        q.sql = sql
        function q:setNumber(i, v) assert(type(v) == "number") self[i] = v end
        function q:setString(i, v) assert(type(v) == "string") self[i] = v end
        function q:setBoolean(i, v) assert(type(v) == "boolean") self[i] = v end
        function q:setNull(i) self[i] = null end
        function q:affectedRows() return 2 end
        return q
    end
    function db:createTransaction()
        local tx = operation()
        function tx:addQuery(q) self[#self + 1] = q end
        return tx
    end
    return db
end
include("autorun/weld_mysql-probe.lua")
assert(mysql and null and #errors == 0, table.concat(errors))
local probe = commands.weld_mysql_probe
probe({})
assert(reads == 0)
probe()
assert(messages[1] == "[MySQL] module")
mysqloo = {VERSION="9", connect=connect}
probe()
probe()
assert(reads == 2 and #connections == 1)
connections[1]:onConnected()
assert(started[1].sql == "SELECT ? AS marker" and started[1][1] == "weld")
started[1]:onSuccess({{marker="weld"}})
assert(messages[2] == "[MySQL] OK" and connections[1].closed)
local results = {}
local function done(result) results[#results + 1] = result end
local function last() return results[#results] end
new({}):query("test", {}, done)
assert(last().code == "config")
local client = new()
client:transaction({}, done)
assert(last().code == "invalid")
client:query("test", {0/0}, done)
assert(last().code == "invalid")
local first = client:query("SELECT ?,?,?,?,?", {"a'b", 7, false, null, "last"}, done)
local params = {"76561198000000001"}
local second = client:transaction({{sql="first",params=params},{sql="second",params={3}}}, done)
params[1] = "changed"
local old = connections[2]
old:onConnectionFailed("do-not-print")
advance(1)
old:onConnected()
assert(#started == 1 and #connections == 3)
local db = connections[3]
db:onConnected()
local query = started[2]
assert(query[1] == "a'b" and query[2] == 7 and query[3] == false and query[4] == null and query[5] == "last")
query:onSuccess({{n=8}})
assert(last().id == first and last().rows[1].n == 8 and last().affected == 2)
local tx = started[3]
assert(#tx == 2 and tx[1][1] == "76561198000000001" and tx[2][1] == 3)
tx:onSuccess()
query:onError("late")
assert(last().id == second and last().ok and #results == 5)
client:transaction({{sql="test",params={}}}, done)
started[4]:onError("do-not-print")
assert(last().code == "query")
client:query("bad", {}, function() error("do-not-print") end)
client:query("next", {}, done)
started[5]:onAborted()
assert(#errors == 1 and not errors[1]:find("do-not-print"))
started[6]:onAborted()
assert(last().code == "aborted")
local count = #results
for i=1,65 do client:query("write", {}, done) end
assert(#started == 7 and #results == count + 1 and last().code == "full")
advance(16)
assert(db.closed and results[count+2].code == "unknown" and last().code == "closed")
started[7]:onSuccess({})
assert(#results == count+65 and #started == 7)
local failed = new()
failed:query("test", {}, done)
connections[4]:onConnectionFailed("unavailable")
advance(1)
connections[5]:onConnectionFailed("unavailable")
assert(last().code == "connect")
local slow = new()
slow:query("test", {}, done)
advance(16)
assert(last().code == "expired" and connections[6].closed)
local once = new()
once:transactionOnce(string.rep("x", 129), {{sql="charge",params={}}}, done)
assert(last().code == "invalid")
local key = "shop:order:42"
once:transactionOnce(key, {{sql="charge",params={20}}}, done)
connections[7]:onConnected()
local guarded = started[#started]
assert(guarded[1].sql == "INSERT INTO weld_mysqloo_receipts (operation_id) VALUES (?)")
assert(guarded[1][1] == key and guarded[2].sql == "charge")
guarded:onError("duplicate key")
assert(last().code == "query")
once:receipt(key, done)
local check = started[#started]
assert(check.sql:find("SELECT 1", 1, true) and check[1] == key)
check:onSuccess({{found=1}})
assert(last().rows[1].found == 1)
once:close()
local a, b = new(), new()
a:query("test", {}, done)
b:query("test", {}, done)
connections[8]:onConnected()
hooks.ShutDown()
assert(connections[8].closed and connections[9].closed and not next(timers))
assert(#errors == 1)
console("MYSQL_LUA_OK")
