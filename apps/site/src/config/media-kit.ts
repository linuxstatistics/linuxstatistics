/**
 * Public media-kit facts for /sponsors/. Fill the numbers from analytics once
 * the site is live; null hides a row. Round generously (nearest 100 or 1k).
 * Headline and Guide rates are quoted by email; only Supporter has a public price and
 * Stripe link (`checkout`).
 */
export type TierId = "headline" | "guide" | "supporter";

export interface SponsorTierInfo {
  id: TierId;
  name: string;
  /** How many sponsors can hold this tier at once. */
  slots: number;
  /** One sentence: who sees it. */
  summary: string;
  /** What the sponsor gets, one item per line. */
  includes: string[];
  /** Visitors per month at which the tier goes on sale; null = on sale now. */
  opensAtMonthlyVisitors: number | null;
  /**
   * Self-serve checkout: a Stripe Payment Link and the price it charges, shown
   * on /sponsors/ with a button. Omit to keep the tier "Email for rates". Only Supporter
   * is sold this way; Headline links are sent by email after a quote.
   */
  checkout?: { href: string; price: string };
}

/**
 * Stripe Climate commitment: the share of each sponsorship payment made through Stripe that we
 * contribute to carbon removal, and our public Stripe Climate page. An empty href hides every mention.
 */
export const climate = { percent: 1, href: "https://climate.stripe.com/2MyXOJ" };

export const mediaKit = {
  /** Month the figures below describe, e.g. "October 2026"; null = no figures yet. */
  period: null as string | null,
  monthlyVisitors: null as number | null,
  monthlyPageViews: null as number | null,
  /** Email subscribers, rounded. */
  subscribers: null as number | null,
  /** Top visitor countries, most first, e.g. ["United States", "Germany", "India"]. */
  topCountries: [] as string[],
  offer: {
    minimumMonths: 3,
    tiers: [
      {
        id: "headline",
        name: "Headline",
        slots: 1,
        summary: "The main placement, on the pages people use to choose a distro.",
        includes: [
          "Your card on the home page, every distro page, every comparison, the Rising, Desktop share, quiz and Switch pages, with your logo, one line and a link",
          "The sponsor spot in the footer of every page",
          "A line in the monthly State of Linux Distros email",
          "A post on our social accounts during your term",
        ],
        opensAtMonthlyVisitors: null,
      },
      {
        id: "guide",
        name: "Guide",
        slots: 1,
        summary: "Reach people at the moment they're picking and installing Linux.",
        includes: [
          "A second sidebar card, under the Headline card, on the quiz, Switch and Getting started pages",
          "Seen by people switching from Windows or a Mac, right before they download",
        ],
        opensAtMonthlyVisitors: 10_000,
      },
      {
        id: "supporter",
        name: "Supporter",
        slots: 6,
        summary: "Back an independent Linux site and get credited for it.",
        includes: ["Your logo and link in the \"Supported by\" row on every page and on this page"],
        opensAtMonthlyVisitors: null,
        checkout: { href: "https://buy.stripe.com/fZufZhfXV7jI2rg1UF67S00", price: "$150 every 3 months" },
      },
    ] satisfies SponsorTierInfo[],
  },
};
