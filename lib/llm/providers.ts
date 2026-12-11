import type {Mode} from "@/lib/types";
export interface LLMMessage {role:"system"|"user"|"assistant";content:string;}
export interface Provider {name:string;model:string;stream(messages:LLMMessage[],signal:AbortSignal):AsyncGenerator<string>;}
// Values stay server-side, are never included in events/logs, and are not persisted.
export function providerKeys(value?:string):string[]{
 return [...new Set((value||"").split(",").map(k=>k.trim()).filter(k=>k&&!/[\s,]/.test(k)))];
}
export function providerChain(env:Record<string,string|undefined>=process.env,mode:Mode="chat"):Provider[] {
 const requested=env.LLM_PROVIDER||"auto";
 if(requested==="offline")return [];
 const keys:Record<string,string|undefined>={groq:env.GROQ_API_KEY,openrouter:env.OPENROUTER_API_KEY,gemini:env.GEMINI_API_KEY,openai:env.OPENAI_API_KEY,ollama:env.OLLAMA_BASE_URL||env.OLLAMA_URL};
 if(requested!=="auto"&&!(requested in keys))throw Error("Unknown LLM_PROVIDER");
 // An explicit provider goes first; missing keys are skipped. offline is the opt-out.
 const order=[...new Set([...(requested!=="auto"?[requested]:[]),"groq","openrouter","gemini","openai","ollama"])];
 const names:Record<string,string>={groq:"GROQ_API_KEY",openrouter:"OPENROUTER_API_KEY",gemini:"GEMINI_API_KEY",openai:"OPENAI_API_KEY"};
 return order.flatMap(kind=>kind==="ollama"?(keys.ollama?[configuredProvider({...env,LLM_PROVIDER:kind},mode)!]:[]):providerKeys(keys[kind]).map(key=>configuredProvider({...env,LLM_PROVIDER:kind,[names[kind]]:key},mode)!));
}
export function configuredProvider(env:Record<string,string|undefined>=process.env,mode:Mode="chat"):Provider|null {
 const kind=env.LLM_PROVIDER&&env.LLM_PROVIDER!=="auto"?env.LLM_PROVIDER:env.GROQ_API_KEY?"groq":env.OPENROUTER_API_KEY?"openrouter":env.GEMINI_API_KEY?"gemini":env.OPENAI_API_KEY?"openai":(env.OLLAMA_BASE_URL||env.OLLAMA_URL)?"ollama":"offline";
 if(kind==="offline")return null;
 const model=env.LLM_MODEL || ({openai:"gpt-4o-mini",groq:mode==="logic"?(env.GROQ_REASONING_MODEL||"llama-3.3-70b-versatile"):(env.GROQ_CHAT_MODEL||"llama-3.1-8b-instant"),openrouter:env[`OPENROUTER_${mode.toUpperCase()}_MODEL`]||({chat:"google/gemma-3-27b-it:free",logic:"qwen/qwen3-4b:free",create:"qwen/qwen3-coder:free",translate:"google/gemma-3-27b-it:free"}[mode]),gemini:"gemini-2.5-flash",ollama:"qwen2.5:7b"}[kind]);
 if(!model)throw Error("Unknown LLM_PROVIDER");
 return {name:kind,model,async *stream(messages,signal){
  let url:string,body:unknown,headers:Record<string,string>={"Content-Type":"application/json"};
  if(kind==="gemini"){
   const key=providerKeys(env.GEMINI_API_KEY)[0];if(!key)throw Error("Missing key");
   url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
   headers["x-goog-api-key"]=key;
   body={system_instruction:{parts:[{text:messages.filter(m=>m.role==="system").map(m=>m.content).join("\n")}]},contents:messages.filter(m=>m.role!=="system").map(m=>({role:m.role==="assistant"?"model":"user",parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:3000}};
  }else{
   const key=providerKeys(kind==="groq"?env.GROQ_API_KEY:kind==="openrouter"?env.OPENROUTER_API_KEY:env.OPENAI_API_KEY)[0];
   if(kind!=="ollama"&&!key)throw Error("Missing key");
   const base=kind==="groq"?"https://api.groq.com/openai/v1":kind==="openrouter"?"https://openrouter.ai/api/v1":kind==="ollama"?`${(env.OLLAMA_BASE_URL||env.OLLAMA_URL||"http://127.0.0.1:11434").replace(/\/$/,"")}/v1`:(env.OPENAI_BASE_URL||"https://api.openai.com/v1");
   url=base.replace(/\/$/,"")+"/chat/completions";
   headers={...headers,Authorization:`Bearer ${key||"ollama"}`};
   body={model,messages,stream:true,max_tokens:3000,...(kind==="openrouter"&&!env.LLM_MODEL?{models:[model,"openrouter/free"],route:"fallback"}:{})};
  }
  const response=await fetch(url,{method:"POST",headers,body:JSON.stringify(body),signal});
  if(!response.ok||!response.body)throw Error(`Provider HTTP ${response.status}`);
  for await(const data of parseSSE(response.body)){
   if(signal.aborted)throw signal.reason;
   if(data==="[DONE]")break;
   const chunk=JSON.parse(data);
   if(chunk.error)throw Error("Provider stream error");
   const delta=kind==="gemini"?chunk.candidates?.[0]?.content?.parts?.filter((p:{thought?:boolean})=>!p.thought).map((p:{text?:string})=>p.text||"").join(""):chunk.choices?.[0]?.delta?.content;
   // Deliberately ignore reasoning_content and private thought fields.
   if(typeof delta==="string"&&delta)yield delta;
  }
 }};
}
export async function* parseSSE(body:ReadableStream<Uint8Array>):AsyncGenerator<string> {
 const reader=body.getReader(),decoder=new TextDecoder();let buffer="";
 try{while(true){const {done,value}=await reader.read();buffer+=done?decoder.decode():decoder.decode(value,{stream:true});buffer=buffer.replace(/\r\n/g,"\n");let at:number;
  while((at=buffer.indexOf("\n\n"))>=0){const event=buffer.slice(0,at);buffer=buffer.slice(at+2);const data=event.split("\n").filter(l=>l.startsWith("data:")).map(l=>l.slice(5).trimStart()).join("\n");if(data)yield data;}
  if(done)break;
 }}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
