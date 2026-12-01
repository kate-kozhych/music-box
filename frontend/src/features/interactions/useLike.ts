import { useEffect, useRef, useState } from "react";

import {
  useCommentLikeCreateMutation,
  useCommentLikeDestroyMutation,
  usePostLikeCreateMutation,
  usePostLikeDestroyMutation,
  useReviewLikeCreateMutation,
  useReviewLikeDestroyMutation,
} from "@/api/generated/coreApi";
import { problemKind } from "@/api/problem";
import { getSessionEpoch } from "@/api/tokenStore";

export type LikeTarget = "post" | "review" | "comment";

function useLikeMutations(target: LikeTarget) {
  const post = [usePostLikeCreateMutation()[0], usePostLikeDestroyMutation()[0]] as const;
  const review = [useReviewLikeCreateMutation()[0], useReviewLikeDestroyMutation()[0]] as const;
  const comment = [useCommentLikeCreateMutation()[0], useCommentLikeDestroyMutation()[0]] as const;
  return target === "post" ? post : target === "review" ? review : comment;
}

export function useLike(
  target: LikeTarget,
  targetId: string,
  serverLiked: boolean,
  serverCount: number,
) {
  const [like, unlike] = useLikeMutations(target);
  const [override, setOverride] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");
  const [gone, setGone] = useState(false);
  const inFlight = useRef(false);
  const queued = useRef<boolean | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queued.current = null;
    };
  }, []);

  useEffect(() => {
    if (!inFlight.current && queued.current === null) {
      setOverride((current) => (current === serverLiked ? null : current));
    }
  }, [serverLiked, serverCount]);

  const send = async (liked: boolean): Promise<void> => {
    inFlight.current = true;
    const epoch = getSessionEpoch();
    const args = { targetId: encodeURIComponent(targetId) };
    const result = await (liked ? like(args) : unlike(args));
    inFlight.current = false;
    if (epoch !== getSessionEpoch() || !mounted.current) {
      queued.current = null;
      return;
    }
    if (result.error !== undefined) {
      queued.current = null;
      setOverride(null);
      if (problemKind(result.error) === "not_found") {
        setGone(true);
        setMessage("This is no longer available.");
      } else {
        setMessage("Couldn't update your like. Try again.");
      }
      return;
    }
    const next = queued.current;
    queued.current = null;
    if (next !== null && next !== liked) {
      await send(next);
      return;
    }
    setMessage(liked ? "Liked" : "Like removed");
  };

  const liked = override ?? serverLiked;
  const count = Math.max(0, serverCount + (liked === serverLiked ? 0 : liked ? 1 : -1));

  const toggle = () => {
    const desired = !liked;
    setMessage("");
    setOverride(desired);
    if (inFlight.current) {
      queued.current = desired;
      return;
    }
    void send(desired);
  };

  return { liked, count, toggle, message, gone };
}
