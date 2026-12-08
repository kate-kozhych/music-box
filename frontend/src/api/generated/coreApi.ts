import { coreEmptyApi as api } from "../coreEmptyApi";
export const addTagTypes = [
    "moderation",
    "catalog",
    "ratings",
    "reviews",
    "comments",
    "likes",
    "diary",
    "feed",
    "posts",
    "profiles",
    "social",
] as const;
const injectedRtkApi = api
    .enhanceEndpoints({
        addTagTypes,
    })
    .injectEndpoints({
        endpoints: (build) => ({
            moderationLogList: build.query<
                ModerationLogListApiResponse,
                ModerationLogListApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/admin/moderation/log`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                    },
                }),
                providesTags: ["moderation"],
            }),
            moderationHide: build.mutation<
                ModerationHideApiResponse,
                ModerationHideApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/admin/moderation/${queryArg.contentType}/${queryArg.contentId}/hide`,
                    method: "POST",
                    body: queryArg.hideRequest,
                }),
                invalidatesTags: ["moderation"],
            }),
            moderationRestore: build.mutation<
                ModerationRestoreApiResponse,
                ModerationRestoreApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/admin/moderation/${queryArg.contentType}/${queryArg.contentId}/restore`,
                    method: "POST",
                }),
                invalidatesTags: ["moderation"],
            }),
            albumsSearch: build.query<
                AlbumsSearchApiResponse,
                AlbumsSearchApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/albums`,
                    params: {
                        page: queryArg.page,
                        q: queryArg.q,
                        size: queryArg.size,
                    },
                }),
                providesTags: ["catalog"],
            }),
            albumsRetrieveByMbid: build.query<
                AlbumsRetrieveByMbidApiResponse,
                AlbumsRetrieveByMbidApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/albums/mbid/${queryArg.mbid}`,
                }),
                providesTags: ["catalog"],
            }),
            albumsRetrieve: build.query<
                AlbumsRetrieveApiResponse,
                AlbumsRetrieveApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/albums/${queryArg.albumId}`,
                }),
                providesTags: ["catalog"],
            }),
            albumsRatingDestroy: build.mutation<
                AlbumsRatingDestroyApiResponse,
                AlbumsRatingDestroyApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/albums/${queryArg.albumId}/rating`,
                    method: "DELETE",
                }),
                invalidatesTags: ["ratings"],
            }),
            albumsRatingUpdate: build.mutation<
                AlbumsRatingUpdateApiResponse,
                AlbumsRatingUpdateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/albums/${queryArg.albumId}/rating`,
                    method: "PUT",
                    body: queryArg.ratingInputRequest,
                }),
                invalidatesTags: ["ratings"],
            }),
            albumReviewsList: build.query<
                AlbumReviewsListApiResponse,
                AlbumReviewsListApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/albums/${queryArg.albumId}/reviews`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                        sort: queryArg.sort,
                    },
                }),
                providesTags: ["reviews"],
            }),
            albumReviewsCreate: build.mutation<
                AlbumReviewsCreateApiResponse,
                AlbumReviewsCreateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/albums/${queryArg.albumId}/reviews`,
                    method: "POST",
                    body: queryArg.reviewCreateRequest,
                }),
                invalidatesTags: ["reviews"],
            }),
            artistsRetrieve: build.query<
                ArtistsRetrieveApiResponse,
                ArtistsRetrieveApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/artists/${queryArg.artistId}`,
                }),
                providesTags: ["catalog"],
            }),
            commentsDestroy: build.mutation<
                CommentsDestroyApiResponse,
                CommentsDestroyApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/comments/${queryArg.commentId}`,
                    method: "DELETE",
                }),
                invalidatesTags: ["comments"],
            }),
            commentsPartialUpdate: build.mutation<
                CommentsPartialUpdateApiResponse,
                CommentsPartialUpdateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/comments/${queryArg.commentId}`,
                    method: "PATCH",
                    body: queryArg.patchedCommentInputRequest,
                }),
                invalidatesTags: ["comments"],
            }),
            commentLikeDestroy: build.mutation<
                CommentLikeDestroyApiResponse,
                CommentLikeDestroyApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/comments/${queryArg.targetId}/like`,
                    method: "DELETE",
                }),
                invalidatesTags: ["likes"],
            }),
            commentLikeCreate: build.mutation<
                CommentLikeCreateApiResponse,
                CommentLikeCreateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/comments/${queryArg.targetId}/like`,
                    method: "PUT",
                }),
                invalidatesTags: ["likes"],
            }),
            diaryEntriesCreate: build.mutation<
                DiaryEntriesCreateApiResponse,
                DiaryEntriesCreateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/diary-entries`,
                    method: "POST",
                    body: queryArg.diaryCreateRequest,
                }),
                invalidatesTags: ["diary"],
            }),
            diaryEntriesDestroy: build.mutation<
                DiaryEntriesDestroyApiResponse,
                DiaryEntriesDestroyApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/diary-entries/${queryArg.entryId}`,
                    method: "DELETE",
                }),
                invalidatesTags: ["diary"],
            }),
            diaryEntriesRetrieve: build.query<
                DiaryEntriesRetrieveApiResponse,
                DiaryEntriesRetrieveApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/diary-entries/${queryArg.entryId}`,
                }),
                providesTags: ["diary"],
            }),
            diaryEntriesPartialUpdate: build.mutation<
                DiaryEntriesPartialUpdateApiResponse,
                DiaryEntriesPartialUpdateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/diary-entries/${queryArg.entryId}`,
                    method: "PATCH",
                    body: queryArg.patchedDiaryEditRequest,
                }),
                invalidatesTags: ["diary"],
            }),
            discoverAlbumsList: build.query<
                DiscoverAlbumsListApiResponse,
                DiscoverAlbumsListApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/discover/albums`,
                    params: {
                        page: queryArg.page,
                        size: queryArg.size,
                        sort: queryArg.sort,
                    },
                }),
                providesTags: ["catalog"],
            }),
            feedHome: build.query<FeedHomeApiResponse, FeedHomeApiArg>({
                query: (queryArg) => ({
                    url: `/api/v1/feed`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                    },
                }),
                providesTags: ["feed"],
            }),
            feedExplore: build.query<FeedExploreApiResponse, FeedExploreApiArg>(
                {
                    query: (queryArg) => ({
                        url: `/api/v1/feed/explore`,
                        params: {
                            cursor: queryArg.cursor,
                            limit: queryArg.limit,
                            type: queryArg["type"],
                        },
                    }),
                    providesTags: ["feed"],
                },
            ),
            postsCreate: build.mutation<
                PostsCreateApiResponse,
                PostsCreateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/posts`,
                    method: "POST",
                    body: queryArg.postCreateRequest,
                }),
                invalidatesTags: ["posts"],
            }),
            postsDestroy: build.mutation<
                PostsDestroyApiResponse,
                PostsDestroyApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/posts/${queryArg.postId}`,
                    method: "DELETE",
                }),
                invalidatesTags: ["posts"],
            }),
            postsRetrieve: build.query<
                PostsRetrieveApiResponse,
                PostsRetrieveApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/posts/${queryArg.postId}`,
                }),
                providesTags: ["posts"],
            }),
            postsPartialUpdate: build.mutation<
                PostsPartialUpdateApiResponse,
                PostsPartialUpdateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/posts/${queryArg.postId}`,
                    method: "PATCH",
                    body: queryArg.patchedPostEditRequest,
                }),
                invalidatesTags: ["posts"],
            }),
            postCommentsList: build.query<
                PostCommentsListApiResponse,
                PostCommentsListApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/posts/${queryArg.targetId}/comments`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                    },
                }),
                providesTags: ["comments"],
            }),
            postCommentsCreate: build.mutation<
                PostCommentsCreateApiResponse,
                PostCommentsCreateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/posts/${queryArg.targetId}/comments`,
                    method: "POST",
                    body: queryArg.commentInputRequest,
                }),
                invalidatesTags: ["comments"],
            }),
            postLikeDestroy: build.mutation<
                PostLikeDestroyApiResponse,
                PostLikeDestroyApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/posts/${queryArg.targetId}/like`,
                    method: "DELETE",
                }),
                invalidatesTags: ["likes"],
            }),
            postLikeCreate: build.mutation<
                PostLikeCreateApiResponse,
                PostLikeCreateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/posts/${queryArg.targetId}/like`,
                    method: "PUT",
                }),
                invalidatesTags: ["likes"],
            }),
            reviewsDestroy: build.mutation<
                ReviewsDestroyApiResponse,
                ReviewsDestroyApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/reviews/${queryArg.reviewId}`,
                    method: "DELETE",
                }),
                invalidatesTags: ["reviews"],
            }),
            reviewsRetrieve: build.query<
                ReviewsRetrieveApiResponse,
                ReviewsRetrieveApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/reviews/${queryArg.reviewId}`,
                }),
                providesTags: ["reviews"],
            }),
            reviewsPartialUpdate: build.mutation<
                ReviewsPartialUpdateApiResponse,
                ReviewsPartialUpdateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/reviews/${queryArg.reviewId}`,
                    method: "PATCH",
                    body: queryArg.patchedReviewEditRequest,
                }),
                invalidatesTags: ["reviews"],
            }),
            reviewCommentsList: build.query<
                ReviewCommentsListApiResponse,
                ReviewCommentsListApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/reviews/${queryArg.targetId}/comments`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                    },
                }),
                providesTags: ["comments"],
            }),
            reviewCommentsCreate: build.mutation<
                ReviewCommentsCreateApiResponse,
                ReviewCommentsCreateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/reviews/${queryArg.targetId}/comments`,
                    method: "POST",
                    body: queryArg.commentInputRequest,
                }),
                invalidatesTags: ["comments"],
            }),
            reviewLikeDestroy: build.mutation<
                ReviewLikeDestroyApiResponse,
                ReviewLikeDestroyApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/reviews/${queryArg.targetId}/like`,
                    method: "DELETE",
                }),
                invalidatesTags: ["likes"],
            }),
            reviewLikeCreate: build.mutation<
                ReviewLikeCreateApiResponse,
                ReviewLikeCreateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/reviews/${queryArg.targetId}/like`,
                    method: "PUT",
                }),
                invalidatesTags: ["likes"],
            }),
            usersSearch: build.query<UsersSearchApiResponse, UsersSearchApiArg>(
                {
                    query: (queryArg) => ({
                        url: `/api/v1/users`,
                        params: {
                            page: queryArg.page,
                            q: queryArg.q,
                            size: queryArg.size,
                        },
                    }),
                    providesTags: ["profiles"],
                },
            ),
            usersRetrieve: build.query<
                UsersRetrieveApiResponse,
                UsersRetrieveApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/users/${queryArg.username}`,
                }),
                providesTags: ["profiles"],
            }),
            userDiaryList: build.query<
                UserDiaryListApiResponse,
                UserDiaryListApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/users/${queryArg.username}/diary`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                        year: queryArg.year,
                    },
                }),
                providesTags: ["diary"],
            }),
            usersFollowDestroy: build.mutation<
                UsersFollowDestroyApiResponse,
                UsersFollowDestroyApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/users/${queryArg.username}/follow`,
                    method: "DELETE",
                }),
                invalidatesTags: ["social"],
            }),
            usersFollowUpdate: build.mutation<
                UsersFollowUpdateApiResponse,
                UsersFollowUpdateApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/users/${queryArg.username}/follow`,
                    method: "PUT",
                }),
                invalidatesTags: ["social"],
            }),
            usersFollowersRetrieve: build.query<
                UsersFollowersRetrieveApiResponse,
                UsersFollowersRetrieveApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/users/${queryArg.username}/followers`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                    },
                }),
                providesTags: ["social"],
            }),
            usersFollowingRetrieve: build.query<
                UsersFollowingRetrieveApiResponse,
                UsersFollowingRetrieveApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/users/${queryArg.username}/following`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                    },
                }),
                providesTags: ["social"],
            }),
            userPostsList: build.query<
                UserPostsListApiResponse,
                UserPostsListApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/users/${queryArg.username}/posts`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                    },
                }),
                providesTags: ["posts"],
            }),
            usersRatingsRetrieve: build.query<
                UsersRatingsRetrieveApiResponse,
                UsersRatingsRetrieveApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/users/${queryArg.username}/ratings`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                    },
                }),
                providesTags: ["ratings"],
            }),
            userReviewsList: build.query<
                UserReviewsListApiResponse,
                UserReviewsListApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/users/${queryArg.username}/reviews`,
                    params: {
                        cursor: queryArg.cursor,
                        limit: queryArg.limit,
                    },
                }),
                providesTags: ["reviews"],
            }),
        }),
        overrideExisting: false,
    });
export { injectedRtkApi as coreApi };
export type ModerationLogListApiResponse = /** status 200  */ ModerationLog;
export type ModerationLogListApiArg = {
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
};
export type ModerationHideApiResponse = unknown;
export type ModerationHideApiArg = {
    contentId: string;
    contentType: "comments" | "diary-entries" | "posts" | "reviews";
    hideRequest: HideRequest;
};
export type ModerationRestoreApiResponse = unknown;
export type ModerationRestoreApiArg = {
    contentId: string;
    contentType: "comments" | "diary-entries" | "posts" | "reviews";
};
export type AlbumsSearchApiResponse = /** status 200  */ AlbumSearchPage;
export type AlbumsSearchApiArg = {
    /** 1-based, default 1 */
    page?: number;
    /** 2-100 characters */
    q: string;
    /** 1-50, default 20 */
    size?: number;
};
export type AlbumsRetrieveByMbidApiResponse = /** status 200  */ AlbumDetail;
export type AlbumsRetrieveByMbidApiArg = {
    mbid: string;
};
export type AlbumsRetrieveApiResponse = /** status 200  */ AlbumDetail;
export type AlbumsRetrieveApiArg = {
    albumId: string;
};
export type AlbumsRatingDestroyApiResponse = unknown;
export type AlbumsRatingDestroyApiArg = {
    albumId: string;
};
export type AlbumsRatingUpdateApiResponse = /** status 200  */ RatingResult;
export type AlbumsRatingUpdateApiArg = {
    albumId: string;
    ratingInputRequest: RatingInputRequest;
};
export type AlbumReviewsListApiResponse = /** status 200  */ ReviewPage;
export type AlbumReviewsListApiArg = {
    albumId: string;
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
    sort?: "popular" | "recent";
};
export type AlbumReviewsCreateApiResponse = /** status 201  */ Review;
export type AlbumReviewsCreateApiArg = {
    albumId: string;
    reviewCreateRequest: ReviewCreateRequest;
};
export type ArtistsRetrieveApiResponse = /** status 200  */ ArtistDetail;
export type ArtistsRetrieveApiArg = {
    artistId: string;
};
export type CommentsDestroyApiResponse = unknown;
export type CommentsDestroyApiArg = {
    commentId: string;
};
export type CommentsPartialUpdateApiResponse = /** status 200  */ Comment;
export type CommentsPartialUpdateApiArg = {
    commentId: string;
    patchedCommentInputRequest: PatchedCommentInputRequest;
};
export type CommentLikeDestroyApiResponse = unknown;
export type CommentLikeDestroyApiArg = {
    targetId: string;
};
export type CommentLikeCreateApiResponse = unknown;
export type CommentLikeCreateApiArg = {
    targetId: string;
};
export type DiaryEntriesCreateApiResponse = /** status 201  */ DiaryEntry;
export type DiaryEntriesCreateApiArg = {
    diaryCreateRequest: DiaryCreateRequest;
};
export type DiaryEntriesDestroyApiResponse = unknown;
export type DiaryEntriesDestroyApiArg = {
    entryId: string;
};
export type DiaryEntriesRetrieveApiResponse = /** status 200  */ DiaryEntry;
export type DiaryEntriesRetrieveApiArg = {
    entryId: string;
};
export type DiaryEntriesPartialUpdateApiResponse =
    /** status 200  */ DiaryEntry;
export type DiaryEntriesPartialUpdateApiArg = {
    entryId: string;
    patchedDiaryEditRequest: PatchedDiaryEditRequest;
};
export type DiscoverAlbumsListApiResponse =
    /** status 200  */ DiscoverAlbumPage;
export type DiscoverAlbumsListApiArg = {
    /** 1-based, default 1 */
    page?: number;
    /** 1-50, default 20 */
    size?: number;
    sort?: "popular" | "top_rated";
};
export type FeedHomeApiResponse = /** status 200  */ FeedPage;
export type FeedHomeApiArg = {
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
};
export type FeedExploreApiResponse = /** status 200  */ FeedPage;
export type FeedExploreApiArg = {
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
    type?: "diary" | "post" | "rating" | "review";
};
export type PostsCreateApiResponse = /** status 201  */ Post;
export type PostsCreateApiArg = {
    postCreateRequest: PostCreateRequest;
};
export type PostsDestroyApiResponse = unknown;
export type PostsDestroyApiArg = {
    postId: string;
};
export type PostsRetrieveApiResponse = /** status 200  */ Post;
export type PostsRetrieveApiArg = {
    postId: string;
};
export type PostsPartialUpdateApiResponse = /** status 200  */ Post;
export type PostsPartialUpdateApiArg = {
    postId: string;
    patchedPostEditRequest: PatchedPostEditRequest;
};
export type PostCommentsListApiResponse = /** status 200  */ CommentPage;
export type PostCommentsListApiArg = {
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
    targetId: string;
};
export type PostCommentsCreateApiResponse = /** status 201  */ Comment;
export type PostCommentsCreateApiArg = {
    targetId: string;
    commentInputRequest: CommentInputRequest;
};
export type PostLikeDestroyApiResponse = unknown;
export type PostLikeDestroyApiArg = {
    targetId: string;
};
export type PostLikeCreateApiResponse = unknown;
export type PostLikeCreateApiArg = {
    targetId: string;
};
export type ReviewsDestroyApiResponse = unknown;
export type ReviewsDestroyApiArg = {
    reviewId: string;
};
export type ReviewsRetrieveApiResponse = /** status 200  */ Review;
export type ReviewsRetrieveApiArg = {
    reviewId: string;
};
export type ReviewsPartialUpdateApiResponse = /** status 200  */ Review;
export type ReviewsPartialUpdateApiArg = {
    reviewId: string;
    patchedReviewEditRequest: PatchedReviewEditRequest;
};
export type ReviewCommentsListApiResponse = /** status 200  */ CommentPage;
export type ReviewCommentsListApiArg = {
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
    targetId: string;
};
export type ReviewCommentsCreateApiResponse = /** status 201  */ Comment;
export type ReviewCommentsCreateApiArg = {
    targetId: string;
    commentInputRequest: CommentInputRequest;
};
export type ReviewLikeDestroyApiResponse = unknown;
export type ReviewLikeDestroyApiArg = {
    targetId: string;
};
export type ReviewLikeCreateApiResponse = unknown;
export type ReviewLikeCreateApiArg = {
    targetId: string;
};
export type UsersSearchApiResponse = /** status 200  */ UserSearchPage;
export type UsersSearchApiArg = {
    /** 1-based, default 1 */
    page?: number;
    /** 2-50 characters after trimming */
    q: string;
    /** 1-20, default 20 */
    size?: number;
};
export type UsersRetrieveApiResponse = /** status 200  */ PublicProfile;
export type UsersRetrieveApiArg = {
    username: string;
};
export type UserDiaryListApiResponse = /** status 200  */ DiaryPage;
export type UserDiaryListApiArg = {
    cursor?: string;
    /** 1-50, default 30 */
    limit?: number;
    username: string;
    year?: number;
};
export type UsersFollowDestroyApiResponse = unknown;
export type UsersFollowDestroyApiArg = {
    username: string;
};
export type UsersFollowUpdateApiResponse = unknown;
export type UsersFollowUpdateApiArg = {
    username: string;
};
export type UsersFollowersRetrieveApiResponse = /** status 200  */ FollowPage;
export type UsersFollowersRetrieveApiArg = {
    /** next_cursor from the previous page */
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
    username: string;
};
export type UsersFollowingRetrieveApiResponse = /** status 200  */ FollowPage;
export type UsersFollowingRetrieveApiArg = {
    /** next_cursor from the previous page */
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
    username: string;
};
export type UserPostsListApiResponse = /** status 200  */ PostPage;
export type UserPostsListApiArg = {
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
    username: string;
};
export type UsersRatingsRetrieveApiResponse = /** status 200  */ RatingPage;
export type UsersRatingsRetrieveApiArg = {
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
    username: string;
};
export type UserReviewsListApiResponse = /** status 200  */ ReviewPage;
export type UserReviewsListApiArg = {
    cursor?: string;
    /** 1-50, default 20 */
    limit?: number;
    username: string;
};
export type UserSummary = {
    avatar_url: string | null;
    display_name: string;
    user_id: string;
    username: string;
};
export type ModerationAction = {
    /** hide or restore */
    action: string;
    admin: UserSummary | null;
    admin_id: string;
    created_at: string;
    id: string;
    reason: string | null;
    target_id: string;
    /** post, review, comment or diary_entry */
    target_type: string;
};
export type ModerationLog = {
    items: ModerationAction[];
    next_cursor: string | null;
};
export type CodeEnum =
    | "validation_error"
    | "unknown_field"
    | "invalid_credentials"
    | "account_blocked"
    | "token_invalid"
    | "token_expired"
    | "forbidden"
    | "not_found"
    | "method_not_allowed"
    | "username_taken"
    | "registration_conflict"
    | "review_exists"
    | "content_hidden"
    | "already_hidden"
    | "not_hidden"
    | "self_follow"
    | "last_admin"
    | "cannot_block_self"
    | "invalid_current_password"
    | "file_too_large"
    | "unsupported_media_type"
    | "unsupported_release_type"
    | "unknown_album"
    | "unknown_artist"
    | "catalog_unavailable"
    | "rate_limited"
    | "service_unavailable"
    | "internal_error";
export type Problem = {
    code: CodeEnum;
    detail?: string;
    errors?: {
        code: string;
        field: string;
        message: string;
    }[];
    instance?: string;
    request_id?: string;
    status: number;
    title: string;
    type: string;
};
export type HideRequest = {
    reason: string;
};
export type CoverArtAttribution = {
    name: string;
    text: string;
    url: string;
};
export type AttributionLicence = {
    applies_to: string;
    name: string;
    url: string;
};
export type Source = {
    name: string;
    url: string;
};
export type Attribution = {
    cover_art: CoverArtAttribution;
    licences: AttributionLicence[];
    source: Source;
    text: string;
};
export type ExternalStatusEnum = "ok" | "cached" | "unavailable" | "offline";
export type AlbumSearchItem = {
    artist_credit: string;
    cover_url: string | null;
    id: string | null;
    imported: boolean;
    mbid: string;
    title: string;
    type: string;
    year: number | null;
};
export type AlbumSearchPage = {
    attribution: Attribution;
    external_status: ExternalStatusEnum;
    items: AlbumSearchItem[];
    page: number;
    size: number;
    total: number;
};
export type ArtistRef = {
    id: string;
    join_phrase: string;
    mbid: string;
    name: string;
    url: string;
};
export type Genre = {
    name: string;
    slug: string;
};
export type RecentReviewAuthor = {
    avatar_url: string | null;
    display_name: string;
    user_id: string;
    username: string;
};
export type RecentReview = {
    author: RecentReviewAuthor;
    body: string;
    comment_count: number;
    created_at: string;
    edited: boolean;
    hidden: boolean;
    id: string;
    like_count: number;
    liked_by_me: boolean;
    rating: number | null;
    truncated: boolean;
};
export type AlbumStats = {
    average: number | null;
    count: number;
    distribution: number[];
};
export type ViewerState = {
    diary_count: number;
    rating: number | null;
    review_id: string | null;
};
export type AlbumDetail = {
    artist_credit: string;
    artists: ArtistRef[];
    attribution: Attribution;
    cover_url: string | null;
    cover_url_500: string | null;
    genres: Genre[];
    id: string;
    mbid: string;
    recent_reviews: RecentReview[];
    release_date: string | null;
    release_date_precision: string | null;
    secondary_types: string[];
    source: Source;
    stats: AlbumStats;
    title: string;
    type: string;
    viewer: ViewerState;
};
export type RatingResult = {
    album_stats: AlbumStats;
    value: number;
};
export type RatingInputRequest = {
    value: number;
};
export type AlbumSummary = {
    artist_credit: string;
    cover_url: string | null;
    id: string;
    mbid: string;
    title: string;
    type: string;
    year: number | null;
};
export type Review = {
    album: AlbumSummary;
    author: UserSummary;
    body: string;
    comment_count: number;
    created_at: string;
    edited: boolean;
    edited_at: string | null;
    hidden: boolean;
    hidden_reason: string | null;
    id: string;
    like_count: number;
    liked_by_me: boolean;
    rating: number | null;
    truncated: boolean;
};
export type ReviewPage = {
    items: Review[];
    next_cursor: string | null;
};
export type ReviewCreateRequest = {
    body: string;
    rating?: number | null;
};
export type ArtistAlbum = {
    artist_credit: string;
    average: number | null;
    cover_url: string | null;
    id: string;
    mbid: string;
    rating_count: number;
    release_date: string | null;
    release_date_precision: string | null;
    title: string;
    type: string;
    year: number | null;
};
export type ArtistDetail = {
    albums: ArtistAlbum[];
    albums_truncated: boolean;
    attribution: Attribution;
    country: string;
    disambiguation: string;
    id: string;
    mbid: string;
    name: string;
    sort_name: string;
    source: Source;
    type: string;
};
export type Comment = {
    author: UserSummary | null;
    body: string;
    created_at: string;
    deleted: boolean;
    edited: boolean;
    edited_at: string | null;
    hidden: boolean;
    hidden_reason: string | null;
    id: string;
    like_count: number;
    liked_by_me: boolean;
    target_id: string;
    /** post or review */
    target_type: string;
};
export type PatchedCommentInputRequest = {
    body?: string;
};
export type VisibilityEnum = "public" | "private";
export type DiaryEntry = {
    album: AlbumSummary;
    created_at: string;
    hidden: boolean;
    hidden_reason: string | null;
    id: string;
    listened_on: string;
    note: string;
    rating: number | null;
    relisten: boolean;
    truncated: boolean;
    updated_at: string;
    user: UserSummary;
    visibility: VisibilityEnum;
};
export type DiaryCreateRequest = {
    album_id: string;
    listened_on?: string;
    note?: string;
    rating?: number | null;
    visibility?: VisibilityEnum;
};
export type PatchedDiaryEditRequest = {
    listened_on?: string;
    note?: string;
    rating?: number | null;
    visibility?: VisibilityEnum;
};
export type DiscoverAlbum = {
    artist_credit: string;
    average: number | null;
    cover_url: string | null;
    id: string;
    mbid: string;
    rating_count: number;
    title: string;
    type: string;
    year: number | null;
};
export type DiscoverAlbumPage = {
    attribution: Attribution;
    items: DiscoverAlbum[];
    page: number;
    size: number;
    total: number;
};
export type FeedObject = {
    edited: boolean;
    excerpt: string;
    id: string;
    /** post, review, rating or diary_entry */
    type: string;
};
export type FeedItem = {
    actor: UserSummary;
    album: AlbumSummary | null;
    comment_count: number;
    created_at: string;
    id: string;
    like_count: number;
    liked_by_me: boolean;
    object: FeedObject;
    rating: number | null;
    /** POST, REVIEW, RATING or DIARY */
    verb: string;
};
export type FeedPage = {
    items: FeedItem[];
    next_cursor: string | null;
};
export type Post = {
    album: AlbumSummary | null;
    author: UserSummary;
    body: string;
    comment_count: number;
    created_at: string;
    edited: boolean;
    edited_at: string | null;
    hidden: boolean;
    hidden_reason: string | null;
    id: string;
    like_count: number;
    liked_by_me: boolean;
};
export type PostCreateRequest = {
    album_id?: string | null;
    body: string;
};
export type PatchedPostEditRequest = {
    album_id?: string | null;
    body?: string;
};
export type CommentPage = {
    items: Comment[];
    next_cursor: string | null;
};
export type CommentInputRequest = {
    body: string;
};
export type PatchedReviewEditRequest = {
    body?: string;
};
export type StatusEnum = "active" | "blocked";
export type UserSearchItem = {
    avatar_url: string | null;
    display_name: string;
    /** Always active for guests and users; Admins also see blocked users (C05).
    
    * `active` - active
    * `blocked` - blocked */
    status: StatusEnum;
    user_id: string;
    username: string;
};
export type UserSearchPage = {
    items: UserSearchItem[];
    page: number;
    size: number;
    total: number;
};
export type Counts = {
    diary_entries: number;
    followers: number;
    following: number;
    posts: number;
    ratings: number;
    reviews: number;
};
export type Favourites = {
    albums: {
        [key: string]: any;
    }[];
    artists: {
        [key: string]: any;
    }[];
};
export type Viewer = {
    follows: boolean | null;
    is_self: boolean;
};
export type PublicProfile = {
    avatar_url: string | null;
    bio: string;
    counts: Counts;
    display_name: string;
    favourites: Favourites;
    joined_at: string;
    /** Only shown to Admins (P02). */
    status?: string;
    user_id: string;
    username: string;
    viewer: Viewer;
};
export type DiaryPage = {
    items: DiaryEntry[];
    next_cursor: string | null;
};
export type FollowEntry = {
    followed_at: string;
    user: UserSummary;
    viewer_follows: boolean | null;
};
export type FollowPage = {
    items: FollowEntry[];
    next_cursor: string | null;
};
export type PostPage = {
    items: Post[];
    next_cursor: string | null;
};
export type RatingItem = {
    album: AlbumSummary;
    created_at: string;
    updated_at: string;
    value: number;
};
export type RatingPage = {
    items: RatingItem[];
    next_cursor: string | null;
};
export const {
    useModerationLogListQuery,
    useLazyModerationLogListQuery,
    useModerationHideMutation,
    useModerationRestoreMutation,
    useAlbumsSearchQuery,
    useLazyAlbumsSearchQuery,
    useAlbumsRetrieveByMbidQuery,
    useLazyAlbumsRetrieveByMbidQuery,
    useAlbumsRetrieveQuery,
    useLazyAlbumsRetrieveQuery,
    useAlbumsRatingDestroyMutation,
    useAlbumsRatingUpdateMutation,
    useAlbumReviewsListQuery,
    useLazyAlbumReviewsListQuery,
    useAlbumReviewsCreateMutation,
    useArtistsRetrieveQuery,
    useLazyArtistsRetrieveQuery,
    useCommentsDestroyMutation,
    useCommentsPartialUpdateMutation,
    useCommentLikeDestroyMutation,
    useCommentLikeCreateMutation,
    useDiaryEntriesCreateMutation,
    useDiaryEntriesDestroyMutation,
    useDiaryEntriesRetrieveQuery,
    useLazyDiaryEntriesRetrieveQuery,
    useDiaryEntriesPartialUpdateMutation,
    useDiscoverAlbumsListQuery,
    useLazyDiscoverAlbumsListQuery,
    useFeedHomeQuery,
    useLazyFeedHomeQuery,
    useFeedExploreQuery,
    useLazyFeedExploreQuery,
    usePostsCreateMutation,
    usePostsDestroyMutation,
    usePostsRetrieveQuery,
    useLazyPostsRetrieveQuery,
    usePostsPartialUpdateMutation,
    usePostCommentsListQuery,
    useLazyPostCommentsListQuery,
    usePostCommentsCreateMutation,
    usePostLikeDestroyMutation,
    usePostLikeCreateMutation,
    useReviewsDestroyMutation,
    useReviewsRetrieveQuery,
    useLazyReviewsRetrieveQuery,
    useReviewsPartialUpdateMutation,
    useReviewCommentsListQuery,
    useLazyReviewCommentsListQuery,
    useReviewCommentsCreateMutation,
    useReviewLikeDestroyMutation,
    useReviewLikeCreateMutation,
    useUsersSearchQuery,
    useLazyUsersSearchQuery,
    useUsersRetrieveQuery,
    useLazyUsersRetrieveQuery,
    useUserDiaryListQuery,
    useLazyUserDiaryListQuery,
    useUsersFollowDestroyMutation,
    useUsersFollowUpdateMutation,
    useUsersFollowersRetrieveQuery,
    useLazyUsersFollowersRetrieveQuery,
    useUsersFollowingRetrieveQuery,
    useLazyUsersFollowingRetrieveQuery,
    useUserPostsListQuery,
    useLazyUserPostsListQuery,
    useUsersRatingsRetrieveQuery,
    useLazyUsersRatingsRetrieveQuery,
    useUserReviewsListQuery,
    useLazyUserReviewsListQuery,
} = injectedRtkApi;
