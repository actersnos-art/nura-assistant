import type { Language } from "@/lib/types";
export function detectLanguage(text:string, fallback:Language="en"):Language {
  const t=text.toLocaleLowerCase();
  const ru=(t.match(/[а-яё]/g)||[]).length;
  const az=(t.match(/[əğıöüşç]/g)||[]).length;
  if(ru>az && ru>0) return "ru";
  if(az>0) return "az";
  if(/\b(salam|menim|nece|sag|beli|xeyr)\b/i.test(t)) return "az";
  if(/[a-z]/i.test(t)) return "en";
  return fallback;
}
