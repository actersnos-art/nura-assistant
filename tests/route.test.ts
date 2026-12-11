import {afterEach,describe,expect,it,vi} from "vitest";
import {POST} from "@/app/api/chat/route";
import {sameOrigin} from "@/lib/server";
import {configuredProvider} from "@/lib/llm/providers";
function request(body:unknown,token=""){return new Request("http://localhost/api/chat",{method:"POST",headers:{"Content-Type":"application/json","x-access-token":token},body:JSON.stringify(body)});}
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe("chat API",()=>{
 it("supports original Host behind the Next.js local proxy",()=>{const r=new Request("http://localhost:3100/api/chat",{headers:{host:"127.0.0.1:3100",origin:"http://127.0.0.1:3100"}});expect(sameOrigin(r)).toBe(true);});

 it("rejects malformed inputs",async()=>expect((await POST(request({message:""}))).status).toBe(400));
 it("rejects cross-site requests",async()=>{const r=new Request("http://localhost/api/chat",{method:"POST",headers:{origin:"https://evil.example"},body:'{}'});expect((await POST(r)).status).toBe(403);});
 it("uses tools without a key and emits done",async()=>{const r=await POST(request({message:"0.1+0.2",mode:"logic"}));const body=await r.text();expect(r.headers.get("content-type")).toContain("event-stream");expect(body).toContain('"type":"summary"');expect(body).toContain('"text":"0.3"');expect(body).toContain('"provider":"tool"');});
 it("does not use paid keys without server password",async()=>{vi.stubEnv("OPENAI_API_KEY","fixture");vi.stubEnv("APP_ACCESS_TOKEN","");const fetch=vi.fn();vi.stubGlobal("fetch",fetch);const r=await POST(request({message:"hello"}));await r.text();expect(fetch).not.toHaveBeenCalled();});
 it("streams mock LLM with key and password, no private thoughts",async()=>{
  vi.stubEnv("OPENAI_API_KEY","fixture");vi.stubEnv("APP_ACCESS_TOKEN","test-password");vi.stubEnv("LLM_PROVIDER","openai");
  const mock=vi.fn().mockImplementation(async()=>new Response('data: {"choices":[{"delta":{"content":"Fixture answer","reasoning_content":"PRIVATE"}}]}\n\ndata: [DONE]\n\n',{headers:{"Content-Type":"text/event-stream"}}));vi.stubGlobal("fetch",mock);
  const body=await (await POST(request({message:"Help plan a study day",mode:"logic"},"test-password"))).text();
  expect(mock).toHaveBeenCalledTimes(1);expect(body).not.toContain('"type":"summary"');expect(body).toContain("Fixture answer");expect(body).not.toContain("PRIVATE");expect(body).toContain('"provider":"openai"');
 });
 it("falls back when provider fails",async()=>{
  vi.stubEnv("OPENAI_API_KEY","fixture");vi.stubEnv("APP_ACCESS_TOKEN","test-password");vi.stubEnv("LLM_PROVIDER","openai");vi.stubGlobal("fetch",vi.fn().mockRejectedValue(Error("unavailable")));
  const body=await (await POST(request({message:"hello"},"test-password"))).text();expect(body).toContain("provider-failed");expect(body).toContain("Hello!");
 });
 it("handles Gemini's SSE text and ignores thought parts",async()=>{
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response('data: {"candidates":[{"content":{"parts":[{"text":"private","thought":true},{"text":"public"}]}}]}\n\n')));
  const p=configuredProvider({GEMINI_API_KEY:"fixture"})!;let text="";for await(const s of p.stream([{role:"user",content:"hi"}],new AbortController().signal))text+=s;expect(text).toBe("public");
 });
});
