import type {Learning} from "./learning";

// Rebuilt on demand from the local database; never downloads weights or calls a service.
// Only user messages, enabled taught text and approved examples enter the corpus.
export function brainCorpus(learning:Learning,training:string[]){
 return [...learning.entries.filter(e=>e.enabled&&!e.starter).map(e=>e.body),
  ...learning.examples.map(e=>e.answer),...training.filter(t=>!t.trim().startsWith("/"))]
  .join("\n").slice(0,100_000);
}
const words=(s:string)=>s.toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)||[];
function pick<T>(items:T[],random:()=>number):T{return items[Math.min(items.length-1,Math.max(0,Math.floor(random()*items.length)))];}
export function trainBrain(corpus:string){
 const tokens=words(corpus.slice(0,100_000)).slice(0,20_000);
 const next=new Map<string,string[]>(),chars=new Map<string,string[]>();
 const vocabulary=[...new Set(tokens)].slice(0,10_000);
 const add=(map:Map<string,string[]>,key:string,value:string)=>{const row=map.get(key)||[];if(row.length<100)row.push(value);map.set(key,row);};
 for(let i=0;i<tokens.length-1;i++){
  add(next,tokens[i],tokens[i+1]);
  if(i>0)add(next,tokens[i-1]+" "+tokens[i],tokens[i+1]);
 }
 for(const word of vocabulary){
  const letters=Array.from("^^"+word+"$");
  for(let i=2;i<letters.length;i++)add(chars,letters.slice(i-2,i).join(""),letters[i]);
 }
 return {
  tokenCount:tokens.length,vocabularySize:vocabulary.length,
  phrase(seed="",random:()=>number=Math.random){
   if(tokens.length<3)return "";
   const seedWords=words(seed).slice(-2);
   const result=seedWords.length&&seedWords.every(w=>vocabulary.includes(w))?seedWords:[pick(tokens,random)];
   for(let i=0;i<35;i++){
    const choices=next.get(result.slice(-2).join(" "))||next.get(result.at(-1)!);
    if(!choices?.length)break;
    result.push(pick(choices,random));
   }
   return result.join(" ")+".";
  },
  word(prefix="",random:()=>number=Math.random){
   if(!vocabulary.length)return "";
   const result=Array.from(words(prefix)[0]||"").slice(0,20);
   for(let i=0;i<24;i++){
    const key=["^","^",...result].slice(-2).join("");
    const choices=chars.get(key);if(!choices?.length)break;
    const char=pick(choices,random);if(char==="$")break;result.push(char);
   }
   return result.join("");
  }
 };
}
export function brainCommand(input:string,learning:Learning,training:string[]){
 const match=input.trim().match(/^\/(generate|word)(?:\s+([\s\S]*))?$/iu);
 if(!match)return null;
 const model=trainBrain(brainCorpus(learning,training));
 const generated=match[1].toLowerCase()==="word"?model.word(match[2]):model.phrase(match[2]);
 return "Локальная модель Markov / n-gram — не нейросеть и не ответ на вопрос. Случайная комбинация вашего текста; возможны повторы и бессмыслица.\n\n"+
  (generated||"Недостаточно данных или неизвестный префикс. Добавьте текст через /learn либо напишите несколько сообщений.")+
  `\n\nКорпус: ${model.tokenCount} слов, словарь: ${model.vocabularySize}.`;
}
