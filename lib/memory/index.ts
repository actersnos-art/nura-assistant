import {learningSchema} from "@/lib/learning";
import {z} from "zod";
import type {Store} from "@/lib/types";
const message=z.object({id:z.string().max(100),role:z.enum(["user","assistant"]),content:z.string().max(50000),summary:z.string().max(12000).optional(),meta:z.string().max(300).optional(),feedback:z.enum(["up","down"]).optional()});
export const storeSchema=z.object({version:z.literal(2),conversations:z.array(z.object({id:z.string().max(100),title:z.string().max(150),updated:z.number(),contextSummary:z.string().max(2400).optional(),summaryThrough:z.string().max(100).optional(),messages:z.array(message).max(500)})).max(100),facts:z.array(z.string().max(500)).max(100),learning:learningSchema.optional(),training:z.array(z.string().max(4000)).max(400)});
export const emptyStore=():Store=>({version:2,conversations:[],facts:[],training:[]});
export interface MemoryAdapter {load():Promise<Store|null>;save(data:Store):Promise<void>;}
// IndexedDB first, with migration from the v2 localStorage snapshot.
export class LocalMemory implements MemoryAdapter {
 private pending:Promise<void>=Promise.resolve();
 private async db(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open("nura-memory",1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("state"))r.result.createObjectStore("state");};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 async load(){
  // A synchronous journal covers reload/close while an IndexedDB transaction is pending.
  let raw:string|null=null;try{raw=localStorage.getItem("nura-memory-v2");}catch{}
  if(raw)return storeSchema.parse(JSON.parse(raw));
  try{const db=await this.db();try{const value=await new Promise<unknown>((resolve,reject)=>{const r=db.transaction("state").objectStore("state").get("v2");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return value?storeSchema.parse(value):null;}finally{db.close();}}catch{return null;}
 }
 async save(data:Store){
  const valid=storeSchema.parse(data),raw=JSON.stringify(valid);if(raw.length>4_000_000)throw Error("quota");
  let journaled=false;try{localStorage.setItem("nura-memory-v2",raw);journaled=true;}catch{}
  const write=async()=>{
   try{
    const db=await this.db();
    try{await new Promise<void>((resolve,reject)=>{const t=db.transaction("state","readwrite");t.objectStore("state").put(valid,"v2");t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error);});}finally{db.close();}
    try{if(localStorage.getItem("nura-memory-v2")===raw)localStorage.removeItem("nura-memory-v2");}catch{}
   }catch(error){if(!journaled)throw error;}
  };
  // Preserve update order even if multiple streaming updates open the DB concurrently.
  this.pending=this.pending.catch(()=>{}).then(write);return this.pending;
 }
}
export class CloudMemory implements MemoryAdapter {
 constructor(private token:string){}
 private async request(method:string,data?:Store){const r=await fetch("/api/memory",{method,headers:{"Content-Type":"application/json","x-access-token":this.token},body:data?JSON.stringify(data):undefined});if(!r.ok)throw Error("Cloud backup unavailable");return r.json();}
 async load(){const data=await this.request("GET");return data===null?null:storeSchema.parse(data);}
 async save(data:Store){await this.request("PUT",data);}
}
