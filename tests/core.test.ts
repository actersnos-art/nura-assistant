import {describe,it,expect} from "vitest";
import {detectLanguage} from "@/lib/lang";
import {calculate,runTool} from "@/lib/tools";
import {Predictor} from "@/lib/predict";
import {fallback,extractFact} from "@/lib/llm/fallback";
import {storeSchema,emptyStore} from "@/lib/memory";
import {configuredProvider,parseSSE} from "@/lib/llm/providers";
describe("language",()=>{
 it.each([["Привет!","ru"],["Salam necəsən","az"],["salam","az"],["Hello world","en"],["Mənim adım Leyla","az"],["thank you","en"]])("%s => %s",(s,l)=>expect(detectLanguage(s)).toBe(l));
 it("uses explicit fallback for numbers",()=>expect(detectLanguage("123","ru")).toBe("ru"));
});
describe("safe decimal math",()=>{
 it.each([["0.1+0.2","0.3"],["25*(4+2)","150"],["-2*-3","6"],["Вычисли: (1250 * 0.18) + 350","575"],["5%2","1"],["1,5+2","3.5"],["2/4","0.5"]])("%s",(s,r)=>expect(calculate(s)).toBe(r));
 it.each(["1/0","2**10000","process.exit()","1;alert(1)","1 2","()","(".repeat(40)+"1"+")".repeat(40)])("rejects %s",s=>expect(calculate(s)).toBeNull());
 it("converts units",()=>{expect(runTool("10 km to m")?.result).toBe("10000 m");expect(runTool("32 f to c")?.result).toBe("0 °C");expect(runTool("10 kg to m")).toBeNull();expect(runTool("-300 c to k")).toBeNull();});
 it("formats JSON",()=>expect(runTool('json: {"x":1}')?.result).toBe('{\n  "x": 1\n}'));
 it("returns UTC",()=>expect(runTool("time",new Date("2026-01-01Z"))?.result).toContain("2026-01-01T00:00:00.000Z"));
});
describe("predictor",()=>{
 it("completes prefixes and letters",()=>{const p=new Predictor("ru");expect(p.suggest("при").words).toContain("привет");expect(p.suggest("при").letter).toBe("в");});
 it("predicts next words and trains history",()=>{const p=new Predictor("en",Array(10).fill("hello captain nemo"));expect(p.suggest("hello ").words[0]).toBe("captain");expect(p.suggest("hello captain ").words[0]).toBe("nemo");});
 it("supports Azerbaijani",()=>expect(new Predictor("az").suggest("kö").words).toContain("kömək"));
 it("handles empty and punctuation",()=>{expect(new Predictor("en").suggest("").words.length).toBeGreaterThan(0);expect(new Predictor("en").suggest("😀").letter).toBe("");});
});
describe("offline",()=>{
 it.each(["ru","az","en"] as const)("honest fallback %s",l=>expect(fallback("???",l,"chat",[]).answer).toContain(l==="ru"?"без нейросети":l==="az"?"neyroşəbəkəsiz":"without a neural"));
 it("tools work in every mode",()=>expect(fallback("0.1+0.2","ru","logic",[]).answer).toBe("0.3"));
 it("recalls facts",()=>expect(fallback("что ты помнишь","ru","chat",["Я Лейла"]).answer).toContain("Я Лейла"));
 it("translates a seed phrase",()=>expect(fallback("az: доброе утро","ru","translate",[]).answer).toContain("sabahınız xeyir"));
 it("extracts explicit facts only",()=>{expect(extractFact("Запомни: я учу Python")).toBe("я учу Python");expect(extractFact("my name is Leyla")).toBe("my name is Leyla");expect(extractFact("hello")).toBeNull();});
});
describe("memory and providers",()=>{
 it("validates import",()=>{expect(storeSchema.parse(emptyStore()).version).toBe(2);expect(()=>storeSchema.parse({version:1})).toThrow();});
 it("defaults offline and selects providers",()=>{expect(configuredProvider({})).toBeNull();expect(configuredProvider({GROQ_API_KEY:"test"})?.name).toBe("groq");expect(configuredProvider({GEMINI_API_KEY:"test"})?.name).toBe("gemini");expect(configuredProvider({OLLAMA_URL:"http://localhost:11434"})?.name).toBe("ollama");});
 it("parses split SSE frames",async()=>{const encoder=new TextEncoder();const body=new ReadableStream<Uint8Array>({start(c){c.enqueue(encoder.encode('data: {"te'));c.enqueue(encoder.encode('xt":"hi"}\n\ndata: [DONE]\n\n'));c.close();}});const out=[];for await(const s of parseSSE(body))out.push(s);expect(out).toEqual(['{"text":"hi"}',"[DONE]"]);});
});
