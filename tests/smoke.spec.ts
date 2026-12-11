import {test,expect} from "@playwright/test";
test("offline tools, summary, persistence, memory, theme and languages",async({page})=>{
 await page.goto("/");
 await expect(page.getByRole("heading",{name:"Больше, чем просто ответ."})).toBeVisible();
 await page.getByRole("button",{name:"Решить задачу"}).click();
 await expect(page.locator(".message.assistant .markdown").last()).toHaveText("575");
 await page.locator(".reasoning summary").click();
 await expect(page.getByText("Краткий план и проверяемое объяснение", {exact:false})).toBeVisible();
 await page.reload();
 await expect(page.locator(".message.assistant .markdown").last()).toHaveText("575");
 await page.getByRole("button",{name:"Память",exact:false}).click();
 await page.getByPlaceholder("Например: я изучаю Python").fill("Я учу TypeScript");
 await page.getByRole("button",{name:"Добавить",exact:true}).click();
 await expect(page.locator(".facts")).toContainText("Я учу TypeScript");
 await page.keyboard.press("Escape");
 await page.getByRole("button",{name:"Новый диалог"}).click();
 await page.getByLabel("Спросите что-нибудь…").fill("Что ты помнишь?");
 await page.getByRole("button",{name:"Отправить",exact:true}).click();
 await expect(page.locator(".message.assistant .markdown").last()).toContainText("Я учу TypeScript");
 await page.getByLabel("Язык интерфейса").selectOption("az");
 await expect(page.getByRole("button",{name:"Yeni söhbət"})).toBeVisible();
 await page.getByLabel("İnterfeys dili").selectOption("en");
 await expect(page.getByRole("button",{name:"New conversation"})).toBeVisible();
 await page.getByRole("button",{name:"Toggle theme"}).last().click();
 await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
});
test("predictive input and mobile navigation",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/");
 const input=page.getByLabel("Спросите что-нибудь…");
 await input.fill("при");
 await expect(page.locator(".suggestions")).toContainText("привет");
 await input.press("Tab");
 await expect(input).toHaveValue("привет ");
 await page.getByRole("button",{name:"Открыть меню"}).click();
 await expect(page.getByRole("button",{name:"Настройки",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Настройки",exact:true}).click();
 await expect(page.getByRole("dialog")).toBeVisible();
 await page.keyboard.press("Escape");
});

test("browser source, honest no-WebGPU fallback, settings cache and terminal commands",async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,"gpu",{value:undefined,configurable:true}));
 await page.goto("/");
 await page.getByRole("button",{name:"Настройки",exact:true}).click();
 await page.getByLabel("Источник",{exact:true}).selectOption("browser");
 await expect(page.getByRole("dialog")).toContainText("Qwen2.5-1.5B");
 await page.keyboard.press("Escape");
 let serverCalls=0;page.on("request",r=>{if(r.url().endsWith("/api/chat"))serverCalls++;});
 await page.getByLabel("Спросите что-нибудь…").fill("Объясни устройство компьютера");
 await page.getByRole("button",{name:"Отправить",exact:true}).click();
 await expect(page.locator(".message.assistant .markdown").last()).toContainText("Без модели: ограниченный режим");
 await expect(page.getByRole("status")).toContainText("WebLLM недоступен");
 expect(serverCalls).toBe(0);
 await page.getByRole("button",{name:"Терминал",exact:true}).click();
 const command=page.getByLabel("Terminal command");
 await command.fill("/calc 0.1+0.2");await command.press("Enter");
 await expect(page.getByRole("log")).toContainText("0.3");
 await command.fill("/mode logic");await command.press("Enter");
 await expect(page.getByRole("button",{name:"Логика",exact:true})).toHaveAttribute("aria-pressed","true");
 await command.fill("/source server");await command.press("Enter");
 await expect(page.locator(".source-strip")).toContainText("Сервер");
 await command.fill("/lang en");await command.press("Enter");
 await expect(page.getByRole("button",{name:"New conversation"})).toBeVisible();
 await command.fill("/clear");await command.press("Enter");
 await expect(page.getByRole("log")).toBeEmpty();
 await page.reload();await expect(page.locator(".source-strip")).toContainText("Server");
});

test("loading progress and Stop cancel a pending GPU probe",async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,"gpu",{value:{requestAdapter:()=>new Promise(()=>{})},configurable:true}));
 await page.goto("/");await page.getByRole("button",{name:"Настройки",exact:true}).click();
 await page.getByLabel("Источник",{exact:true}).selectOption("browser");
 await page.keyboard.press("Escape");
 await page.getByLabel("Спросите что-нибудь…").fill("Объясни нейросети");
 await page.getByRole("button",{name:"Отправить",exact:true}).click();
 await expect(page.getByRole("progressbar",{name:"Загрузка модели"})).toBeVisible();
 await page.locator(".model-progress").getByRole("button",{name:"Остановить",exact:true}).click();
 await expect(page.locator(".message.assistant .markdown").last()).toContainText("Остановлено");
});


test("self-fact extraction survives reload and is visible in /memory",async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,"gpu",{value:undefined,configurable:true}));
 await page.goto("/");
 await page.getByLabel("Спросите что-нибудь…").fill("Я изучаю TypeScript.");
 await page.getByRole("button",{name:"Отправить",exact:true}).click();
 await expect(page.locator(".message.assistant .message-meta")).toBeVisible();
 await page.reload();await page.getByRole("button",{name:"Терминал",exact:true}).click();
 const command=page.getByLabel("Terminal command");await command.fill("/memory");await command.press("Enter");
 await expect(page.getByRole("log")).toContainText("Я изучаю TypeScript");
 await page.getByRole("button",{name:/^Память/}).click();
 await expect(page.getByRole("dialog")).toContainText("сохраняются автоматически");
 await expect(page.locator(".facts")).toContainText("Я изучаю TypeScript");
});

test("long chats have a persistent compact history in /memory",async({page})=>{
 await page.addInitScript(()=>{
  const messages=Array.from({length:16},(_,i)=>({id:String(i),role:i%2?"assistant":"user",content:"Старая задача "+i}));
  localStorage.setItem("nura-memory-v2",JSON.stringify({version:2,facts:[],training:[],conversations:[{id:"long",title:"Длинный диалог",updated:1,messages}]}));
 });
 await page.goto("/");await page.getByLabel("Спросите что-нибудь…").fill("1+1");
 await page.getByRole("button",{name:"Отправить",exact:true}).click();
 await expect(page.locator(".message.assistant .markdown").last()).toHaveText("2");
 await page.getByRole("button",{name:"Терминал",exact:true}).click();
 const command=page.getByLabel("Terminal command");await command.fill("/memory");await command.press("Enter");
 await expect(page.getByRole("log")).toContainText("Краткая история");
 await expect(page.getByRole("log")).toContainText("Старая задача 0");
});
