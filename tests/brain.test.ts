import {describe,expect,it} from "vitest";
import {brainCommand,brainCorpus,trainBrain} from "@/lib/brain";
import {emptyLearning,withKnowledge} from "@/lib/learning";
describe("local Markov brain",()=>{
 it("learns phrase transitions and character trigrams from multilingual user text",()=>{
  for(const corpus of ["нура любит читать книги нура любит учиться","nura likes reading books nura likes learning","nura kitab oxumağı sevir nura öyrənməyi sevir"]){
   const brain=trainBrain(corpus);expect(brain.tokenCount).toBeGreaterThan(3);
   expect(brain.phrase("nura",()=>0).length).toBeGreaterThan(3);
   expect(brain.word("",()=>0).length).toBeGreaterThan(0);
   expect(brain.phrase("",()=>0).split(" ").length).toBeLessThanOrEqual(37);
  }
 });
 it("is safe with empty data, unknown seeds and Unicode prefixes",()=>{
  expect(trainBrain("").phrase()).toBe("");expect(trainBrain("").word()).toBe("");
  expect(trainBrain("привет мир привет").word("при",()=>0)).toBe("привет");
  expect(trainBrain("hello world").word("zz",()=>0)).toBe("zz");
  expect(brainCommand("/generate",emptyLearning(),[])).toContain("Недостаточно данных");
  expect(brainCommand("/word",emptyLearning(),["hello world"])).toContain("не нейросеть");
  expect(brainCommand("question",emptyLearning(),[])).toBeNull();
 });
 it("uses enabled user knowledge, approved examples and chat text only",()=>{
  const learning=withKnowledge(emptyLearning(),{id:"one",title:"one",body:"User taught text",enabled:true,kind:"note"});
  const corpus=brainCorpus({...learning,examples:[{question:"q",answer:"approved answer"}],entries:[...learning.entries,{id:"off",title:"off",body:"disabled data",enabled:false,kind:"note"}]},["chat message","/generate hidden command"]);
  expect(corpus).toContain("User taught");expect(corpus).toContain("approved answer");expect(corpus).toContain("chat message");expect(corpus).not.toContain("disabled");expect(corpus).not.toContain("hidden command");expect(corpus).not.toContain("HTTP 429");
  expect(brainCorpus(learning,["x".repeat(200000)]).length).toBeLessThanOrEqual(100000);
  expect(trainBrain("a ".repeat(30000)).tokenCount).toBeLessThanOrEqual(20000);
 });
 it("replaces corrected questions case-insensitively instead of contradicting itself",()=>{
  const first=withKnowledge(emptyLearning(),{id:"a",title:"Где кот?",body:"Луна",enabled:true,kind:"qa"});
  const next=withKnowledge(first,{id:"b",title:"где кот?",body:"Марс",enabled:true,kind:"qa"});
  expect(next.entries).toHaveLength(1);expect(next.entries[0].body).toBe("Марс");
 });
});
