# Privacy notes

The local MVP does not ask for a student's name, email, phone number, school or account. It saves attempts, current test answers, schedule entries and learning checkmarks only in that browser's IndexedDB. Browser storage can be removed by clearing site data or the device profile. The user can export, import or clear the local state.

The optional study profile adds the target score and pair of exam subjects to the same on-device data. Exports include these two fields. The development-only account mock stores only the selected demo method in the tab session and leaves study records independent.

No advertising, analytics or third-party font requests are configured. The share action contains only test title and aggregate demo score; it must not include answer-by-answer history or student identity. A progress backup import is capped at 5 MB and merged on-device.

On a future Cloudflare Pages deployment, static hosting may process request metadata such as source IP address and operational logs even though the app itself sends no study history. Recheck the host's current privacy terms and configure retention/access accordingly. A browser-only data flow does not by itself establish legal compliance.

Kazakhstan sources to review before launch: [Personal Data and their Protection Law](https://old.adilet.zan.kz/kaz/docs/Z1300000094) and [Rules for collection and processing of personal data](https://adilet.zan.kz/kaz/docs/V2000021498). The localization and storage rules require qualified current legal review, especially if host logs or any future sync contain personal data. This MVP makes no legal-compliance claim. Privacy page last updated 2026-12-06.
