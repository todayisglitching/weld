-- Two independent Lua realms running the emitted addon, with packet routing,
-- one-shot timers and reload of the real Weld bootstrap.
local root = assert(arg[1]) .. "/dist/rpc-probe/lua/"
local function world(isServer)
    local w = {commands={}, receivers={}, timers={}, output={}, now=0}
    local env = setmetatable({SERVER=isServer, CLIENT=not isServer}, {__index=_G})
    env._G = env
    env.SysTime = function() return w.now end
    env.IsValid = function(p) return p ~= nil end
    env.print = function(s) w.output[#w.output+1]=s end
    env.ErrorNoHalt = function(s) error(s) end
    env.hook = {Add=function() end,Remove=function() end}
    env.concommand={Add=function(id,fn) assert(not w.commands[id],id);w.commands[id]=fn end,
        Remove=function(id) w.commands[id]=nil end,GetTable=function() return w.commands end}
    env.timer={Simple=function(_,fn) fn() end,Create=function(id,seconds,reps,fn)
        assert(reps==1 and not w.timers[id]);w.timers[id]={due=w.now+seconds,fn=fn}
    end,Remove=function(id) w.timers[id]=nil end}
    env.util={AddNetworkString=function() assert(isServer) end}
    local fields, incoming, channel
    env.net={Start=function(name) fields={};channel=name;return true end,
        WriteUInt=function(value,bits) fields[#fields+1]={value,bits} end,
        ReadUInt=function(bits) local item=table.remove(incoming,1);assert(item and item[2]==bits);return item[1] end,
        SendToServer=function() assert(not isServer);w.packet={channel=channel,fields=fields} end,
        Send=function(ply) assert(isServer);w.packet={channel=channel,fields=fields,target=ply} end,
        Receive=function(name,fn) w.receivers[name]=fn end}
    env.AddCSLuaFile=function(path) assert(loadfile(root .. path)) end
    env.include=function(path) return setfenv(assert(loadfile(root .. path)),env)() end
    function w.load() env.include("autorun/weld_rpc-probe.lua") end
    function w.deliver(packet, sender)
        incoming={};local bits=0
        for i,item in ipairs(packet.fields) do incoming[i]=item;bits=bits+item[2] end
        assert(w.receivers[packet.channel])(bits,sender)
    end
    function w.advance(seconds)
        w.now=w.now+seconds
        local expired={}
        for id,entry in pairs(w.timers) do if entry.due<=w.now then expired[#expired+1]=id end end
        for _,id in ipairs(expired) do local entry=w.timers[id];if entry then w.timers[id]=nil;entry.fn() end end
    end
    return w
end
local c,s=world(false),world(true)
local ply={IsPlayer=function() return true end}
c.load();s.load()
local function call() c.commands.rpc_call();return c.packet end
local function reply(packet) s.deliver(packet,ply);assert(s.packet.target==ply);return s.packet end
local p1,p2=call(),call()
c.commands.rpc_call();assert(c.output[#c.output]=="RPC busy")
local r1,r2=reply(p1),reply(p2)
s.deliver(p1,ply);assert(#s.output==2)
c.deliver(r2);c.deliver(r1);c.deliver(r1)
assert(c.output[2]=="RPC 4" and c.output[3]=="RPC 2" and #c.output==3)
assert(next(c.timers)==nil)
local timed=call();local late=reply(timed);c.advance(1);c.deliver(late)
assert(c.output[#c.output]=="RPC timeout")
local cancelled=call();c.commands.rpc_cancel();c.deliver(reply(cancelled))
assert(c.output[#c.output]=="RPC cancelled")
local old=call();local oldReply=reply(old);c.load();assert(c.output[#c.output]=="RPC cancelled")
local fresh=call();assert(fresh.fields[2][1]~=old.fields[2][1]);local n=#c.output
c.deliver(oldReply);assert(#c.output==n)
c.deliver(reply(fresh));assert(c.output[#c.output]=="RPC 2")
assert(next(c.timers)==nil)
local session = 10
function ply:UserID() return session end
local function start()
    c.commands.rpc_later()
    s.deliver(c.packet,ply)
end
local function finish(expected)
    s.commands.rpc_finish()
    assert(s.output[#s.output]==expected)
    assert(next(s.timers)==nil)
end
start()
finish("sent")
c.deliver(s.packet)
assert(c.output[#c.output]=="DELAYED 42")
finish("ignored")
start()
session=11
finish("ignored")
c.advance(2)
start()
s.advance(2)
finish("ignored")
c.advance(2)
start()
local oldFinish=s.commands.rpc_finish
s.load()
oldFinish()
assert(s.output[#s.output]=="ignored" and next(s.timers)==nil)
s.commands.rpc_update(ply)
c.deliver(s.packet)
assert(c.output[#c.output]=="resync")
s.commands.rpc_publish(ply)
c.deliver(s.packet)
assert(c.output[#c.output]=="balance 5")
s.commands.rpc_update(ply)
c.deliver(s.packet)
c.deliver(s.packet)
assert(c.output[#c.output]=="balance 9")
print("RPC_LUA_OK")
