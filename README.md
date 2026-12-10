# DAIYN — тегін ҰБТ-ға дайындық

Қазақ тіліндегі, тіркелусіз ҰБТ-ға дайындық платформасы. Қазір P0 кезеңі жүріп жатыр. Қазір шағын комбо демо, оқу конспектілері, кестелер, жеке оқу жоспары, жауаптарды талдау және құрылғыда сақталатын прогресс бар. Интерфейс static файлдардан тұрады; серверлік API, аккаунт, жарнама, аналитика, төлем немесе ақылы кітапхана жоқ.

## Қазір бар

- Source Preview және loopback Private Preview-де 160 дайын `source-verified` нұсқа бар: 16 пәннің әрқайсысында 10 нұсқадан. Әр нұсқа 20 бірегей сұрақтан және 10/6/4 күрделілік үлесінен тұрады. Public build тек approved сұрақтарды жинайды; қазір мақұлданғаны 0 болғандықтан, public артефактта сұрақ банкінің JSON файлдары жоқ.
- Preview режимінде 15 сұрақтық комбо демо бар: үш міндетті пән мен таңдалған профильдік жұптан 3 сұрақтан. Public build комбо мен жеке практиканы тек қажетті approved сұрақтар болғанда ашады. Демо бағасы ресми ҰБТ балын көрсетпейді.
- Толық емтихан генераторы ҰТО-ның 120 сұрақ/140 балл/240 минуттық жоспарын және 12 бейіндік жұпты қолдайды; есептеу және UI-дың сақтау/таймер ағымы тестте бар. Браузердегі толық цикл уақытша синтетикалық fixture-мен тексеріледі, нақты емтихан мазмұны емес. Толық режим Private Preview мен public-та тек барлық квотаға жететін сарапшы мақұлдаған сұрақтар болғанда ғана ашылады; қазір `approved` саны 0.
- Жауаптарды ауыстыру, белгілеу, тазалау және пәндер арасында тест уақытын тоқтатпай ауысу.
- Аяқталмаған тест, нәтижелер, жоспар және прогресс осы браузердің IndexedDB жадында сақталады; localStorage тек сақтық көшірме/fallback ретінде қолданылады.
- Жеке статистика: тест саны, орташа/ең жоғары үлес, дұрыс жауап, оқу уақыты, жоспар және қайталау кезегі тек сақталған нәтижелерден есептеледі.
- Соңғы 14 күннің интерактивті графигі: күнді таңдап, ұпай үлесін немесе оқу минутын қарайсың.
- Әлсіз тақырыптар мен дайындық ұсыныстары кемінде үш сұрақтық нақты тест нәтижесінен шығарылады; ұсынысты бір батырмамен апталық кестеге қосуға болады.
- Қате/жауапсыз сұрақтар жинағы құрылғыда сақталады және кезектегі не барлық сұрақты қайта тапсыруға мүмкіндік береді. Жинақ 100 сұрақпен шектеледі; толғанда жаңа қате қосылған сайын ең ескі жазба алмасады, бұл шек интерфейсте көрсетіледі. Дұрыс қайталаған соң аралық 3, 7, 14 және 30 күнге өседі; қате жауап аралықты қайтадан 1 күнге түсіреді.
- Күндік оқу мақсатын 15–120 минут аралығында таңдап, бүгін орындалған оқу минутымен салыстыр.
- Сақталған прогресті экспорттау, импорттау және осы құрылғыдан тазалау.
- Кітапхана, қайталау кестелері, ресми ҰТО сілтемелері, пәндердің 2026 ресми бөлім беттері, 404 және құпиялық беті.
- Кітапханада Қазақстан тарихынан 100 және дүниежүзі тарихынан 100 даталы оқиға, іздеу/ғасыр сүзгісі, флеш-карта және жаттау тесті бар.
- Кітапханада пәндік конспектілер, физика/химия/биология формулалық кестелері, ағылшын Present tense кестесі және тақырыптық флеш-карталар бар.
- Қате сұрақ туралы жеке дерексіз хабарлама: жазба құрылғыда қалады және иесіне жіберуге дайын мәтін көшіріледі; автоматты жеткізу жоқ.
- Қолмен ауыстырылатын ашық/қараңғы режим: таңдауың браузерде сақталады және сайттың негізгі, пән, құпиялық және қате беттеріне қолданылады.
- Бәсекелес өнімдердің тек ашық беттерін қарайтын, көшіруге емес функцияларды ойластыруға арналған [қысқа талдау](docs/COMPETITOR_ANALYSIS.md).
- Жергілікті сұрақ редакторы, JSON тексеру, қайталануды іздеу және өзгеріс журналы.

## Әзірлеу командалары

Қажет: Node.js 20 немесе жаңарақ; npm dependency жоқ.

```sh
npm run dev       # source preview: http://127.0.0.1:4173
npm test          # core unit tests
npm run lint      # JS syntax and basic HTML checks
npm run typecheck # JS syntax checks
npm run validate  # question banks and exam reference metadata
npm run coverage  # refresh docs/SUBJECT_COVERAGE.md from current bank/specs
npm run build     # static output in dist/; local canonical URL by default
npm run check:build # canonical links, sitemap, robots and structured data
npm run preview   # serve dist/ on 127.0.0.1:4173
npm run build:private-preview # dist-preview/, checked-content artifact with noindex
npm run preview:private       # serve dist-preview/ on loopback only
npm run test:browser          # test public/private artifacts with Chromium or Chrome
npm run admin -- help
npm run backup    # local source snapshot
npm run clean     # remove only this project's dist/
```

`SITE_URL=https://your-domain.example npm run build` generates a canonical URL, sitemap and optional HSTS header. Use a real domain only after legal, content, security and deployment approval. This repository does not deploy anything.

## Мазмұн шектеуі

Қорда 3250 сұрақ жазбасы бар: 3200-і `source-verified`, 50-і `draft`, сарапшы мақұлдағаны 0. Жетіспеген он пәнге дереккөздермен салыстырылған 200 авторлық сұрақ қосылып, әр пәнде 200 `source-verified` сұрақтан және 10 Preview нұсқасынан бар. Бұл мәртебе сарапшы мақұлдауы немесе лицензия шешімі болып саналмайды. Тарихи даталар мен толық ҰБТ логикасына тимедік. Ағымдағы контент күйі [сапа аудитінде](docs/QUESTION_QUALITY_AUDIT.md), [өндірістік аудитте](docs/PRODUCTION_AUDIT.md) және [жол картасында](docs/ROADMAP.md).

## GitHub мәртебесі

`.github/workflows/quality.yml` тесттер мен жинақты тексеретін GitHub Actions workflow-ын іске қосады; онда сайтты жариялау қадамы жоқ. Құпия мәндер мен жергілікті файлдар `.gitignore` арқылы commit-тен шығарылады. Қолданыстағы private GitHub репозиторийін және Codex Cloud жұмысын тексеру бойынша қадамдар [CODEX_CLOUD.md](docs/CODEX_CLOUD.md) құжатында. Сайт интернетке орналастырылмаған.

## Codex Cloud және телефоннан жалғастыру

Cloud ортасы desktop немесе web-та дайындалып, жарияланғаннан кейін оны Codex мобильді қолданбасындағы тапсырмаларға таңдауға болады. Бұл — Codex-тың жеке жұмыс ортасын сақтау; сайтты көпшілікке жариялау емес. Орнату, іске қосу және тексеру қадамдары [docs/CODEX_CLOUD.md](docs/CODEX_CLOUD.md) ішінде берілген.

## Құжаттар

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- [`docs/COSTS.md`](docs/COSTS.md)
- [`docs/SECURITY.md`](docs/SECURITY.md)
- [`docs/PRIVACY.md`](docs/PRIVACY.md)
- [`docs/DATABASE.md`](docs/DATABASE.md)
- [`docs/BACKUP.md`](docs/BACKUP.md)
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- [`docs/TESTING.md`](docs/TESTING.md)
- [`docs/ROADMAP.md`](docs/ROADMAP.md)
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md)
- [`docs/PRODUCTION_AUDIT.md`](docs/PRODUCTION_AUDIT.md)
