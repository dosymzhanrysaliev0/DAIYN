# Local question editing

## Local browser preview

Run `npm run preview:admin` and open `http://127.0.0.1:4174/`. The builder uses the CLI export as the starting snapshot and writes files to `dist-admin/`.

- Filter by subject, text and review status. The variant list uses the same eligibility rules as the app's local practice mode.
- The panel lists the current subject's auto-validated/source-verified questions for expert review without granting reviewer status. Text-similarity candidates use the shared trigram Dice heuristic (0.72 threshold, digits masked); they are prompts for human comparison, not semantic verdicts.
- Change records and assign practice variants in the current browser workspace. A saved edit becomes a draft or an auto-validated record. For an existing item, export the question and apply an intentional change with `npm run admin -- edit <id> <file.json>`. For a new item, use `npm run admin -- add <subject> <file.json>`. Both CLI commands save as draft for subsequent review.
- Deletion and workspace replacement both require browser confirmation and are confined to the working copy. The last deletion can be reversed. A backup captures the current working copy and report queue. Export before closing the page if the edits should persist.
- The report form accepts a copied student report, retaining only the known question ID, version and error-category label. Store separate notes outside the app if necessary for review. This panel has no server-side role management.

`npm run admin -- help` shows the local, file based question editor commands.

The editor is stored outside `site/` and is not copied into the production build. It validates edits, checks duplicate prompt text, and requires author/source/license details plus a reviewer ID and review note before approval. Use a non-personal reviewer ID (for example `biology-review-1`); do not add contact details. It recalculates manifest counts and writes a local change log. It does not provide login, verified reviewer identities, multi-person approval or a web admin server.
