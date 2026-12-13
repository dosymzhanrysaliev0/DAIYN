# Кіру және синхрондау провайдерлері

2026-12-13 күні провайдерлердің ресми құжаттары қаралды. Бұл есеп қонақ режимі тегін және ашық қалады деген талапқа сүйенеді. Жергілікті прототип сыртқы кіру қызметіне тіркелмеген.

| Шешім | Google және email | Тегін тарифтің шегі |
| --- | --- | --- |
| Firebase Auth + Firestore | Google және email/құпиясөз қолдайды. Spark-та құпиясөзсіз email сілтемесіне тәулігіне 5 хат, email растауға 1000, құпиясөзді қалпына келтіруге 150 хат. Identity Platform қосылған Spark-та негізгі кіру әдістеріне тәулігіне 3000 белсенді пайдаланушы шегі бар. Базалық Auth үшін бұл жаңа шек қолданылмайды | Firestore: бір тегін дерекқор, 1 GiB дерек, тәулігіне 50 000 құжат оқу және 20 000 құжат жазу. Spark-ты бастау үшін төлем дерегі қажет емес |
| Supabase Auth + Postgres | Google кіруі және email қолдайды. Әдепкі пошта сервері тек жоба командасының рұқсат етілген мекенжайларына, сағатына 2 хат жібереді. Оқушыларға email кіру үшін жеке SMTP қажет | Free: айына 50 000 белсенді пайдаланушы, 500 MB дерекқор, 5 GB кэштелмеген және 5 GB кэштелген шығыс трафик |
| Cloudflare Access немесе Workers/D1 | Access Google және бір реттік email PIN арқылы қорғалған қолданбаға кіргізе алады. Zero Trust Free тіркелуінің өзінде төлем дерегі сұралады. Workers/D1 нұсқасында оқушы аккаунтына арналған жеке кіру қабаты мен хат жеткізу қызметі керек | Workers Free: тәулігіне 100 000 сұрау. D1 Free: 5 млн жол оқу, 100 000 жол жазу, 500 MB бір база және 5 GB аккаунт жиыны |

Дереккөздер: [Firebase тарифі](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), [Auth шектеулері](https://firebase.google.com/docs/auth/limits), [Identity Platform](https://firebase.google.com/docs/auth/), [Firestore шектеулері](https://firebase.google.com/docs/firestore/quotas), [Supabase тарифі](https://supabase.com/pricing), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Google кіруі](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/setup/), [Google](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/google/), [email PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/), [Workers](https://developers.cloudflare.com/workers/platform/limits/), [D1 бағасы](https://developers.cloudflare.com/d1/platform/pricing/) және [D1 шектеулері](https://developers.cloudflare.com/d1/platform/limits/).

## 1000, 10 000 және 100 000 пайдаланушы

Есептің жорамалы: айлық пайдаланушылардың 20%-ы күніне кіреді. Бір белсенді оқушыға 4 оқу, 2 жазу, әрқайсысына бір API сұрауы. Бір оқу жауабы 2 kB. Соңғы профиль мен ықшам прогресс 8 kB, 30 күн есептелді. Бұл санға тест банкін жүктеу, толық өткен тест тарихы, пошта, индекстер, қайта жіберілген сұраулар және желі үстемесі кірмейді.

| Айлық оқушы | Күндік белсенді | Оқу / жазу тәулігіне | API сұрауы тәулігіне | Оқу трафигі айына | Соңғы күйдің көлемі |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1000 | 200 | 800 / 400 | 1200 | 0,048 GB | 8 MB |
| 10 000 | 2000 | 8000 / 4000 | 12 000 | 0,48 GB | 80 MB |
| 100 000 | 20 000 | 80 000 / 40 000 | 120 000 | 4,8 GB | 800 MB |

- **1000 және 10 000.** Жорамалдағы оқу және жазу Firebase, Supabase және Workers/D1 тегін шектеріне сыяды. Email квотасы мен бір мектептен бір уақытта келетін кірулер бөлек тексеріледі. Мысалы, Firebase жаңа тіркелуді бір IP-ге сағатына 100-мен шектейді. Supabase үшін оқушыға хат жіберетін сыртқы SMTP-нің төлемсіз қуатын алдын ала растау қажет. [Firebase Auth лимиттері](https://firebase.google.com/docs/auth/limits) [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- **100 000.** Осы модельде Firestore 50 000/20 000 күндік шектерінен, Supabase 50 000 айлық аккаунт пен 500 MB қор шегінен, Workers тәулігіне 100 000 сұраудан асып кетеді. D1-дің қарапайым жол санағы шекке сыяды, бірақ бір базаға 800 MB сыймайды және Workers сұраулары өз шегіне жетеді. Қонақ режимін сақтап, синхрондауды ықшамдау бұл есепті өзгерте алады, оны бөлек жүктеме сынағы дәлелдеуі керек. [Firestore](https://firebase.google.com/docs/firestore/quotas) [Supabase](https://supabase.com/pricing) [Workers](https://developers.cloudflare.com/workers/platform/limits/) [D1](https://developers.cloudflare.com/d1/platform/limits/)

## Мақұлдау алдындағы шарттар

Қонақтың жергілікті дерегі оқушы келісім бергенде ғана аккаунтқа байланысады. Синхрондау тек өз дерегіне қолжетімді болуы үшін серверлік авторизация, құрылғылар арасындағы қайшылық, қайталанған әрекет, экспорт, аккаунтты жою және сақтық көшірмеден кейінгі жою тексеріледі. Өңір таңдауы, журнал, сақтау мерзімі және кәмелетке толмаған оқушы дерегі бойынша [құпиялық тексерісі](PRIVACY.md) қажет. Жеке құрылғыдағы үлгіге осы талаптар бойынша шынайы дерек енгізілмейді.
