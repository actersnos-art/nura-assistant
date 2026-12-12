"use client";
import {useState} from "react";
import {parseCommand,terminalCalc,terminalHelp} from "@/lib/terminal";
import type {Language,Mode} from "@/lib/types";
import type {Source} from "@/lib/llm/source";
interface Props {language:Language;mode:Mode;source:Source;model:string;facts:string[];summary?:string;disabled:boolean;onMode:(m:Mode)=>void;onSource:(s:Source)=>void;onLang:(l:Language)=>void;onExport:()=>void;onTeach:(line:string)=>string;}
export default function Terminal(p:Props){
 const [line,setLine]=useState(""),[lines,setLines]=useState<string[]>([terminalHelp]);
 function run(){
  if(!line.trim()||p.disabled)return;
  const {command,args}=parseCommand(line);let result="";
  switch(command){
   case "/teach":case "/learn":result=p.onTeach(line);break;
   case "/help":result=terminalHelp;break;
   case "/mode":if(["chat","logic","create","translate"].includes(args)){p.onMode(args as Mode);result=args;}else result=p.mode;break;
   case "/source":if(["auto","server","browser"].includes(args)){p.onSource(args as Source);result=args;}else result=p.source;break;
   case "/lang":if(["ru","az","en"].includes(args)){p.onLang(args as Language);result=args;}else result=p.language;break;
   case "/model":result=p.model;break;
   case "/memory":result=[p.facts.join("\n")||"∅",p.summary?`[${p.language==="ru"?"Краткая история (сокращена)":p.language==="az"?"Qısa tarixçə":"Short history (lossy)"}]\n${p.summary}`:""].filter(Boolean).join("\n\n");break;
   case "/export":p.onExport();result="JSON";break;
   case "/clear":setLines([]);setLine("");return;
   case "/calc":result=terminalCalc(args);break;
   default:result="Unknown command. /help";
  }
  setLines(old=>[...old,"> "+line,result].slice(-100));setLine("");
 }
 return <section className="terminal" aria-label="Nura Terminal">
  <div className="terminal-title">NURA / TERMINAL <span>{p.language==="ru"?"Локальные команды · без доступа к shell":p.language==="az"?"Yerli əmrlər · shell yoxdur":"Local commands · no shell access"}</span></div>
  <pre className="terminal-log" role="log" tabIndex={0} aria-label="Terminal output">{lines.join("\n\n")}</pre>
  <form onSubmit={e=>{e.preventDefault();run();}}><label htmlFor="terminal-command">nura &gt;</label><input id="terminal-command" aria-label="Terminal command" autoComplete="off" spellCheck={false} value={line} maxLength={2000} disabled={p.disabled} onChange={e=>setLine(e.target.value)}/><button className="btn" disabled={p.disabled||!line.trim()} type="submit">↵</button></form>
 </section>;
}
