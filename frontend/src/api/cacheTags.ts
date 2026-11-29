import { coreApi } from "@/api/generated/coreApi";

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
const MODERATION: CoreTag[] = ["moderation", "reviews", "posts", "comments", "feed", "catalog"];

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
