# Polycord

Polycord is a Next.js application built with Bun, React, Tailwind CSS, next-intl,
Discord OAuth, and Drizzle ORM. This README is a technical guide for setting up
and working on the project locally.

## Requirements

- [Bun](https://bun.sh/) for package management and scripts
- Node.js compatible with Next.js 15
- A Supabase Postgres database, or another Postgres database for local work
- Discord OAuth application credentials for login flows

## Clone And Install

```bash
git clone https://github.com/chev0004/Polycord.git
cd Polycord
bun install
```

Install Git hooks after dependencies are installed:

```bash
bun run prepare
```

## Environment

Create a local environment file from the example:

```bash
cp .env.example .env.local
```

Required variables:

| Variable | Purpose |
| --- | --- |
| `AUTH_SECRET` | Signs and verifies app session cookies. |
| `DISCORD_CLIENT_ID` | Discord OAuth application client id. |
| `DISCORD_CLIENT_SECRET` | Discord OAuth application client secret. |
| `DISCORD_REDIRECT_URI` | Discord OAuth callback URL. |
| `DATABASE_URL` | Postgres connection string used by Drizzle. |

For local development, the default Discord redirect URI is:

```text
http://localhost:3000/api/auth/discord/callback
```

## Run Locally

Start the Next.js development server:

```bash
bun run dev
```

Open the app at:

```text
http://localhost:3000
```

Build and run the production server locally:

```bash
bun run build
bun run start
```

## Review Locale Copy

Run `bun run review:locales` to open the local reviewer. Import
`locale-review-live.html` and `locale-review-progress.json` from the same saved
checkpoint. The previews use Polycord’s Storybook fixtures, including a signed-in
dummy profile. The command runs independently of the Next.js app and needs no
additional environment variables.

The first launch indexes the preview fixtures in both languages. Subsequent
launches reuse the index until its inputs change. In the current section and
preview language, red marks copy that needs review and green marks verified
copy. Click copy to inspect its translation key. Double-click to toggle its
verification in the preview language. Each language has its own wording option.
Use its arrows or press Left or Right while they’re focused to cycle through
options. Type in a wording box to change it; the edit becomes that language’s
custom wording when you leave the box. Open
**Inspect accessibility and attributes** for labels and placeholders. Hold
Ctrl and scroll over the preview to zoom it around the cursor; **Fit** resets
it. The arrows beside **Finding** step through the section’s keys, and
**Locations** includes a preview for every Discord card layout. Clicking a
card layout in the preview opens that layout’s preview.
**Interact with preview** passes clicks to the fixture, for example to open a
card preview, and **Resume inspection** reloads it for review.
**Locations** lists every indexed appearance of a line. Verify each line once
per language across all its locations to unlock the next section. Changing one
language clears that language’s check.
**Browse inventory** lets you inspect other sections while verification is pending.

The reviewer saves progress in this browser. **Export review** downloads the
choices, shared rules, observed placements, and outstanding checks for both
snapshots. Keep the checkpoint and export outside the repository.

## Staging

Staging runs at https://polycord.chev.dev on the Netlify project
`polycord-staging`. Merges to `develop` deploy automatically. Netlify calls this
project's live deployment the production context; it is still Polycord staging.
Deploy previews are disabled for this project.

Staging uses the existing Supabase database, so profile edits and deletions affect
the same data used locally. Database migrations remain an explicit operation;
the hosting build does not run them.

Set runtime values in Netlify's environment variables for the production context,
never in Git. Use the required variables above, with this Discord redirect URI:

```text
https://polycord.chev.dev/api/auth/discord/callback
```

The Discord application must allow that URI as well as the localhost callback.
Staging has its own `AUTH_SECRET` and VAPID keys. Set
`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` for push;
the subject is `https://polycord.chev.dev`. Rebuild after changing the public key.
Staging also has its own `POLYCORD_BOT_KEY`, the secret the testing Discord bot sends
to `/api/bot/*` endpoints as a `Bearer` token.
Product analytics is disabled with `POLYCORD_ANALYTICS_DISABLED=true`. `netlify.toml` pins the build runtimes and adds a
`noindex, nofollow` response header for static files. `next.config.ts` adds the
same header to server-rendered responses on `polycord.chev.dev`. Leave
`POLYCORD_PUBLIC_URL` unset on staging so `robots.txt` disallows all crawling and
the sitemap stays empty.

`NEXT_PUBLIC_DISCORD_INVITE_URL` is the permanent invite behind the footer Join
Discord Server button and the ban screen's Open Discord Server button. Support,
privacy, safety and ban appeals all go through that server, so set it on every
deployed site. It is inlined at build time, so rebuild after changing it.

`NEXT_PUBLIC_DISCOVERY_SKELETON_ENABLED` selects the Discovery loading experience.
`true` serves the static Discovery shell with the skeleton and the early usable
controls. `false` or unset server-renders the complete page, so the browser shows
nothing until it is ready and navigation keeps the previous page under the loading
bar. It is inlined at build time, so rebuild and redeploy after changing it.

## Operations

`GET /api/health` returns `200` when the app can reach the database and `503`
when it cannot. Backup, restore, migration and rollback procedures, and the
status of each operational control, are in
[docs/operations/readiness.md](docs/operations/readiness.md). Changes needed for a
public production site are in
[docs/operations/release-checklist.md](docs/operations/release-checklist.md).

## Database

Drizzle is configured in `drizzle.config.ts`, with schema definitions in
`src/db/schema.ts` and generated migrations in `drizzle/`.

Generate a migration after changing the schema:

```bash
bun run db:generate
```

Apply pending migrations:

```bash
bun run db:migrate
```

Open Drizzle Studio:

```bash
bun run db:studio
```

The database scripts load `.env.local`, so make sure `DATABASE_URL` is present
before running them.

## Stack Overview

| Area | Tooling |
| --- | --- |
| App framework | Next.js App Router |
| Runtime and package manager | Bun |
| UI | React, Tailwind CSS, Radix UI, React Icons |
| Forms and validation | React Hook Form, Zod |
| Internationalization | next-intl, locale files in `src/locales` |
| Auth | Discord OAuth, signed app session cookies |
| Database | Postgres, Drizzle ORM, Drizzle Kit |
| Formatting and linting | Biome, lint-staged, Husky |
| Component workbench | Storybook |

## Project Layout

| Path | Purpose |
| --- | --- |
| `src/app` | Next.js routes, layouts, and API route handlers. |
| `src/components` | Shared UI primitives and reusable components. |
| `src/features` | Feature-level UI and interaction code. |
| `src/db` | Drizzle client, schema, and database query helpers. |
| `src/lib` | Shared application utilities such as auth/session helpers. |
| `src/locales` | Locale message JSON files. |
| `drizzle` | Generated database migrations and Drizzle metadata. |
| `.storybook` | Storybook configuration. |

## Notification inbox behavior

The inbox refreshes on mount, opening, window focus, and returning to a visible tab, plus every 30 seconds while the tab is visible. Only one refresh runs at a time; requests time out after 10 seconds. Read/delete/clear actions wait for server confirmation, preserve their prior state on failure, and offer a refresh before retrying an uncertain result.

`/api/notifications` supplies the current server-verified Supporter entitlement on every route. Free users receive anonymous copy alerts and full moderation warnings; view alerts and accessible actor identities require Supporter. Warnings always include the community guidelines link and are never disabled by copy/view preferences. Push additionally requires the user's push opt-in and a registered subscription.

Copy/view preferences govern new notifications in both inbox and push. Changing a preference does not delete existing history. Profile views deduplicate by actor account for one hour; guests and hidden visits share an anonymous bucket and store no actor identity. Deleted, private, moderated, or blocked actors have no disclosed identity or destination. Legacy notifications without an actor account remain unattributed because display names cannot safely identify an account.

Apply migration `0046_profile_visit_privacy.sql` before releasing free anonymous browsing. Existing anonymous choices carry forward. Members with the old default can choose whether to share their identity, and their activity is anonymous until they choose. For an application rollback, use a build that respects the free privacy setting. Verify with `bun test tests/notifications.test.js` and `bun run test:e2e e2e/notifications.pw.ts` against a disposable local `TEST_DATABASE_URL`.

## Account sessions and data

Session cookies expire after 30 days and carry the unique Polycord account ID as well as the Discord identity. Server authentication requires that account record to still exist with the same ID. Only the Discord OAuth callback creates accounts; ordinary page reads and API writes cannot recreate one. Cookies issued before account binding was introduced require a new sign-in. No database migration is needed for this change.

Deleting an account invalidates all of its existing sessions. A deliberate OAuth sign-in can create a new account with a different ID; old cookies remain invalid and deleted data is not restored. Discord-keyed moderation restrictions still apply. Logout clears the current browser cookie; it does not revoke copied cookies or other devices. Deletion does not delete the Discord account or revoke Discord authorization. Users can remove Polycord under Discord User Settings > Authorized Apps separately.

The version 2 JSON export includes the account, complete editable profile and styling, settings, voice data, saved links, blocks created, submitted reports, inbox state, boosts, push registration IDs/dates, and account-linked activity. It excludes notification actor identities, other users' account data, reports filed by others, internal moderation/abuse records, analytics metadata, and push endpoints/keys. Exports are served with `Cache-Control: no-store`.

| Data category | Account deletion behavior |
| --- | --- |
| Account, profile, target languages, settings, voice | Deleted. |
| Saved links, blocks, reports involving the account | Deleted, including links from other accounts. |
| Account's inbox, boosts, push registrations | Deleted. |
| Analytics events | Account link cleared; events, metadata and anonymous identifiers remain. |
| Moderation actions | Account and deleted-report links cleared; actions and notes remain. |
| Suspicious-activity logs | Account link cleared; action and IP data remain. |
| Rate-limit counters and Discord-keyed moderation restrictions | Remain. |
| Actor names/avatars already stored in another user's inbox | Remain. |
| Payment-provider records and backups | This deletion operation does not purge them. Provider retention and backup expiry require separate operational verification. |

Regression coverage uses an isolated localhost PostgreSQL database via `TEST_DATABASE_URL`: `bun test` checks export boundaries, cascades, retained records and account recreation; `bun run test:e2e` checks old cookies in two browser contexts, read/write rejection, logout and localized cancellation recovery. The tests must never point at the shared staging database.

## Scripts

| Script | Description |
| --- | --- |
| `bun run dev` | Start the local Next.js development server. |
| `bun run build` | Create a production build. |
| `bun run start` | Run the production build locally. |
| `bun run check:all` | Run Biome checks without writing fixes. |
| `bun run check` | Run Biome checks and write safe fixes. |
| `bun run fix:all` | Run Biome lint and format fixes. |
| `bun run format` | Format the repository with Biome. |
| `bun run db:generate` | Generate Drizzle migrations from schema changes. |
| `bun run db:migrate` | Apply pending Drizzle migrations. |
| `bun run db:studio` | Start Drizzle Studio. |
| `bun run gen:locales` | Generate locale output used by the app/tooling. |
| `bun run storybook` | Start Storybook on port 6006. |
| `bun run build-storybook` | Build the static Storybook output. |
| `bun run test:storybook` | Run Storybook interactions and check concentric corners. |
| `bun run prepare` | Install Husky Git hooks. |

Storybook CI checks the rendered spacing and radii of known concentric pairs.
Set `STORYBOOK_RADIUS_AUDIT=1` when running `bun run test:storybook` to print
additional candidates from the states the stories render. Review those candidates
for design intent before treating them as regressions.

## Profile Privacy And Blocking

Public profiles remain available to signed-out visitors. When anonymous copying
is disabled, the server omits the Discord username from discovery and public
profile payloads for guests. Signed-in viewers can receive it unless a block or
profile visibility restriction applies.

Blocks apply in both directions while signed in: discovery, saved lists, direct
profile pages, voice media, saves, reports, and copy notifications exclude the
other account. Private, moderation-hidden, suspended, banned, and deleted
profiles are unavailable to other viewers. An active owner can preview their
own private voice introduction. Existing bookmarks remain stored and can
reappear after unblocking if the profile is still public.

Settings → Privacy lists the accounts you blocked. Unblocking is immediate,
including when the other account has removed or hidden their profile. You can
only remove your own blocks; a block from the other account still applies.
Previously disclosed information and signed-out public browsing cannot be
revoked by an account block.

The `copy` rate limit applies to requests that create copy notifications, not to
the browser clipboard. The UI sends those requests only after a successful
clipboard write. Rejected, blocked, and rate-limited requests create no
notification. Once a username has been disclosed, clipboard operations cannot
be reliably limited by the server.

Browser privacy checks build and serve the production app against a disposable
local database. Next.js development diagnostics can serialize database results
into RSC debug data; do not expose the development server to public traffic.

## Source Licensing

Polycord's original source code and assets are proprietary. All rights are
reserved by their copyright holders; this public repository does not grant
permission to reuse or deploy a hosted copy. See [LICENSE](LICENSE).
GitHub viewing and forking rights, applicable legal exceptions and third-party
licenses remain in effect.

## Before Opening A PR

Run the core local checks:

```bash
bun run check:all
bunx tsc --noEmit
bun run build
```

The pre-push hook (`scripts/pre-push.mjs`) classifies every ref. Docs-only
updates and deletions skip `check:all`. Push code updates from a clean checkout
whose tree matches each such ref. If the code refs have different trees, push
them separately from their corresponding worktrees. Unavailable comparisons
require checks.

For database changes, also run:

```bash
bun run db:migrate
```

Commit messages must follow Conventional Commits, for example:

```text
docs: update project readme
```

## Attach Media To A PR

Use GitHub CLI 2.99.0 or later with push access to the repository. After opening
the PR, run this from the folder containing the screenshots and clips to save
the current description with its original line endings and spacing:

```bash
pr='<PR number>'
repo=chev0004/Polycord
gh pr view "$pr" --repo "$repo" --json body |
  bun -e 'process.stdout.write(JSON.parse(await Bun.stdin.text()).body)' > body.md
```

Insert the media references under the relevant `After (Screenshot)` heading in
`body.md`. Use descriptive alt text for images and a separate paragraph for each
video:

```markdown
![Discovery with the country filter open](./discovery.png)

![](./discovery.mp4)
```

```bash
gh pr edit "$pr" --repo "$repo" --body-file body.md \
  --attach ./discovery.png --attach ./discovery.mp4
```

GitHub CLI replaces those local references in place. Check the PR description
for `github.com/user-attachments/assets` URLs in the intended section and play
the video inline.

If a retake is needed, fetch the latest body and replace the old media line with
a local reference to the new file. If some uploads fail, GitHub still saves the
successful attachments. Fetch that updated body and retry only the failed files.
See [GitHub's attachment guide](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli)
for supported files and usage.
