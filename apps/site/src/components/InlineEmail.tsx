import { EmailCapture } from "./EmailCapture";
import { Island } from "./Island";

/** Copy under a finished quiz. */
export const QUIZ_EMAIL = {
  title: "Get the monthly Linux report",
  text: "Who climbed, who fell and what changed in desktop share. One email a month, no spam.",
};

/**
 * Email signup inside a page's content (the footer has its own). Same list and
 * double opt-in as the footer; `source` records which placement it came from.
 */
export function InlineEmail({
  source,
  title,
  text,
  heading = "h2",
}: {
  source: string;
  title: string;
  text: string;
  heading?: "h2" | "h3";
}) {
  const H = heading;
  const id = `inline-email-${source}`;
  return (
    <Island>
      <section className="inline-email" aria-labelledby={`${id}-h`}>
        <H id={`${id}-h`}>{title}</H>
        <p>{text}</p>
        <EmailCapture source={source} inputId={id} label="Email for the monthly LinuxStatistics report" />
      </section>
    </Island>
  );
}
