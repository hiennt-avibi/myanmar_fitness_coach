# Deploy to the Myanmar server with GitHub Actions

The `Deploy fitness app to Myanmar` workflow deploys a selected GitHub branch or commit to `fitness.aibinhdan.vn`. It is manual (`workflow_dispatch`), serializes production deployments, uploads a source archive over SSH, builds and verifies the Docker image on the Myanmar server, then restarts only the Fitness Compose project. The server's private `runtime.env`, `scheduler.env` and SQLite data remain on the server.

## One-time setup

1. Create a dedicated SSH deploy key pair for GitHub Actions. Install its public key in the `github-runner` account's `authorized_keys` on the Myanmar server. Use a dedicated automation key with no passphrase; do not copy a developer's personal key into GitHub.
2. In the GitHub repository, open **Settings → Environments** and create `myanmar-production`. Add required reviewers if you want approval before every production deployment.
3. Add these **Environment secrets**:
   - `MYANMAR_SSH_PRIVATE_KEY`: the dedicated private deploy key.
   - `MYANMAR_SSH_KNOWN_HOSTS`: the server's verified SSH host-key entry. Obtain and verify the fingerprint with the server administrator; do not trust an unverified `ssh-keyscan` result.
4. Add these **Environment variables**:
   - `MYANMAR_SSH_HOST`: server SSH hostname or address.
   - `MYANMAR_SSH_PORT`: SSH port.
   - `MYANMAR_SSH_USER`: deployment account, currently `github-runner`.
5. Ensure the existing server setup is intact: `/home/github-runner/fitness-deployment/runtime.env`, `scheduler.env`, and `data/`; Docker/Compose; and the `myanmar-prod` SSH account's required permissions.

No `.env` file or application provider secret is needed in GitHub. CI does not run the `configure` phase; it keeps the server's existing private runtime settings. Developers can push source changes without access to runtime credentials.

## Deploy

Open **Actions → Deploy fitness app to Myanmar → Run workflow**, choose the branch or commit, and start the run. It packages that committed source, uploads and checksum-verifies it, builds and verifies the Docker targets remotely, then stops/restarts only the `mingalar-fitness` Compose project. It checks Compose health and requests the public homepage after deployment.

The upload excludes `.env`, databases, build caches, docs and evidence. The deployment does not call `configure`, delete user records, change runtime credentials, deploy Modal, or touch the separate AI Chat service. The host Docker build runs the repository's production build, tests and locale checks before the new image is started.

## Operational limits

- This workflow targets only the Myanmar server at `fitness.aibinhdan.vn`.
- Production deploys are manual and serialized. Do not remove the stop-before-start behavior: both web releases share one SQLite database and cannot overlap as writers.
- The app still runs one web container and one HTTP-only scheduler. The scheduler has no database mount.
- Successful GitHub Actions completion is evidence for that workflow run; the release ID and server logs should still be retained for operations.
- Keep SSH credentials in the GitHub Environment and runtime provider settings on the server. Never print secret values in Actions logs or commit them.
