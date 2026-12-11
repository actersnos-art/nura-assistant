import {z} from "zod";
import {detectLanguage} from "@/lib/lang";
import {fallback} from "@/lib/llm/fallback";
import {configuredProvider} from "@/lib/llm/providers";
import {systemPrompt,summaryPrompt} from "@/lib/llm/prompts";
import {runTool} from "@/lib/tools";
import {authorized,limitedJSON,sameOrigin} from "@/lib/server";
import type {StreamEvent,Language} from "@/lib/types";
export const runtime="nodejs";
export const maxDuration=60;
const schema=z.object({handoff:z.boolean().default(false),message:z.string().trim().min(1).max(8000),language:z.enum(["auto","ru","az","en"]).default("auto"),uiLanguage:z.enum(["ru","az","en"]).default("ru"),mode:z.enum(["chat","logic","create","translate"]).default("chat"),facts:z.array(z.string().max(500)).max(100).default([]),history:z.array(z.object({role:z.enum(["user","assistant"]),content:z.string().max(16000)})).max(20).default([])});
export async function POST(request:Request){
 if(!sameOrigin(request))return new Response("Forbidden",{status:403});
 let parsed;
 try{parsed=schema.parse(await limitedJSON(request,150000));}catch{return Response.json({error:"Invalid request"},{status:400});}
 const input=parsed,lang:Language=input.language==="auto"?detectLanguage(input.message,input.uiLanguage):input.language;
 // No server password => paid providers disabled, even if a key was accidentally set.
 const allowed=authorized(request);
 const encoder=new TextEncoder(),started=Date.now();
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),48000);
 request.signal.addEventListener("abort",()=>abort.abort(),{once:true});
 const stream=new ReadableStream({async start(controller){
  let count=0,closed=false,providerName="offline",model="rules + tools";
  const emit=(event:StreamEvent)=>{if(!closed){try{controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));}catch{closed=true;abort.abort();}}};
  try{
   emit({type:"stage",text:input.mode==="logic"?"summary":"answer"});
   const tool=runTool(input.message),local=fallback(input.message,lang,input.mode,input.facts);
   let provider=null;try{provider=allowed?configuredProvider(process.env,input.mode):null;}catch{emit({type:"warning",text:"provider-failed"});}
   if(!tool&&!provider&&input.handoff){emit({type:"done",provider:"offline",model:"rules + tools"});return;}
   if(tool||!provider){
    if(!allowed)emit({type:"warning",text:"offline-auth"});
    if(input.mode==="logic")emit({type:"summary",text:local.summary});
    if(tool){providerName="tool";model=tool.name;}
    for(const part of local.answer.match(/[\s\S]{1,36}/g)||[]){if(abort.signal.aborted)break;count+=part.length;emit({type:"delta",text:part});await new Promise(r=>setTimeout(r,8));}
   }else{
    providerName=provider.name;model=provider.model;
    const messages=[{role:"system" as const,content:systemPrompt(lang,input.mode,input.facts)},...input.history.slice(-12),{role:"user" as const,content:input.message}];
    try{
     if(input.mode==="logic"){
      let summary="";
      for await(const delta of provider.stream([...messages,{role:"user",content:summaryPrompt}],abort.signal)){
       const part=delta.slice(0,2000-summary.length);if(part){summary+=part;count+=part.length;emit({type:"summary",text:part});}if(summary.length>=2000)break;
      }
     }
     emit({type:"stage",text:"answer"});
     for await(const delta of provider.stream(messages,abort.signal)){count+=delta.length;emit({type:"delta",text:delta});if(count>24000)break;}
    }catch{
     if(!request.signal.aborted&&input.handoff){emit({type:"warning",text:"provider-failed"});emit({type:"done",provider:"offline",model:"rules + tools"});return;}
     if(!request.signal.aborted){emit({type:"warning",text:"provider-failed"});emit({type:"delta",text:"\n\n---\n\n"+local.answer});providerName="offline (provider error)";model="rules + tools";}
    }
   }
   emit({type:"done",provider:providerName,model,latencyMs:Date.now()-started,tokens:Math.ceil(count/4),estimated:true});
  }catch{emit({type:"warning",text:"provider-failed"});}
  finally{clearTimeout(timeout);if(!closed){closed=true;controller.close();}}
 },cancel(){abort.abort();clearTimeout(timeout);}});
 return new Response(stream,{headers:{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-cache, no-transform","X-Accel-Buffering":"no"}});
}
