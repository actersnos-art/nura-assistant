import {afterEach,describe,expect,it,vi} from "vitest";
import {providerChain,configuredProvider,parseSSE,providerKeys} from "@/lib/llm/providers";
import {extractFacts,mergeFacts,compactFacts} from "@/lib/memory/facts";
import {conversationContext,boundedHistory} from "@/lib/llm/context";
import {systemPrompt} from "@/lib/llm/prompts";
import {fallback} from "@/lib/llm/fallback";
import {storeSchema,emptyStore} from "@/lib/memory";
import {POST} from "@/app/api/chat/route";
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.useRealTimers();});
const signal=()=>new AbortController().signal;
const frame=(content:string)=>`data: ${JSON.stringify({choices:[{delta:{content}}]})}\n\n`;
const sse=(text:string)=>new Response(text,{headers:{"Content-Type":"text/event-stream"}});
async function chat(extra:Record<string,unknown>={},token="fixture-access",controller?:AbortController){
 return POST(new Request("http://localhost/api/chat",{method:"POST",signal:controller?.signal,headers:{"Content-Type":"application/json","x-access-token":token},body:JSON.stringify({message:"Explain closures",handoff:true,...extra})}));
}
function env(){
 vi.stubEnv("APP_ACCESS_TOKEN","fixture-access");vi.stubEnv("LLM_PROVIDER","auto");
 for(const key of ["GROQ_API_KEY","OPENROUTER_API_KEY","GEMINI_API_KEY","OPENAI_API_KEY","OLLAMA_BASE_URL","OLLAMA_URL","LLM_MODEL"])vi.stubEnv(key,"");
}
describe("provider routing and failover",()=>{
 it("parses trimmed, deduplicated comma-separated keys without blanks or control characters",()=>{
  expect(providerKeys(" test-1, ,test-2,test-1, test-3 ")).toEqual(["test-1","test-2","test-3"]);
  expect(providerKeys()).toEqual([]);expect(providerKeys(" , ")).toEqual([]);expect(providerKeys("bad key,test-1")).toEqual(["test-1"]);
 });
 it("rotates keys on 401/403/429 then changes provider without exposing keys",async()=>{
  env();vi.stubEnv("GROQ_API_KEY","test-1,test-2");vi.stubEnv("OPENROUTER_API_KEY","test-3,test-4");
  const fetch=vi.fn().mockResolvedValueOnce(new Response("",{status:401})).mockResolvedValueOnce(new Response("",{status:429})).mockResolvedValueOnce(new Response("",{status:403})).mockResolvedValueOnce(sse(frame("rotated")));
  vi.stubGlobal("fetch",fetch);const body=await(await chat()).text();
  expect(fetch.mock.calls.map(c=>c[1].headers.Authorization)).toEqual(["Bearer test-1","Bearer test-2","Bearer test-3","Bearer test-4"]);
  expect(body).toContain("rotated");expect(body).toContain('"provider":"openrouter"');expect(body).not.toContain("test-");
 });
 it.each(["GEMINI_API_KEY","OPENAI_API_KEY"])("shares key rotation parser: %s",key=>{
  expect(providerChain({[key]:"test-1, test-2"})).toHaveLength(2);
 });

 it("orders configured keys and skips missing keys",()=>{
  const keys={GROQ_API_KEY:"fixture",OPENROUTER_API_KEY:"fixture",GEMINI_API_KEY:"fixture",OPENAI_API_KEY:"fixture"};
  expect(providerChain(keys).map(p=>p.name)).toEqual(["groq","openrouter","gemini","openai"]);
  expect(providerChain({...keys,LLM_PROVIDER:"gemini"}).map(p=>p.name)).toEqual(["gemini","groq","openrouter","openai"]);
  expect(providerChain({...keys,LLM_PROVIDER:"offline"})).toEqual([]);
  expect(providerChain({LLM_PROVIDER:"groq",GEMINI_API_KEY:"fixture"}).map(p=>p.name)).toEqual(["gemini"]);
 });
 it("uses free OpenRouter model routes with overrides and fallback router",async()=>{
  const fetch=vi.fn().mockResolvedValue(sse(frame("ok")));vi.stubGlobal("fetch",fetch);
  const provider=configuredProvider({OPENROUTER_API_KEY:"fixture"},"create")!;
  expect(provider.model).toContain(":free");
  for await(const delta of provider.stream([{role:"user",content:"hi"}],signal()))void delta;
  expect(JSON.parse(fetch.mock.calls[0][1].body).models).toEqual([provider.model,"openrouter/free"]);
  expect(configuredProvider({OPENROUTER_API_KEY:"fixture",OPENROUTER_LOGIC_MODEL:"custom:free"},"logic")?.model).toBe("custom:free");
 });
 it("falls from Groq 429 to OpenRouter and sends bounded memory context",async()=>{
  env();vi.stubEnv("GROQ_API_KEY","fixture");vi.stubEnv("OPENROUTER_API_KEY","fixture");
  const fetch=vi.fn().mockResolvedValueOnce(new Response("",{status:429})).mockResolvedValueOnce(sse(frame("second answer")));vi.stubGlobal("fetch",fetch);
  const body=await(await chat({contextSummary:"earlier goal",facts:["I study TypeScript"]})).text();
  expect(body).toContain("second answer");expect(body).toContain('"provider":"openrouter"');
  const messages=JSON.parse(fetch.mock.calls[1][1].body).messages;
  expect(messages[0].content).toContain("I study TypeScript");expect(messages[1].content).toContain("earlier goal");
 });
 it("resets a broken partial answer before using Gemini",async()=>{
  env();vi.stubEnv("GROQ_API_KEY","fixture");vi.stubEnv("GEMINI_API_KEY","fixture");
  const fetch=vi.fn().mockResolvedValueOnce(sse(frame("partial")+'data: {"error":{"message":"fixture"}}\n\n')).mockResolvedValueOnce(sse('data: {"candidates":[{"content":{"parts":[{"text":"complete"}]}}]}\n\n'));vi.stubGlobal("fetch",fetch);
  const body=await(await chat()).text();expect(body).toContain('"type":"reset"');expect(body.indexOf('"type":"reset"')).toBeLessThan(body.indexOf("complete"));expect(body).toContain('"provider":"gemini"');
 });
 it("hands an empty stream to the next provider, then the client",async()=>{
  env();vi.stubEnv("GROQ_API_KEY","fixture");vi.stubEnv("OPENAI_API_KEY","fixture");
  const fetch=vi.fn().mockImplementation(()=>Promise.resolve(sse("data: [DONE]\n\n")));vi.stubGlobal("fetch",fetch);
  const body=await(await chat()).text();expect(fetch).toHaveBeenCalledTimes(2);expect(body).toContain('"provider":"offline"');expect(body).not.toContain('"type":"delta"');
 });
 it("skips a timed-out provider",async()=>{
  vi.useFakeTimers();env();vi.stubEnv("GROQ_API_KEY","fixture");vi.stubEnv("OPENAI_API_KEY","fixture");
  const fetch=vi.fn().mockImplementationOnce((_url,init)=>new Promise((_resolve,reject)=>init.signal.addEventListener("abort",()=>reject(Error("timeout"))))).mockResolvedValueOnce(sse(frame("recovered")));vi.stubGlobal("fetch",fetch);
  const response=await chat(),text=response.text();await vi.advanceTimersByTimeAsync(10001);
  expect(await text).toContain("recovered");expect(fetch).toHaveBeenCalledTimes(2);
 });
 it("does not start providers for a pre-aborted request",async()=>{
  env();vi.stubEnv("GROQ_API_KEY","fixture");const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
  const controller=new AbortController();controller.abort();await(await chat({},"fixture-access",controller)).text();expect(fetch).not.toHaveBeenCalled();
 });
 it("does not fail over after Stop",async()=>{
  env();vi.stubEnv("GROQ_API_KEY","fixture");vi.stubEnv("OPENAI_API_KEY","fixture");
  const fetch=vi.fn().mockImplementation((_url,init)=>new Promise((_resolve,reject)=>init.signal.addEventListener("abort",()=>reject(Error("stop")))));vi.stubGlobal("fetch",fetch);
  const controller=new AbortController(),response=await chat({},"fixture-access",controller);controller.abort();await response.text();expect(fetch).toHaveBeenCalledOnce();
 });
 it("never uses server keys without the access password",async()=>{
  env();vi.stubEnv("GROQ_API_KEY","fixture");const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
  expect(await(await chat({},"incorrect")).text()).toContain('"provider":"offline"');expect(fetch).not.toHaveBeenCalled();
 });
 it("rejects oversized summary and cross-origin input",async()=>{
  expect((await chat({contextSummary:"x".repeat(2401)})).status).toBe(400);
  expect((await POST(new Request("http://localhost/api/chat",{method:"POST",headers:{origin:"https://evil.example"}}))).status).toBe(403);
 });
 it("parses reset events alongside deltas",async()=>{
  const out=[];for await(const data of parseSSE(new Response('data: {"type":"reset"}\n\n').body!))out.push(JSON.parse(data));expect(out).toEqual([{type:"reset"}]);
 });
});
describe("honest memory and compact context",()=>{
 it.each(["Я изучаю TypeScript.","I study Python.","mən öyrənirəm Python.","Mən Bakıda yaşayıram.","Mən Python öyrənirəm."])("extracts self-facts: %s",input=>expect(extractFacts(input)).toHaveLength(1));
 it("does not infer, store questions, quoted claims or credentials",()=>{
  for(const input of ["Do I study Python?","She likes Python",'He said "I live in Baku"',"Запомни: API key fixture","remember: password fixture","Remember: sk-fictional-secret","Запомни: email a@b.com","Запомни: token eyJfixture.abc"])expect(extractFacts(input)).toEqual([]);
 });
 it("replaces corrected names and locations, deduplicates and caps",()=>{
  expect(mergeFacts(["Меня зовут Аня","Я живу в Москве"],["Меня зовут Лейла","Я живу в Баку","Я живу в Баку"])).toEqual(["Меня зовут Лейла","Я живу в Баку"]);
  expect(mergeFacts([],Array.from({length:130},(_,i)=>"fact "+i))).toHaveLength(100);
  expect(compactFacts(Array.from({length:100},(_,i)=>"fact "+i+"x".repeat(300))).join("").length).toBeLessThanOrEqual(2400);
 });
 it("summarizes old messages incrementally without duplicating them",()=>{
  const history=Array.from({length:20},(_,i)=>({id:String(i),role:i%2?"assistant" as const:"user" as const,content:"message "+i}));
  const first=conversationContext(history),again=conversationContext(history,first.summary,first.summaryThrough);
  expect(first.summary).toContain("message 0");expect(first.summary).not.toContain("message 19");expect(again).toEqual(first);
  const longer=conversationContext([...history,{id:"20",role:"user",content:"new"}],first.summary,first.summaryThrough);
  expect(longer.summary).toContain("message 12");expect(longer.summary).toHaveLength(first.summary.length+"\nuser: message 12".length);
  expect(boundedHistory(history,100).map(m=>m.content).join("").length).toBeLessThanOrEqual(100);
 });
 it("bounds multilingual summaries and preserves import compatibility",()=>{
  const messages=Array.from({length:500},(_,i)=>({id:String(i),role:"user" as const,content:"əя".repeat(1000)}));
  const compact=conversationContext(messages);expect(compact.summary.length).toBeLessThanOrEqual(2400);
  expect(storeSchema.parse(emptyStore()).conversations).toEqual([]);
  expect(storeSchema.parse({...emptyStore(),conversations:[{id:"id",title:"title",updated:1,messages:[],contextSummary:compact.summary,summaryThrough:compact.summaryThrough}]}).conversations[0].contextSummary).toBe(compact.summary);
 });
 it.each(["ru","az","en"] as const)("has localized few-shot examples and useful honest guides: %s",lang=>{
  for(const mode of ["chat","logic","create","translate"] as const)expect(systemPrompt(lang,mode,[])).toContain("Nura:");
  const guide=fallback("debug code",lang,"create",[]).answer;
  expect(guide).toContain(lang==="ru"?"ограниченный":lang==="az"?"məhdud":"limited");expect(guide).not.toContain("def greet");expect(guide).toContain("1.");
 });
});
