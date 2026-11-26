# Deploy Myanmar from PowerShell

Run on the existing Windows workstation with Python, Node.js, SSH/SCP and the configured `myanmar-prod` SSH alias. Deployment packages the current working files, including uncommitted changes, builds on Myanmar and restarts only the Fitness Compose project. Supported configuration is synchronized privately from `myanmar-fitness-coach/.env`; the user database is retained. This procedure targets Myanmar, not Modal.

```powershell
Set-Location D:\workout_fitness
$env:PYTHONUTF8 = '1'
$env:FITNESS_SYNC_ENV = '1'

python myanmar-fitness-coach/scripts/docker-release.py stage
if ($LASTEXITCODE -ne 0) { throw 'Upload failed; deployment stopped' }

python scripts/deploy-preserving-users.py server
if ($LASTEXITCODE -ne 0) { throw 'Deployment failed; inspect the error before continuing' }

python myanmar-fitness-coach/scripts/docker-release.py status
(Invoke-WebRequest 'https://fitness.aibinhdan.vn/' -UseBasicParsing -TimeoutSec 30).StatusCode
```

Both Fitness containers should become healthy and the public check should return200. Build includes Next.js compilation and TypeScript; this command does not request a full test suite. If deployment fails, a200 response alone does not prove the new release is active. Inspect the deployment error and current release before retrying; do not delete the database.

If SSH reports no loaded identity because the agent is stopped, run this first in Administrator PowerShell (enter any key passphrase locally):

```powershell
Start-Service ssh-agent
ssh-add C:\Users\admin\332004
```

Latest verified run for these phases: Myanmar release `20261115T070214Z`, production build/TypeScript PASS, web/scheduler healthy, public homepage200, current release verified. Secrets and databases are excluded from the source archive. Runtime env/data remain under `/home/github-runner/fitness-deployment/`; AI Chat is a separate service.
