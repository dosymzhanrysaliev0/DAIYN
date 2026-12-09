# DAIYN техникалық және UI/UX аудиті

Күні: 2026-12-09
Аудит тармағы: `p0/subject-practice`
Қамту: Git diff, public/private build оқшаулауы, сұрақ JSON-дары, IndexedDB/localStorage прогресі, браузер және автоматты тесттер.

## Қорытынды

- 16 пәнде 3050 сұрақ бар: 3000 `source-verified`, 50 `draft`, 0 `approved`. Сұрақ банктеріне өзгеріс енгізілмеді.
- Public build `approved` сұрақтарын ғана жинайды. Қазір approved саны нөл болғандықтан, public `dist/data/questions/*.json` файлдары жоқ; build тексерісі мен браузер HTTP тексерісі сұрақ файлдарына 404 қайтаратынын растауы тиіс.
- `source-preview` және `private-preview` build режимдері тексерілген сұрақтармен жұмысын сақтайды. Private preview noindex; локал preview сервері loopback-та ғана тыңдайды.
- Public build-дегі combo және жеке пән практикасы мақұлданған мазмұн жеткіліксіз кезде басталмайды. Бұл unapproved сұрақты JSON немесе UI арқылы пайдалануды болдырмайды.
- Прогресс IndexedDB-де қалады; localStorage тек сақтық mirror/fallback. Бұрынғы IndexedDB мәні ескі mirror мәнінен басым; бұл басымдық пен IDB unavailable fallback unit test-пен қамтылған.
- Chrome браузер регрессиясы 150 preview нұсқасын, test reload/таймерін, 320/390/768/1440 px public layout-ты және finish dialog-тың focus/Tab/Escape әрекеттерін тексереді.
- Кітапхананың тарихи дерекқоры 200 оқиғадан тұрады; екі пәнге 100-ден бөлініп, іздеу/ғасыр сүзгісі, флеш-карта және 10 сұрақтық жаттау тесті browser regression-пен тексерілді.
- Толық ҰБТ конфигі 2026-12-06 бақылау күніне және 2026 formatYear мәніне сәйкестендірілді. 120/140/240 және Rule 18 synthetic full-exam тесті unit test-пен өтеді.
- LEVEL 6 қауіпсіздік reviewінде XSS/import/storage/public-private isolation бойынша high-confidence vulnerability табылмады. Бұл автоматты review құқық, мазмұн және толық WCAG аудиторын алмастырмайды.

## Preview және public режимдері

| Build | Дерек және рұқсат | Нәтиже |
|---|---|---|
| `npm run dev` / `--source-preview` | Source-verified тексеру нұсқалары; status экранда көрсетіледі | 150 checked нұсқа, дерек source `site/data` ішінде қалады |
| `npm run build:private-preview` | Checked мазмұн және noindex | 150 нұсқа сақталған; `preview:private` loopback-та қызмет етеді |
| `npm run build` | Тек `approved` жазбалар | Қазір мақұлданған сұрақ жоқ; барлық сұрақ банкінің JSON файлы public артефакттан алынады |

`npm run check:build` source bank-тегі approved ID тізімін public артефактпен салыстырады; әр жазбаның status-ы approved екенін және нөл approved пәнде JSON файлы жоқтығын растайды. Browser test public URL-дерден де сол нәтижені тексереді. Source JSON файлдары тек оқылады, өзгертілмейді.

## Прогресті сақтау

- IndexedDB schema/database нұсқасы мен `student-state` кілті өзгермеді.
- Бұрынғы localStorage жазбасы бар болса да, IndexedDB дерегі бар кезде IDB нұсқасы басым; сәтті оқылған прогресс localStorage mirror-ін жаңартады.
- IDB unavailable болғанда localStorage fallback қалады.
- `clearSavedProgress()` коды екі қойманы да тазартады; экспорт/импорт және schema cleaning бұрынғы форматты қолдайды.
- Unit tests: localStorage fallback, IDB vs ескі mirror precedence, 55 attempts және active-test қалпына келтіру қамтылған.
- Chrome browser test белсенді тесттің жауаптары мен таймері reload-дан кейін қалпына келетінін тексереді.

## Тексеру нәтижесі

| Команда | Нәтиже |
|---|---|
| `npm test` | 31/31 pass |
| `npm run lint` | 51 JavaScript модулі және 3 HTML құжаты pass |
| `npm run typecheck` | pass |
| `npm run validate` | 16 пән, 3050 сұрақ; 0 approved |
| `npm run coverage` | 16 пән, 103 ресми бөлім, 3050 жазба; 0 approved |
| `npm run build` | 18 бет; public build pass |
| `npm run check:build` | Canonical/sitemap/robots/JSON-LD және approved-only JSON pass |
| `npm run build:private-preview` | 18 бет, noindex; pass |
| `npm run test:browser` | Chrome қолжетімді болғанда 150 checked preview нұсқасы және public/private regression pass |

## Қалған тексерулер

- Safari, Firefox және assistive technology арқылы толық тексеріс жасалмаған.
- WCAG 2.2 AA contrast/screen-reader аудиті, толық offline сценарий және үлкен импорт браузер QA қажет.
- Сұрақтардың пәндік дұрыстығы, семантикалық ұқсастығы, дереккөздері мен қайта пайдалану құқықтары автоматты build/test-пен расталмайды; human review қажет.
- Бұл аудит жариялауға рұқсат емес. Push, merge және deploy жасалмаған.
