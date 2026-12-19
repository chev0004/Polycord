# Staging deployment

The existing Polycord repository builds staging in GitHub Actions and uploads
the prepared Next.js static files, server function and edge handlers to
`polycord.chev.dev`. Netlify continues hosting the application. No separate
repository is needed.

## Activation

1. Create a GitHub environment named `staging`, restricted to the `develop`
   branch. Store `NETLIFY_AUTH_TOKEN` and `DATABASE_URL` as environment
   secrets, not in the repository or workflow file. Netlify masks secret
   variables, so `DATABASE_URL` must come from GitHub.
2. Set the repository variable `NETLIFY_STAGING_DEPLOY_ENABLED` to `true` when
   ready to cut over. Until enabled, the deployment job is skipped.
3. Stop builds on Netlify site `694f7324-d2b5-43b5-9de4-ae33e0b927ee` after
   verifying the replacement package. Preserve the current working deployment.
4. Merge the deployment PR into `develop`. The push publishes staging once the
   PR's Tests run has passed.

The deployment job accepts only `develop` in `chev0004/Polycord` and serializes
uploads. PRs and forks cannot invoke the deployment job. The deployment secret
is restricted to the staging environment. Keep fork PR tests separate from
privileged deployment.

## Pull request runs

Every PR that changes more than docs (`*.md`, `docs/`, `LICENSE`) runs one
`PR checks` job: Biome, locale checks and TypeScript, the script tests, unit
tests, the e2e smoke set (tests tagged `@smoke`) and the Storybook play checks
for the stories whose import graph includes a changed file
(`.storybook/affected.ts`). Shared inputs and anything the Storybook preview
imports select every story. When the PR changes `package.json`, `bun.lock`,
`next.config.ts`, `netlify.toml` or `src/middleware.ts`, the job also builds
and checks the Netlify package. Docs-only PRs start no run.

## Full suite

The `Full suite` job runs every e2e test with the skeleton on, the skeleton-off
specs on their own build, all Storybook stories, the unit and script tests and
the Netlify package check. It runs at 09:30 and 21:30 UTC when the `develop`
tip has no finished `Full suite` job yet, on every push to `prod` and on a manual
run. GitHub delays and sometimes drops scheduled runs, so the second time is a
backup that does nothing when the first already tested the tip. A failed nightly
run opens a GitHub issue that links the run.

## Develop runs

A push to `develop` runs no tests. The deploy job first checks that the merged
PR has a successful Tests run on its head commit, then packages and publishes.
A direct push without a merged PR, or a merged PR without a green run, is
refused. Docs-only pushes start no run. A manual run on `develop` runs the full
suite first and deploys only if it passes.

Deploy jobs queue without replacing pending jobs and recheck freshness before
packaging and upload.

## Environment changes and manual deployment

Keep application variables on the Netlify staging site. This site's main
deployment uses the Netlify **production** context even though the site is
called staging. The job resolves the current build variables from that context
at every run, masks them before printing build output and uses an offline local
Netlify build. Do not print raw environment responses or upload them as artifacts.

After changing a variable, open **GitHub > Polycord > Actions > Tests > Run
workflow**, choose **develop**, and run it. No code commit is required. A manual
run validates fully before rebuilding and uploading the latest configuration.
Use the same path to republish after restoring an older deploy in Netlify.

The build retains `scripts/check-migrations.ts`. Pending migrations fail the
job; deployment never applies migrations automatically. Node 22, Bun 1.3.14,
Netlify CLI 27.11.0 and Next adapter 5.16.2 are pinned for packaging compatibility.

The upload uses `--no-build --dir .netlify/static --prod` on the exact staging
site. The job verifies the ready deployment has no hosted build job, the
published server digest matches the prepared archive, and the runtime is Node
22. If post-upload verification fails while that deployment is still serving,
the job restores the previous immutable deployment.

## Ticket sync webhook

`GITHUB_WEBHOOK_SECRET`, `NOTION_API_KEY` and `NOTION_DB_ID` are set on the
staging site only. `chev0004/Polycord` and `chev0004/Polycord-Bot` send
`pull_request` events, signed with that secret, to
`https://polycord.chev.dev/api/github/webhook`, and the endpoint marks the
ticket linked to a merged PR Done. Without the secret the endpoint answers 404,
so production never serves it. GitHub does not retry failed deliveries: redeliver
from the webhook's Recent Deliveries page, or let the daily Ticket sync run
catch up.

## Owner-run deployment

The owner can publish staging without GitHub Actions, using the same script and checks. This is the only staging path once the repository is private on GitHub Free, because environment secrets then stop working and repository secrets would reach every pull request job from a branch in this repository. Deployment credentials stay with the owner and never go into GitHub.

The Netlify Next adapter cannot package on Windows, so run it on Linux: Ubuntu under [WSL](#wsl) on the owner's PC, or a GitHub [Codespace](#codespace) on this repository. Codespaces uses its own allowance (120 core-hours a month on Free), not Actions minutes. When that runs out, codespaces stop starting until the monthly reset unless the Codespaces budget allows paid usage.

The script refuses to run on another platform or Node version, from a checkout with local changes or from anything other than the current `develop` tip. Owner-run deploys look for a passed `Full suite` job (nightly, manual or a push to `prod`) on the exact commit. Without one, the script runs the full suite against a disposable local `TEST_DATABASE_URL` named `polycord_test` (or a database with that prefix) with the deployment tokens removed. Then it packages, checks migrations, uploads, verifies the digest, restores the previous deploy on failure and records `staging/published` exactly as the Actions job does. The summary records which validation it used.

### WSL

Once, in PowerShell, install Ubuntu and restart Windows if asked. `--location` puts it on a drive with at least 10 GB free:

```powershell
wsl --install Ubuntu-24.04 --name Ubuntu --location <folder>
```

Inside Ubuntu:

1. In `/etc/wsl.conf`, set `appendWindowsPath=false` under `[interop]`, then run `wsl --terminate Ubuntu` from PowerShell. Otherwise the Windows `node` and `bun` can be picked up.
2. Install Node 22, Bun 1.3.14 and the PostgreSQL 17 client.
3. Clone the repository into the Linux home folder, not under `/mnt`, and use that checkout only for deploys.
4. Save `NETLIFY_AUTH_TOKEN` and the production `DATABASE_URL` (Supabase, Connect, Session pooler) in `~/.polycord-production.env`, outside the checkout, and run `chmod 600` on it. Never print it or copy it into the checkout.

The GitHub token comes from the GitHub CLI on Windows for each session and is not stored in Ubuntu:

```powershell
$env:GITHUB_TOKEN = gh auth token
$env:WSLENV = 'GITHUB_TOKEN'
wsl -d Ubuntu --cd ~
```

Then follow [Releasing a candidate](operations/production.md#releasing-a-candidate). A commit without a passed `Full suite` job also needs a local PostgreSQL 17 server with a `polycord_test` database, and Chromium from `bunx playwright install --with-deps chromium`.

### Codespace

Once, in GitHub, Settings, Codespaces, Secrets, add these user secrets with access limited to `chev0004/Polycord`. Codespaces secret names cannot start with `GITHUB_`:

| Secret | Value |
| --- | --- |
| `NETLIFY_AUTH_TOKEN` | A Netlify personal access token with an expiry |
| `POLYCORD_GITHUB_TOKEN` | A fine-grained token for this repository only: Checks read, Commit statuses read and write |
| `STAGING_DATABASE_URL` | The staging database's session pooler URL (Supabase, Connect, Session pooler), because codespaces cannot reach the IPv6-only direct URL |
| `PRODUCTION_DATABASE_URL` | The production database's Session pooler URL for the owner build and migrations |

To publish, create a 4-core codespace on `develop` and run:

```sh
nvm install 22
curl -fsSL https://bun.sh/install | bash -s "bun-v1.3.14" && export PATH="$HOME/.bun/bin:$PATH"
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=polycord_test postgres:17
git fetch origin && git switch --detach origin/develop
bun install --frozen-lockfile && bunx playwright install --with-deps chromium
export GITHUB_TOKEN="$POLYCORD_GITHUB_TOKEN" DATABASE_URL="$STAGING_DATABASE_URL" \
  TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/polycord_test \
  NODE_OPTIONS=--max-old-space-size=8192
unset POLYCORD_GITHUB_TOKEN STAGING_DATABASE_URL PRODUCTION_DATABASE_URL
node scripts/deploy-staging.mjs
```

Codespaces puts every user secret into each shell, and the deploy script only strips the names it uses, so the `unset` keeps the original copies away from the test suite. Stop the codespace afterwards. The Postgres container is the disposable test database; it never holds staging or production data.

## Making the repository private

Before switching visibility, while the Actions job still works:

1. Run one owner-run deployment of the current `develop` tip and confirm the summary, `/api/build` and the [indexing checks](operations/production.md#indexing) on `polycord.chev.dev`.
2. Set `NETLIFY_STAGING_DEPLOY_ENABLED` to `false`, then delete the `staging` environment's secrets. Do not move them to repository secrets.
3. Switch visibility. Pull request and `develop` validation keep running within the Free plan's Actions allowance and stop when it runs out; deploys continue through the owner path.

If the domain is confirmed, staging moves to `staging.polycord.net`: add it as the staging site's custom domain, update the domain in `scripts/deploy-staging.mjs`, `DISCORD_REDIRECT_URI` and the Discord redirect list, and keep `POLYCORD_PUBLIC_URL` unset so every staging host stays `noindex`.

## Access

Netlify Free has no password protection, so staging is public to anyone who has its address: `polycord.chev.dev`, `polycord-staging.netlify.app` and each deploy permalink (`<deploy ID>--polycord-staging.netlify.app`) all answer without signing in. Netlify adds `noindex` to deploy permalinks, and the deployed `next.config.ts` adds it on every staging host, so none of them should appear in search. Treat it as public and never put production or real member data there. Set the staging site's deploy log visibility to private, because the deploy list, including permalinks and source commits, is otherwise readable through the Netlify API without a token.

## Reversal

Set `NETLIFY_STAGING_DEPLOY_ENABLED` to `false` and cancel any running deployment
job. Restore the previous working deployment if necessary, then activate builds
on the same Netlify site. Activation alone does not start a build; trigger one
in Netlify or push a new commit. Retain the previous deploy until the next
deployment is verified.

Building in GitHub uses GitHub runner resources instead of Netlify build
minutes. Netlify hosting, function execution and bandwidth usage still apply.
