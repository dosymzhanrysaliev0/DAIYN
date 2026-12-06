# Data storage

## Current

There is no server database. Progress is stored in the browser's IndexedDB database `daiyn-ubt-progress`, record `student-state`. It includes attempts, current test, answer map, schedule tasks, reading marks, checklist state and local question reports. The store has a `schemaVersion`; current version is 2. A legacy localStorage key is migrated on first read. If IndexedDB is not available, localStorage is a fallback; save failures are surfaced in the UI. Older saved tests may contain question flags; these are ignored when progress is read and are no longer written.

Question content is public static JSON by subject. It is read-only in the deployed app. The local CLI edits source files before a build.

## Future PostgreSQL/Supabase

Not implemented. Before adding it, create a new schema/migration plan covering user consent, Kazakhstan data-location/legal review, authenticated row ownership, server validation, deletion, retention, backups, restore testing and export. Never move local student data into a server without a separate approved design and privacy notice. Keep a browser-only option.

## Public question-bank record

Fields include ID, subject, topic, difficulty, question type, language, prompt/context, answer data, explanation, max points, author, source and URL, review status, reviewer ID/note/date where applicable, version, update date, license, and scoring rule where applicable. Review statuses: `draft`, `reviewed`, `approved`, `rejected`. Only approved questions may count toward full tests. The local CLI requires attribution, license and review metadata before approval, but it cannot prove reviewer identity or academic quality.
