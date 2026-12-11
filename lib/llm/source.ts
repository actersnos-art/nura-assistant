import type {StreamEvent} from "@/lib/types";
export type Source="auto"|"server"|"browser";
// Inspect the server outcome before falling through. The caller clears partial output on source change.
export async function chooseSource(source:Source,signal:AbortSignal,server:()=>Promise<StreamEvent[]>,browser:()=>Promise<void>,rules:()=>void){
 if(source!=="browser"){
  try{
   const events=await server();
   if(events.some(e=>e.type==="done"&&(e.provider==="tool"||(!e.provider?.startsWith("offline")&&e.provider))))return events;
  }catch(error){if(signal.aborted)throw error;}
 }
 if(signal.aborted)throw new DOMException("Stopped","AbortError");
 if(source!=="server"){
  try{await browser();return [];}catch(error){if(signal.aborted)throw error;}
 }
 rules();return [];
}
