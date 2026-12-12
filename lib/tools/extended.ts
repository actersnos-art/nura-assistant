import Decimal from "decimal.js";
export function extendedTool(raw:string):{name:"equation"|"percent"|"dates"|"encoding"|"stats";result:string}|null{
 let text=raw.replace(/^(?:объясни|explain)\s*:\s*/iu,"").trim();let m:RegExpMatchArray|null;
 const fmt=(d:Decimal)=>d.toSignificantDigits(20).toString();
 // Common one-variable equations normalized to explicit coefficient commands.
 const equation=text.replace(/\s+/g,"").replace(/−/g,"-");
 const num=(v:string)=>v===""||v==="+"?"1":v==="-"?"-1":v;
 const linear=equation.match(/^([+-]?(?:\d+(?:\.\d+)?)?)x([+-]\d+(?:\.\d+)?)?=([+-]?\d+(?:\.\d+)?)$/i);
 const quadratic=equation.match(/^([+-]?(?:\d+(?:\.\d+)?)?)x\^2([+-](?:\d+(?:\.\d+)?)?)x([+-]\d+(?:\.\d+)?)?=0$/i);
 if(quadratic)text=`quadratic ${num(quadratic[1])} ${num(quadratic[2])} ${quadratic[3]||"0"}`;
 else if(linear)text=`linear ${num(linear[1])} ${linear[2]||"0"} ${linear[3]}`;
 // Explicit coefficients avoid pretending to understand arbitrary algebra.
 if((m=text.match(/^(?:linear|линейное)\s+([+-]?[\d.]+)\s+([+-]?[\d.]+)\s+([+-]?[\d.]+)$/iu))){try{const a=new Decimal(m[1]),b=new Decimal(m[2]),c=new Decimal(m[3]);return {name:"equation",result:a.isZero()?(b.eq(c)?"Бесконечно много решений":"Нет решений"):`x = ${fmt(c.minus(b).div(a))} (a·x + b = c)`};}catch{return null;}}
 if((m=text.match(/^(?:quadratic|квадратное)\s+([+-]?[\d.]+)\s+([+-]?[\d.]+)\s+([+-]?[\d.]+)$/iu))){try{const a=new Decimal(m[1]),b=new Decimal(m[2]),c=new Decimal(m[3]);if(a.isZero())return extendedTool(`linear ${b} ${c} 0`);const d=b.pow(2).minus(a.mul(c).mul(4));if(d.isNegative())return {name:"equation",result:`D = ${fmt(d)}; нет действительных корней`};const root=d.sqrt(),den=a.mul(2);return {name:"equation",result:`D = ${fmt(d)}; x₁ ≈ ${fmt(b.neg().plus(root).div(den))}; x₂ ≈ ${fmt(b.neg().minus(root).div(den))}`};}catch{return null;}}
 if((m=text.match(/^(-?[\d.,]+)\s*%\s*(?:of|от)\s*(-?[\d.,]+)$/iu))){try{return {name:"percent",result:fmt(new Decimal(m[1].replace(",",".")).mul(m[2].replace(",",".")).div(100))};}catch{return null;}}
 if((m=text.match(/^(?:percent change|изменение)\s+([+-]?[\d.]+)\s+(?:to|до)\s+([+-]?[\d.]+)$/iu))){try{const from=new Decimal(m[1]);return from.isZero()?null:{name:"percent",result:fmt(new Decimal(m[2]).minus(from).div(from.abs()).mul(100))+"%"};}catch{return null;}}
 const date=(s:string)=>{const d=new Date(s+"T00:00:00Z");if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)throw Error();return d;};
 if((m=text.match(/^(?:days|дней)\s+(\d{4}-\d{2}-\d{2})\s+(?:to|до)\s+(\d{4}-\d{2}-\d{2})$/iu))){try{return {name:"dates",result:String((+date(m[2])-+date(m[1]))/86400000)+" days (UTC)"};}catch{return null;}}
 if((m=text.match(/^(?:date|дата)\s+(\d{4}-\d{2}-\d{2})\s*([+-])\s*(\d{1,5})$/iu))){try{const d=date(m[1]);d.setUTCDate(d.getUTCDate()+Number(m[3])*(m[2]==="+"?1:-1));return {name:"dates",result:d.toISOString().slice(0,10)+" (UTC)"};}catch{return null;}}
 if((m=text.match(/^(base64|url)\s+(encode|decode)\s*:\s*([\s\S]+)$/iu))){if(m[3].length>20000)return null;try{const [type,op]=[m[1].toLowerCase(),m[2].toLowerCase()];const s=m[3];let result:string;if(type==="url")result=op==="encode"?encodeURIComponent(s):decodeURIComponent(s);else if(op==="encode")result=btoa(Array.from(new TextEncoder().encode(s),b=>String.fromCharCode(b)).join(""));else result=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));return {name:"encoding",result};}catch{return null;}}
 if((m=text.match(/^(?:stats|статистика)\s*:\s*([\s\S]+)$/iu))){const s=m[1];return {name:"stats",result:`Символов (Unicode): ${[...s].length}; слов: ${(s.match(/[\p{L}\p{N}]+/gu)||[]).length}; строк: ${s.split("\n").length}`};}
 return null;
}
