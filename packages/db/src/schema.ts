import {
  pgTable,
  serial,
  text,
  jsonb,
  integer,
  smallint,
  boolean,
  numeric,
  timestamp,
  pgEnum,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const familyEnum = pgEnum("family", [
  "debian",
  "arch",
  "rpm",
  "independent",
  "gentoo",
  "slackware",
  "other",
]);

export const distroStatusEnum = pgEnum("distro_status", ["active", "discontinued"]);

export const indexNowSnapshots = pgTable("indexnow_snapshots", {
  origin: text("origin").primaryKey(),
  version: integer("version").notNull(),
  pages: jsonb("pages").$type<Record<string, string>>().notNull(),
});

export const distros = pgTable(
  "distros",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    family: familyEnum("family").notNull(),
    basedOnSlug: text("based_on_slug"),
    homepage: text("homepage"),
    description: jsonb("description").$type<{ text: string; title: string; revisionId: number; fetchedAt: string }>(),
    logoUrl: text("logo_url"),
    firstReleaseYear: integer("first_release_year"),
    status: distroStatusEnum("status").notNull().default("active"),
    // Set when a source found the distro on its own (e.g. "wikidata"). Such
    // distros stay off public lists until they have a rank, repo or rating.
    discoveredVia: text("discovered_via"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ familyIdx: index("distros_family_idx").on(t.family) }),
);

/**
 * Popularity ranks over time, one row per distro per period per capture.
 * `source` names where the rank comes from, so several ranking inputs (and
 * later our own index) can live side by side.
 */
export const popularitySnapshots = pgTable(
  "popularity_snapshots",
  {
    id: serial("id").primaryKey(),
    source: text("source").notNull(),
    distroId: integer("distro_id")
      .notNull()
      .references(() => distros.id, { onDelete: "cascade" }),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
    rank: integer("rank").notNull(),
    hitsPerDay: integer("hits_per_day").notNull(),
    period: text("period").notNull(),
  },
  (t) => ({
    popDistroIdx: index("pop_distro_captured_idx").on(t.source, t.distroId, t.capturedAt),
    popPeriodIdx: index("pop_period_captured_idx").on(t.source, t.period, t.capturedAt),
  }),
);

/**
 * Monthly page views of a distro's article elsewhere (e.g. English
 * Wikipedia), one row per source, distro and month ("2026-10"). Upserted,
 * so re-fetching a month replaces it.
 */
export const pageviewMonths = pgTable(
  "pageview_months",
  {
    id: serial("id").primaryKey(),
    source: text("source").notNull(),
    distroId: integer("distro_id")
      .notNull()
      .references(() => distros.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    views: integer("views").notNull(),
  },
  (t) => ({ pvUniq: uniqueIndex("pageview_months_uniq").on(t.source, t.distroId, t.month) }),
);

/**
 * Views of our own distro pages, one counter per distro per UTC day. No
 * visitor data: no IP, cookie or user agent is stored.
 */
export const pageViewDays = pgTable(
  "page_view_days",
  {
    id: serial("id").primaryKey(),
    distroId: integer("distro_id")
      .notNull()
      .references(() => distros.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    views: integer("views").notNull().default(0),
  },
  (t) => ({ pvdUniq: uniqueIndex("page_view_days_uniq").on(t.distroId, t.day) }),
);

/**
 * Release cycles per distro from a lifecycle source (endoflife.date today).
 * One row per (distro, cycle); re-ingest replaces the distro's rows.
 */
export const distroReleases = pgTable(
  "distro_releases",
  {
    id: serial("id").primaryKey(),
    distroId: integer("distro_id")
      .notNull()
      .references(() => distros.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    /** Cycle name, e.g. "26.04", "13", "rolling". */
    cycle: text("cycle").notNull(),
    codename: text("codename"),
    /** First release of the cycle, YYYY-MM-DD. */
    releasedOn: text("released_on"),
    /** Latest point release in the cycle and its date. */
    latest: text("latest"),
    latestOn: text("latest_on"),
    /** End of standard support, YYYY-MM-DD; null = not announced or rolling. */
    supportEnds: text("support_ends"),
    /** End of all (extended) support, YYYY-MM-DD. */
    eol: text("eol"),
    lts: boolean("lts").notNull().default(false),
  },
  (t) => ({ relUniq: uniqueIndex("distro_releases_uniq").on(t.distroId, t.source, t.cycle) }),
);

/**
 * Desktop, package manager and init per distro. Curated values win; a source
 * only fills fields that are empty. `field_sources` says where each value came
 * from ("curated" or a source name).
 */
export const distroFacts = pgTable("distro_facts", {
  distroId: integer("distro_id")
    .primaryKey()
    .references(() => distros.id, { onDelete: "cascade" }),
  defaultDesktop: text("default_desktop"),
  otherDesktops: jsonb("other_desktops").$type<string[]>().notNull().default([]),
  editions: jsonb("editions").$type<{ desktop: string; slug: string }[]>().notNull().default([]),
  packageManager: text("package_manager"),
  init: text("init"),
  sourceUrl: text("source_url"),
  fieldSources: jsonb("field_sources").$type<Record<string, string>>().notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Clicks on `/go/<partner>` affiliate redirects, one counter per partner per UTC
 * day. Nothing about the visitor is stored.
 */
export const affiliateClickDays = pgTable(
  "affiliate_click_days",
  {
    id: serial("id").primaryKey(),
    partner: text("partner").notNull(),
    day: text("day").notNull(),
    clicks: integer("clicks").notNull().default(0),
  },
  (t) => ({ acdUniq: uniqueIndex("affiliate_click_days_uniq").on(t.partner, t.day) }),
);

/**
 * Other names a distro is known by: another site's ID for it (`distrowatch`
 * key, `wikidata` item, `enwiki` article title), or `legacy` for one of our
 * old slugs, kept resolvable after a rename.
 */
export const distroAliases = pgTable(
  "distro_aliases",
  {
    id: serial("id").primaryKey(),
    source: text("source").notNull(),
    alias: text("alias").notNull(),
    distroId: integer("distro_id")
      .notNull()
      .references(() => distros.id, { onDelete: "cascade" }),
  },
  (t) => ({ sourceAliasUniq: uniqueIndex("distro_aliases_source_alias_uniq").on(t.source, t.alias) }),
);

export const githubRepos = pgTable("github_repos", {
  id: serial("id").primaryKey(),
  distroId: integer("distro_id")
    .notNull()
    .references(() => distros.id, { onDelete: "cascade" }),
  repoFullName: text("repo_full_name").notNull().unique(),
  stars: integer("stars").notNull().default(0),
  forks: integer("forks").notNull().default(0),
  openIssues: integer("open_issues").notNull().default(0),
});

export const githubSnapshots = pgTable(
  "github_snapshots",
  {
    id: serial("id").primaryKey(),
    repoId: integer("repo_id")
      .notNull()
      .references(() => githubRepos.id, { onDelete: "cascade" }),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
    stars: integer("stars").notNull(),
    commitsLast30d: integer("commits_last_30d").notNull(),
    contributors: integer("contributors").notNull(),
  },
  (t) => ({ ghRepoIdx: index("gh_repo_captured_idx").on(t.repoId, t.capturedAt) }),
);

export const platformEnum = pgEnum("platform", ["linux", "windows", "macos", "other"]);

export const marketShare = pgTable(
  "market_share",
  {
    id: serial("id").primaryKey(),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
    region: text("region").notNull(),
    platform: platformEnum("platform").notNull(),
    sharePct: numeric("share_pct", { precision: 6, scale: 3 }).notNull(),
  },
  (t) => ({
    msIdx: index("market_share_idx").on(t.region, t.platform, t.capturedAt),
    msUniq: uniqueIndex("market_share_uniq").on(t.region, t.platform, t.capturedAt),
  }),
);

export const ingestionSourceEnum = pgEnum("ingestion_source", [
  "distrowatch",
  "statcounter",
  "github",
  "wikidata",
  "wikipedia",
  "endoflife",
  "descriptions",
]);
export const ingestionStatusEnum = pgEnum("ingestion_status", [
  "running",
  "success",
  "failed",
]);

export const ingestionRuns = pgTable("ingestion_runs", {
  id: serial("id").primaryKey(),
  source: ingestionSourceEnum("source").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: ingestionStatusEnum("status").notNull().default("running"),
  error: text("error"),
  rowsWritten: integer("rows_written").notNull().default(0),
});

export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);
export const authProviderEnum = pgEnum("auth_provider", ["github", "gitlab", "codeberg", "clerk"]);
export const contributionSourceEnum = pgEnum("contribution_source", ["user"]);
export const contributionStatusEnum = pgEnum("contribution_status", [
  "visible",
  "hidden",
  "removed",
]);

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    provider: authProviderEnum("provider").notNull(),
    providerUserId: text("provider_user_id").notNull(),
    username: text("username").notNull(),
    avatarUrl: text("avatar_url"),
    role: userRoleEnum("role").notNull().default("user"),
    // Account creation time at the identity provider, captured at signup; powers the account-age gate for non-Clerk accounts.
    accountCreatedAt: timestamp("account_created_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    providerIdentityUniq: uniqueIndex("users_provider_identity_uniq").on(
      t.provider,
      t.providerUserId,
    ),
  }),
);

export const distroContributions = pgTable(
  "distro_contributions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    distroId: integer("distro_id")
      .notNull()
      .references(() => distros.id, { onDelete: "cascade" }),
    rating: smallint("rating"), // nullable; 1..5 enforced by check
    usesIt: boolean("uses_it").notNull().default(false),
    reviewBody: text("review_body"),
    source: contributionSourceEnum("source").notNull().default("user"),
    status: contributionStatusEnum("status").notNull().default("visible"),
    /** Moderation: when and why an admin hid it (kept when unhidden, cleared only by a new hide). */
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    hiddenReason: text("hidden_reason"),
    hiddenBy: integer("hidden_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userDistroUniq: uniqueIndex("contrib_user_distro_uniq").on(t.userId, t.distroId),
    distroStatusIdx: index("contrib_distro_status_idx").on(t.distroId, t.status),
    ratingRange: check(
      "contrib_rating_range",
      sql`${t.rating} is null or (${t.rating} >= 1 and ${t.rating} <= 5)`,
    ),
  }),
);

/**
 * Newsletter list states. `legacy` = signed up before confirmation existed;
 * those rows get one confirm email and a reminder, then are dropped.
 */
export const emailSignupStatusEnum = pgEnum("email_signup_status", ["pending", "confirmed", "unsubscribed", "legacy"]);

export const emailSignups = pgTable("email_signups", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  source: text("source"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  status: emailSignupStatusEnum("status").notNull().default("pending"),
  /** SHA-256 of the single-use confirm token; cleared on confirm. */
  confirmTokenHash: text("confirm_token_hash"),
  confirmSentAt: timestamp("confirm_sent_at", { withTimezone: true }),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true }),
});

export const suggestionStatusEnum = pgEnum("suggestion_status", ["new", "done", "dismissed"]);

/** Visitor suggestions (add a distro, correct data, ideas), reviewed by admins. */
export const suggestions = pgTable("suggestions", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  subject: text("subject"),
  message: text("message").notNull(),
  email: text("email"),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  status: suggestionStatusEnum("status").notNull().default("new"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Anonymous "did this fit?" votes from the picker quiz. No account, IP or
 * cookie: only the top pick, the answers code (see the site's
 * picker-questions.ts), the vote and the day.
 */
export const pickerFeedback = pgTable(
  "picker_feedback",
  {
    id: serial("id").primaryKey(),
    topKey: text("top_key").notNull(),
    code: text("code").notNull(),
    fit: boolean("fit").notNull(),
    day: text("day").notNull(),
  },
  (t) => [index("picker_feedback_top_idx").on(t.topKey)],
);

/**
 * One finished quiz. Anonymous: no account, IP, cookie, browser details or
 * time of day. `quiz` is "pick" (advanced) or "start" (short beginner quiz);
 * `code` is that quiz's answers in its own share format; `top_key` is the
 * first result (a distro slug, or a check page key for the short quiz).
 * A random `token` lets the same page visit take its row back ("don't count
 * my answers"); it is never shown or exported.
 */
export const quizCompletions = pgTable(
  "quiz_completions",
  {
    id: serial("id").primaryKey(),
    quiz: text("quiz").notNull(),
    code: text("code").notNull(),
    topKey: text("top_key").notNull(),
    day: text("day").notNull(),
    token: text("token").notNull(),
  },
  (t) => [index("quiz_completions_day_idx").on(t.day), uniqueIndex("quiz_completions_token_uniq").on(t.token)],
);

/**
 * "LinuxStatistics helped me switch" reports. Anonymous and self-reported:
 * where the person came from, optionally the distro they use now, the page
 * the card was on and the day.
 */
export const switchReports = pgTable(
  "switch_reports",
  {
    id: serial("id").primaryKey(),
    cameFrom: text("came_from").notNull(),
    nowUsing: text("now_using"),
    page: text("page").notNull(),
    day: text("day").notNull(),
  },
  (t) => [index("switch_reports_day_idx").on(t.day)],
);

/**
 * Facts about LinuxStatistics itself (e.g. our own repository's stars and
 * contributors), one row per key, overwritten by the source that owns it.
 */
export const siteMetrics = pgTable("site_metrics", {
  key: text("key").primaryKey(),
  value: integer("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

/**
 * Data-gap reports from the worker's `gaps --save` run (weekly), newest kept
 * for the admin gaps page. The report is the worker's JSON as-is.
 */
export const gapReports = pgTable("gap_reports", {
  id: serial("id").primaryKey(),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull(),
  report: jsonb("report").notNull(),
});

/** Moderation log: every hide and unhide, never edited or deleted by the app. */
export const moderationLog = pgTable("moderation_log", {
  id: serial("id").primaryKey(),
  contributionId: integer("contribution_id")
    .notNull()
    .references(() => distroContributions.id, { onDelete: "cascade" }),
  action: text("action").notNull(),
  reason: text("reason"),
  adminId: integer("admin_id").references(() => users.id, { onDelete: "set null" }),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});
