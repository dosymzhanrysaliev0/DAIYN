# Backup and recovery

## Student progress

Progress stays in browser storage. In Results, use **Деректерді көшіріп алу** to download a JSON copy and keep it somewhere private. Import merges records by ID, applies size and shape checks, and does not send data over a network. Sharing this file may expose learning history; keep it private. Clearing browser storage may erase the only copy.

## Project source and question bank

Run `npm run backup` to make a timestamped, local copy of site source, schema, scripts, tests, CI configuration, docs and editor files under `backups/`. Generated builds stay out of the source backup. The backup directory is ignored by Git and remains on this Mac. Copy it to another trusted location if a separate-device backup is needed. Keep student exports outside the repository.

## Recovery

To restore source, compare the snapshot first, then copy the intended source files into the project. Re-run `npm test`, `npm run lint`, `npm run validate` and `npm run build`. To restore progress, import the user's exported JSON in the app.

2026-12-13 күні жоба көшірмесі бөлек уақытша бумаға қалпына келтірілді. `site/` және `.github/` файлдары түпнұсқамен бірдей болды. 40 тест, lint, валидатор және үш жинақ офлайн орнатудан кейін өтті.

Chrome 159 сынағында бір пайдаланушының PDF емес JSON көшірмесі бос браузер профиліне енгізілді. Аяқталған ҰБТ, күндік мақсат пен таңдалған бейіндік жұп қалпына келді. Сол файлды екінші рет енгізгенде әрекет қайталанбады. 5 МБ-тан үлкен файл қабылданбады. Сынақ профилін тазалау бастапқы профильдегі нәтижеге әсер етпеді.
