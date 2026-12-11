import type { Language } from "@/lib/types";
export const seeds:Record<Language,string[]> = {
 ru:["привет как дела чем могу помочь","расскажи мне о программировании на python","помоги мне написать код на python","я хочу узнать больше о мире","я изучаю русский язык","доброе утро как твои дела","что ты помнишь обо мне","напиши пожалуйста короткий текст","как работает искусственный интеллект","спасибо за помощь"],
 az:["salam necəsən sənə necə kömək edə bilərəm","mən python dilini öyrənirəm","mənə kod yazmağa kömək et","sabahınız xeyir işlər necədir","süni intellekt necə işləyir","mənim adım leyladır","mənə qısa mətn yaz","çox sağ ol köməyin üçün"],
 en:["hello how are you how can I help","help me write code in python","I want to learn more about programming","good morning how are you doing","what do you remember about me","please write a short story","how does artificial intelligence work","thank you for your help"],
};
function words(s:string){return s.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu)||[];}
class TrieNode { children=new Map<string,TrieNode>(); count=0; terminal=0; }
export class Predictor {
 private uni=new Map<string,number>();private bi=new Map<string,Map<string,number>>();private tri=new Map<string,Map<string,number>>();private root=new TrieNode();
 constructor(language:Language,history:string[]=[]){[...seeds[language],...history.slice(-400)].forEach(t=>this.train(t));}
 private add(map:Map<string,Map<string,number>>,key:string,next:string){if(!map.has(key))map.set(key,new Map());const m=map.get(key)!;m.set(next,(m.get(next)||0)+1);}
 train(text:string){const w=words(text.slice(0,4000));w.forEach((word,i)=>{this.uni.set(word,(this.uni.get(word)||0)+1);let n=this.root;for(const c of word){if(!n.children.has(c))n.children.set(c,new TrieNode());n=n.children.get(c)!;n.count++;}n.terminal++;if(i>0)this.add(this.bi,w[i-1],word);if(i>1)this.add(this.tri,w[i-2]+" "+w[i-1],word);});}
 suggest(input:string):{words:string[];letter:string;completion:string}{
  const all=words(input),partial=/[\p{L}\p{N}]$/u.test(input)?all.pop()||"":"";
  const prev=all.at(-1)||"", pair=all.slice(-2).join(" ");
  const bi=this.bi.get(prev),tri=this.tri.get(pair),total=[...this.uni.values()].reduce((a,b)=>a+b,0)||1;
  const probability=(m:Map<string,number>|undefined,k:string)=>m?(m.get(k)||0)/([...m.values()].reduce((a,b)=>a+b,0)||1):0;
  // Interpolated trigram/bigram/unigram backoff. Not full Kneser–Ney.
  const score=(w:string)=>.65*probability(tri,w)+.28*probability(bi,w)+.07*(this.uni.get(w)||0)/total;
  const candidates=[...this.uni.keys()].filter(w=>w.startsWith(partial)&&w!==partial).sort((a,b)=>score(b)-score(a)||a.localeCompare(b)).slice(0,4);
  let node:TrieNode|undefined=this.root;for(const c of partial)node=node?.children.get(c);
  const letter=partial&&node?[...node.children].sort((a,b)=>b[1].count-a[1].count)[0]?.[0]||"":"";
  return {words:candidates,letter,completion:candidates[0]?candidates[0].slice(partial.length):""};
 }
}
