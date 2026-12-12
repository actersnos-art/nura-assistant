import {extendedTool} from "./extended";
import Decimal from "decimal.js";
Decimal.set({precision:40, rounding:Decimal.ROUND_HALF_UP});
// Recursive descent, no eval / Function. Decimal arithmetic avoids 0.1+0.2 errors.
export function calculate(source:string):string|null {
  const input=source.trim().replace(/^(?:вычисли|посчитай|calculate|hesabla)\s*:?\s*/iu,"").replace(/,/g,".");
  if(input.length>200 || !/^[\d\s.+*/%()\-]+$/.test(input)) return null;
  const tokens=input.match(/\d+(?:\.\d*)?|\.\d+|[()+*/%\-]/g)||[];
  let i=0, depth=0;
  function factor():Decimal {
    if(++depth>30) throw Error("depth");
    let value:Decimal; const t=tokens[i++];
    if(t==="-") value=factor().neg();
    else if(t==="+") value=factor();
    else if(t==="("){value=expr();if(tokens[i++]!==")")throw Error("paren");}
    else {if(!t || !/^(?:\d|\.)/.test(t))throw Error("number");value=new Decimal(t);}
    depth--; return value;
  }
  function term():Decimal {
    let value=factor();
    while(["*","/","%"].includes(tokens[i])){const op=tokens[i++],rhs=factor(); if((op==="/"||op==="%")&&rhs.isZero())throw Error("zero"); value=op==="*"?value.mul(rhs):op==="/"?value.div(rhs):value.mod(rhs);}
    return value;
  }
  function expr():Decimal {let value=term();while(["+","-"].includes(tokens[i])){const op=tokens[i++],rhs=term();value=op==="+"?value.add(rhs):value.sub(rhs);}return value;}
  try {const result=expr(); if(i!==tokens.length || !result.isFinite() || result.abs().gt("1e30"))return null;return result.toSignificantDigits(20).toString();}
  catch {return null;}
}
const units:Record<string,[string,string]> = {
  mm:["length","0.001"],cm:["length","0.01"],m:["length","1"],km:["length","1000"],in:["length","0.0254"],ft:["length","0.3048"],mi:["length","1609.344"],
  mg:["mass","0.001"],g:["mass","1"],kg:["mass","1000"],lb:["mass","453.59237"],
  ms:["time","0.001"],s:["time","1"],min:["time","60"],h:["time","3600"],day:["time","86400"],
  ml:["volume","0.001"],l:["volume","1"],
};
export interface ToolResult {name:"math"|"convert"|"datetime"|"json"|"equation"|"percent"|"dates"|"encoding"|"stats"; result:string;}
export function runTool(text:string,now=new Date()):ToolResult|null {
  const extra=extendedTool(text);if(extra)return extra;
  text=text.replace(/^(?:объясни|explain)\s*:\s*/iu,"");
  const math=calculate(text); if(math!==null)return {name:"math",result:math};
  const match=text.trim().match(/^(?:convert\s+|переведи\s+|çevir\s+)?(-?\d+(?:[.,]\d+)?)\s*([a-z]+)\s*(?:to|in|в|->|→)\s*([a-z]+)$/iu);
  if(match){
    const [,n,from,to]=match, a=units[from.toLowerCase()],b=units[to.toLowerCase()];
    if(a && b && a[0]===b[0])return {name:"convert",result:`${new Decimal(n.replace(",",".")).mul(a[1]).div(b[1]).toSignificantDigits(20)} ${to}`};
    if(["c","f","k"].includes(from.toLowerCase())&&["c","f","k"].includes(to.toLowerCase())){
      let c=new Decimal(n.replace(",","."));
      if(from.toLowerCase()==="f") c=c.minus(32).mul(5).div(9); if(from.toLowerCase()==="k")c=c.minus("273.15");
      if(c.lt("-273.15"))return null;
      const v=to.toLowerCase()==="f"?c.mul(9).div(5).add(32):to.toLowerCase()==="k"?c.add("273.15"):c;
      return {name:"convert",result:`${v.toSignificantDigits(15)} °${to.toUpperCase()}`};
    }
  }
  if(/^(?:который час|дата|время|сегодняшняя дата|date|time|what time is it|saat|tarix)\??$/iu.test(text.trim()))return {name:"datetime",result:now.toISOString()+" (UTC)"};
  const json=text.match(/^(?:json|format json|форматируй json)\s*:?\s*([\s\S]+)$/iu);
  if(json)try{return {name:"json",result:JSON.stringify(JSON.parse(json[1]),null,2)};}catch{return null;}
  return null;
}
