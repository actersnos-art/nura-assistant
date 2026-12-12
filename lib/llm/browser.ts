import type {WebWorkerMLCEngine} from "@mlc-ai/web-llm";
import type {LLMMessage} from "./providers";
export const BROWSER_MODEL="Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
export const BROWSER_MODELS=[BROWSER_MODEL,"Qwen2.5-3B-Instruct-q4f16_1-MLC"] as const;
let selectedModel:string=BROWSER_MODEL;
export function selectBrowserModel(id:string){if(!BROWSER_MODELS.includes(id as typeof BROWSER_MODELS[number]))throw Error("Unknown browser model");if(id!==selectedModel){worker?.terminate();worker=null;engine=null;selectedModel=id;}}
export interface ModelProgress {progress:number;text:string;}
let engine:WebWorkerMLCEngine|null=null,worker:Worker|null=null;
export async function loadBrowserModel(progress:(p:ModelProgress)=>void,signal:AbortSignal){
 if(signal.aborted)throw new DOMException("Stopped","AbortError");
 if(engine)return engine;
 progress({progress:0,text:"WebGPU…"});
 if(!navigator.gpu)throw Error("WebGPU unavailable");
 let rejectProbe:(e:DOMException)=>void=()=>{};
 const probeCancelled=new Promise<never>((_,reject)=>{rejectProbe=reject;});
 const abortProbe=()=>rejectProbe(new DOMException("Stopped","AbortError"));
 signal.addEventListener("abort",abortProbe,{once:true});
 try{if(!await Promise.race([navigator.gpu.requestAdapter(),probeCancelled]))throw Error("WebGPU unavailable");}
 finally{signal.removeEventListener("abort",abortProbe);}
 if(signal.aborted)throw new DOMException("Stopped","AbortError");
 const {CreateWebWorkerMLCEngine}=await import("@mlc-ai/web-llm");
 if(signal.aborted)throw new DOMException("Stopped","AbortError");
 worker=new Worker(new URL("./browser-worker.ts",import.meta.url),{type:"module"});
 let rejectAbort:(e:DOMException)=>void=()=>{};
 const cancelled=new Promise<never>((_,reject)=>{rejectAbort=reject;});
 const stop=()=>{worker?.terminate();worker=null;engine=null;rejectAbort(new DOMException("Stopped","AbortError"));};
 signal.addEventListener("abort",stop,{once:true});
 try{
  engine=await Promise.race([CreateWebWorkerMLCEngine(worker,selectedModel,{
   initProgressCallback:p=>progress({progress:Math.max(0,Math.min(1,p.progress)),text:p.text}),
  },{context_window_size:4096}),cancelled]);
  progress({progress:1,text:selectedModel});return engine;
 }catch(error){worker?.terminate();worker=null;engine=null;throw error;}
 finally{signal.removeEventListener("abort",stop);}
}
export async function* browserReply(messages:LLMMessage[],progress:(p:ModelProgress)=>void,signal:AbortSignal){
 const model=await loadBrowserModel(progress,signal);
 const stop=()=>model.interruptGenerate();
 signal.addEventListener("abort",stop,{once:true});
 try{
  if(signal.aborted)throw new DOMException("Stopped","AbortError");
  const stream=await model.chat.completions.create({messages,stream:true,max_tokens:768,temperature:0.6});
  for await(const chunk of stream){
   if(signal.aborted)throw new DOMException("Stopped","AbortError");
   const text=chunk.choices[0]?.delta.content;if(text)yield text;
  }
  if(signal.aborted)throw new DOMException("Stopped","AbortError");
 }finally{signal.removeEventListener("abort",stop);}
}
export async function browserCached(){const {hasModelInCache}=await import("@mlc-ai/web-llm");return hasModelInCache(selectedModel);}
export async function clearBrowserModel(){
 worker?.terminate();worker=null;engine=null;
 const {deleteModelAllInfoInCache}=await import("@mlc-ai/web-llm");
 await deleteModelAllInfoInCache(selectedModel);
}
