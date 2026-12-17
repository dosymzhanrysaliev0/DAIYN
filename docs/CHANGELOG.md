# Changelog

## 2026-12-17 · 13.1 · 16 пән бойынша 1 240 сұрақ / 62 нұсқа

- `scripts/generate-expansion.mjs` генераторы барлық 16 пәнге 62 жаңа пәндік нұсқа (1 240 авторлық сұрақ) қосты. Әр нұсқада 20 сұрақ және 10/6/4 күрделілік үлесі бар; барлық сұрақ `source-verified`, лицензиясы `unresolved`, адам сараптамасы жоқ.
- Қор 5 056 жазбаға жетті: 5 005 `source-verified`, 51 `draft`, 0 `approved`; 4 820 practice-eligible сұрақ, 241 жергілікті Preview нұсқасы. Әр пәнде 239–419 сұрақ бар.
- Бір-біріне ұқсас prompt-тар, қайталанатын жауап нұсқалары, cross-subject prompt қайталануы және officialSection сәйкестігі түзетілді. `findDuplicatePrompts` барлық банк бойынша 0 қайталану көрсетті.
- `npm test` (48), lint, validate, coverage, public/source/private build, build тексеруі және Chromium-да 241 нұсқалық регрессия өтті; `audit:similarity` 3 218 кандидатты жаңартты — бұл адам сараптамасын күтетін эвристикалық тізім.
- Public build approved-only күйінде қалды; 0 approved болғандықтан жария практика мен толық ҰБТ әлі қолжетімсіз. Жариялау, push және deploy жасалмады.

## MEJE · Орыс тілінің 11-нұсқасы

- Орыс тілінен оқырманға бейімдеу, тәжірибе қорытындысы, нұсқаулық және редакторлық шешім туралы төрт мәтін мен 20 сұрақ қосылды.

## MEJE · Қазақ әдебиетінің 11-нұсқасы

- Көркем мәтіннің композициясын, лирика мен драманы талдауға арналған төрт авторлық үзінді және 20 сұрақ қосылды.

## MEJE · Қазақ тілінің 11-нұсқасы

- Төрт авторлық оқылым мәтіні және дәлел, сөз қолданысы, грамматика мен тұжырымды тексеретін 20 тапсырма қосылды.

## MEJE · Мақсат пен кітапхана

- Кабинет таңдалған пән жұбы бойынша толық ҰБТ ұпайларының өзгерісін және мақсатқа дейінгі айырманы көрсетеді.
- Кітапханадағы толық мәтінді іздеу кеңейді, төрт конспект қосылды. Флеш-карталарда 16 пән бар және пән сүзгісі енгізілді.

## MEJE · Дүниежүзі тарихы және ағылшын тілі

- Сонгай, Сахара саудасы және Атлант байланыстары бойынша 20 сұрақ пен төрт авторлық ағылшын мәтініне 20 сұрақ қосылды. Екі пәннің де 11-нұсқасы жабық жинаққа кірді.

## MEJE · Қазақстан тарихының 11-нұсқасы

- ҰТО-дан бұрын сақталған хронология негізінде 20 авторлық сұрақ қосылды. 11-нұсқа алғаш рет жабық Preview қорына кірді.
- Жария жинақта жарамды контент қоры бос кезде диагностика мен жеке жаттығуды бастау қолжетімсіз екені көрсетіледі.

## MEJE · Жеке дайындық

- Пәндік диагностика, тақырып және күрделілік сүзгісі, әлсіз тақырыпқа жеке жаттығу қосылды. Қолданыстағы тест сессиясы, қате сұрақ кезегі және жергілікті сақтау қолданылды.
- Кабинет емтихан күнін сақтайды, кесте алдағы күндердің оқу уақытын нәтижелерге сәйкес ұсынады.
- Нәтижелерде апталық және айлық график пен салыстырмалы тесттерді таңдау бар.

## 2026-12-14 · MEJE Beta 1.0

- MEJE redesign мен жаңартылған p0 тармағын біріктірді. Басты бет, пән мен нұсқа таңдау, сұрақ картасы және пәндік ұпай жолақтары жаңарды.
- Кітапханаға оқу материалының атауы, пәні және тақырыбы бойынша іздеу мен пән сүзгісі қосылды.
- Пәндік нұсқалардың техникалық шегі 25-ке көтерілді. Информатикаға Python CSV бойынша 20 авторлық сұрақ қосылды. Жауаптар Python 3.13 құжаттамасымен және жергілікті орындалумен салыстырылды.

## 2026-12-14 · MEJE redesign · R3

- `npm run check:full` толық өтті: 43 unit test, lint, typecheck, question validation, public/source/private build, build boundary және Chromium browser regression.
- Басты бет, барлық студент көріністері, пән guide, privacy және local admin үшін MEJE brand/system тексерілді; пән карточкалары тек ат пен «20 сұрақ» көрсетеді.
- Қор, емтихан логикасы, 16 пән, 167 local Preview нұсқасы, 12 жұп, IndexedDB/localStorage форматтары және public approved-only қорғаныс сақталды.
- Жария push, merge немесе deployment жасалмады; жұмыс тек `feature/meje-redesign` тармағындағы жеке worktree-де сақталды.

## 2026-12-14 · MEJE redesign · R2

- Қолданушы беттерінің барлық негізгі көріністеріне MEJE shared design tokens қолданылды; тест, нәтиже, профиль, кітапхана, кесте және auth көріністері бар CSS жүйесін пайдаланады.
- PWA/privacy және subject-guide беттері MEJE brand/metadata ережесіне көшірілді; пән тізімінің карточкалары тек атау және «20 сұрақ» көрсетеді.
- Жергілікті admin interface қараңғы MEJE палитрасымен жаңартылды және public build шекарасынан шықпады.
- Browser suite-қа MEJE title, 16 пән карточкасы және пән карточкасында дәл «20 сұрақ» болуы тексерісі қосылды.
- `npm run check:changed` қайталап өтті және R2 жергілікті commit-ке сақталды.

## 2026-12-14 · MEJE redesign · R1

- Изолированды `feature/meje-redesign` worktree-де негізгі MEJE UI кірпіштері іске қосылды: фон #101114, карточка #191C22, жиек #292D36, мәтін #F5F6F8 және accent #8CA5F5 қолданылды.
- Басты бет Linear-стиліндегі минимал құрылымға көшті; Inter-compatible жүйелік қаріп, 60 px негізгі батырмалар, SVG навигация, жүйелік/жарық/қараңғы режим және mobile bottom navigation сақталды.
- PWA/metadata/бірінші бет бренді MEJE деп жаңартылды. Пән карточкалары тек пән атауы мен «20 сұрақ» көрсетеді.
- IndexedDB/localStorage дерек кілттері мен емтихан/прогресс логикасы өзгертілмеді.
- `npm run check:changed` өтті: 43 unit test, lint, typecheck, public/private build, 16 пән, 167 нұсқа, 12 combo және browser regression.

## 2026-12-14 · LEVEL 5 · English + World History толық симуляциясы

- Қолданыстағы толық ҰБТ механизмін қайталамай, браузер регрессиясын нақты `Ағылшын тілі + Дүниежүзі тарихы` комбинациясына бекіттім. Private Preview-де 120 сұрақ, 140 балл, 240 минут және 70/30/10/10 тапсырма түрлері бар; жаңа сұрақ қажет болмады.
- Жабық Preview туралы мәтін нақтыланды: `source-verified` — сарапшы мақұлдауы емес; нәтиже ресми ҰБТ нәтижесі саналмайды. Public approved-only қақпасы өзгерген жоқ.
- Chromium сценарийі комбинацияны басынан аяғына дейін тапсырды: пәндер арасында өту, бірнеше жауап, сәйкестендіру, контекст, autosave, офлайн жалғастыру, таймер, аяқтау және 120 жауапты қате талдау. 12 комбинацияның ортақ жоспар/дайындық тексерісі сақталды.
- `npm run check:full` өтті: 43 тест, lint/typecheck, data validation, public/source/private build шекарасы және Chromium-да 16 пән картасы, 167 нұсқа, 12 комбинация дайындығы мен толық 120 сұрақтық симуляция тексерілді.

## 2026-12-14 · 13.1 математика пәнінің 11-нұсқасы

- Планиметрияға сүйір және доғал бұрышты үшбұрыштар бойынша 20 авторлық сұрақ қосылды. OpenStax Precalculus 2e §§8.1–8.2-дегі синустар заңы, косинустар заңы және Герон формуласы ашылып салыстырылды; есептер қайта шығарылды.
- Жаңа prompt-тарды математика банкінің басқа нұсқаларымен 0.72 шекті жергілікті ұқсастық эвристикасымен салыстырғанда 11-нұсқадан кандидат шықпады; бұл семантикалық сарапшы шолуы емес. Лицензия шешілмеген, адам сараптамасы қажет, `approved` берілмеді.
- Математика 220 eligible/11 нұсқаға жетті. Қазір жеті пән 220-дан, қалған тоғыз пән 200-ден; жалпы 3340 eligible/167 local Preview. 13.1 межесіне 1460 сұрақ/73 нұсқа қалды.
- `npm run check:changed` өтті: 43 тест, lint/typecheck, validate, coverage, public/private build шекарасы және Chromium-да 167 нұсқаны орындау/қайта тапсыру регрессиясы. Бұл толық релиз аудиті емес.

## 2026-12-14 · 13.1 биологияның 11-нұсқасы

- Биологияға популяция демографиясы, санау әдістері, кеңістіктік таралу және тірі қалу туралы OpenStax Biology 2e материалдарымен салыстырылған 20 авторлық сұрақ қосылды. Нұсқа 10/6/4 күрделілік үлесі мен ресми бөлім талабын сақтайды.
- Жаңа prompt-тарды биология банкінің өзге сұрақтарымен салыстырған 0.72 шекті жергілікті ұқсастық эвристикасы кандидат таппады; бұл семантикалық сарапшы шолуын алмастырмайды. Лицензия шешілмеген, адам сараптамасы қажет, `approved` берілмеді.
- Биология 220 eligible/11 нұсқаға жетті. Қазір алғашқы алты пән 220-дан, қалған 10 пән 200-ден; жалпы 3320 eligible/166 local Preview. 13.1 межесіне 1480 сұрақ/74 нұсқа қалды.
- `npm run check:changed` өтті: 43 тест, lint/typecheck, validate, coverage, public/private build шекарасы және Chromium-да 166 нұсқаны орындау/қайта тапсыру регрессиясы. Бұл толық релиз аудиті емес.

## 2026-12-14 · 13.1 химияның 11-нұсқасы

- Химияға радиоактивті ыдырау, ядролық теңдеулер және радиоизотоптарды қолдану бойынша OpenStax Chemistry 2e дереккөздерімен салыстырылған 20 авторлық сұрақ қосылды. Нұсқа 10/6/4 күрделілік үлесі мен ресми бөлімдерді сақтайды.
- Жаңа prompt-тарды химия банкінің өзге сұрақтарымен салыстырған 0.72 шекті жергілікті ұқсастық эвристикасы кандидат таппады; бұл семантикалық сарапшы шолуын алмастырмайды. Лицензия шешілмеген, адам сараптамасы қажет, `approved` берілмеді.
- Химия 220 eligible/11 нұсқаға жетті. Қазір алғашқы бес пән 220-дан, қалған 11 пән 200-ден; жалпы 3300 eligible/165 local Preview. 13.1 межесіне 1500 сұрақ/75 нұсқа қалды.
- `npm run check:changed` өтті: 43 тест, lint/typecheck, validate, coverage, public/private build шекарасы және Chromium-да 165 нұсқаны орындау/қайта тапсыру регрессиясы. Бұл толық релиз аудиті емес.

## 2026-12-14 · 13.1 географияның 11-нұсқасы

- Географияға NOAA материалдарымен салыстырылған тасу-қайту, Ай мен Күннің тасу күші және жағалау суын өлшеу/болжау туралы 20 авторлық сұрақ қосылды. Нұсқа 10/6/4 күрделілік үлесі мен үш ресми бөлімді қамтиды.
- Жаңа prompt-тарды сол пәннің өзге сұрақтарымен салыстырған 0.72 шекті ұқсастық эвристикасы кандидат таппады; бұл семантикалық сарапшы шолуын алмастырмайды. Лицензия шешілмеген, адам сараптамасы қажет, `approved` берілмеді.
- География 220 eligible/11 нұсқаға жетті. Қазір алғашқы төрт пән 220-дан, қалған 12 пән 200-ден; жалпы 3280 eligible/164 local Preview. 13.1 межесіне 1520 сұрақ/76 нұсқа қалды.
- `npm run check:changed` өтті: 43 тест, lint/typecheck, validate, coverage, public/private build шекарасы және Chromium-да 164 нұсқаны орындау/қайта тапсыру регрессиясы. Бұл толық релиз аудиті емес.

## 2026-12-14 · 13.1 физиканың 11-нұсқасы

- Физикаға индукция, Ленц заңы, трансформаторлар және электромагниттік толқындар бойынша 20 авторлық сұрақ қосылды; үш ресми бөлімге 8/6/6, күрделілікке 10/6/4 үлесі сақталды.
- Жауаптар OpenStax University Physics Vol. 2 бөлімдерімен салыстырылды, есептеулер қайта шығарылды. Лицензия шешілмеген және адам сараптамасы қажет; `approved` берілген жоқ.
- Физика 220 eligible/11 нұсқаға жетті. Жалпы қор 3260 eligible/163 local Preview; алғашқы үш пән 220-дан, қалған 13 пән 200-де. 13.1 межесі әлі аяқталған жоқ.
- `npm run check:changed` өтті: 43 тест, lint/typecheck, validate, coverage, public/private build және Chromium браузер регрессиясы. Бұл толық релиз аудиті емес.

## 2026-12-14 · 13.1 оқу сауаттылығының 11-нұсқасы

- Оқу сауаттылығына алты авторлық мәтін тобы арқылы 20 контекстік сұрақ қосылды; топ өлшемдері 2/2/3/3/5/5, күрделілік үлесі 10/6/4.
- Жауап кілттері әр мәтінмен салыстырылды; ҰТО-ның ресми спецификациясы тек контекстік тапсырма пішініне қолданылды. Лицензия шешімі мен адам сараптамасы қажет, `approved` берілген жоқ.
- Оқу сауаттылығы 220 eligible/11 нұсқаға өсті. Жалпы қор 3240 eligible/162 local Preview; математикалық сауаттылықпен бірге 220-ға жетті, қалған 14 пән 200-де. 13.1 межесі әлі орындалған жоқ.
- `npm run check:changed` өтті: 43 тест, lint/typecheck, validate, coverage, public/private build және Chromium браузер регрессиясы. Бұл толық релиз аудиті емес.

## 2026-12-14 · 13.1 математикалық сауаттылықтың 11-нұсқасы

- Төрт ресми 2026 бөлімге бес-бестен 20 авторлық сұрақ қосылды; нұсқа 10/6/4 A/B/C үлесімен, дәл 20 бірегей сұрақпен жергілікті Preview үшін жарамды.
- Жауап кілттері OpenStax-тың тиісті математика және статистика бөлімдерімен салыстырылды. Лицензия шешімі pending, адам сараптамасы қажет, `approved` мәртебесі берілген жоқ.
- Математикалық сауаттылық 220 eligible/11 нұсқаға өсті; жиынтық 3220 eligible/161 local Preview. Қалған 15 пәннің әрқайсысы 200 eligible күйінде, сондықтан 13.1 межесі орындалған жоқ.

## 2026-12-14 · 13.1 контент сапасын түзету

- Локал ұқсастық кандидаттары арқылы seed сұрақтарын қарап, 10 пәндегі қайталануға тым жақын тапсырмаларды басқа дағдыға ауыстырдым; дереккөз claim-дері қайта тексерілді.
- Тест әр seed-тің нормализацияланған prompt-ы басқа банк сұрақтарымен дәл қайталанбауын тексереді. Бұл семантикалық сараптаманы алмастырмайды.
- Seed-тер нұсқасыз және approved емес күйде қалды; practice-eligible 3200 сұрақ пен 160 нұсқа өзгерген жоқ. 13.1 межесі әлі орындалмаған.

## 2026-12-13 · 13.1 контентті тең бөлу

- 16 пәннің әрқайсына бір авторлық seed қосылды; әрқайсысында ішкі тақырып, оқу мақсаты және ресми спецификацияның нақты бөлімі бар. 15 сұрақ дереккөзбен салыстырылып `source-verified`, оқу сауаттылығының біреуі `draft` күйінде. Барлығында `practiceVariant` жоқ.
- Coverage есебі 3436 жалпы жазба, 51 draft және 3385 source-verified деп көрсетеді; 3200 eligible сұрақ және 160 жергілікті дайын нұсқа сақталды. Сарапшы мақұлдаған сұрақ әлі 0.

## 2026-12-13 · Қолжетімділік және пән беттері

- Пәндік practiceVariant техникалық шегі 10-нан 15-ке көтерілді; алғашқы 10 дайын нұсқа өзгеріссіз, 11–15 тек 20 бірегей eligible сұрақ пен 10/6/4 үлесі орындалса ғана дайын болады. Қолданыстағы банктерге сұрақ не мәртебе қосылған жоқ.
- `npm run status` және coverage есебі жалпы банк санынан бөлек пәндік практикаға тіркелген source-verified/approved сұрақтарды көрсетеді; нұсқасыз жазбалар квотаға қосылмайды.
- Admin Panel-де сарапшы қарауына арналған бөлек кезек пен адам тексеретін мәтіндік ұқсастық кандидаттары қосылды. Уақытша сұрақпен JSON импорт/экспорт, жоюды болдырмау, растаумен жою және undo тексерілді; public build шекарасы сақталды. Сұрақ банктері мен мәртебелері өзгертілмеді.

- Пернетақтадағы бірінші Tab негізгі мазмұнға өту сілтемесін көрсетеді. Бейіндік жұптардың сілтемелері тиісті пәнге ашады. Пәндер бетінде сұрақтардың нақты саны көрсетіледі.
- Әзірлеу және Private Preview беттерінде іздеу жүйесіне бір ғана `noindex` нұсқауы беріледі.
- Тарих дерегі кітапхананың сол бөлімі ашылғанда жүктеледі. Firefox-та тест таңдау бетінің бастапқы көлемі бір сынақта шамамен 30% азайды.
- Жергілікті кабинетке Google және email арқылы кірудің, аккаунттан шығудың және демо аккаунтты жоюдың прототипі қосылды. Қонақтың оқу деректері сақталатыны браузерде тексерілді.
- Firebase, Supabase және Cloudflare тегін тарифтері үш жүктеме көлемінде салыстырылды.
- Оқу кабинетіне жергілікті мақсатты балл мен бейіндік пән жұбы қосылды. Көшірме мен бұрынғы оқу тарихын сақтау тексерілді.
- Сұрақтар үшін бөлек жергілікті әкімшілік панель қосылды. Редакция, нұсқа таңдау, жою/қайтару, қате кезегі және резервтік JSON тексерілді.
- Кітапханада 16 пәннің конспектісі мен квадрат теңдеу формулалары бар. Тарих бойынша жаттау тесті қорытынды шығарады, ал оқиғаларды біртіндеп ашуға болады.
- Тарих қоры ҰТО кестелеріне сүйенген 200 қысқа жазбаға көшті. Карточка күнді жасырады. Жауап нұсқаларында нақты күндер, жылдар, аралықтар және ғасырлар ажыратылады.
- Chrome-да оқу көшірмесі бөлек профильде қалпына келтірілді. Жоба көшірмесіне автоматты тексеріс конфигурациясы қосылды.
- Жергілікті preview қорғаныс тақырыптарымен қызмет көрсетеді. Мобильді навигация мен ашық түстің контрасты күшейтілді, пернетақта фокусы жаңа сұраққа өтеді.
- Codex/Copilot жұмысына қысқа жоба картасы, Copilot нұсқауы және VS Code reusable prompts қосылды. Status пен coverage есебі банктер мен негізгі readiness функцияларынан AI-сіз есептеледі.
- `check:quick`, өзгеріске қарай scoped `check:changed`, интеграция/релизге арналған `check:full`, checkpoint және loopback Private Preview командалары қосылды. Екі агенттің жұмысы бөлек worktree-де орындалады; сайт, дизайн, сұрақтар және олардың мазмұны өзгерген жоқ.
- LEVEL 7-нің бір экрандық демо таңдауы жеке кіру/тіркелу/парольді қалпына келтіру интерфейсіне айналды. Email жіберілмейді/сақталмайды, пароль өрісі жоқ; Google мен email тек local UI прототипі. Қонақ режимі мен оқу прогресі өзгермейді.
- LEVEL 8 жеке кабинетіне нақты тест саны, орташа нәтиже, оқу минуттары, соңғы тест тарихы және алдағы оқу жоспары біріктірілді. Бұрыннан бар балл/пән жұбы мен күндік мақсат баптаулары қолданылады; деректер құрылғыда қалады.

## 2026-12-12 · Master Goal 6.0

- Жергілікті `p0/subject-practice` тармағы үшін тұрақты жоспар, жалғастыру нүктесі және тапсырмалар кезегі енгізілді.
- Қолданыстағы 16 пәндік қор, толық ҰБТ және жеке оқу нәтижелері жаңа деңгейлер кестесіне енгізілді.
- Әзірлеу, жабық қарау және жария жинақтары үш бөлек бумаға көшірілді. Автоматты тексеріс үшеуінің сұрақ қорын және іздеу жүйесі баптауын салыстырады.
- Chromium регрессиясы толық ҰБТ-ны жергілікті сервер өшкен кезде қайта ашып, жауаптарды қалпына келтіруді және нәтижені сақтауды тексереді.

# 2026-12-07 · Қайталанбайтын пән тесті және түс режимі

- Қор 20 мақұлданған, бірегей сұрақ пен 10/6/4 қиындық үлесіне жетпейінше пән 20 сұрақтық тізімде көрінбейді. Қазіргі 16 пәннің ешқайсысы дайын емес.
- Қайталанатын draft үлгілерден тест жасайтын бұрынғы жол алынып тасталды; практикаға арналған материалдар тест әрекеттерінен бөлек қалады.
- Қолмен ауыстырылатын ашық/қараңғы түс режимі қосылды; таңдауы браузерде сақталады, барлық бірінші тарап беттерінде қолданылады.
- Бір пәндік тесттің сұрақ жинағышы үшін 10/6/4, unique ID/prompt және draft-ты өткізбейтін unit test-тер қосылды.
- Ескі сақталған пән тесті жаңа ережеге сай болмаса қайта ашылмайды; сол құрылғыдағы жауап деректері автоматты өшірілмейді.
- 26 unit test, lint/typecheck/validate, coverage, build және 18 бетке check:build өтті. Браузерде тест таңдауы, кітапханаға өту және негізгі/пән беттеріндегі түс режимі тексерілді.

# 2026-12-06 · Phase 2 question quality and subject coverage

- Added a generated 103-section coverage report across all 16 official 2026 NTC specifications, with honest draft/review/approval, difficulty, task-type and per-topic counts.
- Added metadata gates for subtopic, learning objective, explanation and exact official section before a question can leave draft status.
- Added an answer-key-position distribution diagnostic that only evaluates sufficiently large reviewed candidate pools; the current bank is too small to assess.
- Verified the current multi-select Rule 18 scoring reference, task quotas and 120/140/240 builder with unit tests and synthetic fixtures; no unverified future NTC changes were assumed.
- Added static subject guide pages, generated sitemap metadata, and local build checks; all 18 generated public pages pass canonical/robots/structured-data checks.
- Added a no-deploy GitHub Actions quality-workflow scaffold. It has not run because the project has no Git remote.
- Corrected review/import/production audit notes. All 50 current examples remain draft; no questions were invented or promoted to unlock full exams.
- Fixed the test chooser crash caused by a missing subject icon helper, bumped the app script URL and service-worker cache, and verified navigation, subject selection, and offline shell/page reload in the local browser.
- Full practice and full exam remain blocked by missing approved content; no hosting, payment, API, or database was added.

## 2026-12-06 · Schedule and interaction reliability pass

- Made empty schedule days compact, added previous/next/current-week controls, a weekly task summary, and a quick-add action on selectable dates.
- Added clear completion/reopen states. The schedule validates real calendar dates, allows plans up to 90 days ahead, caps a day at six planned hours, and bounds the stored task list.
- Improved the visibility of completed tasks and responsive schedule controls at 390 px.
- Corrected invalid calendar-date filtering in imported progress and aligned the import-size message with the 5 MB limit.
- Added automated checks for action handlers, page navigation, real dates and the localStorage fallback; added cache-busted app/style URLs so browsers pick up the updated interface.
- Browser-tested schedule save/reload, completion, library lesson actions, combo test result review and mobile navigation in isolated app storage.

## 2026-12-06 · Contrast and dark theme correction

- Fixed dark-mode contrast on the header, sidebar, test and subject cards, answers, tables, schedule, forms, notices, and mobile navigation.
- Kept the light theme intact and brightened muted text, selected states, focus outlines, and disabled controls for readability.
- Bumped the offline shell cache so existing browsers can receive the corrected stylesheet instead of keeping an older cached version.
- Versioned the stylesheet URL and offline shell entry so an already-open local install bypasses a stale CSS cache immediately.
- Added a clear launch message and local-server link when the site is mistakenly opened as a `file://` page.

## 2026-12-06 · Local MVP architecture pass

- Split 50 sample questions across 16 subject JSON files; labeled each unverified as `draft`.
- Added 2026 exam reference metadata and disabled full exam modes while approved question counts are zero.
- Added static build/preview/validation/test/backup/admin commands and docs.
- Added IndexedDB progress persistence, migration fallback, import/export, local-only reports, offline shell and security headers.
- No publication, deployment, account setup, payment or external database connection.
