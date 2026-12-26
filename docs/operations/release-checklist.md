# Public Release Checklist

Everything that must change between the current staging deployment and a public production site. Staging stays `noindex` permanently; indexing is only ever enabled on production. Setup and the deploy procedure are in [production deployment](production.md).

## Environment

- [x] Production has its own database, separate from the shared staging and local Supabase database. See [readiness](readiness.md).
- [x] Production has its own `AUTH_SECRET`, VAPID keys and `VAPID_SUBJECT`.
- [x] Discord allows the production callback `https://<domain>/api/auth/discord/callback`, and `DISCORD_REDIRECT_URI` is set to it.
- [x] `POLYCORD_ADMIN_USER_IDS` lists only current administrators. Since 2026-11-26 it holds the owner's main account alone.
- [x] Analytics stays disabled until the privacy policy covers it. LEGAL-002 decides.
- [x] `POLYCORD_SEED_ENABLED` and `POLYCORD_ENVIRONMENT` are unset, and the production database has no `seed_database` row. See [dummy profiles](dummy-profiles.md).

## Domain and indexing

| Item | Staging (`polycord.chev.dev`) | Production |
| --- | --- | --- |
| `POLYCORD_PUBLIC_URL` | Unset | `https://polycord.net` |
| `/robots.txt` | `Disallow: /` | Allows public routes, disallows `/api/`, `/banned`, profile routes and signed-in routes including the inbox, links the sitemap |
| `/sitemap.xml` | Empty | Discovery, partners, advertise and policy pages in both locales, with hreflang alternates |
| `X-Robots-Tag` on pages, from `next.config.ts` | `noindex, nofollow` on every host | Sent on every host except the `POLYCORD_PUBLIC_URL` host |
| `X-Robots-Tag` on static files | None | None |

- [x] Set `POLYCORD_PUBLIC_URL` in the production build environment. `robots.txt` and `sitemap.xml` are generated at build time, so rebuild after changing it. Every production deploy checks it matches the production origin.
- [x] Scope the page `X-Robots-Tag` header by environment in `next.config.ts`, based on `POLYCORD_PUBLIC_URL`. Static files carry none: `robots.txt` already keeps staging's from being crawled, and production needs its favicon and preview images indexable.
- [x] After the first staging deploy with this change, confirm `X-Robots-Tag` on pages and static files on `polycord.chev.dev`, `polycord-staging.netlify.app` and a deploy permalink. Confirmed on 2026-11-26, along with `noindex` on a production deploy permalink and none on `polycord.net` pages.
- [x] Confirm `polycord.net` and `www.polycord.net` serve HTTPS and `www` redirects to the apex domain.
- [x] Verify the domain with the search console of choice after launch. `polycord.net` is a Google Search Console domain property, verified on 2026-11-26 by a DNS TXT record at Porkbun that must stay in place. Its sitemap was read successfully the same day, with 10 pages.

## Page metadata

- [x] The root description is localized for English and Japanese.
- [x] Route-specific titles for discovery, legal, saved, settings, profile and onboarding. Pages read `Polycord | <page>` and profiles `Polycord | <name>`. Discovery reads `Polycord | Find language exchange partners on Discord` in English and `Polycord | Discordの言語交換パートナー検索` in Japanese.
- [x] Canonical and hreflang `<link>` tags on public routes. Discovery, partners, advertise and the policy pages link their canonical URL, both language versions and an `x-default`, matching the sitemap, when `POLYCORD_PUBLIC_URL` is set.
- [x] Open Graph and social preview images. Every page shares a 1200×630 large image card in its own language (`public/link-preview-en.png`, `public/link-preview-ja.png`) under its own title and description, and the `#c1d5e9` theme colour tints the embed bar. Image URLs point at the production origin when `POLYCORD_PUBLIC_URL` is set.
- [ ] Public profile metadata and whether profiles are indexable. Owned by PROFILE-011. `robots.txt` disallows `/<locale>/u` until then.

## Staging identification

- [x] Decide whether staging shows a visible staging badge. Decided on 2026-11-25: no badge for now. Staging is identified by its domain and `noindex` headers.

## Integrations

- [x] Push notifications deliver on the production domain with its VAPID subject.
- [x] Discord login and logout complete on the production domain, confirmed by the owner's device testing. Session expiry is not checked, by owner decision on 2026-11-26.
- [x] The [post-deploy checks](monitoring.md#post-deploy-checks) pass on the launch candidate, and the assigned responder receives the [pre-launch test alert](monitoring.md#uptime-monitoring-and-pre-launch-test-alert).

## Launch gates

- [x] Every Blocking row in [readiness](readiness.md) is resolved. The last one, the support contact, was resolved on 2026-11-26.
- [x] LEGAL-002 and TEST-002 have no open acceptance blockers. LEGAL-005 closed the legal rows on 2026-11-26, and the owner's device testing closed the last [acceptance](../quality/acceptance.md#blockers) blocker the same day.
