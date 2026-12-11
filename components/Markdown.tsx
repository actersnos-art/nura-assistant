"use client";
import {useState} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import type {Language} from "@/lib/types";
import {ui} from "@/lib/lang/ui";
function CodeBlock({children,language}:{children:React.ReactNode;language:Language}){
 const [copied,setCopied]=useState(false);
 return <div className="code-block"><button className="code-copy" onClick={async e=>{const text=e.currentTarget.parentElement?.querySelector("pre")?.textContent||"";try{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),1500);}catch{setCopied(false);}}}>{copied?ui[language].copied:ui[language].copy}</button><pre>{children}</pre></div>;
}
export default function Markdown({text,language}:{text:string;language:Language}){
 return <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]} components={{pre:({children})=><CodeBlock language={language}>{children}</CodeBlock>,a:({children,...props})=><a {...props} target="_blank" rel="noopener noreferrer">{children}</a>,table:({children})=><div className="table-scroll" tabIndex={0} aria-label="Table"><table>{children}</table></div>}}>{text}</ReactMarkdown></div>;
}
