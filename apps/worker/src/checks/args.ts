export const CHECK_KINDS = ["sources", "reviews", "links"] as const;
export type CheckKind = (typeof CHECK_KINDS)[number];

export interface CheckArgs {
  kinds: CheckKind[];
  api: boolean;
  maxDays: number;
}

/** Pure: the CLI's arguments, or the reason they can't be used. `--kind` repeats or takes a comma list. */
export function parseCheckArgs(args: string[]): CheckArgs | { error: string } {
  const kinds = new Set<CheckKind>();
  let api = false;
  let maxDays = 90;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === "--api") api = true;
    else if (a === "--kind") {
      const v = args[++i];
      if (!v) return { error: "--kind needs a value" };
      for (const k of v.split(",")) {
        if (!(CHECK_KINDS as readonly string[]).includes(k)) return { error: `unknown kind "${k}"` };
        kinds.add(k as CheckKind);
      }
    } else if (a === "--max-days") {
      maxDays = Number(args[++i]);
      if (!Number.isInteger(maxDays) || maxDays < 1) return { error: "--max-days needs a whole number of days" };
    } else return { error: `unknown argument "${a}"` };
  }
  if (kinds.size === 0) return { error: "choose at least one --kind" };
  return { kinds: [...kinds], api, maxDays };
}
