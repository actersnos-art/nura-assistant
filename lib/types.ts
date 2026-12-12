export type Language = "ru" | "az" | "en";
export type Mode = "chat" | "logic" | "create" | "translate";
export interface Message { id:string; role:"user"|"assistant"; content:string; summary?:string; meta?:string; feedback?:"up"|"down"; }
export interface Conversation { id:string; title:string; messages:Message[]; updated:number; contextSummary?:string; summaryThrough?:string; }
export interface Store { version:2; conversations:Conversation[]; facts:string[]; training:string[]; learning?:import("./learning").Learning; }
export type StreamEvent = {type:"reset"|"stage"|"summary"|"delta"|"warning"|"done"; text?:string; provider?:string; model?:string; latencyMs?:number; tokens?:number; estimated?:boolean};
