import { useEffect, useRef, useState } from "react";

import {
  coreApi,
  useAlbumsRatingDestroyMutation,
  useAlbumsRatingUpdateMutation,
} from "@/api/generated/coreApi";
import { describeProblem } from "@/api/problem";
import { getSessionEpoch } from "@/api/tokenStore";
import { useAppDispatch } from "@/app/store";
import { albumArgs } from "@/shared/paths";

type Choice = { value: number | null };

export function useAlbumRating(albumId: string, serverValue: number | null) {
  const dispatch = useAppDispatch();
  const [update] = useAlbumsRatingUpdateMutation();
  const [remove] = useAlbumsRatingDestroyMutation();
  const [pending, setPending] = useState<Choice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const queued = useRef<Choice | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queued.current = null;
    };
  }, []);

  const send = async (value: number | null): Promise<void> => {
    inFlight.current = true;
    const epoch = getSessionEpoch();
    const args = albumArgs(albumId);
    const result =
      value === null
        ? { ...(await remove(args)), stats: null }
        : await update({ ...args, ratingInputRequest: { value } }).then((outcome) => ({
            ...outcome,
            stats: outcome.data?.album_stats ?? null,
          }));
    inFlight.current = false;
    if (epoch !== getSessionEpoch() || !mounted.current) {
      queued.current = null;
      return;
    }
    if (result.error !== undefined) {
      queued.current = null;
      setPending(null);
      setError(`${describeProblem(result.error).title}. Your rating wasn't changed.`);
      return;
    }
    dispatch(
      coreApi.util.updateQueryData("albumsRetrieve", args, (draft) => {
        draft.viewer.rating = value;
        if (result.stats !== null) {
          draft.stats = result.stats;
        }
      }),
    );
    const next = queued.current;
    queued.current = null;
    if (next !== null && next.value !== value) {
      await send(next.value);
      return;
    }
    setPending(null);
  };

  const choose = (value: number | null) => {
    setError(null);
    setPending({ value });
    if (inFlight.current) {
      queued.current = { value };
      return;
    }
    void send(value);
  };

  return {
    value: pending === null ? serverValue : pending.value,
    saving: pending !== null,
    error,
    choose,
  };
}
