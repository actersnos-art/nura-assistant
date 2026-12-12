import {test,expect} from "@playwright/test";

test("local word and phrase generation never calls the server; JSON backup restores corpus",async({page})=>{
 await page.goto("/");
 const input=page.getByLabel("Спросите что-нибудь…");
 await input.fill("/learn Нура любит читать книги. Нура любит изучать языки. Нура читает книги каждый день.");
 await page.getByRole("button",{name:"Отправить",exact:true}).click();
 await expect(page.locator(".message.assistant .markdown").last()).toContainText("Сохранено");
 let calls=0;page.on("request",r=>{if(r.url().endsWith("/api/chat"))calls++;});
 await input.fill("/generate нура любит");
 await page.getByRole("button",{name:"Отправить",exact:true}).click();
 await expect(page.locator(".message.assistant .markdown").last()).toContainText("Локальная модель Markov");
 await expect(page.locator(".message.assistant .markdown").last()).toContainText("нура любит");
 expect(calls).toBe(0);
 await page.getByRole("button",{name:/Обучение и знания/}).click();
 await page.getByLabel("Начало фразы / слова").fill("нур");
 await page.getByRole("button",{name:"Сгенерировать слово",exact:true}).click();
 await expect(page.getByRole("dialog").getByRole("status")).toContainText("нура");
 await page.keyboard.press("Escape");
 await page.getByRole("button",{name:/^Память/}).click();
 const pending=page.waitForEvent("download");
 await page.getByRole("button",{name:"Экспорт JSON",exact:true}).click();
 const download=await pending;const path=await download.path();expect(path).toBeTruthy();
 page.once("dialog",dialog=>dialog.accept());
 await page.getByRole("button",{name:"Удалить всё",exact:true}).click();
 await page.getByRole("dialog").locator('input[type=file]').setInputFiles(path!);
 // Wait for the imported state, not an older "saved" notice from Clear.
 await expect(page.locator(".chat-row").first()).toContainText("/learn Нура любит");
 await page.keyboard.press("Escape");await page.reload();
 await page.getByRole("button",{name:/Обучение и знания/}).click();
 await expect(page.getByRole("dialog")).toContainText("Нура любит читать книги");
 const stored=await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open("nura-memory",1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  return new Promise<{training:string[];learning:{entries:unknown[]}}>(resolve=>{const r=db.transaction("state").objectStore("state").get("v2");r.onsuccess=()=>{db.close();resolve(r.result);};});
 });
 expect(stored.training.length).toBeGreaterThan(0);expect(stored.learning.entries.length).toBe(1);
});

test("migrates old localStorage memory into IndexedDB without losing facts",async({page})=>{
 await page.addInitScript(()=>{
  if(!sessionStorage.getItem("seeded")){
   localStorage.setItem("nura-memory-v2",JSON.stringify({version:2,conversations:[],facts:["Я изучаю астрономию"],training:["nura likes books"]}));
   sessionStorage.setItem("seeded","yes");
  }
 });
 await page.goto("/");await page.getByRole("button",{name:/^Память/}).click();
 await expect(page.getByRole("dialog")).toContainText("Я изучаю астрономию");
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem("nura-memory-v2"))).toBeNull();
 await page.keyboard.press("Escape");await page.reload();
 await page.getByRole("button",{name:/^Память/}).click();
 await expect(page.getByRole("dialog")).toContainText("Я изучаю астрономию");
});

test("knowledge can be edited, disabled, deleted and malformed imports rejected",async({page})=>{
 await page.goto("/");await page.getByRole("button",{name:/Обучение и знания/}).click();
 const dialog=page.getByRole("dialog");
 await dialog.locator('input[type=file]').setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from('{"entries":"bad"}')});
 await expect(dialog.getByRole("status")).toBeVisible();
 await page.getByLabel("Вопрос / заголовок",{exact:true}).fill("Где живёт цветочный робот?");
 await page.getByLabel("Ответ / текст знания",{exact:true}).fill("Цветочный робот живёт в оранжерее.");
 await page.getByRole("button",{name:"Сохранить знание",exact:true}).click();
 const row=dialog.locator(".knowledge-list li").filter({hasText:"Где живёт цветочный робот?"});
 await row.getByRole("button",{name:"Изменить",exact:true}).click();
 await page.getByLabel("Ответ / текст знания",{exact:true}).fill("Цветочный робот живёт в саду.");
 await page.getByRole("button",{name:"Сохранить знание",exact:true}).click();
 await expect(row).toContainText("в саду");
 await row.getByRole("button",{name:"Выключить",exact:true}).click();await expect(row).toContainText("выключено");
 await row.getByRole("button",{name:"Удалить",exact:true}).click();await expect(row).toHaveCount(0);
});
