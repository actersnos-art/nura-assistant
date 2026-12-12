import {chromium} from "@playwright/test";
import {mkdir,writeFile} from "node:fs/promises";
const stage=process.env.PROOF_STAGE||"after",base=process.env.PROOF_URL||"http://127.0.0.1:3100";
const dir=process.env.PROOF_DIR||"artifacts/ui";
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
const results=[];
for(const width of [1440,768,390])for(const theme of ["light","dark"]){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000},colorScheme:theme});
 const page=await context.newPage(),errors=[];let apiCalls=0;
 page.on("pageerror",e=>errors.push(String(e)));
 page.on("request",r=>{if(r.url().endsWith("/api/chat"))apiCalls++;});
 await page.goto(base);
 await page.getByRole("button",{name:/Решить задачу/}).waitFor();
 if(theme==="dark")await page.getByRole("button",{name:"Сменить тему",exact:true}).last().click();
 const input=page.getByLabel("Спросите что-нибудь…");
 if(stage==="after"){
  if(width<=800)await page.getByRole("button",{name:"Открыть меню",exact:true}).click();
  await page.getByRole("button",{name:/Обучение и знания/}).click();
  await page.getByLabel("Вопрос / заголовок",{exact:true}).fill("Где живёт космический кот?");
  await page.getByLabel("Ответ / текст знания",{exact:true}).fill("Космический кот живёт на станции Луна-7. Он изучает звёзды и пишет дневник. Космический кот любит читать книги.");
  await page.getByRole("button",{name:"Сохранить знание",exact:true}).click();
  await page.getByRole("dialog").evaluate(el=>{el.scrollTop=0;});
  await page.screenshot({path:`${dir}/${stage}-learning-${width}-${theme}.png`,animations:"disabled"});
  await page.getByLabel("Начало фразы / слова").fill("космический кот");
  await page.getByRole("button",{name:"Сгенерировать фразу",exact:true}).click();
  await page.getByRole("heading",{name:/Локальный мозг/}).scrollIntoViewIfNeeded();
  await page.screenshot({path:`${dir}/${stage}-brain-${width}-${theme}.png`,animations:"disabled"});
  await page.keyboard.press("Escape");
  if(width<=800)await page.waitForFunction(()=>document.querySelector(".sidebar").getBoundingClientRect().right<=0);
 }
 await input.fill("Где живёт космический кот?");
 await page.getByRole("button",{name:"Отправить",exact:true}).click();
 await page.locator(".message.assistant .message-meta").last().waitFor();
 await page.getByRole("button",{name:"Отправить",exact:true}).waitFor();
 if(stage==="after"&&!((await page.locator(".message.assistant .markdown").last().innerText()).includes("Луна-7")))throw Error("Knowledge walkthrough failed");
 await page.screenshot({path:`${dir}/${stage}-chat-${width}-${theme}.png`,fullPage:true,animations:"disabled"});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
 const actualTheme=await page.locator("html").getAttribute("data-theme");
 if(errors.length||overflow||actualTheme!==theme)throw Error(JSON.stringify({width,theme,errors,overflow,actualTheme}));
 results.push({stage,width,theme,errors,overflow,apiCalls,url:page.url()});
 await context.close();
}
await writeFile(`${dir}/${stage}-walkthrough.json`,JSON.stringify(results,null,2));
await browser.close();console.log(JSON.stringify(results,null,2));
