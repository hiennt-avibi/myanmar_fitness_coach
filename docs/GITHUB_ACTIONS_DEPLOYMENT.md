# Deploy with GitHub Actions

The `Deploy fitness app to Modal` workflow deploys a selected GitHub branch or commit to the existing Modal POC. It is manual (`workflow_dispatch`), runs tests and locale checks first, then stops the existing single-instance app before deploying. This stop is required because production uses SQLite on one Modal Volume and must not have overlapping writers.

## One-time setup

1. In the repository on GitHub, open **Settings → Environments** and create an environment named `production`. Enable required reviewers if you want a person to approve each production run.
2. Create a narrowly scoped Modal API token for CI in the existing Modal workspace and `main` environment. Do not reuse a local `.env` value or paste it into source files.
3. Add these as **Environment secrets** under `production`:
   - `MODAL_TOKEN_ID`
   - `MODAL_TOKEN_SECRET`
4. Confirm the existing Modal secrets `myanmar-fitness-coach-config` and `myanmar-fitness-coach-notifications`, plus the `myanmar-fitness-coach-data` Volume, are present in that Modal workspace's `main` environment. The workflow does not recreate or rotate them.

The LLM gateway is optional. If it is not configured in the existing Modal runtime Secret, AI Coach remains unavailable while other product features continue to work. Google sign-in and text-to-speech also keep their existing runtime configuration. CI does not need those values.

## Deploy

Open **Actions → Deploy fitness app to Modal → Run workflow**, choose the branch or commit, then start the run. A failed test or locale check prevents the stop/deploy steps. Review the run log and confirm the public app after deployment.

Developers can push code without `.env` access. Only the GitHub environment admins need to add or rotate the two CI token secrets. Runtime credentials stay in Modal; never add `.env` to GitHub Secrets as a whole or commit it.

## Scope and limits

- Target: Modal profile/workspace already authorized for this app, environment `main`, app `myanmar-fitness-coach`.
- Exactly one scheduled deployment at a time; the job does not use the SQLite Volume directly.
- The scheduled function remains Volume-free and calls the protected web endpoint.
- This workflow deploys only to the existing POC. It does not deploy to Myanmar production or change the database, auth secret, LLM gateway or notification keys.
- GitHub Actions logs are visible to repository collaborators; do not add commands that print secret values.
