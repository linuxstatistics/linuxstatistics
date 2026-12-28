/**
 * Where PC and Linux stand for GTA VI, kept by hand. Every ledger entry rests on a page we opened;
 * re-read them, and add dated rows, when STATUS_REVIEWED gets old.
 *
 * Link policy: we link to Rockstar and to press reporting, never to a project's code, chat server,
 * mirror, tracker or anything that explains how to get or run a leaked build. Claims that only appear
 * in project notes are listed as unverified text, without a link. Project names stay out of this file.
 */
import { ANTI_CHEAT_LINKS } from "./hardware-notes";

/**
 * The only hosts an official or press entry may link to. Add an outlet here only after checking it is
 * reputable press; the tests fail for any other host, so a mislabeled entry cannot slip through.
 */
export const ALLOWED_SOURCE_HOSTS = ["rockstargames.com", "notebookcheck.net", "decrypt.co", "xda-developers.com", "videocardz.com", "tweaktown.com", "techradar.com", "heise.de", "bbc.com", "gamesradar.com"] as const;

export const STATUS_REVIEWED = "2026-12-28";

/** When the page first went up (YYYY-MM-DD). */
export const MIAMI_PUBLISHED = "2026-11-24";

/** After this many days without a review the page says it may be out of date. */
export const STATUS_STALE_DAYS = 14;

export type EvidenceKind = "official" | "press" | "community";
export type Confidence = "confirmed" | "reported" | "unverified";

export interface Evidence {
  id: string;
  /** YYYY-MM-DD: the source's own date. */
  date: string;
  track: "official" | "community";
  /** What was reported, in our own words. */
  text: string;
  kind: EvidenceKind;
  /** "confirmed" is only for an official source. */
  confidence: Confidence;
  /** Matters to someone running Linux. */
  linux: boolean;
  /** Community claims carry no link. Official and press entries must. */
  source: { name: string; href?: string };
  /** Short label for the status board's "Sources" line. */
  short: string;
}

/** Newest first. */
export const EVIDENCE: readonly Evidence[] = [
  {
    id: "press-2026-12-26-unreleased-build-demo",
    date: "2026-12-26",
    track: "community",
    text: "Notebookcheck reviewed a 50-second clip of an unreleased unofficial PC build. It averaged about 58 frames per second on an RTX 5090 at 4K output with upscaling and no frame generation. The clip showed sparse traffic and pedestrians and a stutter lasting over half a second. The test does not establish stable play or Linux compatibility.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Notebookcheck",
      href: "https://www.notebookcheck.net/Unreleased-GTA-VI-build-nears-60-FPS-at-4K-DLSS-Quality-on-an-RTX-5090-but-suffers-from-9-FPS-lows.1488769.0.html",
    },
    short: "Notebookcheck (Dec 26 demo)",
  },
  {
    id: "press-2026-12-26-windows-effort-ended",
    date: "2026-12-26",
    track: "community",
    text: "Notebookcheck reports that the developer of a prominent unofficial Windows effort ended the project on Dec 24, two days after a Take-Two takedown removed its code from a hosting platform. The developer did not give a reason for ending the project.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Notebookcheck",
      href: "https://www.notebookcheck.net/Unreleased-GTA-VI-build-nears-60-FPS-at-4K-DLSS-Quality-on-an-RTX-5090-but-suffers-from-9-FPS-lows.1488769.0.html",
    },
    short: "Notebookcheck (Dec 26 shutdown)",
  },
  {
    id: "press-2026-12-22-steam-deck-local-run",
    date: "2026-12-22",
    track: "community",
    text: "Notebookcheck reports that a tester ran an unofficial build locally on a Steam Deck. With reduced graphics settings and frame generation, the displayed rate reached 45 frames per second, but the underlying render rate sometimes fell to 15–20. The footage showed visual and audio glitches, and the report noted input lag. This one test does not establish stable play.",
    kind: "press",
    confidence: "reported",
    linux: true,
    source: {
      name: "Notebookcheck",
      href: "https://www.notebookcheck.net/GTA-6-runs-at-up-to-45-FPS-on-Steam-Deck-with-compromises-but-natively.1485908.0.html",
    },
    short: "Notebookcheck (Dec 22)",
  },
  {
    id: "press-2026-12-19-cease-and-desist-letters",
    date: "2026-12-19",
    track: "community",
    text: "Notebookcheck reports that Take-Two sent cease-and-desist letters to developers working on an unofficial PC build. Two developers reportedly left the project after being contacted.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Notebookcheck",
      href: "https://www.notebookcheck.net/GTA-6-PC-port-devs-receive-cease-and-desist-as-Take-Two-escalates-legal-demands.1483345.0.html",
    },
    short: "Notebookcheck (Dec 19)",
  },
  {
    id: "press-2026-12-14-fake-pc-downloads",
    date: "2026-12-14",
    track: "community",
    text: "Security researchers found malware posing as GTA VI PC installers and unofficial ports. The fake downloads can steal passwords, account sessions, and cryptocurrency wallet data.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Decrypt",
      href: "https://decrypt.co/385044/fake-gta-6-pc-ports-are-spreading-crypto-stealing-malware",
    },
    short: "Decrypt (Dec 14)",
  },
  {
    id: "press-2026-12-12-story-completion-claim",
    date: "2026-12-12",
    track: "community",
    text: "A player says they finished the single-player story on PC by switching between several unofficial builds. The outlet relays the player's account; it does not verify a complete playthrough on any single build or on Linux.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "VideoCardz",
      href: "https://videocardz.com/newz/first-pc-gamers-report-finishing-gta-vi-before-official-gta-vi-on-pc",
    },
    short: "VideoCardz (Dec 12)",
  },
  {
    id: "press-2026-12-07-handheld-steamos-run",
    date: "2026-12-07",
    track: "community",
    text: "Notebookcheck reports that a tester ran an unofficial build on a SteamOS handheld at about 17 frames per second in busy scenes and 22 in quieter areas. Frame generation raised the displayed rate to about 40. The tester did not disclose the resolution or graphics settings, and the run does not establish stable play.",
    kind: "press",
    confidence: "reported",
    linux: true,
    source: {
      name: "Notebookcheck",
      href: "https://www.notebookcheck.net/Unofficial-GTA-6-PC-port-runs-on-Lenovo-s-Legion-Go-S-handheld.1470144.0.html",
    },
    short: "Notebookcheck (Dec 7)",
  },
  {
    id: "press-2026-12-04-third-takedown-round",
    date: "2026-12-04",
    track: "community",
    text: "Press reports a third round of copyright takedown notices from Take-Two, this time aimed at an open-source compatibility layer for running Xbox games on Windows and more than 1,200 copies of it. One outlet puts the running total at about 14,000 removed code projects across the notices. The hosting platform reportedly again found too little to support Take-Two's claim about circumventing protections, but cited other copyright grounds. Take-Two argues that no legitimate copy of the game's console files exists to run, so such tools enable piracy. The layer's developers reportedly say it contains no proprietary Microsoft code. Rockstar still has not announced a PC version.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "XDA Developers",
      href: "https://www.xda-developers.com/rockstar-gta-6-pc-port-whack-a-mole-continues-as-1200-xbox-compatibility-layer-projects-get-pulled/",
    },
    short: "XDA Developers (Dec 4)",
  },
  {
    id: "press-2026-12-02-commercial-release-wording",
    date: "2026-12-02",
    track: "official",
    text: "Press reports that Take-Two's latest batch of copyright notices against unofficial PC efforts says outside parties are working to turn leaked console builds into an unauthorized PC version ahead of Take-Two's own commercial release. The outlet reads this as the first time a PC release has been acknowledged in official paperwork. It is wording in a legal filing, though: no date or store is given, and Rockstar has not announced a PC version. The outlet says it has asked Rockstar for comment.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "GamesRadar+",
      href: "https://www.gamesradar.com/games/grand-theft-auto/gta-6-pc-commercial-release-mentioned-by-take-two-as-it-justifies-taking-down-over-7-000-unofficial-projects-trying-to-beat-rockstar-to-the-punch/",
    },
    short: "GamesRadar+ (Dec 2)",
  },
  {
    id: "press-2026-12-02-second-takedown-wave",
    date: "2026-12-02",
    track: "community",
    text: "Press reports a second, larger round of copyright takedown notices from Take-Two, about 7,800 code projects across 11 notices, more than double the first round. It says one of the first efforts to boot the leaked console build, along with its network of about 2,700 copies, was disabled, as were several smaller efforts. The hosting platform reportedly found too little to support Take-Two's claim about circumventing protections, but disabled the projects on other copyright grounds. Some efforts are still online, and the report expects the dispute to continue until an official PC version exists.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "TweakTown",
      href: "https://www.tweaktown.com/news/115044/take-two-is-playing-whack-a-mole-with-gta-6-pc-ports-and-it-just-swung-its-biggest-hammer-yet/index.html",
    },
    short: "TweakTown (Dec 2)",
  },
  {
    id: "press-2026-11-30-endgame-talk",
    date: "2026-11-30",
    track: "community",
    text: "Press reports that several unofficial PC efforts are now at least partly playable, according to a community tracker, and that a new build released over the weekend is being called the best yet, though it only runs on AMD graphics cards for now. A moderator of one fan community says they are \"entering the endgame\". The outlet warns that quoted frame rates often cover only certain sections and come from high-end PCs. None of this is verified. It adds that the new build is not complete yet, that developers are moving to privacy-focused chat services after Take-Two's takedowns, and that a fully playable game has not appeared.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Decrypt",
      href: "https://decrypt.co/384250/were-entering-endgame-gta-6-pc-ports-are-nearly-playable",
    },
    short: "Decrypt (Nov 30)",
  },
  {
    id: "press-2026-11-28-takedowns-and-leak-doubts",
    date: "2026-11-28",
    track: "community",
    text: "The BBC reports that groups are working on an unofficial PC version and that Take-Two has sent takedown notices to public projects. It says neither Rockstar nor Take-Two has confirmed the leaked files are real, and that claims of progress come from social media posts and fan-run trackers. It adds that Take-Two's chief executive reportedly told investors the company is focused on strengthening its technical defenses and its legal action, and that no official PC version has been announced.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "BBC News",
      href: "https://www.bbc.com/news/articles/c64gn8pe5eeqo",
    },
    short: "BBC (Nov 28)",
  },
  {
    id: "community-2026-11-28-linux-experimental",
    date: "2026-11-28",
    track: "community",
    text: "An unofficial project for recent AMD graphics cards now offers an experimental way to run the game on Linux through Proton, and a hardware news site repeated the claim. The same report says the build is still far from playable, with freezes in long sessions and ray tracing switched off. This is the project's own claim, with no independent Linux test, and the project may no longer be available after the takedowns.",
    kind: "community",
    confidence: "unverified",
    linux: true,
    source: { name: "Community notes" },
    short: "Community notes (Nov 28)",
  },
  {
    id: "press-2026-11-27-scenes-above-30fps",
    date: "2026-11-27",
    track: "community",
    text: "Press reports that clips of several unofficial PC efforts now show individual scenes running above 30 frames per second on Windows, and that a community tracker rates the leading one as playable, though not yet at console frame rates. The outlet stresses that single fast scenes don't mean the whole game works, that stability and frame pacing are still problems, that ray tracing isn't working properly, and that the clips are hard to verify. It adds that videos of multiplayer mods are circulating and that an unofficial build could arrive before any official PC version.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "heise online",
      href: "https://www.heise.de/en/news/GTA-6-Unofficial-PC-port-makes-major-progress-11540120.html",
    },
    short: "heise (Nov 27)",
  },
  {
    id: "press-2026-11-26-tracker-near-console-rate",
    date: "2026-11-26",
    track: "community",
    text: "Press reports that a community tracker now rates the leading unofficial PC effort as near-complete, with about 25 frames per second in play and 30 in cutscenes, visuals close to the console's and infrequent crashes, and that its developer says roughly 80 percent of the story is playable. The figures are the tracker's and the developer's own, not independent tests. The outlet adds, from viewer comments it calls speculation, that performance may be limited by the processor and could improve, and that a release this weekend can't be ruled out.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Notebookcheck",
      href: "https://www.notebookcheck.net/GTA-6-recomp-hits-90-progress-and-here-s-what-that-means.1460623.0.html",
    },
    short: "Notebookcheck (Nov 26)",
  },
  {
    id: "press-2026-11-26-stable-30-claim",
    date: "2026-11-26",
    track: "community",
    text: "Press reports that one unofficial PC effort is shown running an early boat mission at roughly 25 to 30 frames per second at 4K, which would match the consoles' 30 fps, and that the project briefly went public and was pulled within about an hour, according to a social media post. The outlet relies on social media clips, some already removed, and warns that open water is a light test, that busy areas like the city may be harder, and that a playable build is not the same as a stable, glitch-free full port.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "TechRadar",
      href: "https://www.techradar.com/gaming/pc-gamers-could-see-an-unofficial-gta-6-port-sooner-rather-than-later-stable-30fps-gameplay-at-4k-has-reportedly-been-achieved",
    },
    short: "TechRadar (Nov 26)",
  },
  {
    id: "press-2026-11-25-chapter-one-playable",
    date: "2026-11-25",
    track: "community",
    text: "Press reports that some unofficial PC projects now seem to have the opening chapter playable, including driving around the first area, but only at a few frames per second. The outlet says a stable, acceptable port is a different matter and that any playable version soon would likely be rough, with bugs and crashes. It also relays reports that Take-Two is sending takedown notices to some of these projects and to some social posts showing footage, without official confirmation.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "TechRadar",
      href: "https://www.techradar.com/gaming/the-very-unofficial-gta-6-pc-ports-are-speeding-ahead-with-chapter-1-seemingly-now-playable-but-rockstar-is-rumored-to-be-playing-whack-a-mole-with-these-projects",
    },
    short: "TechRadar",
  },
  {
    id: "press-2026-11-25-new-leader-open-world",
    date: "2026-11-25",
    track: "community",
    text: "Press reports that a new open-source project appears to have taken the lead among unofficial PC efforts. It reportedly boots the leaked console build and draws most of the in-game graphics, including the open world, vehicles and pedestrians, at single-digit frame rates, and has been tested only on a Windows PC with an AMD graphics card. The outlet says it is nowhere near playable and that using this and similar projects means supplying the leaked files, since console owners can't currently extract their own copy.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "XDA",
      href: "https://www.xda-developers.com/new-frontrunner-race-to-unofficially-bring-gta6-to-pc-already-hitting-5-7fps/",
    },
    short: "XDA (Nov 25)",
  },
  {
    id: "press-2026-11-25-takedown-notice",
    date: "2026-11-25",
    track: "community",
    text: "Press reports that Take-Two filed a copyright takedown notice against the largest unofficial PC effort, and that the code-hosting site applied it to the project's whole network of about 3,000 copies. Take-Two argues the project is a derivative work that breaks Rockstar's ban on reverse engineering, and calls its \"bring your own files\" line misleading because the only files available are the leaked ones. Other projects were still online at the time.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "TweakTown",
      href: "https://www.tweaktown.com/news/114877/gta-6-pc-port-takedown-confirmed-take-two-cites-rockstars-ban-on-reverse-engineering/index.html",
    },
    short: "TweakTown",
  },
  {
    id: "press-2026-11-24-in-game-rendering",
    date: "2026-11-24",
    track: "community",
    text: "Press reports that an unofficial PC project, built on a translation layer for Xbox games, shows the leaked console build booting, loading its menus and drawing its first 3D scenes, based on footage shared from livestreams. The outlet says no verified public build shows the game fully playable, and that Xbox owners have no known way to extract their own copy of the game, so anyone trying it would depend on leaked files.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "VideoCardz",
      href: "https://videocardz.com/newz/gta-6-pc-project-reportedly-reaches-in-game-rendering",
    },
    short: "VideoCardz",
  },
  {
    id: "press-2026-11-24-low-fps-build",
    date: "2026-11-24",
    track: "community",
    text: "Press reports that an unofficial effort has booted the leaked console build on PC and renders basic in-game visuals at a very poor frame rate, and that a private group may be slightly further along. The outlet has not verified the clips. The effort reportedly translates the console's shaders for Direct3D 12 rather than Vulkan.",
    kind: "press",
    confidence: "reported",
    linux: true,
    source: {
      name: "XDA",
      href: "https://www.xda-developers.com/unofficial-gta-6-pc-port-making-progress-developers-have-first-in-game-visuals/",
    },
    short: "XDA",
  },
  {
    id: "press-2026-11-24-effort-offline",
    date: "2026-11-24",
    track: "community",
    text: "Press reports that the largest unofficial PC effort and one of its chat servers went offline a day after the missing executable leaked, and that other servers in that scene are locking down. Reports differed at first on why. Rockstar did not respond to the outlet.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Decrypt",
      href: "https://decrypt.co/383860/gta-6-pc-ports-nuked-just-days-before-devs-expected-it-to-be-playable",
    },
    short: "Decrypt",
  },
  {
    id: "press-2026-11-24-takedowns",
    date: "2026-11-24",
    track: "community",
    text: "Press reports that modders booted the leaked Xbox build of the game on PC within hours of a missing executable surfacing, and that Rockstar is reportedly acting against related online communities. One open-source project's code page became unreachable. Rockstar has not commented.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Notebookcheck",
      href: "https://www.notebookcheck.net/As-GTA-6-PC-port-gets-closer-to-becoming-playable-Rockstar-is-reportedly-taking-action-against-modders-and-Discord-communities.1458181.0.html",
    },
    short: "Notebookcheck",
  },
  {
    id: "community-2026-11-24-linux",
    date: "2026-11-24",
    track: "community",
    text: "At least one unofficial project says it runs on Linux through Proton, and now says it reaches the game's story intro on a stock Proton build, though not playable and with a recorded run that crashed after about ten minutes. Others describe Wine-style translation layers. These are the projects' own claims, with no independent test and no playable run, and some of them may no longer be available after the takedowns.",
    kind: "community",
    confidence: "unverified",
    linux: true,
    source: { name: "Community notes" },
    short: "Community notes",
  },
  {
    id: "press-2026-11-23-booting",
    date: "2026-11-23",
    track: "community",
    text: "Press reports that within hours of the missing executable appearing online, modders got the leaked Xbox build to start on a PC and get through its initial setup. It is still not playable, and the report relies on a modder's post.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Notebookcheck",
      href: "https://www.notebookcheck.net/GTA-6-PC-port-progressing-at-breakneck-speed.1458028.0.html",
    },
    short: "Notebookcheck (Nov 23)",
  },
  {
    id: "press-2026-11-23-performance-estimate",
    date: "2026-11-23",
    track: "community",
    text: "Press reports that a hardware reviewer's console testing suggests matching the PS5's quality at 1440p and 60 fps would take at least a Ryzen 7 9700X-class processor with an RTX 5070-class graphics card, and that older mainstream PCs may land near 30 fps. These are estimates from console tests, not measurements on a PC, and there is no PC version to test.",
    kind: "press",
    confidence: "reported",
    linux: false,
    source: {
      name: "Notebookcheck",
      href: "https://www.notebookcheck.net/GTA-6-at-60-fps-on-PC-may-cost-less-than-expected-Geekerwan-estimates.1457142.0.html",
    },
    short: "Notebookcheck (estimates)",
  },
  {
    id: "rockstar-2026-11-19",
    date: "2026-11-19",
    track: "official",
    text: "GTA VI is out. Rockstar's game page lists PlayStation 5 and Xbox Series X|S, and no PC version.",
    kind: "official",
    confidence: "confirmed",
    linux: false,
    source: { name: "Rockstar Games", href: "https://www.rockstargames.com/VI" },
    short: "Rockstar Games",
  },
];

export interface StatusRow {
  id: "official" | "community" | "ready";
  label: string;
  /** Short badge text. */
  state: string;
  tone: "none" | "unverified" | "go";
  summary: string;
  /** Evidence ids behind this row. */
  evidence: string[];
}

export const STATUS_ROWS: readonly StatusRow[] = [
  {
    id: "official",
    label: "Official PC version",
    state: "None announced",
    tone: "none",
    summary: "Rockstar lists GTA VI for PS5 and Xbox Series X|S only. With no PC release there is no Steam version, so there is no Proton path to test yet. Press notes that Take-Two's takedown notices mention its own future commercial release, but with no PC date or announcement.",
    evidence: ["press-2026-12-02-commercial-release-wording", "rockstar-2026-11-19"],
  },
  {
    id: "community",
    label: "Unofficial community projects",
    state: "Experimental, unverified",
    tone: "unverified",
    summary: "Unofficial builds have reportedly run parts of the early game on PC near console frame rates. One player reported finishing the story by switching builds; no single stable, complete build is confirmed. Press has reported two unofficial Linux handheld tests. The newer Steam Deck test ran locally at reduced settings and showed glitches and input lag; stable Linux play remains unproven. Earlier Linux claims remain unverified. Take-Two has had thousands of code projects removed, and security researchers have found malware disguised as PC installers.",
    evidence: ["press-2026-12-22-steam-deck-local-run", "press-2026-12-07-handheld-steamos-run", "press-2026-12-14-fake-pc-downloads", "press-2026-12-12-story-completion-claim", "press-2026-12-04-third-takedown-round", "press-2026-12-02-second-takedown-wave", "press-2026-11-30-endgame-talk", "press-2026-11-28-takedowns-and-leak-doubts", "press-2026-11-27-scenes-above-30fps", "press-2026-11-26-tracker-near-console-rate", "press-2026-11-26-stable-30-claim", "press-2026-11-25-chapter-one-playable", "press-2026-11-25-new-leader-open-world", "press-2026-11-25-takedown-notice", "press-2026-11-24-in-game-rendering", "press-2026-11-24-low-fps-build", "press-2026-11-23-booting", "press-2026-11-24-effort-offline", "press-2026-11-24-takedowns", "community-2026-11-28-linux-experimental", "community-2026-11-24-linux"],
  },
  {
    id: "ready",
    label: "What you can do now",
    state: "Prepare for an official release",
    tone: "go",
    summary: "If Rockstar ships a PC version, your setup will matter. Check your PC first, then use the Linux checklist: a Vulkan driver, enough memory, and a distro that suits gaming.",
    evidence: [],
  },
];

const DAY = 86_400_000;

/** Whole days between STATUS_REVIEWED and `today` (YYYY-MM-DD). */
export function statusAgeDays(today: string, reviewed: string = STATUS_REVIEWED): number {
  return Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${reviewed}T00:00:00Z`)) / DAY);
}

export const statusIsStale = (today: string, reviewed: string = STATUS_REVIEWED): boolean => statusAgeDays(today, reviewed) > STATUS_STALE_DAYS;

/** Hosts we never link to from this page: code, chat, mirrors and social posts about the projects (Proton's own DXVK and VKD3D-Proton pages are the only github.com links, and they live in miami-targets.ts). */
export const NEVER_LINK_HOSTS = ["github.com", "gitlab.com", "codeberg.org", "discord.gg", "discord.com", "t.me", "reddit.com", "x.com", "twitter.com", "4chan.org", "mega.nz", "mediafire.com"] as const;

/** How many of the newest reports stay visible; the rest sit behind a "show older" toggle so the page stays short as the ledger grows. */
export const FEED_VISIBLE = 3;

/** Splits a newest-first list into the reports shown at once and the older ones behind the toggle. */
export function splitFeed<T>(items: readonly T[], visible: number = FEED_VISIBLE): { recent: T[]; older: T[] } {
  return { recent: items.slice(0, visible), older: items.slice(visible) };
}

export interface GamingLink {
  name: string;
  href: string;
  note: string;
  external?: true;
}

/** Where to go next for Linux players: internal pages, and the two outside lookups the page already allows. */
export const GAMING_LINKS: readonly GamingLink[] = [
  { name: "Best Linux for gaming", href: "/best/gaming/", note: "Distros that suit gaming" },
  { name: "Take the distro quiz", href: "/pick/", note: "Find one that fits you" },
  { name: ANTI_CHEAT_LINKS.tracker.name, href: ANTI_CHEAT_LINKS.tracker.href, note: "Anti-cheat status by game", external: true },
  { name: ANTI_CHEAT_LINKS.proton.name, href: ANTI_CHEAT_LINKS.proton.href, note: "Player reports by game", external: true },
];

/** The note shown under a verdict. It never changes the verdict: it only tells people what outlets are saying. */
export const REVIEWER_NOTE = {
  evidenceId: "press-2026-11-23-performance-estimate",
  text: "Press reports that one hardware reviewer's console testing suggests matching the PS5's quality at 1440p and 60 fps will take at least a Ryzen 7 9700X-class processor and an RTX 5070-class graphics card, and that older mainstream PCs may land near 30 fps. These are estimates from console tests, not measurements on a PC.",
} as const;
