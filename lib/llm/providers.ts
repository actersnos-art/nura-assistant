import type {Mode} from "@/lib/types";
export interface LLMMessage {role:"system"|"user"|"assistant";content:string;}
export interface Provider {name:string;model:string;stream(messages:LLMMessage[],signal:AbortSignal):AsyncGenerator<string>;}
export function configuredProvider(env:Record<string,string|undefined>=process.env,mode:Mode="chat"):Provider|null {
 const kind=env.LLM_PROVIDER&&env.LLM_PROVIDER!=="auto"?env.LLM_PROVIDER:env.GROQ_API_KEY?"groq":env.OPENROUTER_API_KEY?"openrouter":env.OPENAI_API_KEY?"openai":env.GEMINI_API_KEY?"gemini":(env.OLLAMA_BASE_URL||env.OLLAMA_URL)?"ollama":"offline";
 if(kind==="offline")return null;
 const model=env.LLM_MODEL || ({openai:"gpt-4o-mini",groq:mode==="logic"?(env.GROQ_REASONING_MODEL||"llama-3.3-70b-versatile"):(env.GROQ_CHAT_MODEL||"llama-3.1-8b-instant"),openrouter:"qwen/qwen-2.5-7b-instruct",gemini:"gemini-2.5-flash",ollama:"qwen2.5:7b"}[kind]);
 if(!model)throw Error("Unknown LLM_PROVIDER");
 return {name:kind,model,async *stream(messages,signal){
  let url:string,body:unknown,headers:Record<string,string>={"Content-Type":"application/json"};
  if(kind==="gemini"){
   if(!env.GEMINI_API_KEY)throw Error("Missing key");
   url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
   headers["x-goog-api-key"]=env.GEMINI_API_KEY;
   body={system_instruction:{parts:[{text:messages.filter(m=>m.role==="system").map(m=>m.content).join("\n")}]},contents:messages.filter(m=>m.role!=="system").map(m=>({role:m.role==="assistant"?"model":"user",parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:3000}};
  }else{
   const key=kind==="groq"?env.GROQ_API_KEY:kind==="openrouter"?env.OPENROUTER_API_KEY:env.OPENAI_API_KEY;
   if(kind!=="ollama"&&!key)throw Error("Missing key");
   const base=kind==="groq"?"https://api.groq.com/openai/v1":kind==="openrouter"?"https://openrouter.ai/api/v1":kind==="ollama"?`${(env.OLLAMA_BASE_URL||env.OLLAMA_URL||"http://127.0.0.1:11434").replace(/\/$/,"")}/v1`:(env.OPENAI_BASE_URL||"https://api.openai.com/v1");
   url=base.replace(/\/$/,"")+"/chat/completions";
   headers={...headers,Authorization:`Bearer ${key||"ollama"}`};
   body={model,messages,stream:true,max_tokens:3000};
  }
  const response=await fetch(url,{method:"POST",headers,body:JSON.stringify(body),signal});
  if(!response.ok||!response.body)throw Error(`Provider HTTP ${response.status}`);
  for await(const data of parseSSE(response.body)){
   if(data==="[DONE]")break;
   const chunk=JSON.parse(data);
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
