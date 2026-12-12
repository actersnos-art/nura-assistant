"use client";
import {useMemo,useRef,useState} from "react";
import {brainCorpus,trainBrain} from "@/lib/brain";
import {emptyLearning,withKnowledge,importKnowledge,knowledgeEntries,learningSchema,starterPack,type Learning,type KnowledgeEntry} from "@/lib/learning";
interface Props {training:string[];onClearCorpus:()=>void;value:Learning;onChange:(l:Learning)=>void;draft?:{question:string;answer:string};onDone:()=>void;}
export default function LearningPanel({value:l,onChange,draft,onDone,training,onClearCorpus}:Props){
 const [title,setTitle]=useState(draft?.question||""),[body,setBody]=useState(draft?.answer||""),[kind,setKind]=useState<"qa"|"note">("qa"),[editing,setEditing]=useState(""),[error,setError]=useState(""),[filter,setFilter]=useState("");
 const brain=useMemo(()=>trainBrain(brainCorpus(l,training)),[l,training]);
 const [seed,setSeed]=useState(""),[generated,setGenerated]=useState("");
 const file=useRef<HTMLInputElement>(null);
 const change=(v:Partial<Learning>)=>onChange(learningSchema.parse({...l,...v}));
 function save(){try{if(!title.trim()||!body.trim())return;const entry:KnowledgeEntry={id:editing||crypto.randomUUID(),title:title.trim(),body:body.trim(),kind,enabled:true,...(editing.startsWith("pack-")?{starter:true}:{})};let entries=[...l.entries.filter(e=>e.id!==entry.id),entry];if(entries.length>200)throw Error("Не больше 200 записей");entries=entries.slice(-200);change({entries:withKnowledge(l,entry).entries,...(draft?{examples:[...l.examples,{question:title.slice(0,1000),answer:body.slice(0,2000)}].slice(-30)}:{})});setTitle("");setBody("");setEditing("");setError("Сохранено локально");if(draft)onDone();}catch(e){setError(e instanceof Error?e.message:"Ошибка");}}
 function download(format:"json"|"txt"|"md"){const raw=format==="json"?JSON.stringify(l,null,2):knowledgeEntries(l).map(e=>`# ${e.title}\n\n${e.body}`).join("\n\n");const url=URL.createObjectURL(new Blob([raw],{type:format==="json"?"application/json":"text/plain"}));const a=document.createElement("a");a.href=url;a.download=`nura-knowledge.${format}`;a.click();URL.revokeObjectURL(url);}
 async function load(f:File|undefined){if(!f)return;try{if(f.size>1_000_000)throw Error("Не больше 1 МБ");const raw=await f.text();if(/\.json$/i.test(f.name)){const parsed=JSON.parse(raw);if(parsed.instruction!==undefined){onChange(learningSchema.parse(parsed));setError("Настройки и база восстановлены");return;}}const entries=importKnowledge(raw,f.name);if(l.entries.length+entries.length>200)throw Error("Не больше 200 записей");change({entries:[...l.entries,...entries.map(e=>({...e,id:crypto.randomUUID(),starter:false}))]});setError("Импортировано");}catch(e){setError(e instanceof Error?e.message:"Ошибка импорта");}}
 const visible=[...starterPack.filter(p=>!l.entries.some(e=>e.id===p.id)),...l.entries].filter(e=>(e.title+" "+e.body).toLocaleLowerCase().includes(filter.toLocaleLowerCase()));
 return <section className="learning-panel">
  <p className="muted">Локальная база знаний и примеры, не обучение весов модели. База хранится в IndexedDB этого браузера (при недоступности — localStorage). Без ключа Nura ищет фрагменты и показывает источник. С моделью передаёт лучшие фрагменты в контекст. Совпадение не гарантирует правильность.</p>
  <label className="field-label" htmlFor="role-preset">Роль Nura</label><select id="role-preset" value={l.preset} onChange={e=>change({preset:e.target.value as Learning["preset"]})}><option value="balanced">Универсальный помощник</option><option value="tutor">Преподаватель</option><option value="developer">Разработчик</option></select>
  <label className="field-label" htmlFor="custom-instruction">Моя инструкция Nura</label><textarea id="custom-instruction" rows={3} maxLength={2000} value={l.instruction} onChange={e=>change({instruction:e.target.value})}/>
  <label className="field-label" htmlFor="style-preference">Предпочтения стиля</label><input id="style-preference" maxLength={500} placeholder="Например: кратко, по-русски, с примером" value={l.style} onChange={e=>change({style:e.target.value})}/>
  <p className="muted">Эти настройки и примеры влияют на ответы LLM, но не превращают правила в нейросеть. Не сохраняйте здесь секреты: найденные записи отправляются выбранной модели.</p>
  <label className="check-field"><input type="checkbox" checked={l.packEnabled} onChange={e=>change({packEnabled:e.target.checked})}/>Стартовый набор локальных знаний (4 справки)</label>
  <hr/><h3>Локальный мозг · Markov / n-gram</h3>
  <p className="muted">Бесплатная статистическая модель слов и фраз, не нейросеть. Обучается локально на ваших сообщениях, включённых знаниях и одобренных примерах: {brain.tokenCount} слов, словарь {brain.vocabularySize}. Без сети, ключа и GPU. Случайные комбинации, повторы и бессмыслица возможны; это не фактические ответы.</p>
  <label className="field-label" htmlFor="brain-seed">Начало фразы / слова</label><input id="brain-seed" value={seed} maxLength={100} onChange={e=>setSeed(e.target.value)}/>
  <div className="modal-actions"><button className="btn" disabled={brain.tokenCount<3} onClick={()=>setGenerated(brain.phrase(seed))}>Сгенерировать фразу</button><button className="btn" disabled={!brain.vocabularySize} onClick={()=>setGenerated(brain.word(seed)||"Неизвестный префикс")}>Сгенерировать слово</button><button className="btn danger" onClick={()=>{if(confirm("Очистить корпус сообщений? Знания и одобренные примеры удаляются отдельно.")){onClearCorpus();setGenerated("");}}}>Очистить корпус сообщений</button></div>
  {generated&&<p className="notice" role="status">{generated}</p>}
  <p className="muted">В чате: <code>/generate начало фразы</code> или <code>/word префикс</code>. До 100 000 символов / 20 000 слов. Модель пересобирается при изменении базы; JSON памяти сохраняет корпус. Не вводите секреты.</p>
  <hr/><h3>{draft?"Исправить / научить":"Добавить знание или Q&A"}</h3>
  <label className="field-label" htmlFor="knowledge-kind">Тип записи</label><select id="knowledge-kind" value={kind} onChange={e=>setKind(e.target.value as "qa"|"note")}><option value="qa">Вопрос → ответ</option><option value="note">Заметка</option></select>
  <label className="field-label" htmlFor="knowledge-title">Вопрос / заголовок</label><input id="knowledge-title" maxLength={300} value={title} onChange={e=>setTitle(e.target.value)}/>
  <label className="field-label" htmlFor="knowledge-body">Ответ / текст знания</label><textarea id="knowledge-body" rows={4} maxLength={12000} value={body} onChange={e=>setBody(e.target.value)}/>
  <div className="modal-actions"><button className="btn primary" disabled={!title.trim()||!body.trim()} onClick={save}>Сохранить знание</button>{editing&&<button className="btn" onClick={()=>{setEditing("");setTitle("");setBody("");}}>Отмена правки</button>}</div>
  {error&&<p role="status">{error}</p>}
  <h3>База знаний · {l.entries.length}/200 · примеров {l.examples.length}/30</h3>
  <input aria-label="Поиск знаний" placeholder="Найти запись…" value={filter} onChange={e=>setFilter(e.target.value)}/>
  <ul className="knowledge-list">{visible.map(e=><li key={e.id}><div><strong>{e.title}</strong><small>{e.starter?"Локальная справка":e.kind==="qa"?"Q&A":"Заметка"} · {e.enabled?"включено":"выключено"}</small><p>{e.body.slice(0,180)}{e.body.length>180?"…":""}</p></div><div className="modal-actions">
   <button className="btn" onClick={()=>{setEditing(e.id);setTitle(e.title);setBody(e.body);setKind(e.kind);}}>Изменить</button>
   <button className="btn" onClick={()=>change({entries:[...l.entries.filter(x=>x.id!==e.id),{...e,enabled:!e.enabled}]})}>{e.enabled?"Выключить":"Включить"}</button>
   <button className="btn danger" onClick={()=>change({entries:e.starter?[...l.entries.filter(x=>x.id!==e.id),{...e,enabled:false}]:l.entries.filter(x=>x.id!==e.id)})}>Удалить</button>
  </div></li>)}</ul>
  {!visible.length&&<p className="muted">Нет записей. Добавьте свой вопрос и правильный ответ.</p>}
  <div className="modal-actions"><button className="btn" onClick={()=>file.current?.click()}>Импорт JSON / TXT / MD</button>{(["json","txt","md"] as const).map(f=><button className="btn" key={f} onClick={()=>download(f)}>Экспорт {f.toUpperCase()}</button>)}</div>
  <input hidden type="file" ref={file} accept=".json,.txt,.md" onChange={e=>{void load(e.target.files?.[0]);e.target.value="";}}/>
  <button className="btn danger" onClick={()=>{if(confirm("Очистить обучение, примеры и настройки?"))onChange({...emptyLearning(),packEnabled:false});}}>Очистить обучение</button>
 </section>;
}
