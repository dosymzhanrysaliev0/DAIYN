# Backup and recovery

## Student progress

Progress stays in browser storage. In Results, use **Деректерді көшіріп алу** to download a JSON copy and keep it somewhere private. Import merges records by ID, applies size and shape checks, and does not send data over a network. Sharing this file may expose learning history; keep it private. Clearing browser storage may erase the only copy.

## Project source and question bank

Run `npm run backup` to make a timestamped, local copy of site source, schema, scripts, docs and editor files under `backups/`. It deliberately excludes generated `dist/`. The backup directory is ignored by Git and remains on this Mac; copy it to another trusted location if a separate-device backup is needed. Do not place private student exports in the repository.

## Recovery

To restore source, compare the snapshot first, then copy the intended source files into the project. Re-run `npm test`, `npm run lint`, `npm run validate` and `npm run build`. To restore progress, import the user's exported JSON in the app. No automatic cloud backup or multi-device restore exists. Restore drills have not yet been run.
