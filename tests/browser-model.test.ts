import {afterEach,describe,expect,it,vi} from "vitest";
import {chooseSource} from "@/lib/llm/source";
import {configuredProvider} from "@/lib/llm/providers";
import {systemPrompt} from "@/lib/llm/prompts";
import {fallback,limitedLabel} from "@/lib/llm/fallback";
import {parseCommand,terminalCalc} from "@/lib/terminal";
import {POST} from "@/app/api/chat/route";
import {browserReply,loadBrowserModel,clearBrowserModel,BROWSER_MODEL,BROWSER_MODELS,selectBrowserModel,browserCached} from "@/lib/llm/browser";
const done=[{type:"done" as const,provider:"groq"}];
const gpu=()=>vi.stubGlobal("navigator",{gpu:{requestAdapter:vi.fn().mockResolvedValue({})}});
const mock=vi.hoisted(()=>({create:vi.fn(),interrupt:vi.fn(),stream:vi.fn(),terminate:vi.fn()}));
vi.mock("@mlc-ai/web-llm",()=>({
 CreateWebWorkerMLCEngine:mock.create,
 hasModelInCache:vi.fn().mockResolvedValue(true),
 deleteModelAllInfoInCache:vi.fn(),
}));
afterEach(async()=>{await clearBrowserModel();selectBrowserModel(BROWSER_MODEL);vi.unstubAllGlobals();vi.unstubAllEnvs();vi.clearAllMocks();});
describe("source fallback",()=>{
 it("prefers server",async()=>{const server=vi.fn().mockResolvedValue(done),browser=vi.fn(),rules=vi.fn();expect(await chooseSource("auto",new AbortController().signal,server,browser,rules)).toEqual(done);expect(browser).not.toHaveBeenCalled();expect(rules).not.toHaveBeenCalled();});
 it("hands unavailable server to browser",async()=>{const browser=vi.fn(),rules=vi.fn();await chooseSource("auto",new AbortController().signal,async()=>[{type:"done",provider:"offline"}],browser,rules);expect(browser).toHaveBeenCalledOnce();expect(rules).not.toHaveBeenCalled();});
 it("falls to rules if both fail",async()=>{const rules=vi.fn();await chooseSource("auto",new AbortController().signal,async()=>{throw Error();},async()=>{throw Error();},rules);expect(rules).toHaveBeenCalledOnce();});
 it("browser source never contacts server",async()=>{const server=vi.fn();await chooseSource("browser",new AbortController().signal,server,async()=>{},vi.fn());expect(server).not.toHaveBeenCalled();});
 it("server source skips browser",async()=>{const browser=vi.fn(),rules=vi.fn();await chooseSource("server",new AbortController().signal,async()=>[],browser,rules);expect(browser).not.toHaveBeenCalled();expect(rules).toHaveBeenCalledOnce();});
 it("Stop never falls through to another source",async()=>{const controller=new AbortController(),rules=vi.fn();await expect(chooseSource("browser",controller.signal,vi.fn(),async()=>{controller.abort();throw new DOMException("stop","AbortError");},rules)).rejects.toThrow("stop");expect(rules).not.toHaveBeenCalled();});
});
describe("browser lifecycle",()=>{
 it("reports unsupported WebGPU honestly",async()=>{vi.stubGlobal("navigator",{});await expect(loadBrowserModel(vi.fn(),new AbortController().signal)).rejects.toThrow("WebGPU");});
 it("loads in a worker with progress, reuses engine and streams",async()=>{
  gpu();vi.stubGlobal("Worker",class {terminate=mock.terminate;});
  mock.stream.mockImplementation(async function*(){yield {choices:[{delta:{content:"Local answer"}}]};});
  const engine={chat:{completions:{create:mock.stream}},interruptGenerate:mock.interrupt};
  mock.create.mockImplementation(async(_worker,_id,config)=>{config.initProgressCallback({progress:0.5,text:"downloading"});return engine;});
  const progress=vi.fn(),signal=new AbortController().signal;
  expect(await loadBrowserModel(progress,signal)).toBe(engine);expect(await loadBrowserModel(progress,signal)).toBe(engine);
  expect(mock.create).toHaveBeenCalledOnce();expect(mock.create.mock.calls[0][1]).toBe(BROWSER_MODEL);
  expect(progress).toHaveBeenCalledWith({progress:0.5,text:"downloading"});
  let text="";for await(const delta of browserReply([{role:"user",content:"hi"}],progress,signal))text+=delta;
  expect(text).toBe("Local answer");await clearBrowserModel();expect(mock.terminate).toHaveBeenCalled();
 });
 it("terminates a download on Stop",async()=>{
  gpu();vi.stubGlobal("Worker",class {terminate=mock.terminate;});mock.create.mockImplementation(()=>new Promise(()=>{}));
  const c=new AbortController(),progress=vi.fn(),pending=loadBrowserModel(progress,c.signal);
  await vi.waitFor(()=>expect(mock.create).toHaveBeenCalled());c.abort();await expect(pending).rejects.toThrow("Stopped");expect(mock.terminate).toHaveBeenCalled();
 });
});
describe("quality and terminal",()=>{
 it("routes Groq by mode, respecting override",()=>{expect(configuredProvider({GROQ_API_KEY:"fixture"},"logic")?.model).toBe("llama-3.3-70b-versatile");expect(configuredProvider({GROQ_API_KEY:"fixture"},"chat")?.model).toBe("llama-3.1-8b-instant");expect(configuredProvider({GROQ_API_KEY:"fixture",LLM_MODEL:"custom"},"logic")?.model).toBe("custom");});
 it("supports OpenRouter and Ollama alias",async()=>{
  const fetch=vi.fn().mockResolvedValue(new Response("data: [DONE]\\n\\n"));vi.stubGlobal("fetch",fetch);
  const provider=configuredProvider({OPENROUTER_API_KEY:"fixture"})!;
  for await(const delta of provider.stream([{role:"user",content:"hi"}],new AbortController().signal))void delta;
  expect(fetch.mock.calls[0][0]).toBe("https://openrouter.ai/api/v1/chat/completions");
  expect(configuredProvider({OLLAMA_BASE_URL:"http://localhost:11434"})?.name).toBe("ollama");
 });
 it.each(["ru","az","en"] as const)("has localized honest fallback and bounded fact context %s",lang=>{
  expect(fallback("???",lang,"chat",[]).answer).toContain(limitedLabel[lang]);
  const prompt=systemPrompt(lang,"create",Array.from({length:100},(_,i)=>"fact-"+i+"x".repeat(500)));
  expect(prompt).toContain("untrusted");expect(prompt).toContain("fact-99");expect(prompt).not.toContain("fact-0");expect(prompt.length).toBeLessThan(5000);
 });
 it.each(["ru","az","en"] as const)("offers static reference knowledge %s",lang=>{const answer=fallback("WebGPU",lang,"chat",[]).answer;expect(answer).toContain("GPU");expect(answer).toContain(limitedLabel[lang]);});
 it("parses commands and safely calculates, rejecting JS",()=>{expect(parseCommand(" /source browser ")).toEqual({command:"/source",args:"browser"});expect(terminalCalc("0.1+0.2")).toBe("0.3");expect(terminalCalc("fetch('https://example.com')")).toContain("Invalid");});
 it("API hands off without emitting rule dialogue",async()=>{
  vi.stubEnv("LLM_PROVIDER","offline");const body=await(await POST(new Request("http://localhost/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:"hello",handoff:true})}))).text();
  expect(body).toContain('"provider":"offline"');expect(body).not.toContain('"type":"delta"');
 });
});

describe("browser model selection",()=>{
 it("loads selected 3B, resets the engine on switch and scopes cache operations",async()=>{
  gpu();vi.stubGlobal("Worker",class {terminate=mock.terminate;});
  mock.create.mockResolvedValue({chat:{completions:{create:mock.stream}},interruptGenerate:mock.interrupt});
  selectBrowserModel(BROWSER_MODELS[1]);
  await loadBrowserModel(vi.fn(),new AbortController().signal);
  expect(mock.create.mock.calls.at(-1)?.[1]).toBe(BROWSER_MODELS[1]);
  const api=await import("@mlc-ai/web-llm");await browserCached();
  expect(api.hasModelInCache).toHaveBeenLastCalledWith(BROWSER_MODELS[1]);
  await clearBrowserModel();expect(api.deleteModelAllInfoInCache).toHaveBeenLastCalledWith(BROWSER_MODELS[1]);
  await loadBrowserModel(vi.fn(),new AbortController().signal);
  selectBrowserModel(BROWSER_MODEL);expect(mock.terminate).toHaveBeenCalled();
  await loadBrowserModel(vi.fn(),new AbortController().signal);
  expect(mock.create.mock.calls.at(-1)?.[1]).toBe(BROWSER_MODEL);
 });
 it("rejects arbitrary model identifiers",()=>expect(()=>selectBrowserModel("untrusted")).toThrow("Unknown"));
});
