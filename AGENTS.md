# AGENTS.md

Instructions for coding agents working in this repository.

## Scope

This repository holds code only. Don't add `docs/`, `.specify/`, `specs/` or `research/` directories, and don't commit planning notes, strategy or reports. Commit messages describe the code change only.

Don't commit or push without the maintainer's go-ahead. Don't create remotes or deploy.

## What this is

LinuxStatistics: Linux-distro statistics in a sortable leaderboard with distro details. Data comes from our composite index (Wikipedia views, DistroWatch rankings, GitHub activity, own page views), StatCounter market share, Wikidata facts and endoflife.date release cycles. The long-term direction is first-party, user-contributed data (ratings, reviews, "I use this"); treat scraped data as a bootstrap. Domains: `linuxstatistics.com`, `linuxrankings.com`.

## Commands

Run everything from the repo root (the local DB path is anchored to it).

```bash
pnpm install
pnpm seed          # populate the local DB (run before the API)
pnpm dev:api       # Fastify API on http://localhost:3001
pnpm dev:site      # Astro dev server on http://localhost:4380, proxies /api (separate terminal)
pnpm build:site    # static build from the running API (API_URL), atomic swap into apps/site/dist
pnpm check:site    # bot-view check of the built HTML
pnpm --filter @linux-statistics/worker ingest --source distrowatch|github|statcounter|wikidata|wikipedia|endoflife|all [--backfill] [--rebuild]
pnpm --filter @linux-statistics/worker monthly [--out DIR] [--draft]   # monthly summary + share card from the API
pnpm --filter @linux-statistics/worker checks --kind sources|reviews|links [--api] [--max-days N]   # overdue ingest sources, old hand-review dates, dead external links
pnpm --filter @linux-statistics/worker card --kind top|movers|share|stat [--size landscape|square] [--out FILE]   # one social image from the API

pnpm test                         # full vitest suite
pnpm test -- queries              # files matching "queries"
pnpm test -- -t "biggest climber" # tests matching a name
pnpm typecheck                    # tsc --noEmit across every package

```

DB schema changes: edit `packages/db/src/schema.ts`, then `pnpm --filter @linux-statistics/db db:generate` to emit a migration into `packages/db/drizzle/`. Migrations apply automatically on DB init (`initPgliteDb`); tests migrate an in-memory DB per file.

## Architecture

pnpm-workspace monorepo (`packages/*`, `apps/*`), TypeScript, ESM. Data flows one way: **worker → Postgres → api → site** (the site is rebuilt from the API).

- `packages/shared`: zod schemas and inferred types. `schemas.ts` = domain entities, `views.ts` = the API-DTO contract (`DistroListItem`, `DistroDetail`, `GalaxyPayload`, …). Single source of truth for shapes.
- `packages/db`: Drizzle schema, migrations; the only package that touches the DB. `queries.ts` = reads returning view DTOs (API); `repository.ts`, `contributions.ts`, `email.ts` = writes. Top-N membership is derived at query time, never stored.
- `apps/worker`: ingestion. `src/sources/*` are pure parsers (DistroWatch HTML, StatCounter CSV, GitHub JSON, Wikidata SPARQL JSON, Wikimedia pageviews JSON) tested against fixtures. `ingest-*.ts` write one source each; `sources-run.ts` runs sources in isolation and records `ingestion_runs`; `run.ts` is the CLI. `http.ts` (`politeGet`) sets the bot User-Agent, retries 5xx and stops on 403/429; all fetchers take an injectable `fetch` so tests use no network. Curated data: `families.ts` (family/base per slug, hand-checked Wikidata disagreements, `WIKIDATA_PINS`/`ENWIKI_PINS` for links name matching can't find; never guess article titles at run time), `github-repos.ts` (repo per slug). `monthly/` builds the monthly summary, a Satori/resvg share card and an optional Resend Broadcast draft (never sends). `seed.ts` loads `.data/ranking-capture.html` (local, git-ignored) when present, else the synthetic `test/fixtures/ranking-full.html`. Never commit a real copy of a third-party page; fixtures are synthetic.
- `apps/api`: Fastify. Public data routes are read-only and never scrape on a request. Write routes (auth, contributions, email signup, admin moderation) are isolated in `src/routes/`. `buildApp(db)` takes an injected db (tests use in-memory PGlite + `inject()`).
- `apps/site`: Astro 7 static site. Pages in `src/pages` (`index.astro`, `distro/[slug].astro`, `rising/`, `compare/` with prerendered top-10 pairs plus a client-side any-pair view, `pick/` quiz, 404, robots) read build-time data from the API through `src/lib/data.ts`, never the database. Interactive parts are React islands (`ListView`, `HeaderAuth`, `DistroRating`, `FooterEmail`, `StatsMenu`); each island wraps itself in `Island`, which shares one `QueryClient` so sign-in state reaches every island. Static parts (`DistroStats`, `ShareCard`, `AffiliateBlock`, `SponsorSlot`) render to HTML with no client JS.

**Ingestion rule:** each source is isolated and idempotent; on failure it records a failed run and keeps the last good data. Never overwrite good data with partial or garbage data.

**Export rule:** third-party ranking data (rank, hits, rank history, period ranks) is shown on the site with credit but never redistributed: not in `/data/*`, `/api/v1/*` or badges. `scripts/check-site.sh` enforces it. Page titles, meta descriptions, FAQ answers and share cards don't name the ranking source; the credit line next to the data does.

## Data layer

`openDb()` picks the driver: Postgres when `DATABASE_URL` is set (production), otherwise local **PGlite**. Tests use in-memory PGlite. Same schema and migrations for both; `Database` is the driver-neutral Drizzle type. Distros are keyed by our own `slug`; every curated file (worker and site) uses it. Third-party IDs are only `distro_aliases` rows (`distrowatch`, `wikidata`, `enwiki`), plus `legacy` for old slugs; never key code or data by a third-party ID. Distros a source finds on its own carry `discovered_via` and are left out of `getDistroList` (so the site, sitemap and API) until they have a rank, a GitHub repo or a contribution. Sources other than curated data only fill empty fields. Popularity ranks live in `popularity_snapshots` with a `source` and a `period`; reads use `RANK_SOURCE` (shared, now `composite`) for the main rank (`last-12-months`) and "rising" (`last-1-month`). `composite` is our own index (`packages/db/src/composite.ts`: weighted rank positions from `interest`, `distrowatch`, GitHub stars and own page views; weights change only in a reviewed commit and are published on `/about/`). Its `hits_per_day` column holds the score ×1000 and is labelled with `RANK_VALUE_LABEL` ("Index"), never "hits". It is rebuilt by the `distrowatch` ingest, the `wikipedia` ingest and the seed. `interest` (English Wikipedia views per day, listed distros only) is built by the `wikipedia` ingest; `/admin/rank/` compares either against DistroWatch. Release cycles come from the weekly `endoflife` ingest into `distro_releases`. `page_view_days` counts views of our own distro pages (beacon `POST /api/views/:slug`, bots filtered, nothing about the visitor stored).

- The local PGlite dir is `<root>/.data/pglite` (override `PGLITE_DIR`). Run seed and api from the repo root.
- `NODE_ENV=production` without `DATABASE_URL` refuses to start (a PGlite folder on a host is lost on redeploy). `pnpm seed` deletes distros and their ratings, so it refuses to run in production or against any `DATABASE_URL` unless `ALLOW_SEED_POSTGRES=1`.
- Quiz share codes are stored with every picker vote: append questions and options, never reorder. A test pins existing codes.
- Zod 4: use `z.email()`, `z.url()`, `z.iso.datetime()` and `z.flattenError()`.
- PGlite is single-connection: `pnpm seed` and `ingest` must finish before the API opens the same dir (with Postgres they can run together).

## Auth and contributions

Write endpoints require an authenticated user. Sign-in is Clerk's (hosted); the API has no OAuth of its own. Never commit a `.env`.

- Clerk is on when `CLERK_SECRET_KEY` (API) and `PUBLIC_CLERK_PUBLISHABLE_KEY` (site build) are set. The site loads Clerk's browser SDK on demand through `@clerk/shared/loadClerkJsScript` (`apps/site/src/lib/clerk.ts`): only on a sign-in click or when the `ls_auth` hint is set, never in page HTML, so visitors who don't sign in never contact Clerk (`scripts/check-site.sh` enforces this for built HTML). The site sends the session token as `Authorization: Bearer` (`api.ts`; `authHeaders()` returns `{}` without loading Clerk when there is no hint). `apps/api/src/lib/clerk.ts` verifies the token on every request (`WEB_ORIGIN` is the authorized party) and finds or creates the `users` row with `provider = "clerk"` and `provider_user_id = <Clerk user id>`, reading the profile from Clerk only the first time. For GET and HEAD without that header it reads Clerk's own `__session` cookie instead (never for writes), which is what lets a page navigation to `/admin/` be recognized; that cookie lasts about a minute, so the 404 page retries once for a signed-in visitor (`retryProtectedPage`). With Clerk on, the `ls_session` cookie is ignored. Without `CLERK_SECRET_KEY` the API still starts; sign-in is just unavailable.
- Base: `SESSION_SECRET` (>= 32 chars, required when `NODE_ENV=production`; signs the `ls_session` cookie used by dev login), `WEB_ORIGIN` (site origin, default `http://localhost:4380`).
- Each `(provider, provider_user_id)` is an independent account. The `github`, `gitlab` and `codeberg` account types remain valid in the schema but nothing creates them except dev login.
- Ratings from `clerk` accounts are allowed at once; the 30-day account-age gate in `routes/contributions.ts` applies only to other account types. Spam is held back by Clerk's verified email and bot protection, the rate limit and hide-only moderation.
- Admins: `ADMIN_USERS` (comma-separated `provider:#<id>` or `provider:<username>`, e.g. `clerk:#user_2abc` or `github:#226349`; `clerk` entries must use the `#<id>` form, name entries for it are ignored). When set, matching accounts become admin when first seen or signed in and unlisted admins are demoted. Admin pages live under `/admin/` (noindex, not in the sitemap, disallowed in robots.txt); the API enforces the role.
- Local dev without Clerk: `ALLOW_DEV_LOGIN=1`, then POST `/api/auth/dev-login` `{ providerUserId, username, provider?, role? }`; `GET /api/auth/providers` then lists the dev entry (otherwise `[]`). The API refuses to start with it when `NODE_ENV=production`. Dev logins follow `ADMIN_USERS`. Tests use `apps/api/test/helpers.ts:loginAs`; `clerkUser` takes injectable `verify`/`fetchProfile` (`ClerkDeps`) for tests.

## Site config (public, no secrets)

- `apps/site/src/config/affiliate.ts`: provider referral links. Empty array hides the block.
- `apps/site/src/config/sponsor.ts`: `sponsor` record or `null` (house ad); `sponsorContactHref`.
- Email list: double opt-in. `POST /api/email-signups` (public, rate-limited, honeypot `website`) stores a `pending` row and sends a confirm email; `/email/confirm/` and `/email/unsubscribe/` act only on a button press (mail scanners open links). Every email has RFC 8058 one-click headers pointing at `/api/email-signups/unsubscribe/one-click`. Mailer and templates: `packages/shared/src/mailer.ts` (node-only subpath, also used by the worker). Sending needs `RESEND_API_KEY` and `EMAIL_LINK_SECRET` (signs unsubscribe links; the same value on Vercel and in Actions); `RESEND_SEGMENT_ID` is the monthly list; `EMAIL_FROM`/`EMAIL_REPLY_TO` default to hello@. Without them signups are stored as `legacy` and nothing is sent. Daily upkeep: `pnpm --filter @linux-statistics/worker email-list` (`--count`, `--ask-legacy` once by hand).

## Frontend gotchas

- Island props must be serializable (plain data, no functions). Pass build-time data as props; fetch per-user data (`/api/me`, own contribution) inside the island.
- Islands call the API on the same origin (`/api/...`); set `PUBLIC_API_URL` only for a split-origin setup.
- Picker profiles live in `apps/site/src/lib/picker-profiles.ts` (data, not code); `picker.ts` scores them and never offers expert-only distros to beginners.
- The List table is config-driven (`COLUMNS` array with per-column `render` and sort key) with show/hide toggles.
- `GET /api/galaxy` is an API-only payload; the site doesn't call it.
- Uppercasing is CSS `text-transform`, not DOM text, so tests match real labels.

## Testing

Vitest 5 at the root with two projects in `vitest.config.ts`: `node` (packages, api, worker) and `site` (jsdom; `@testing-library/jest-dom/vitest`). `pnpm test -- --project site` runs one. Parsers, queries, zod schemas and API endpoints carry the coverage. Parser changes need a saved fixture under `apps/worker/test/fixtures/`.
