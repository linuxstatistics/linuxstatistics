import { useEffect, useMemo, useState, type ReactNode } from "react";
import { RANK_SOURCE, RANK_VALUE_LABEL, type DistroStatus, type Family } from "@linux-statistics/shared";
import { FAMILY_LABELS } from "../lib/families";
import { formatRating } from "../lib/rating";
import { unpackList, type ListRow } from "../lib/distro-list";
import { useDistroList } from "../lib/use-distro-list";
import { DistroMark } from "./DistroMark";
import { RankDifference } from "./RankDifference";

/** Historical change in this ranking window, distinct from the 1-month comparison. */
function Trend({ value }: { value: number | null }) {
  if (value == null) return <span className="trend flat">No data</span>;
  if (value === 0) {
    return (
      <span className="trend flat">
        <span aria-hidden="true">– 0</span>
        <span className="visually-hidden">No change</span>
      </span>
    );
  }
  return <span className={`trend ${value > 0 ? "up" : "down"}`}>{`${value > 0 ? "▲" : "▼"} ${Math.abs(value)}`}</span>;
}

type SortKey =
  | "rank"
  | "name"
  | "family"
  | "hitsPerDay"
  | "stars"
  | "commitsLast30d"
  | "firstReleaseYear"
  | "rankTrend"
  | "rank1mDelta"
  | "rating";

export function distroHref(slug: string): string {
  return `/distro/${slug}/`;
}

function starsCell(d: ListRow): ReactNode {
  return d.stars === null ? "-" : d.stars.toLocaleString();
}

interface ColumnDef {
  key: SortKey;
  label: string;
  numeric?: boolean;
  /** hidden on narrow screens via CSS */
  mobileHide?: boolean;
  /** always shown; not user-toggleable */
  fixed?: boolean;
  /** hidden until the user turns it on in the Columns menu */
  hiddenByDefault?: boolean;
  /** header is a plain label, not a sort button */
  unsortable?: boolean;
  /** extra class on the cells */
  cellClass?: string;
  render: (d: ListRow, ctx: RenderCtx) => ReactNode;
}

interface RenderCtx {
  /** False in the server HTML: logos render as empty tiles until hydration to keep the page small. */
  mounted: boolean;
  /** Highest hits/day in the full list, for bar scaling. */
  maxHits: number;
}

/** Bar width for hits/day relative to the busiest distro (minimum 2% so it stays visible). */
export function hitsBarPct(v: number | null, max: number): number {
  if (v == null || v <= 0 || max <= 0) return 0;
  return Math.max(2, Math.round((v / max) * 100));
}

function HitsCell({ v, max }: { v: number | null; max: number }) {
  if (v == null) return <>-</>;
  return (
    <span className="hits-cell">
      <span className="hits-track" aria-hidden="true">
        <i style={{ width: `${hitsBarPct(v, max)}%` }} />
      </span>
      <span className="hits-num">{v.toLocaleString("en-US")}</span>
    </span>
  );
}

const COLUMNS: ColumnDef[] = [
  { key: "rank", label: "#", numeric: true, fixed: true, cellClass: "rank", render: (d) => d.rank ?? "-" },
  {
    key: "name",
    label: "Distro",
    fixed: true,
    render: (d, ctx) => (
      <>
        <a className="with-mark" href={distroHref(d.slug)}>
          <DistroMark slug={d.slug} name={d.name} deferred={!ctx.mounted} />
          {d.name}
        </a>
        <span className="name-sub" aria-hidden="true">{FAMILY_LABELS[d.family].toLowerCase()}</span>
      </>
    ),
  },
  {
    key: "family",
    label: "Family",
    mobileHide: true,
    cellClass: "fam-cell",
    render: (d) => (
      <span className={`fam f-${d.family}`}>
        {FAMILY_LABELS[d.family].toLowerCase()}
      </span>
    ),
  },
  { key: "hitsPerDay", label: RANK_VALUE_LABEL[RANK_SOURCE], numeric: true, render: (d, ctx) => <HitsCell v={d.hitsPerDay} max={ctx.maxHits} /> },
  { key: "rank1mDelta", label: "1 mo", numeric: true, render: (d) => <RankDifference value={d.rank1mDelta} /> },
  { key: "stars", label: "GitHub", numeric: true, mobileHide: true, render: starsCell },
  {
    key: "rating",
    label: "Rating",
    numeric: true,
    mobileHide: true,
    hiddenByDefault: true,
    render: (d) => formatRating(d.userRating),
  },
  { key: "commitsLast30d", label: "Commits/mo", numeric: true, mobileHide: true, hiddenByDefault: true, render: (d) => d.commitsLast30d?.toLocaleString() ?? "-" },
  { key: "firstReleaseYear", label: "Released", numeric: true, mobileHide: true, render: (d) => d.firstReleaseYear ?? "-" },
  { key: "rankTrend", label: "Trend", numeric: true, mobileHide: true, render: (d) => <Trend value={d.rankTrend} /> },
];

const TOGGLEABLE = COLUMNS.filter((c) => !c.fixed);

function thtdClass(c: ColumnDef): string {
  return [c.numeric ? "num" : "", c.mobileHide ? "col-hide-mobile" : "", `col-${c.key}`].filter(Boolean).join(" ");
}

/** Sort order for `key`; rows without a value stay last in either direction. */
function compare(a: ListRow, b: ListRow, key: SortKey, asc: boolean): number {
  const dir = asc ? 1 : -1;
  if (key === "rating") {
    // Sentinel keeps unrated distros (null average) last in descending order.
    return dir * ((a.userRating.average ?? -1) - (b.userRating.average ?? -1));
  }
  const av = a[key];
  const bv = b[key];
  const aMissing = av === null || av === undefined;
  const bMissing = bv === null || bv === undefined;
  if (aMissing || bMissing) return aMissing === bMissing ? 0 : aMissing ? 1 : -1;
  if (typeof av === "string" && typeof bv === "string") return dir * av.localeCompare(bv);
  return dir * ((av as number) - (bv as number));
}

export interface ListViewProps {
  /** Rows rendered into the HTML. With `src`, the first page only; the rest loads from `src`. */
  items?: ListRow[];
  /** The same rows as a packed list string (lib/distro-list): far smaller island props than `items`. */
  packed?: string;
  /** Packed distro list to load after hydration (see lib/distro-list). */
  src?: string;
  /** Slugs left out of the loaded list (shown elsewhere on the page, e.g. the podium). */
  exclude?: string[];
  /** Row count of the full list, for the totals until it has loaded. */
  total?: number;
  /** Highest hits/day across the whole chart (including rows shown elsewhere). */
  maxHits?: number;
  /** Rows shown before "Show more"; each click adds this many again. 0 = show all. */
  pageSize?: number;
  /** First batch size when it differs (e.g. 47 so the table ends at #50 under a top-3 podium). */
  firstPage?: number;
  /** Rows shown elsewhere on the page (the podium), counted in the totals. */
  offset?: number;
}

export function ListView({ items: given, packed, src, exclude, total, pageSize = 0, firstPage, offset = 0, maxHits }: ListViewProps) {
  const initial = useMemo(() => (packed ? unpackList(JSON.parse(packed)) : (given ?? [])), [packed, given]);
  const { items: listItems, loaded } = useDistroList(initial, src);
  const items = useMemo(
    () => (loaded && exclude?.length ? listItems.filter((d) => !exclude.includes(d.slug)) : listItems),
    [listItems, loaded, exclude],
  );
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ctx: RenderCtx = { mounted, maxHits: maxHits ?? Math.max(1, ...items.map((d) => d.hitsPerDay ?? 0)) };
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [asc, setAsc] = useState(true);
  const [family, setFamily] = useState<Family | "all">("all");
  const [status, setStatus] = useState<DistroStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [hidden, setHidden] = useState<ReadonlySet<SortKey>>(
    () => new Set(COLUMNS.filter((c) => c.hiddenByDefault).map((c) => c.key)),
  );
  const [colsOpen, setColsOpen] = useState(false);
  const [limit, setLimit] = useState(firstPage ?? pageSize);

  const visibleColumns = COLUMNS.filter((c) => !hidden.has(c.key));

  const families = useMemo(
    () => Array.from(new Set(items.map((i) => i.family))).sort(),
    [items],
  );
  const hasDiscontinued = useMemo(
    () => items.some((i) => i.status === "discontinued"),
    [items],
  );

  const rows = useMemo(() => {
    let r = items;
    if (family !== "all") r = r.filter((i) => i.family === family);
    if (status !== "all") r = r.filter((i) => i.status === status);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      r = r.filter((i) => i.name.toLowerCase().includes(q));
    }
    return [...r].sort((a, b) => compare(a, b, sortKey, asc));
  }, [items, family, status, search, sortKey, asc]);

  // Searching or filtering looks through everything; only the shown rows are capped.
  const shown = limit > 0 ? rows.slice(0, limit) : rows;
  // Until the full list arrives, the totals come from the build.
  const filtered = family !== "all" || status !== "all" || search.trim() !== "";
  const rowCount = !loaded && total != null && !filtered ? total : rows.length;
  const remaining = rowCount - shown.length;
  const nextBatch = Math.min(pageSize, remaining);

  function toggleSort(key: SortKey) {
    if (key === sortKey) setAsc((v) => !v);
    else {
      setSortKey(key);
      setAsc(key === "rank" || key === "name" || key === "family");
    }
  }

  function toggleColumn(key: SortKey) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="list-view">
      <div className="list-controls">
        <input
          className="search"
          type="search"
          placeholder="Search distros…"
          value={search}
          aria-label="Search distros"
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="family-filter"
          value={family}
          aria-label="Filter by family"
          onChange={(e) => setFamily(e.target.value as Family | "all")}
        >
          <option value="all">All families</option>
          {families.map((f) => (
            <option key={f} value={f}>
              {FAMILY_LABELS[f]}
            </option>
          ))}
        </select>
        {hasDiscontinued && (
          <select
            className="family-filter"
            value={status}
            aria-label="Filter by status"
            onChange={(e) => setStatus(e.target.value as DistroStatus | "all")}
          >
            <option value="all">Any status</option>
            <option value="active">Active</option>
            <option value="discontinued">Discontinued</option>
          </select>
        )}
        <div className="col-menu t-acc" data-open={colsOpen}>
          <button
            type="button"
            className="col-menu-btn t-acc-head"
            aria-expanded={colsOpen}
            aria-label="Choose columns"
            onClick={() => setColsOpen((o) => !o)}
          >
            Columns
            <span className="t-acc-chevron" aria-hidden>
              <svg viewBox="0 0 16 16">
                <path d="M4 6.5L8 10.5L12 6.5" />
              </svg>
            </span>
          </button>
          {colsOpen && (
            <div className="col-menu-backdrop" onClick={() => setColsOpen(false)} />
          )}
          <div className="t-acc-panel">
            <div className="t-acc-panel-inner col-menu-panel">
              {TOGGLEABLE.map((c) => (
                <label key={c.key} className="col-toggle">
                  <input
                    type="checkbox"
                    checked={!hidden.has(c.key)}
                    onChange={() => toggleColumn(c.key)}
                  />
                  {c.label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="table-scroll">
        <table className="leaderboard">
          <thead>
            <tr>
              {visibleColumns.map((c) => (
                <th
                  key={c.key}
                  className={thtdClass(c)}
                  aria-sort={c.unsortable ? undefined : sortKey === c.key ? (asc ? "ascending" : "descending") : "none"}
                >
                  {c.unsortable ? (
                    <span className="visually-hidden">{c.label}</span>
                  ) : (
                    <button type="button" onClick={() => toggleSort(c.key)}>
                      {c.label}
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((d) => (
              <tr key={d.slug}>
                {visibleColumns.map((c) => (
                  <td
                    key={c.key}
                    className={[
                      thtdClass(c),
                      c.cellClass ?? "",
                      c.key === "name" ? "distro-name-cell" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {c.render(d, ctx)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {remaining > 0 && (
        <div className="list-more">
          <button type="button" onClick={() => setLimit((l) => l + pageSize)}>
            Show next {nextBatch}
          </button>
          <button type="button" className="list-more-all" onClick={() => setLimit(0)}>
            Show all {rowCount + offset}
          </button>
          <span className="list-count">
            Showing {shown.length + offset} of {rowCount + offset}
          </span>
        </div>
      )}
    </div>
  );
}
