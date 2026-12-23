# GitHub Actions Budget

Baseline, budget and fallback for running Polycord CI from a private repository on GitHub Free. The repository is public today, so standard Ubuntu runners are free and none of the figures below are charged yet.

## Decision

| Item | Decision |
| --- | --- |
| GitHub plan | Free, staying on Free |
| Netlify plan | Legacy Free, staying on it |
| Actions overage budget | $0 with a hard stop. Usage stops at the included allowance and nothing is ever billed |
| Deployments | Owner-run from a Linux checkout, never from GitHub Actions once private. See [owner-run deployment](../staging-deployment.md#owner-run-deployment) |
| Visibility | Private, after the owner-run staging deploy is proven. See [making the repository private](../staging-deployment.md#making-the-repository-private) |

## Plan and Entitlements

| Item | GitHub Free, private repository | Source |
| --- | --- | --- |
| Included compute | $12 a month, about 2,000 Linux minutes | GitHub billing docs, Nov 19 2026 |
| Linux 2-core rate | $0.006 per minute, each job rounded up to a whole minute, re-runs billed again | GitHub billing docs |
| Artifact storage | 500 MB | GitHub billing docs |
| Cache storage | 10 GB per repository, separate from artifact storage | GitHub billing docs |
| Environment secrets | Not available. Free offers them in public repositories only | GitHub environments docs |
| Deployment branch policies, required reviewers, wait timers | Not available | GitHub environments docs |
| Repository secrets | Available, and passed to `pull_request` runs from branches in this repository | GitHub secrets docs |

The `staging` environment's `NETLIFY_AUTH_TOKEN` and `DATABASE_URL` stop working when the repository becomes private. Moving them to repository secrets would hand deployment credentials to every pull request job from a branch in this repository, so they leave GitHub instead and deployments become owner-run.

## Hard Stop

Without a payment method on the account, GitHub blocks hosted runners once the included usage is used up, so nothing can be billed. If a payment method is ever added, set an Actions budget of $0 with **Stop usage when budget limit is reached** at Settings, Billing and licensing, Budgets and alerts before changing visibility.

When the stop is reached, until the next billing cycle:

- Pull request runs, staging deploys and the nightly full suite do not start. Ticket sync keeps working, because merges reach Notion through the staging webhook, not Actions.
- The Husky pre-push hook still runs `check:all` locally on every push that changes more than docs.
- Staging and production keep serving their last verified deploys. Without a passed `Full suite` job on the exact commit, owner-run deploys run the full suite locally against a disposable database before packaging.
- When the cycle resets, run Tests manually on `develop` to validate and publish the current tip.

## Measured Usage

Source: Actions run and job records for `chev0004/Polycord`, Sep 24 to Nov 19 2026 (1,000 runs, the API listing limit). Billed minutes round each job up to the next minute, the way private-repository usage is charged. Runs before Sep 24 are not included.

| Window | PR runs | PR minutes | Develop runs | Develop minutes | Ticket sync | Total |
| --- | --- | --- | --- | --- | --- | --- |
| Sep 24 to Oct 23 (busy month) | 491 | 8,180 | 252 | 3,801 | 247 | 12,228 |
| Oct 12 to Oct 18 (busy week) | 80 | 2,708 | 41 | 875 | 41 | 3,624 |
| Oct 19 to Nov 19 (quiet month) | 8 | 242 | 0 | 0 | 0 | 242 |

Within the busy month, failed runs used 2,315 minutes, canceled runs 496, retried runs 1,507 across all attempts, and staging deploy jobs 99.

The current suite costs more per run than the September runs did:

| Run type | Billed minutes | Wall time |
| --- | --- | --- |
| PR run (Nov 19, seven runs) | 29 to 31 (e2e 16 to 18, storybook 6 to 8, unit 3, package 2 to 3, gate 1) | about 7 minutes |
| Validated develop run (Oct 12 to 18, 26 runs) | 32 average | |
| Develop run skipped by the gate | 1 | |

Week of Nov 25 to Dec 2: 130 PR runs (about 3,375 minutes), 109 develop runs (about 1,529 minutes) and 79 ticket sync runs, against 98 merged PRs.

Storage on Nov 19: 684 MB of unexpired artifacts (failure uploads kept for the 90-day default) and 2.2 GB of cache across 14 entries. Artifact storage is over the Free plan's 500 MB, so failure uploads need a shorter retention before the switch.

## Current Design

Since DEV-084 a PR runs one `PR checks` job (static checks, script and unit tests, the e2e smoke set, affected Storybook stories, and the Netlify package check only when build inputs change). The full suite runs nightly when the `develop` tip has no finished `Full suite` job, on pushes to `prod` and on manual runs. A develop push only deploys, after confirming the merged PR's run passed. Ticket sync runs once a day.

| Run type | Expected billed minutes |
| --- | --- |
| PR run | about 8 to 12, depending on how many stories the change affects |
| Docs-only PR | 0 |
| Develop push (staging deploy) | about 3 |
| Nightly full suite | about 20, only when the `develop` tip is untested, plus 1 for each check |
| Ticket sync | 1 a day |

These are projections from the Dec 2 local and CI measurements. Replace them with a measured week once one has passed.

## Forecast on Free (before DEV-084)

Assumes the per-run cost before DEV-084 and that about 63% of develop pushes run full validation (the Oct 12 to 18 share).

| Scenario | Minutes needed | Fits in 2,000? | When the allowance runs out |
| --- | --- | --- | --- |
| Busy month (Sep 24 to Oct 23 activity) | about 20,100 | No | About day 4 at the busy-week rate |
| Half that activity | about 10,000 | No | About day 6 |
| Quiet month (Oct 19 to Nov 19 activity) | about 250 | Yes | Never |

2,000 minutes buys about 65 full PR runs, or about 220 docs and copy PRs once scoped plans are on (about 9 minutes each), or any mix in between. Develop runs that reuse PR evidence cost 1 minute instead of 32. In a busy month the allowance still runs out early, and the rest of the month relies on the local checks and owner-run deploys above.

## Publish Cadence

Owner-run deploys use no Actions minutes and no Netlify build minutes. The Netlify team `The Chevvy Archives` is on the legacy Free plan with no payment method, read from Usage and billing on Nov 19 2026:

| Allowance | Limit | Used in November |
| --- | --- | --- |
| Bandwidth | 100 GB a month, hard limit | 5 GB |
| Build minutes | 300 a month, hard limit | 0 |
| Function invocations | 125,000 a month for each site | |
| Edge Function invocations | 1M a month | |
| Concurrent builds | 1 | |

Legacy Free does not meter deploys, so publish staging after each batch of merges, up to once a day, and release production whenever a candidate is signed off. Bandwidth is the limit that matters: staging and production share the team's 100 GB, and usage resets on the first day of each month. Never switch the team to a credit-based plan, which is irreversible and would cap the whole team at 300 credits.

## Monitoring

GitHub emails the owner at 90% and 100% of included usage. Review the Actions usage report at Settings, Billing and licensing, Usage weekly during active development and after any burst of merges. Review Netlify bandwidth on the team's Usage page monthly, and weekly once production has traffic.

## Cutover Checks

Before visibility changes:

1. The owner-run staging deploy succeeds once from the `develop` tip, following [making the repository private](../staging-deployment.md#making-the-repository-private).
2. Failure-upload retention is short enough to keep artifacts under 500 MB.

After visibility changes, confirm with real runs:

1. A normal PR runs the Tests workflow.
2. Ticket sync updates Notion from the PR.
3. After automated staging is disabled, run the owner staging deploy from the exact `develop` tip. Record the Netlify deploy ID, package digest, and `staging/published` status for that SHA.
4. Record the first month of billed usage from the billing usage report here.

If the monthly allowance stops Actions, rerun validation after the reset to restore CI evidence. Once automated staging is disabled, run the owner deploy separately to publish staging and record `staging/published`.

## Scoped CI pilot

`CI_SCOPED_PLANS` was turned on at 5:00 p.m. Central on Nov 27 2026 (23:00 UTC). The measurement window ran for seven days, until 5:00 p.m. Central on Dec 4. The repository stayed public the whole time: the run timing API reports 0 billable milliseconds for runs across the window, and the repository event log since Nov 26 has no visibility change. Nothing was billed, so the minutes below are what the same jobs would have cost in a private repository.

DEV-084 replaced the scoped job plans at 05:00 UTC on Dec 3 with one `PR checks` job and a nightly full suite, and removed the `CI_SCOPED_PLANS` and `full-ci` label checks from the workflow. The repository variable no longer exists. The scoped plans therefore ran for the first 5.25 days of the window.

Source: Actions job records for every job that started in the window, from runs created Nov 27 12:00 UTC to Dec 5 06:00 UTC. Each job is rounded up to the next minute. Every run attempt counts, including failed and canceled ones. Skipped jobs use no runner time and are not counted.

### Behavior checks

| Check | Result | Evidence |
| --- | --- | --- |
| A narrow PR skips eligible jobs | Passed | [#437](https://github.com/chev0004/Polycord/pull/437) changed only `scripts/locale-review`. The gate in [run 46190845933](https://github.com/chev0004/Polycord/actions/runs/46190845933) logged `SCOPED_PLANS: true`, ran static and unit, and skipped package, e2e and Storybook. 6 minutes and 3.5 minutes wall time. Ten branches got this plan in 16 run attempts. |
| An app PR gets the full suite | Passed | [#431](https://github.com/chev0004/Polycord/pull/431) changed `src/app/api/bot/profile-card/route.ts`. The gate in [run 46176006527](https://github.com/chev0004/Polycord/actions/runs/46176006527) classified it as a shared change and ran all five jobs. 29 minutes and 8 minutes wall time. |
| The `full-ci` label requests the full suite | Not exercised | No PR carried the label. The repository has no `full-ci` label and its issue event history has no label events. The unit test `the full-ci label requests the full suite` in `scripts/develop-plan.node.mjs` passes at the pilot commit. The check no longer exists on `develop`, so it cannot be shown on a real run now. |

A docs-only PR ([#415](https://github.com/chev0004/Polycord/pull/415), [run 46081077614](https://github.com/chev0004/Polycord/actions/runs/46081077614)) ran only the gate and `CI result` for 2 minutes. That was also true before the pilot.

### Measured week

| Category | Run attempts | Minutes | Minutes in retry attempts | Automatic staging deploy minutes |
| --- | --- | --- | --- | --- |
| PR validation | 95 | 2,365 | 262 | |
| `develop` pushes | 65 | 683 | 56 | 149 |
| `develop` manual and nightly runs | 5 | 74 | 0 | 8 |
| `prod` pushes | 3 | 36 | 0 | |
| Ticket sync, on merge | 57 | 57 | 0 | |
| Ticket sync, daily | 6 | 6 | 0 | |
| Total | | 3,221 | 318 | 157 |

The scoped plans period used 3,111 of those minutes and the DEV-084 period used 110. Failed runs used 352 minutes and canceled runs 94. Retry minutes come from second and later attempts of a run and are already inside the category totals. Busiest day was Nov 28 at 1,495 minutes. 60 PRs merged in the window, against 45 in the week before.

Projected private usage, without the automatic `deploy-staging` job: **3,064 minutes**, about 6.8 times the target of roughly 450 minutes a week.

### PR mix under scoped plans

| Plan | Run attempts | Minutes | Average |
| --- | --- | --- | --- |
| Full suite | 71 | 2,221 | 31.3 |
| Static and unit only | 16 | 97 | 6.1 |
| Docs only (gate and `CI result`) | 1 | 2 | 2 |
| Stopped after gate or static failure | 2 | 10 | |
| DEV-084 branch running `PR checks` | 2 | 16 | |

48 of the 60 PR branches touched app, shared or workflow code and got the full suite. The only narrow PRs were the local locale reviewer tickets. Running those 16 attempts fully would have cost about 500 minutes, so scoped plans saved roughly 400 minutes, about 17% of PR validation. A full run cost 29 to 40 minutes and usually took 8 to 10 minutes of wall time.

### Projection under DEV-084

Measured cost per run between Dec 3 and Dec 6: `PR checks` 4 to 13 minutes, 8.2 on average over 10 runs. A manual `Full suite` run 16 to 21 minutes. The nightly check costs 1 minute and adds a full suite only when the `develop` tip is untested. The staging deploy costs 1 to 3 minutes and leaves the private total.

| Weekly volume | PR checks | Nightly full suite (at most) | `prod` pushes | Ticket sync | Projected private total |
| --- | --- | --- | --- | --- | --- |
| Pilot week (95 PR runs, 3 `prod` pushes) | 780 | 133 | 54 | 7 | about 970 |
| Week before the pilot (about 44 PR runs) | 360 | 133 | 54 | 7 | about 550 |

The target of 450 minutes fits at about 30 PR runs a week, or about 25 merged PRs with the usual retries.

### Recommendation

Scoped plans alone would not have fit. They removed about 17% of PR minutes, and the projected 3,064 minutes would use the monthly allowance in under five days. DEV-084 is the design to judge the cutover against. It projects to about twice the target at the pilot week's volume and close to it at the volume of the week before. Measure the first full week of DEV-084 with normal activity before changing visibility. If weeks of 40 or more merged PRs are expected after cutover, plan on the allowance running out mid-month and on the local checks under Hard Stop.
