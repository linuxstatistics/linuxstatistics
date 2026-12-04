# LinuxStatistics

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)

Linux-distro statistics: popularity rankings, desktop market share and project activity in a **sortable leaderboard**, plus a page per distro, a monthly "rising" list, side-by-side comparisons and a "which distro should I use?" picker. Signed-in users can rate distros, mark "I use this" and leave short reviews.

## Stack

- **site**: Astro static site with React islands (leaderboard and a page per distro)
- **api**: Fastify REST API over the database (read-only data routes, plus auth, contributions and email signup)
- **worker**: ingestion source parsers (DistroWatch / StatCounter / GitHub / Wikidata / Wikipedia / endoflife.date), the composite index rebuild, seed, monthly summary and social cards
- **packages/db**: Drizzle schema, migrations, queries, repository
- **packages/shared**: zod domain and API-DTO schemas

### Database

Local dev and tests use **PGlite** (in-process Postgres), so no database server is needed. The local database lives at `.data/pglite` (override with `PGLITE_DIR`). A `.data/pglite` written by PGlite 0.2 does not open under 0.5: delete it and run `pnpm seed` again. Set `DATABASE_URL` to use a real Postgres instead (production); the API, worker and seed then share it, and migrations run on start.

### Press kit

`/press/` and `apps/site/public/press/` (logos, colours, boilerplate, `PressKit.zip`) are generated from `packages/shared/src/brand.ts` by `pnpm --filter @linux-statistics/worker press-kit`. Re-run after any brand change and commit the output; the zip is deterministic (fixed mtimes, `zip -X`).

## Local setup

```bash
pnpm install
pnpm seed       # seed the local PGlite database (exits)
pnpm dev:api    # API on http://localhost:3001
pnpm dev:site   # site on http://localhost:4380 (another terminal; proxies /api to the API)
```

PGlite allows a single connection, so run `pnpm seed` before starting the API. Run both from the repo root.

## Building the site

The site is built from the running API, so every page is plain HTML:

```bash
pnpm build:site   # needs the API running (API_URL, default http://localhost:3001)
pnpm check:site   # checks the built HTML has the data without JavaScript
```

`build:site` builds into a temporary folder and only replaces `apps/site/dist` when the build succeeds. In production, serve `apps/site/dist` and route `/api/*` to the API on the same origin.

## Tests and checks

```bash
pnpm test
pnpm typecheck
```

## Ingestion

```bash
pnpm --filter @linux-statistics/worker ingest                      # all sources
pnpm --filter @linux-statistics/worker ingest --source distrowatch  # one source
pnpm --filter @linux-statistics/worker ingest --source statcounter --backfill   # full history since 2009
pnpm --filter @linux-statistics/worker ingest --source all --rebuild            # then rebuild the site
```

The public rank is our composite index (`packages/db/src/composite.ts`): English Wikipedia article views 50%, DistroWatch page-hit rank 30%, GitHub stars 10%, views on this site 10%, each as a rank position scaled 1→0. Sources: DistroWatch page-hit rankings (daily), GitHub repository activity (weekly; set `GITHUB_TOKEN` for a higher rate limit), StatCounter desktop market share (monthly), English Wikipedia page views (monthly; CC0), Wikidata distro facts (weekly; CC0: base, first release, homepage, and distros we don't track yet, which stay unlisted until they have a rank, repo or rating) and endoflife.date release cycles (weekly; CC BY-SA 4.0). `/admin/rank/` compares the composite or the Wikipedia-only index with DistroWatch. Wikidata only fills empty fields; curated values win. Each source runs on its own: a failure is recorded, the last good data stays, and the other sources still run. The exit code is non-zero if any source failed.

With PGlite, stop the API before ingesting (PGlite allows one connection). With Postgres they can run together.

After the monthly StatCounter run, `pnpm --filter @linux-statistics/worker monthly` writes the month's summary (Markdown, HTML email, 1200×630 share card) from the API; `--draft` also creates a Resend Broadcast draft for review (nothing is sent automatically).

## Hosting

Production runs on Vercel with a hosted Postgres. `vercel.json` runs `scripts/vercel-build.mjs`, which migrates the database, starts the API locally to build the static site, bundles the API as one Vercel Function for `/api/*`, and writes `.vercel/output`. To try it locally against any Postgres: `DATABASE_URL=… NODE_ENV=production SESSION_SECRET=… node scripts/vercel-build.mjs`.

Build and function settings: `DATABASE_URL` (pooled URL; the build migrates over the direct host), `SESSION_SECRET`, `API_PUBLIC_URL` and `WEB_ORIGIN` (the site's origin), `ADMIN_USERS`, `CLERK_SECRET_KEY` and `PUBLIC_CLERK_PUBLISHABLE_KEY` (sign-in; Clerk's script loads only when a visitor signs in, never on plain page views), and for the email list `RESEND_API_KEY`, `RESEND_SEGMENT_ID` and `EMAIL_LINK_SECRET` (also set in Actions for the daily `email-list` step, same value). Vercel Web Analytics loads only in Vercel production builds (`VERCEL_ENV=production`; enable Analytics on the project first). The function runs in the Vercel region nearest a Neon host, or `VERCEL_FUNCTION_REGION`.

`.github/workflows/ingest.yml` ingests daily on GitHub Actions (production environment secrets `DATABASE_URL`, `RESEND_API_KEY`, `RESEND_SEGMENT_ID` and `EMAIL_LINK_SECRET`, repo secrets `GH_INGEST_TOKEN` and `VERCEL_DEPLOY_HOOK`), then triggers a Vercel rebuild. `.github/workflows/backup.yml` dumps the database nightly, encrypted with `age` to the `BACKUP_AGE_RECIPIENT` repo variable, kept 30 days as a workflow artifact.

`deploy/` has example systemd units and timers for a self-hosted server.

## Attribution

Inputs come from Wikipedia, DistroWatch, GitHub, StatCounter Global Stats, Wikidata and endoflife.date, and are credited on the site.

## License

[GNU Affero General Public License v3.0](LICENSE). If you run a modified version as a network service, you must offer its source to its users.
