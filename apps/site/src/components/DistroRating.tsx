import type { Me } from "@linux-statistics/shared";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, devLogin, useDeleteContribution, useDistro, useMe, useProviders, useUpsertContribution } from "../api";
import { CLERK_ON, openClerkSignIn } from "../lib/clerk";
import { Island } from "./Island";
import { RatingWidget } from "./RatingWidget";
import { RatingSkeleton } from "./Skeleton";

function DistroRatingInner({ slug }: { slug: string }) {
  const { data: me, isPending: mePending } = useMe();
  const { data: providers, isPending: providersPending } = useProviders();
  const qc = useQueryClient();
  // Only signed-in users need their own contribution, so fetch the detail then.
  const { data: detail } = useDistro(me ? slug : null);
  const save = useUpsertContribution(slug);
  const remove = useDeleteContribution(slug);
  if (mePending || (!me && providersPending) || (me && !detail)) return <RatingSkeleton />;
  return (
    <RatingWidget
      // Remount once the user's own contribution arrives so the form starts from it.
      key={detail?.myContribution ? "mine" : "new"}
      me={(me ?? null) as Me | null}
      mine={detail?.myContribution ?? null}
      onSave={(c) => save.mutate(c)}
      onDelete={() => remove.mutate()}
      saved={save.isSuccess}
      saveError={save.error ? { status: save.error instanceof ApiError ? save.error.status : undefined } : null}
      onSignIn={
        CLERK_ON
          ? async () => {
              if ((await openClerkSignIn()) === "already") qc.invalidateQueries({ queryKey: ["me"] });
            }
          : undefined
      }
      providers={providers ?? []}
      onDevLogin={async () => {
        await devLogin();
        qc.invalidateQueries({ queryKey: ["me"] });
      }}
    />
  );
}

/** Island: the rating form on a distro page. */
export function DistroRating(props: { slug: string }) {
  return (
    <Island>
      <DistroRatingInner {...props} />
    </Island>
  );
}
