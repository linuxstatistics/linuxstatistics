import "@testing-library/jest-dom/vitest";
import { afterEach, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SponsorNote } from "../src/components/SponsorNote";
import { sponsorMakingDistro, type Sponsor } from "../src/config/sponsor";

afterEach(cleanup);

const maker: Sponsor = { name: "Acme Laptops", logoUrl: "/x.svg", href: "https://example.com", tagline: "Laptops", tier: "supporter", makesDistros: ["acmeos"] };

test("an active sponsor that makes the distro is named next to it", () => {
  render(<SponsorNote slug="acmeos" sponsors={[maker]} />);
  expect(screen.getByText(/makes this distro/)).toHaveTextContent("Acme Laptops, a sponsor, makes this distro.");
  expect(screen.getByRole("link", { name: "a sponsor" })).toHaveAttribute("href", "/sponsors/#independence");
});

test("no note for other distros, ended terms, or with no sponsors configured", () => {
  const { container } = render(<SponsorNote slug="fedora" sponsors={[maker]} />);
  expect(container).toBeEmptyDOMElement();
  expect(sponsorMakingDistro("acmeos", [{ ...maker, endsOn: "2026-01-31" }], new Date("2026-02-01T12:00:00Z"))).toBeNull();
  expect(sponsorMakingDistro("acmeos", [maker], new Date("2026-02-01T12:00:00Z"))).toBe(maker);
  // The shipped config has no sponsors, so nothing shows on the live site yet.
  expect(sponsorMakingDistro("ubuntu")).toBeNull();
});
