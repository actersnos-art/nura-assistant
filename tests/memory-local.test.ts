import {afterEach,describe,expect,it,vi} from "vitest";
import {emptyStore,LocalMemory} from "@/lib/memory";
afterEach(()=>vi.unstubAllGlobals());
function storage(){
 const data=new Map<string,string>();
 const local={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>data.delete(k)};
 vi.stubGlobal("localStorage",local);return local;
}
describe("local memory recovery",()=>{
 it("journals synchronously before asynchronous IndexedDB work, with localStorage fallback",async()=>{
  const local=storage();vi.stubGlobal("indexedDB",{open:()=>{throw Error("disabled");}});
  const memory=new LocalMemory(),value={...emptyStore(),facts:["Я читаю книги"]};
  const pending=memory.save(value);
  expect(JSON.parse(local.getItem("nura-memory-v2")!).facts).toEqual(value.facts);
  await pending;expect(await new LocalMemory().load()).toEqual(value);
 });
 it("loads a pending journal first after reload and serializes fallback updates",async()=>{
  const local=storage();const open=vi.fn(()=>{throw Error("disabled");});vi.stubGlobal("indexedDB",{open});
  const memory=new LocalMemory(),a={...emptyStore(),training:["first"]},b={...emptyStore(),training:["latest"]};
  await Promise.all([memory.save(a),memory.save(b)]);
  expect(await memory.load()).toEqual(b);
  expect(JSON.parse(local.getItem("nura-memory-v2")!).training).toEqual(["latest"]);
 });
 it("reports total storage failure and rejects invalid snapshots",async()=>{
  vi.stubGlobal("localStorage",{getItem:()=>null,setItem:()=>{throw Error("quota");}});
  vi.stubGlobal("indexedDB",{open:()=>{throw Error("blocked");}});
  await expect(new LocalMemory().save(emptyStore())).rejects.toThrow("blocked");
  const local=storage();local.setItem("nura-memory-v2",'{"version":1}');
  await expect(new LocalMemory().load()).rejects.toThrow();
 });
});
