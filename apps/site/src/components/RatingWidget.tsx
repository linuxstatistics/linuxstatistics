import { useState } from "react";
import type { Contribution, Me, ProviderSummary } from "@linux-statistics/shared";

export function RatingWidget({
  me,
  mine,
  onSave,
  onDelete,
  saved = false,
  providers = [],
  onDevLogin,
  onSignIn,
  saveError = null,
}: {
  me: Me | null;
  mine: Contribution | null;
  onSave: (c: Contribution) => void;
  onDelete: () => void;
  /** True once the user's save has succeeded. */
  saved?: boolean;
  /** Local sign-in options shown to signed-out visitors when Clerk is off. */
  providers?: ProviderSummary[];
  onDevLogin?: () => void;
  /** Opens the hosted sign-in; when given it replaces every other signed-out option. */
  onSignIn?: () => void;
  /** The last failed save, if any. */
  saveError?: { status?: number } | null;
}) {
  const [rating, setRating] = useState<number | null>(mine?.rating ?? null);
  const [usesIt, setUsesIt] = useState<boolean>(mine?.usesIt ?? false);
  const [reviewBody, setReviewBody] = useState<string>(mine?.reviewBody ?? "");
  // Track edits so the confirmation hides once the user changes something again.
  const [dirty, setDirty] = useState(false);

  if (!me) {
    const usable = providers.filter((p) => p.slug === "dev" && onDevLogin);
    return (
      <div className="rating-widget">
        <p className="signin-lead">
          Sign in to rate, review or mark that you use it.
          {onSignIn
            ? " Use your email, GitHub, Google or GitLab account. We never post anything on your behalf."
            : " We never post anything on your behalf."}
        </p>
        <div className="signin-prompt">
          {onSignIn ? (
            <button type="button" className="signin-cta" onClick={onSignIn}>Sign in to rate</button>
          ) : usable.length === 0 ? (
            <>
              <button type="button" className="signin-cta" disabled aria-describedby="signin-soon">Sign in to rate</button>
              <span id="signin-soon" className="signin-soon">Coming soon</span>
            </>
          ) : (
            usable.map((p) => (
              <button key={p.slug} type="button" className="signin-cta" onClick={onDevLogin}>
                Sign in with {p.displayName}
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  const canSave = rating != null || usesIt || reviewBody.trim().length > 0;
  const showConfirm = saved && !dirty;

  return (
    <div className="rating-widget">
      <div role="group" aria-label="Your rating" className="star-row">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={rating != null && n <= rating ? "star on" : "star"}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            aria-pressed={rating === n}
            onClick={() => {
              setRating(n);
              setDirty(true);
            }}
          >
            ★
          </button>
        ))}
      </div>
      <label className="uses-it">
        <input
          type="checkbox"
          checked={usesIt}
          onChange={(e) => {
            setUsesIt(e.target.checked);
            setDirty(true);
          }}
        />
        I use this
      </label>
      <textarea
        className="review-input"
        placeholder="Optional review"
        maxLength={1000}
        value={reviewBody}
        onChange={(e) => {
          setReviewBody(e.target.value);
          setDirty(true);
        }}
      />
      <div className="rating-actions">
        <button
          type="button"
          disabled={!canSave}
          onClick={() => {
            setDirty(false);
            onSave({ rating, usesIt, reviewBody: reviewBody.trim() || null });
          }}
        >
          Save
        </button>
        {mine && (
          <button type="button" className="ghost" onClick={onDelete}>
            Remove
          </button>
        )}
      </div>
      {saveError && !showConfirm && (
        <p className="rating-error" role="alert">
          {saveError.status === 401
            ? "Please sign in again."
            : saveError.status === 429
              ? "Too many saves in a short time. Please wait a minute and try again."
              : saveError.status === 403
                ? "Your account is too new to rate yet. Accounts can rate 30 days after they were created."
                : "Couldn't save. Please try again."}
        </p>
      )}
      {showConfirm && (
        <p className="rating-saved" role="status">
          Saved, thanks! Your rating usually shows in the community score within a day.
        </p>
      )}
    </div>
  );
}
