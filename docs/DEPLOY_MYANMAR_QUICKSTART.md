# Manually deploy to Myanmar from PowerShell

Run on the configured Windows workstation with Python, SSH/SCP and the `myanmar-prod` SSH alias. These commands deploy the current working tree (including uncommitted changes) to the Myanmar server, run the Docker verification and production builds there, and restart only the Fitness Compose project. They keep the server's existing runtime configuration and SQLite data. They do not read or upload local `.env`.

```powershell
Set-Location D:\workout_fitness\myanmar-fitness-coach
$env:PYTHONUTF8 = '1'

python scripts/docker-release.py stage
if ($LASTEXITCODE -ne 0) { throw 'Upload failed; deployment stopped' }

python scripts/docker-release.py build --debian-mirror http://mirrors.huaweicloud.com
if ($LASTEXITCODE -ne 0) { throw 'Build or verification failed; deployment stopped' }

python scripts/docker-release.py up
if ($LASTEXITCODE -ne 0) { throw 'Deployment failed; inspect the server before retrying' }

python scripts/docker-release.py status
(Invoke-WebRequest 'https://fitness.aibinhdan.vn/' -UseBasicParsing -TimeoutSec 30).StatusCode
```

`stage` packages the current files and uploads them. `build` verifies tests/locales and creates the runtime image on Myanmar. `up` stops and replaces only the Fitness services; the server's `runtime.env`, `scheduler.env` and database remain in place. A successful homepage `200` is a useful check, but inspect Compose status and the deployed release if any earlier step failed. Never delete the database to fix a deployment.

If SSH reports no loaded identity because the agent is stopped, run this first in Administrator PowerShell (enter any key passphrase locally):

```powershell
Start-Service ssh-agent
ssh-add C:\Users\admin\332004
```

Confirm the connection before deploying with `ssh myanmar-prod true`.

To deliberately synchronize supported settings from the local `.env`, run `python scripts/docker-release.py configure` after `build` and before `up`. This changes the server's provider/admin settings and saves a private backup; it is not needed for ordinary code releases. Do not set `FITNESS_SYNC_ENV` unless you intend that synchronization.

The source archive excludes `.env`, runtime databases, docs and evidence. Runtime config/data stay under `/home/github-runner/fitness-deployment/`; AI Chat is a separate service.
