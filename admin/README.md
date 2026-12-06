# Local question editing

`npm run admin -- help` shows the local, file based question editor commands.

The editor is stored outside `site/` and is not copied into the production build. It validates edits, checks duplicate prompt text, and requires author/source/license details plus a reviewer ID and review note before approval. Use a non-personal reviewer ID (for example `biology-review-1`); do not add contact details. It recalculates manifest counts and writes a local change log. It does not provide login, verified reviewer identities, multi-person approval or a web admin server.
