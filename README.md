# Дайын — тегін ҰБТ оқу демосы

Қазақ тіліндегі, тіркелусіз ҰБТ-ға дайындық MVP. Қазір шағын комбо демо, оқу конспектілері, кестелер, жеке оқу жоспары, жауаптарды талдау және құрылғыда сақталатын прогресс бар. Интерфейс static файлдардан тұрады; серверлік API, аккаунт, жарнама, аналитика, төлем немесе ақылы кітапхана жоқ.

## Қазір бар

- 16 пәннің бәрі және қысқа комбо сақталған. Математикалық сауаттылықта ғана қазір дереккөзбен салыстырылған 100 сұрақтан тұратын бес жергілікті нұсқа бар; қалған 15 пәнде бұл көлем әлі дайын емес. Карточкада пән атауы мен «20 сұрақ» көрсетіледі; оны басқанда бес нұсқа ашылады. Дайын емес нұсқалар кездейсоқ сұрақпен толтырылмайды. Толық 120 сұрақтық комбо сақталған, іске қосылуы сарапшы мақұлдаған жеткілікті қорды қажет етеді.
- 15 сұрақтық комбо демо: үш міндетті пән мен таңдалған профильдік жұптан 3 сұрақтан; әр пәннен 3 сұрақтық жеке демо. Демо бағасы ресми ҰБТ балын көрсетпейді.
- Жауаптарды ауыстыру, белгілеу, тазалау және пәндер арасында тест уақытын тоқтатпай ауысу.
- Аяқталмаған тест, нәтижелер, жоспар және прогресс осы браузердің IndexedDB жадында сақталады.
- Сақталған прогресті экспорттау, импорттау және осы құрылғыдан тазалау.
- Кітапхана, қайталау кестелері, ресми ҰТО сілтемелері, пәндердің 2026 ресми бөлім беттері, 404 және құпиялық беті.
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
npm run admin -- help
npm run backup    # local source snapshot
npm run clean     # remove only this project's dist/
```

`SITE_URL=https://your-domain.example npm run build` generates a canonical URL, sitemap and optional HSTS header. Use a real domain only after legal, content, security and deployment approval. This repository does not deploy anything.

## Мазмұн шектеуі

Қазір 150 сұрақ бар: 50 `draft`, 100 `source-verified`, 0 `auto-validated`, 0 адам қараған, 0 сарапшы мақұлдаған. 100 сұрақ математикалық сауаттылықтың бес 20-сұрақтық нұсқасына бөлінген. Әр нұсқаның жауабы есеппен және ашық дереккөздегі ережемен салыстырылған; бұл пән сарапшысының мақұлдауы емес. Тек локал ортада қолдануға рұқсат етіледі. Қалған 15 пәнге 100 сұрақ пен бес нұсқа әзірлеу қажет. Мәліметтер [QUESTION_QUALITY.md](docs/QUESTION_QUALITY.md) және [SUBJECT_COVERAGE.md](docs/SUBJECT_COVERAGE.md) файлдарында. Толық ҰБТ форматы тек 2026 жылғы ресми анықтама; демо нәтижесі ҰТО балы емес.

## GitHub мәртебесі

`.github/workflows/quality.yml` тесттер мен жинақты тексеретін GitHub Actions workflow-ын іске қосады; онда сайтты жариялау қадамы жоқ. Құпия мәндер мен жергілікті файлдар `.gitignore` арқылы commit-тен шығарылады. Жобаға арналған private GitHub репозиторийін қосу және Codex Cloud-та ашу бойынша қадамдар [CODEX_CLOUD.md](docs/CODEX_CLOUD.md) құжатында. Сайт интернетке орналастырылмаған.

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
