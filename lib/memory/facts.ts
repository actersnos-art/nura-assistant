// Conservative first-person extraction, not guesses or background model calls.
// Sensitive categories are intentionally excluded even from explicit remember requests.
const secret=/(?:api.?key|token|password|парол|ключ|secret|sk-[\w-]+|gsk_|AIza|eyJ[\w-]+\.|\b(?:\d[ -]?){13,19}\b|@|https?:|diagnos|диагноз|xəstə)/iu;
export function safeFact(value:string){return value.trim().length>0&&!secret.test(value);}
export function extractFacts(input:string):string[]{
 const explicit=input.match(/^(?:запомни|remember|yadda sax)\s*:\s*([\s\S]+)$/iu);
 const candidates=explicit?[explicit[1]]:input.split(/(?:[.!?;\n]+|,\s*(?=я |I |mən ))/iu).filter(s=>/^(?:меня зовут|я (?:живу|работаю|учу|изучаю|предпочитаю|люблю|не люблю)|моя цель|my name is|I (?:live|work|study|am learning|prefer|like|dislike)|my goal is|mənim adım|mən (?:yaşayıram|işləyirəm|öyrənirəm|sevirəm)|məqsədim)\s+/iu.test(s.trim())||/^mən .{1,100} (?:yaşayıram|işləyirəm|öyrənirəm|sevirəm)$/iu.test(s.trim()));
 return candidates.map(s=>s.trim().slice(0,500)).filter(safeFact).slice(0,8);
}
function slot(f:string){
 if(/^(?:меня зовут|my name is|mənim adım)\s/iu.test(f))return "name";
 if(/^(?:я живу|I live|mən yaşayıram)\s/iu.test(f)||/^mən .+ yaşayıram$/iu.test(f))return "location";
 if(/^(?:моя цель|my goal is|məqsədim)\s/iu.test(f))return "goal";
 return f.toLocaleLowerCase().replace(/[.!]+$/,"");
}
export function mergeFacts(previous:string[],added:string[]){
 const slots=new Map<string,string>();
 for(const fact of [...previous,...added].filter(safeFact)){
  const key=slot(fact);slots.delete(key);slots.set(key,fact.trim().slice(0,500));
 }
 return [...slots.values()].slice(-100);
}
export function compactFacts(facts:string[],limit=24){
 return mergeFacts([],facts).slice(-limit).map(f=>f.length>100?f.slice(0,99)+"…":f);
}
