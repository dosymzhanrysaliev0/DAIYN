# Data storage

## Current

There is no server database. Progress is stored in the browser's IndexedDB database `daiyn-ubt-progress`, record `student-state`. It includes attempts, current test, answer map, schedule tasks, reading marks, local question reports and an optional study profile. The study profile holds a target score and two subject IDs. Schema 3 exports include the profile. Importing an older backup without that field preserves the existing profile. A revisioned localStorage mirror recovers interrupted writes or provides a fallback.

Question content is public static JSON by subject. It is read-only in the deployed app. The local CLI edits source files before a build.

## Future PostgreSQL/Supabase

Not implemented. Before adding it, create a new schema/migration plan covering user consent, Kazakhstan data-location/legal review, authenticated row ownership, server validation, deletion, retention, backups, restore testing and export. Never move local student data into a server without a separate approved design and privacy notice. Keep a browser-only option.

## Public question-bank record

Fields include ID, subject, topic, difficulty, question type, language, prompt/context, answer data, explanation, max points, author, source and URL, review status, reviewer ID/note/date where applicable, version, update date, license, and scoring rule where applicable. Review statuses: `draft`, `reviewed`, `approved`, `rejected`. Only approved questions may count toward full tests. The local CLI requires attribution, license and review metadata before approval, but it cannot prove reviewer identity or academic quality.
