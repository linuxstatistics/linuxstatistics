import { PROFILES, type Use } from "./picker-profiles";
import { encodeAnswers, type Answers } from "./picker-questions";

export const BEGINNER_QUESTIONS = [
  { id: "origin", title: "What do you use now?", options: [["windows", "Windows"], ["mac", "Mac"], ["linux", "Linux"], ["chromeos", "ChromeOS"], ["unsure", "Not sure"]] },
  { id: "machine", title: "Which computer will run Linux?", hint: "Check the device you plan to install on. On Windows, open Settings → System → About and look at System type: x64 means Intel or AMD, and ARM64 means ARM. On a Mac, open Apple menu → About This Mac and look for Intel or an Apple M-series chip. On Linux, `uname -m` shows the architecture: `x86_64`, `aarch64`, or `i686`.", options: [["pc", "Intel or AMD PC (64-bit)"], ["pc32", "Older PC (32-bit only)"], ["win-arm", "Windows PC with an ARM chip"], ["apple", "An Apple Silicon Mac"], ["intel-mac", "An Intel Mac"], ["chromebook", "Chromebook"], ["arm", "Raspberry Pi or another ARM board"], ["unsure", "Not sure"]] },
  { id: "purpose", title: "What will you mainly use it for?", options: [["everyday", "Web, email and everyday tasks"], ["gaming", "Games"], ["older", "Bringing an older computer back to life"], ["programming", "Programming"], ["work", "Creative work or specialist apps"], ["other", "Something else / not sure"], ["ai", "AI and local LLMs"]] },
  { id: "ram", title: "How much memory does it have?", options: [["1", "Under 2 GB"], ["2", "2–4 GB"], ["4", "4–8 GB"], ["8", "8 GB or more"], ["unsure", "Not sure"]] },
  { id: "gpu", title: "Which graphics does it use?", hint: "Graphics hardware affects gaming images and AI acceleration. The exact model matters, not just the brand. On Windows, look under Display adapters in Device Manager.", options: [["nvidia", "Newer NVIDIA (RTX or GTX 16-series)"], ["nvidia-old", "Older NVIDIA (GTX 10-series or earlier)"], ["amd", "AMD Radeon"], ["intel", "Intel graphics"], ["unsure", "Not sure"]] },
] as const;
export type BeginnerKey = typeof BEGINNER_QUESTIONS[number]["id"];
export type BeginnerAnswers = Partial<Record<BeginnerKey, string>>;
const regularPc = (machine: string | undefined) => machine === "pc" || machine === "intel-mac";

export function beginnerFlow(a: BeginnerAnswers) {
  const blocked = Boolean(a.machine && !regularPc(a.machine));
  return BEGINNER_QUESTIONS.filter((q) => q.id === "ram" ? !blocked && a.purpose === "older" : q.id === "gpu" ? !blocked && (a.purpose === "gaming" || a.purpose === "ai") : true);
}
/** Text in backticks is shown as code. */
export function beginnerHint(q: typeof BEGINNER_QUESTIONS[number]): string | undefined {
  return "hint" in q ? q.hint : undefined;
}
/** Options as listed, with "not sure" answers last. Short-quiz links carry values, not positions, so this order can change freely. */
export function beginnerOptions(q: typeof BEGINNER_QUESTIONS[number]) {
  return [...q.options].sort((a, b) => Number(["other", "unsure"].includes(a[0])) - Number(["other", "unsure"].includes(b[0])));
}
export function parseBeginner(params: URLSearchParams): BeginnerAnswers {
  const version = params.get("v");
  if (version !== "1" && version !== "2") return {};
  const a: BeginnerAnswers = {};
  for (const q of BEGINNER_QUESTIONS) {
    const value = params.get(q.id);
    if (q.options.some(([v]) => v === value)) a[q.id] = value!;
  }
  // Old links inferred a Chromebook from the current OS and these ambiguous device choices.
  if (version === "1" && a.origin === "chromeos" && (regularPc(a.machine) || a.machine === "unsure")) {
    a.machine = "chromebook";
  }
  return pruneBeginner(a);
}
export function pruneBeginner(a: BeginnerAnswers): BeginnerAnswers {
  const out = { ...a };
  if (a.purpose !== "older") delete out.ram;
  if (a.purpose !== "gaming" && a.purpose !== "ai") delete out.gpu;
  if (a.machine && !regularPc(a.machine)) { delete out.gpu; delete out.ram; }
  return out;
}
export function beginnerQuery(a: BeginnerAnswers): string {
  const p = new URLSearchParams({ v: "2" });
  for (const [k, v] of Object.entries(pruneBeginner(a))) if (v) p.set(k, v);
  return p.toString();
}
export function pickerMode(params: URLSearchParams) { return params.has("a") || params.get("mode") === "advanced" ? "advanced" : "beginner"; }

const GPU_NAME = { nvidia: "NVIDIA", "nvidia-old": "older NVIDIA", amd: "AMD", intel: "Intel", unsure: "unknown graphics" } satisfies Record<NonNullable<Answers["gpu"]>, string>;

function isGpu(value: string | undefined): value is keyof typeof GPU_NAME {
  return value !== undefined && Object.hasOwn(GPU_NAME, value);
}

/** A detailed-quiz results link for answers the short quiz can't map to one distro; null when the machine is too vague to match. */
export function advancedResultsHref(a: BeginnerAnswers, forUse?: Use): string | null {
  const device = a.machine === "pc32" ? "pc32" : regularPc(a.machine) ? "pc" : undefined;
  if (!device) return null;
  const purposeUse: Record<string, Use> = { everyday: "everyday", gaming: "gaming", older: "old-hw", programming: "dev", work: "creative", ai: "ai" };
  const answers: Answers = {
    from: a.origin === "windows" || a.origin === "mac" || a.origin === "linux" || a.origin === "chromeos" ? a.origin : undefined,
    use: forUse ?? (a.purpose ? purposeUse[a.purpose] : undefined),
    // The short quiz is for newcomers; people already on Linux keep every experience level.
    level: a.origin === "linux" ? undefined : "new",
    device,
    ram: a.ram === "1" ? 1 : a.ram === "2" ? 2 : undefined,
    gpu: isGpu(a.gpu) ? a.gpu : undefined,
  };
  return `/pick/?a=${encodeAnswers(answers)}`;
}

export const BAZZITE_IMAGE_CHOOSER = "https://bazzite.gg/#image-picker";

export type BeginnerResult = { kind: "compatibility-check"; title: string; caveat: string; href: string; action?: string } | { kind: "recommendation"; slug: string; reasons: string[]; caveat: string; alternatives: { slug: string; reason: string }[]; /** Detailed-quiz results for creative work, offered next to the general pick. */ creative?: string | null };
/** Editorial starting points, independent of rank. Eligibility is not hardware certification. */
export function beginnerRecommendation(a: BeginnerAnswers, tracked: ReadonlySet<string>): BeginnerResult {
  const check = (title: string, caveat: string, href = "/switch/getting-started/#hardware", action?: string): BeginnerResult => ({ kind: "compatibility-check", title, caveat, href, action });
  if (!a.origin || !a.machine || !a.purpose) return check("Check your computer first", "Answer the three core questions before choosing a download.");
  if (a.machine === "apple") return check("Check your Mac with Asahi", "Apple Silicon needs a model-specific installation route. A regular Mint or Fedora PC image is not suitable. Check your exact model and required features.", "https://asahilinux.org/docs/platform/feature-support/overview/");
  if (a.machine === "chromebook") return check("Check your Chromebook first", "Most Chromebooks need a firmware change before a regular Linux image will install, and some models can't take one. To try Linux without replacing ChromeOS, turn on Linux in ChromeOS settings.");
  if (a.machine === "win-arm") return check("Check Linux support for your ARM PC", "A standard Intel or AMD PC image will not work. Look up Linux support for your exact model and check for a supported ARM image before downloading.");
  if (a.machine === "unsure") return check("Find out which computer you have", "The right download depends on the processor: most PCs are 64-bit, but Apple Silicon Macs, ARM boards and very old PCs each need a different image. The tip on the computer question shows where to look.");
  if (a.machine === "pc32") return check("Check your 32-bit PC first", "Most distros no longer make 32-bit images, so the usual starting points won't install. A few light systems still do; check that yours supports your exact processor and memory.");
  if (a.machine === "arm") return check("Use your board's own system", "Raspberry Pi and other ARM boards need an image made for that board, not a PC download. For a Raspberry Pi, start with Raspberry Pi OS; for other boards, check the maker's supported systems or Armbian.");
  if (a.purpose === "older" && (!a.ram || a.ram === "unsure" || Number(a.ram) < 2)) return check("Check memory and hardware requirements", a.ram === "1" ? "Under 2 GB is too little for most beginner desktops. A few very light systems still run; check their current requirements." : "We don't have enough information for a safe beginner recommendation. Check RAM and the current requirements before choosing a lightweight system.");
  const slug = a.purpose === "gaming" ? "bazzite" : a.purpose === "programming" || a.purpose === "ai" ? "ubuntu" : "mint";
  if (!tracked.has(slug)) return check("Explore the detailed picker", "This starting option is not in the current catalogue. We won't substitute an unrelated distro.", "/pick/?mode=advanced", "Open advanced quiz");
  if (slug === "bazzite" && (!a.gpu || a.gpu === "unsure")) {
    return check("Identify your graphics first", "Bazzite could be a starting point. Find your exact GPU model before you choose an image, and check that your must-play games work on Linux.", "/switch/getting-started/#hardware", "Find your graphics model");
  }
  if (slug === "bazzite" && a.gpu === "nvidia-old") {
    return check("Check your graphics first", "Bazzite could be a starting point. Find your exact NVIDIA model and verify that Bazzite offers an image for it before downloading. Also check whether your must-play games work on Linux.", BAZZITE_IMAGE_CHOOSER, "Check GPU and image");
  }
  const reasons = slug === "bazzite" ? ["Built around gaming, with Steam tooling ready to use.", "System updates can be rolled back."] : slug === "ubuntu" ? ["A documented starting point for development tools.", "Long-term support releases are available."] : ["A familiar desktop with graphical tools for everyday tasks.", a.purpose === "older" ? "Mint offers a lighter Xfce edition; check its current requirements." : "Mint recommends Cinnamon when you are unsure which edition to choose."];
  // Intel Mac driver advice lives in the hardware box (HardwareNotes), not here, so it isn't said twice.
  const gpuName = isGpu(a.gpu) ? GPU_NAME[a.gpu] : "your graphics hardware";
  const caveat = (a.purpose === "gaming" ? `Check Bazzite's image picker for ${gpuName} and confirm support for your exact GPU model. Anti-cheat can block games; check your essential titles before switching.` : a.purpose === "work" ? "Check your essential apps and file formats first. An alternative may not replace every feature your work requires." : "Back up first, and check that the apps you rely on run on Linux. This is a starting point, not a compatibility guarantee.");
  const alternatives = [{ slug: "zorin", reason: "Another guided desktop option with familiar layouts." }, { slug: "ubuntu", reason: "Consider it if its documentation and development tools fit your needs." }].filter((d) => d.slug !== slug && tracked.has(d.slug) && (a.purpose !== "older" || PROFILES.find((p) => p.key === d.slug)!.minRamGb <= Number(a.ram))).slice(0, 2);
  if (a.purpose === "ai") {
    reasons.splice(0, reasons.length, "Ubuntu provides a documented platform for AI and development tools.", "Long-term support releases are available; choose the release your AI tools support.");
    return { kind: "recommendation", slug, reasons, caveat: a.machine === "intel-mac" ? `${caveat} For AI acceleration, also check your exact GPU, available memory and framework support.` : `Check your exact GPU and available memory before choosing models. ${a.gpu === "nvidia" || a.gpu === "nvidia-old" ? "Verify the CUDA and driver requirements for your tools." : a.gpu === "amd" ? "ROCm supports selected AMD GPUs and OS releases, not every AMD card." : "Do not assume GPU acceleration is supported. Identify the GPU and check your framework; CPU-only inference may be an option."}`, alternatives: [] };
  }
  return { kind: "recommendation", slug, reasons, caveat, alternatives, creative: a.purpose === "work" ? advancedResultsHref(a, "creative") : undefined };
}

export const BEGINNER_SOURCES = [
  { name: "Mint editions and architecture", href: "https://linuxmint-installation-guide.readthedocs.io/en/latest/choose.html" },
  { name: "Bazzite installation and hardware guidance", href: "https://docs.bazzite.gg/General/Installation_Guide/" },
  { name: "Ubuntu for developers", href: "https://ubuntu.com/desktop/developers" },
  { name: "Asahi model support", href: "https://asahilinux.org/docs/platform/feature-support/overview/" },
];
/** Distros with a step-by-step section on /switch/getting-started/. */
export const GUIDE_SLUGS: ReadonlySet<string> = new Set(["mint", "ubuntu", "bazzite"]);
export const BEGINNER_REVIEWED = "2026-11-13";
