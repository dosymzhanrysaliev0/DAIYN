# Сынақтар және тексеріс нәтижесі

## Локал командалар

- npm test — таңдау, бағалау, Rule 18 жағдайлары, барлық 12 профиль жұбының 120/140 жоспары, конфигурация/контекст квотасы, сапа тексеруі, сақтау импорты және fallback unit test-тері.
- npm run lint және npm run typecheck — JS синтаксисі мен базалық HTML тексерістері; толық static analyzer немесе TypeScript тексергіш емес.
- npm run validate — 16 пән банкі, спецификация, 2026 blueprint, қайталану, мәртебелер және мазмұн есебі.
- npm run coverage — docs/SUBJECT_COVERAGE.md есебін нақты банк пен спецификациядан жаңарту.
- npm run build — site/ ішінен статикалық жинақ және 18 беттің метадерегі.
- npm run check:build — canonical URL, sitemap, robots, JSON-LD және CSS файлын тексереді; public question JSON ішінде тек approved жазба қалатынын және мақұлданған жазбасы жоқ пәннің банк файлы болмайтынын тексереді.
- npm run dev немесе npm run preview — тек жергілікті loopback сервері.
- npm run build:private-preview және npm run preview:private — noindex Private Preview құрып/loopback-та ашады.
- npm run test:browser — PATH пен macOS-тағы стандартты орындардан Chromium/Chrome тауып, public/private режимдерін тексереді.

## Автотест нәтижесі

2026-12-10 күні қайта іске қосылды: **38 Node unit test өтті**; lint 53 JavaScript модулі мен 3 HTML құжатын тексерді; typecheck, сұрақ валидациясы, public/private build және 18 беттік check:build өтті. Chrome regression барлық 16 пәнді және Private Preview-дегі 160 checked нұсқаны бастау/аяқтау/қайта тапсыруды растады. 12 пән жұбының әрқайсысы 120/140 синтетикалық generator fixture-мен тексерілді. 120 сұрақтық уақытша синтетикалық full-exam UI fixture таймер, бір/көпжауап, сәйкестік, пән ауыстыру, IDB autosave/reload және 140 ұпайлық нәтиже ағынын тексерді; бұл fixture сұрақ банкіне кірмейді, мақұлданған мазмұн емес. Public build-тің 16 сұрақ JSON маршруты тексеріліп, 0 approved болғандықтан файлдардың жоқтығы расталды. Қорда 3250 сұрақ жазбасы бар: 3200 `source-verified`, 50 `draft`, 0 approved. Автоматты сынақ мазмұн сапасы мен құқықты мақұлдамайды.

2026-12-10 CI тұрақтылығы бойынша қосымша тексеріс: browser test-тегі `#today-progress-label` статикалық shell-де bootstrap аяқталмай тұрып-ақ бар; оны app дайын деген белгі деп қолдану Linux CI-де алғашқы навигация click-ін өңдегіштер тіркелмей тұрып жіберген. Оған қоса `localStorage` mirror синхронды, ал IndexedDB асинхронды болғандықтан, mirror жаңарғанын ғана тексеріп reload жасау аяқталмаған IDB транзакциясын үзіп, ескі күйге (күндік мақсат 30 не жалғасып жатқан тест) әкелуі мүмкін еді. Тест енді reload-тен кейін бет мазмұны көрсетілген нақты app view-ді күтеді. Екі сақтау көшірмесіне де монотонды revision жазылады; localStorage revision-і IndexedDB-ден жаңарақ болса, reload толық жаңарақ прогресті қалпына келтіріп IDB-ге қайта жазады. IndexedDB writer transaction өңдегіштерін request жасалғанға дейін тіркейді. Browser test daily goal, жоспар және review нәтижесінің нақты IDB commit-ін күтеді, одан кейін ескі IDB/жаңа mirror жағдайын әдейі модельдейді. 45 минут және review жинағының күтілетін нәтижелері өзгерген жоқ.

## Браузер тексеріс матрицасы

| Аумақ | Күтілетін нәтиже | Мәртебе |
| --- | --- | --- |
| Public build және пән карточкалары | Барлық 16 пән көрінеді; мақұлданбаған сұрақ пайдаланылмайды | PASS: карточкалар көрінеді; 0 approved болғандықтан public subject practice және combo disabled, сұрақ JSON файлдары жоқ |
| Private Preview практикасы | Әр дайын нұсқа 20 бірегей сұрақпен жұмыс істейді | PASS: 160 checked нұсқа Chrome regression арқылы орындалып, қайта тапсырылды |
| Толық ҰБТ форматы | Барлық 12 combo, 120 сұрақ/140 ұпай generator және интерфейс ағыны | PASS: 12 generator unit fixture; browser lifecycle тек уақытша синтетикалық fixture-мен. Нақты тесті бастау BLOCKED: 0 approved, 0 matching/multiple-select source-verified; Private Preview де approval-ды айналып өтпейді |
| Responsive 320/390/768/1440 px | Негізгі бетте көлденең overflow жоқ | PASS: Chrome public artifact smoke |
| Аяқтау диалогы | Focus, Tab циклі, Escape, opener-ге focus қайтуы | PASS: Chrome regression; толық WCAG 2.2 AA аудиті емес |
| Пернетақта/экран оқу құралы | Көрінетін focus, логикалық реттілік, нәтиже хабарламасы | PARTIAL: dialog keyboard regression бар; screen-reader/толық WCAG audit қалды |
| Онлайннан кейін offline | Shell/нұсқаулық ашылады; қаралған пән JSON-ы бар болса тест жалғасады | NOT RETESTED: service-worker cache unit test бар; end-to-end offline browser сценарийі осы қорытындыда іске қосылмады |
| Тестті сақтау/қалпына келтіру | Жауап, белгі, пән және таймер қайта ашылады; үзіліп қалған жазу жаңа mirror-ден қалпына келеді | PASS: Chrome reload regression нақты commit пен әдейі ескіртілген IDB recovery-сін тексереді; Safari/Firefox қалды |
| Тарих кітапханасы | 100+100 оқиға, іздеу/ғасыр, флеш-карта және жаттау тесті | PASS: 200 дерек unit test; Chrome кітапхана навигациясы және фильтр |
| Кітапхана флеш-карталары | Пәндік тақырып және жауапты көріну/келесі картаны ауыстыру | PASS: Chrome topic flashcard reveal |
| Қауіпсіздік review | XSS/import/storage/public-private оқшаулану және secret exposure | PASS: read-only security review high-confidence vulnerability табылған жоқ |
| Импорт/экспорт/тазалау | 5 MB-тан асқан не қате файл қабылданбайды; тазалау ескертеді | PARTIAL: тексеру логикасы бар; барлық браузерлік тармақ қолмен сыналмады |
| Сұрақ қатесін хабарлау | Жеке дерексіз мәтін жасалып, жергілікті сақталып, көшіріледі | PARTIAL: UI бар; сыртқы жеткізу/қабылдау сервері жоқ |
| IndexedDB қолжетімсіз/ескі mirror | localStorage fallback; жаңа mirror үзіліп қалған IDB жазуын қалпына келтіреді | PASS: unit precedence tests және browser recovery regression |
| Public сұрақ JSON | JSON маршруттары unapproved мазмұн бермейді | PASS: check:build; 0 approved болғандықтан барлық 16 банк файлы алынып тасталды |
| Нәтиже тарихы | 40 тесттен кейін жаңа әрекет жоғалмайды | PASS: 55 әрекеттік unit test |
| Build/SEO | Админ/аудит дерегі жинаққа кірмейді; 18 canonical URL дұрыс | PASS: локал build және check:build |
| Ашық/қараңғы түс режимі | Қолмен ауысып, бет қайта жүктелгенде сақталады | PASS: public build-де ауыстыру және reload persistence; mobile және assistive-technology QA әлі қажет |
| Safari/Chrome/Firefox | Үшеуінде де негізгі қызметтер жұмыс істейді | PARTIAL: Chrome тексерілді; Safari/Firefox толық регрессиялық QA күтіп тұр |

Бұл тексерістер платформаның жариялауға дайын екенін, толық мазмұн сапасын немесе WCAG толық сәйкестігін дәлелдемейді.


## P0 браузерлік регрессия

`npm run build`, `npm run check:build`, `npm run build:private-preview` және `npm run test:browser` командаларын ретімен орында. Node 24 және Chromium/Chrome керек; тест PATH пен macOS стандартты орнын өзі іздейді, басқа бинарь үшін `CHROMIUM=/path/to/chrome` бер. Серверлер тек loopback мекенжайына байланысады.

Тексеріс барлық 16 пән карточкасын ашады; Private Preview-дегі 160 checked нұсқаны бастау/аяқтау/қайта орындауды және әр нұсқадағы 20 бірегей сұрақты тексереді. Бұған қоса нақты нәтиже негізіндегі статистика, әлсіз тақырып ұсынысын кестеге қосу, орындалған оқу минуттарын есептеу, retry жинағы мен spacing күйін reload-дан сақтау, күндік мақсат және 14 күндік интерактивті график тексеріледі. Толық форматқа 12 профиль комбинациясы, уақытша 120 сұрақ fixture, пән ауыстыру, single/multiple/matching жауаптары, IndexedDB autosave және timer reload қалпына келуі қамтылған. Бұл UI сынағы production-тағы толық режимді ашпайды: full exam үшін нақты сұрақтар әлі expert-approved болуы шарт. 320/390/768/1440 px өлшемдерінде progress, schedule және public test бетіндегі overflow тексеріледі. Dialog focus/Tab/Escape, public/private disabled күйі және approved-only JSON қақпасы қамтылған.
