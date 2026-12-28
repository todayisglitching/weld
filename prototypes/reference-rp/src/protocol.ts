import { Network } from "@weld/network"

export const capacity = 100
export const prices = [0, 25, 100, 75]
export const Action = { Sync:0, Create:1, Role:2, Buy:3, Move:4, Lock:5, Unlock:6 } as const
export const Code = { Ok:0, Auth:1, Character:2, Stale:3, Invalid:4, Denied:5, Funds:6, Storage:7 } as const
export interface Profile { exists:boolean, name:string, role:number, wallet:number, revision:number, slots:number[] }
export interface Request { action:number, revision:number, name:string, role:number, item:number, from:number, to:number }
export interface Reply { code:number, profile:Profile }
export function emptyProfile():Profile { return {exists:false,name:"",role:0,wallet:0,revision:0,slots:Array.from({length:capacity},()=>0)} }
const shape = {exists:Network.bool(),name:Network.string(32),role:Network.uint(2),wallet:Network.uint(16),revision:Network.uint(32),slots:Network.array(Network.uint(8),capacity)}
export const Actions = Network.rpc("action",{
    action:Network.uint(3),revision:Network.uint(32),name:Network.string(32),role:Network.uint(2),item:Network.uint(8),from:Network.uint(7),to:Network.uint(7),
},{code:Network.uint(3),profile:Network.record(shape)},{version:1,timeout:4,maxPending:2,perSecond:6})
export const Update = Network.message("profile",{profile:Network.record(shape)},{direction:"toClient",version:1})
export const Open = Network.message("open",{show:Network.bool()},{direction:"toClient",version:1})
