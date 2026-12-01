import { coreApi } from "@/api/generated/coreApi";
import { identityApi } from "@/api/generated/identityApi";

type CoreTag =
  | "moderation"
  | "catalog"
  | "ratings"
  | "reviews"
  | "comments"
  | "likes"
  | "diary"
  | "feed"
  | "posts"
  | "profiles"
  | "social";

const RATING: CoreTag[] = ["ratings", "catalog", "reviews", "diary", "feed", "profiles"];
const REVIEW: CoreTag[] = ["reviews", "ratings", "catalog", "feed", "profiles"];
const COMMENT: CoreTag[] = ["comments", "posts", "reviews", "feed"];
const LIKE: CoreTag[] = ["likes", "posts", "reviews", "comments", "feed"];
const DIARY: CoreTag[] = ["diary", "ratings", "catalog", "feed", "profiles"];
const POST: CoreTag[] = ["posts", "feed", "profiles"];
const FOLLOW: CoreTag[] = ["social", "profiles", "feed"];
const MODERATION: CoreTag[] = [
  "moderation",
  "reviews",
  "posts",
  "comments",
  "diary",
  "feed",
  "profiles",
  "catalog",
];

export const coreInvalidation = {
  albumsRatingUpdate: RATING,
  albumsRatingDestroy: RATING,
  albumReviewsCreate: REVIEW,
  reviewsPartialUpdate: REVIEW,
  reviewsDestroy: REVIEW,
  postCommentsCreate: COMMENT,
  reviewCommentsCreate: COMMENT,
  commentsPartialUpdate: COMMENT,
  commentsDestroy: COMMENT,
  postLikeCreate: LIKE,
  postLikeDestroy: LIKE,
  reviewLikeCreate: LIKE,
  reviewLikeDestroy: LIKE,
  commentLikeCreate: LIKE,
  commentLikeDestroy: LIKE,
  diaryEntriesCreate: DIARY,
  diaryEntriesPartialUpdate: DIARY,
  diaryEntriesDestroy: DIARY,
  postsCreate: POST,
  postsPartialUpdate: POST,
  postsDestroy: POST,
  usersFollowUpdate: FOLLOW,
  usersFollowDestroy: FOLLOW,
  moderationHide: MODERATION,
  moderationRestore: MODERATION,
} as const satisfies Partial<Record<keyof typeof coreApi.endpoints, readonly CoreTag[]>>;

export const enhancedCoreApi = coreApi.enhanceEndpoints({
  endpoints: Object.fromEntries(
    Object.entries(coreInvalidation).map(([name, tags]) => [name, { invalidatesTags: [...tags] }]),
  ),
});

export const CORE_PROJECTION_LAG_MS = 2500;

type SyncLifecycle = {
  dispatch: (action: ReturnType<typeof coreApi.util.invalidateTags>) => unknown;
  queryFulfilled: Promise<unknown>;
};

async function refreshCoreProfiles(_arg: unknown, { dispatch, queryFulfilled }: SyncLifecycle) {
  try {
    await queryFulfilled;
  } catch {
    return;
  }
  window.setTimeout(() => {
    dispatch(coreApi.util.invalidateTags(["profiles", "social"]));
  }, CORE_PROJECTION_LAG_MS);
}

export const enhancedIdentityApi = identityApi.enhanceEndpoints({
  endpoints: {
    patchAccountApiV1AccountPatch: { onQueryStarted: refreshCoreProfiles },
    putAvatarApiV1AccountAvatarPut: { onQueryStarted: refreshCoreProfiles },
    deleteAvatarApiV1AccountAvatarDelete: { onQueryStarted: refreshCoreProfiles },
  },
});
