# Latest effects deployment — 2026-11-13

Owner requested the latest working source on Myanmar first, then Modal, with no repeated testing. The preceding request to clear user data on both targets was also completed.

- Release `20261113T091608Z`,536 packaged files; archive SHA-256 `7243831f652fdbfa783d4a145ec68a4360f827c6ee4d9ae38d684e79099c4add`. Includes uncommitted UI/effect edits present at packaging; not an exact Git commit release.
- Myanmar: Docker runtime image `mingalar-fitness:20261113T091608Z`, current release symlink updated. Compose reported web and HTTP-only scheduler healthy. Existing private server env retained. Only the `mingalar-fitness` project was stopped/replaced.
- Modal: existing `myanmar-fitness-coach`, profile `lointc`, environment `main`; CLI deployed successfully. Previous product app stopped before resetting the durable SQLite Volume. CPU/max-one-writer settings retained. Local integration env copied temporarily, excluded from image/Git, then removed.
- User reset: server3 users to0 (217 rows removed), Modal1 user to0 (267 rows removed). Both retained73 exercises/73 translations and migrations. Each reset used a transaction after an integrity-checked SQLite backup. Server backup `/data/backups/pre-wipe-20261113T092015Z.db`; Modal backup `/data/backups/pre-wipe-20261113T092135Z.db`. Backup files retained.
- Required production builds completed. Test suites, locale checks, browser QA and public endpoint smoke were **NOT RUN**, as explicitly requested. Docker's existing startup health wait is part of deployment. Prior functional evidence documents the previous tested release and is not a test receipt for these latest effects.

URLs: [Myanmar](https://fitness.aibinhdan.vn), [Modal](https://avibigateway--myanmar-fitness-coach.modal.run).

Workspace receipts: `../evidence/latest-owner-release/`; build/deployment logs: `../evidence/latest-{stage,server-build,server-up,modal-deploy}.txt`. No AI Chat changes or provider calls were part of this deployment.
