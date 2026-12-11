import type {Language} from "@/lib/types";
const guides:{match:RegExp;text:Record<Language,string>}[]=[
 {match:/отлад|ошибк[ауи].*(?:код|программ)|debug|code.*error|sazlama|kod.*səhv/iu,text:{
  ru:"**Справочный чек-лист отладки** (шаблон, не анализ вашего кода):\n1. Скопируйте точный текст ошибки и строку. Не присылайте ключи.\n2. Сведите код к минимальному примеру, который воспроизводит сбой.\n3. Проверьте входные данные, типы, версии зависимостей и последнюю правку.\n4. Исправьте одну причину и добавьте тест: ошибочный ввод + нормальный случай.\nПришлите пример и ожидаемый результат — модель сможет разобрать их; правила код не исполняют.",
  az:"**Sazlama siyahısı** (şablondur, kod təhlili deyil):\n1. Dəqiq xətanı və sətri qeyd edin; açar göndərməyin.\n2. Xətanı təkrarlayan ən kiçik nümunəni hazırlayın.\n3. Girişi, tipləri, versiyaları və son dəyişikliyi yoxlayın.\n4. Bir səbəbi düzəldin, səhv və normal giriş üçün test əlavə edin. Qaydalar kodu icra etmir.",
  en:"**Debugging checklist** (a template, not analysis of your code):\n1. Capture the exact error and line; remove secrets.\n2. Make the smallest reproducible example.\n3. Check inputs, types, dependency versions and the last change.\n4. Fix one cause and test both failing and normal inputs.\nShare the example and expected result for a model to analyze; rules do not execute code."
 }},
 {match:/план.*(?:уч[её]б|изуч|обуч)|как.*(?:учить|изучать)|study plan|how to (?:study|learn)|öyrənmə planı/iu,text:{
  ru:"**Шаблон учебного плана:** выберите одну измеримую цель на неделю → проверьте стартовый уровень → каждый день 20 минут практики и 5 минут воспроизведения без подсказок → повторите через 1, 3 и 7 дней → проверьте результат новой задачей. Настройте тему и время под себя. Это общий шаблон, не персональная программа.",
  az:"**Təhsil planı şablonu:** həftəlik ölçülə bilən bir məqsəd seçin → başlanğıcı yoxlayın → gündə 20 dəqiqə məşq və 5 dəqiqə qeydsiz xatırlama → 1, 3 və 7 gün sonra təkrar → yeni tapşırıqla yoxlama. Bu ümumi şablondur.",
  en:"**Study-plan template:** choose one measurable weekly goal → test your starting point → practice for 20 minutes and recall without notes for 5 each day → review after 1, 3 and 7 days → verify with a new exercise. Adapt the topic and time; this is a general template."
 }},
 {match:/^(?:что такое |what is |nədir )?(?:http 429|429|rate limit)[?!.]*$/iu,text:{
  ru:"HTTP 429 означает слишком много запросов. Учитывайте Retry-After, уменьшите частоту, используйте задержку с jitter и ограниченное число повторов. В Nura сбой провайдера переключает на следующий доступный; квоты бесплатных моделей не гарантированы.",
  az:"HTTP 429 çox sorğu deməkdir. Retry-After nəzərə alın, tezliyi azaldın və məhdud sayda gecikmiş təkrar edin. Nura növbəti mövcud provayderə keçir; pulsuz kvotalara zəmanət yoxdur.",
  en:"HTTP 429 means too many requests. Honor Retry-After, reduce frequency, and use jittered backoff with bounded retries. Nura tries the next available provider; free quotas are not guaranteed."
 }},
 {match:/защит.*(?:ключ|парол)|где.*(?:ключ|api)|api key|password safety|açar.*təhlükəsiz/iu,text:{
  ru:"Ключи храните только на сервере: локально в .env.local, на Vercel в Settings → Environment Variables. Не используйте NEXT_PUBLIC_, чат или git. Для Nura нужны ключ выбранного провайдера и APP_ACCESS_TOKEN. Уже раскрытый ключ отзовите и замените.",
  az:"Açarları yalnız serverdə saxlayın: yerli .env.local və ya Vercel Settings → Environment Variables. NEXT_PUBLIC_, çat və git istifadə etməyin. Provayder açarı və APP_ACCESS_TOKEN lazımdır. Paylaşılmış açarı ləğv edin.",
  en:"Keep keys server-side: .env.local locally, Vercel Settings → Environment Variables in production. Never use NEXT_PUBLIC_, chat or git. Nura needs a provider key and APP_ACCESS_TOKEN. Revoke and replace exposed keys."
 }}
];
export function ruleGuide(input:string,lang:Language){return guides.find(g=>g.match.test(input.trim()))?.text[lang];}
