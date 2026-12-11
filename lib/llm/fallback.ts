import {safeFact} from "@/lib/memory/facts";
import {ruleGuide} from "./guides";
import type {Language,Mode} from "@/lib/types";
import {runTool} from "@/lib/tools";
const phrases = [
 ["привет","salam","hello"],["спасибо","sağ ol","thank you"],["доброе утро","sabahınız xeyir","good morning"],["как дела","necəsən","how are you"],
 ["до свидания","sağ olun","goodbye"],["пожалуйста","zəhmət olmasa","please"],
];
const text = {
 ru:{hello:"Команда приветствия распознана. Помогу с точными расчётами, единицами измерения, JSON и вашей памятью. Для свободного диалога подключите LLM в окружении сервера.",unknown:"Сейчас я работаю без нейросети: правила, инструменты и небольшие шаблоны. Попробуйте `25 * (4 + 2)`, `10 km to m`, `json: {\"a\":1}` или «Что ты помнишь?». Свободные ответы доступны после подключения LLM.",saved:"Факт сохранён в памяти вашего браузера.",memory:"Вот сохранённые факты:",empty:"Пока нет сохранённых фактов.",code:"Автономный шаблон Python. Произвольную генерацию выполняет подключённая LLM.",translation:"Автономно доступен только небольшой разговорник. Формат: `az: доброе утро`. Произвольный перевод требует LLM.",plan:"**План:** определить тип задачи → применить проверяемый инструмент или правило.\n\n**Проверка:** расчёт выполнен десятичным калькулятором; остальные ответы ограничены шаблонами. Это не скрытая цепочка мыслей."},
 az:{hello:"Salam əmri tanındı. Dəqiq hesablamalar, vahidlər, JSON və yaddaş ilə kömək edə bilərəm. Sərbəst söhbət üçün serverdə LLM qoşun.",unknown:"Hazırda neyroşəbəkəsiz işləyirəm: qaydalar, alətlər və şablonlar. `25 * (4 + 2)`, `10 km to m`, `json: {\"a\":1}` və ya «Nə xatırlayırsan?» sınayın. Sərbəst cavablar üçün LLM qoşun.",saved:"Fakt brauzerinizin yaddaşında saxlanıldı.",memory:"Saxlanmış faktlar:",empty:"Yaddaş boşdur.",code:"Oflayn Python şablonu. Sərbəst generasiya üçün LLM qoşun.",translation:"Oflayn yalnız kiçik lüğət var. Format: `en: salam`. Sərbəst tərcümə üçün LLM lazımdır.",plan:"**Plan:** tapşırığı müəyyən et → yoxlanılan alət və ya qayda tətbiq et.\n\n**Yoxlama:** hesablama onluq kalkulyatorla aparılır; digər cavablar şablonlarla məhduddur. Bu gizli düşüncə zənciri deyil."},
 en:{hello:"Hello! Greeting command recognized. I can help with exact calculations, unit conversions, JSON and your saved facts. Connect an LLM on the server for open-ended conversation.",unknown:"I’m running without a neural model: rules, tools and small templates. Try `25 * (4 + 2)`, `10 km to m`, `json: {\"a\":1}` or “What do you remember?”. Open-ended answers require an LLM.",saved:"Fact saved in your browser memory.",memory:"Your saved facts:",empty:"No saved facts yet.",code:"Offline Python template. Connect an LLM for arbitrary generation.",translation:"Offline mode has a small phrasebook only. Format: `az: good morning`. Free-form translation needs an LLM.",plan:"**Plan:** identify the task → apply a verifiable tool or rule.\n\n**Check:** calculations use a decimal calculator; other answers are limited to templates. This is not private chain-of-thought."},
};
function ruleReply(input:string,lang:Language,mode:Mode,facts:string[]) {
 const t=text[lang], tool=runTool(input);
 if(tool)return {answer:tool.name==="json"?`\`\`\`json\n${tool.result}\n\`\`\``:tool.result,summary:t.plan,tool:tool.name};
 if(mode==="translate"){
  const m=input.trim().match(/^(ru|az|en)\s*:\s*(.+)$/is);
  const phrase=m&&phrases.find(row=>row.includes(m[2].toLocaleLowerCase().replace(/[!?.]+$/,"").trim()));
  return {answer:phrase&&m?phrase[["ru","az","en"].indexOf(m[1].toLowerCase())]:t.translation,summary:t.plan};
 }
 if(extractFact(input))return {answer:t.saved,summary:t.plan};
 if(/помнишь|мо[её] имя|remember|my name|xatırlayırsan|yaddaş|adım nə/iu.test(input))return {answer:facts.length?`${t.memory}\n${facts.map(f=>`- ${f}`).join("\n")}`:t.empty,summary:t.plan};
 const topic=input.trim().toLocaleLowerCase().replace(/[?!.]+$/,"").replace(/^(что такое|what is|nədir)\s+/iu,"");
 const reference:Record<string,Record<Language,string>>={
  json:{ru:"JSON — текстовый формат данных: объекты, массивы, строки, числа, true/false/null. Ключи в двойных кавычках; комментарии и завершающие запятые запрещены. Проверка: `json: {\"ok\":true}`.",az:"JSON mətn məlumat formatıdır: obyektlər, massivlər, sətirlər, ədədlər, true/false/null. Açarlar qoşa dırnaqda olmalıdır; şərhlər olmaz.",en:"JSON is a text data format: objects, arrays, strings, numbers, true/false/null. Keys need double quotes; comments and trailing commas are invalid. Try: `json: {\"ok\":true}`."},
  api:{ru:"API — договор взаимодействия программ: доступные операции, входные данные и ответы. HTTP API обычно использует методы GET/POST и коды 2xx/4xx/5xx. Секретный ключ храните на сервере, не в клиентском коде.",az:"API proqramların əlaqə qaydalarıdır: əməliyyatlar, giriş və cavablar. HTTP API GET/POST metodlarından və 2xx/4xx/5xx kodlarından istifadə edir. Gizli açarı serverdə saxlayın.",en:"An API is a contract between programs: operations, inputs and responses. HTTP APIs use methods such as GET/POST and status codes 2xx/4xx/5xx. Keep secret keys on the server, not in browser code."},
  webgpu:{ru:"WebGPU — браузерный API для вычислений на GPU. WebLLM использует его для локального инференса. Нужны поддерживаемый браузер/GPU, HTTPS или localhost, память и первая загрузка весов. Это не обучение модели.",az:"WebGPU brauzerdə GPU hesablamaları üçündür. WebLLM onu yerli inferens üçün istifadə edir. Uyğun brauzer/GPU, HTTPS və ya localhost, yaddaş və ilk model yükləməsi lazımdır.",en:"WebGPU provides GPU computation in the browser. WebLLM uses it for local inference. It needs a supported browser/GPU, HTTPS or localhost, available memory and an initial model download. It does not train the model."},
 };
 if(reference[topic])return {answer:reference[topic][lang],summary:t.plan};
 const guide=ruleGuide(input,lang);if(guide)return {answer:guide,summary:t.plan};
 if(mode==="create")return {answer:t.code+'\n\n```python\ndef greet(language="ru"):\n    return {"ru": "Привет!", "az": "Salam!", "en": "Hello!"}.get(language, "Hello!")\n\nprint(greet("az"))\n```',summary:t.plan};
 if(/^(привет|здравствуйте|hello|hi|salam)[!.?\s]*$/iu.test(input))return {answer:t.hello,summary:t.plan};
 return {answer:t.unknown,summary:t.plan};
}
export const limitedLabel={ru:"Без модели: ограниченный режим",az:"Modelsiz: məhdud rejim",en:"No model: limited mode"};
export function fallback(input:string,lang:Language,mode:Mode,facts:string[]){
 const result=ruleReply(input,lang,mode,facts);
 return result.tool?result:{...result,answer:`${limitedLabel[lang]}\n\n${result.answer}`};
}

export function extractFact(input:string):string|null {
 const m=input.match(/^(?:запомни|remember|yadda sax)\s*:\s*(.+)$/iu);
 if(m)return safeFact(m[1])?m[1].slice(0,500).trim():null;
 if(/^(меня зовут|my name is|mənim adım)\s+.{1,100}$/iu.test(input))return input.trim();
 return null;
}
