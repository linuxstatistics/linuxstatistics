import { sponsorMakingDistro, type Sponsor } from "../config/sponsor";

/**
 * Disclosure next to a distro's results when an active sponsor makes that distro
 * (constitution C-05, DEC-0037). Renders nothing otherwise. Sponsors never change
 * the results themselves; this only says who pays us.
 */
export function SponsorNote({ slug, sponsors }: { slug: string; /** Tests only; defaults to the configured list. */ sponsors?: Sponsor[] }) {
  const s = sponsorMakingDistro(slug, sponsors);
  if (!s) return null;
  return (
    <p className="sponsor-note">
      {s.name}, <a href="/sponsors/#independence">a sponsor</a>, makes this distro.
    </p>
  );
}
