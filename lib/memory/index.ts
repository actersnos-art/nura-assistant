import {z} from "zod";
import type {Store} from "@/lib/types";
const message=z.object({id:z.string().max(100),role:z.enum(["user","assistant"]),content:z.string().max(50000),summary:z.string().max(12000).optional(),meta:z.string().max(300).optional()});
export const storeSchema=z.object({version:z.literal(2),conversations:z.array(z.object({id:z.string().max(100),title:z.string().max(150),updated:z.number(),contextSummary:z.string().max(2400).optional(),summaryThrough:z.string().max(100).optional(),messages:z.array(message).max(500)})).max(100),facts:z.array(z.string().max(500)).max(100),training:z.array(z.string().max(4000)).max(400)});
export const emptyStore=():Store=>({version:2,conversations:[],facts:[],training:[]});
export interface MemoryAdapter {load():Promise<Store|null>;save(data:Store):Promise<void>;}
export class LocalMemory implements MemoryAdapter {
 async load(){const raw=localStorage.getItem("nura-memory-v2");return raw?storeSchema.parse(JSON.parse(raw)):null;}
 async save(data:Store){const raw=JSON.stringify(data);if(raw.length>4_000_000)throw Error("quota");localStorage.setItem("nura-memory-v2",raw);}
}
export class CloudMemory implements MemoryAdapter {
 constructor(private token:string){}
 private async request(method:string,data?:Store){const r=await fetch("/api/memory",{method,headers:{"Content-Type":"application/json","x-access-token":this.token},body:data?JSON.stringify(data):undefined});if(!r.ok)throw Error("Cloud backup unavailable");return r.json();}
 async load(){const data=await this.request("GET");return data===null?null:storeSchema.parse(data);}
 async save(data:Store){await this.request("PUT",data);}
}
