import { notificationEmptyApi as api } from "../notificationEmptyApi";
export const addTagTypes = ["notifications"] as const;
const injectedRtkApi = api
    .enhanceEndpoints({
        addTagTypes,
    })
    .injectEndpoints({
        endpoints: (build) => ({
            listNotificationsApiV1NotificationsGet: build.query<
                ListNotificationsApiV1NotificationsGetApiResponse,
                ListNotificationsApiV1NotificationsGetApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/notifications`,
                    params: {
                        limit: queryArg.limit,
                        cursor: queryArg.cursor,
                    },
                }),
                providesTags: ["notifications"],
            }),
            getEmailPreferencesApiV1NotificationsEmailPreferencesGet:
                build.query<
                    GetEmailPreferencesApiV1NotificationsEmailPreferencesGetApiResponse,
                    GetEmailPreferencesApiV1NotificationsEmailPreferencesGetApiArg
                >({
                    query: () => ({
                        url: `/api/v1/notifications/email-preferences`,
                    }),
                    providesTags: ["notifications"],
                }),
            putEmailPreferencesApiV1NotificationsEmailPreferencesPut:
                build.mutation<
                    PutEmailPreferencesApiV1NotificationsEmailPreferencesPutApiResponse,
                    PutEmailPreferencesApiV1NotificationsEmailPreferencesPutApiArg
                >({
                    query: (queryArg) => ({
                        url: `/api/v1/notifications/email-preferences`,
                        method: "PUT",
                        body: queryArg.emailPreferences,
                    }),
                    invalidatesTags: ["notifications"],
                }),
            markAllReadApiV1NotificationsReadAllPost: build.mutation<
                MarkAllReadApiV1NotificationsReadAllPostApiResponse,
                MarkAllReadApiV1NotificationsReadAllPostApiArg
            >({
                query: () => ({
                    url: `/api/v1/notifications/read-all`,
                    method: "POST",
                }),
                invalidatesTags: ["notifications"],
            }),
            unreadCountApiV1NotificationsUnreadCountGet: build.query<
                UnreadCountApiV1NotificationsUnreadCountGetApiResponse,
                UnreadCountApiV1NotificationsUnreadCountGetApiArg
            >({
                query: () => ({ url: `/api/v1/notifications/unread-count` }),
                providesTags: ["notifications"],
            }),
            markReadApiV1NotificationsNotificationIdReadPost: build.mutation<
                MarkReadApiV1NotificationsNotificationIdReadPostApiResponse,
                MarkReadApiV1NotificationsNotificationIdReadPostApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/notifications/${queryArg.notificationId}/read`,
                    method: "POST",
                }),
                invalidatesTags: ["notifications"],
            }),
        }),
        overrideExisting: false,
    });
export { injectedRtkApi as notificationApi };
export type ListNotificationsApiV1NotificationsGetApiResponse =
    /** status 200 Successful Response */ NotificationPage;
export type ListNotificationsApiV1NotificationsGetApiArg = {
    /** 1-50, default 20 */
    limit?: string | null;
    /** next_cursor from the previous page */
    cursor?: string | null;
};
export type GetEmailPreferencesApiV1NotificationsEmailPreferencesGetApiResponse =
    /** status 200 Successful Response */ EmailPreferences;
export type GetEmailPreferencesApiV1NotificationsEmailPreferencesGetApiArg =
    void;
export type PutEmailPreferencesApiV1NotificationsEmailPreferencesPutApiResponse =
    /** status 200 Successful Response */ EmailPreferences;
export type PutEmailPreferencesApiV1NotificationsEmailPreferencesPutApiArg = {
    emailPreferences: EmailPreferences;
};
export type MarkAllReadApiV1NotificationsReadAllPostApiResponse = unknown;
export type MarkAllReadApiV1NotificationsReadAllPostApiArg = void;
export type UnreadCountApiV1NotificationsUnreadCountGetApiResponse =
    /** status 200 Successful Response */ UnreadCount;
export type UnreadCountApiV1NotificationsUnreadCountGetApiArg = void;
export type MarkReadApiV1NotificationsNotificationIdReadPostApiResponse =
    unknown;
export type MarkReadApiV1NotificationsNotificationIdReadPostApiArg = {
    notificationId: string;
};
export type Actor = {
    avatar_url?: string | null;
    display_name?: string | null;
    user_id: string;
    /** null while the user projection is catching up */
    username?: string | null;
};
export type Target = {
    excerpt?: string | null;
    id: string;
    parent_id?: string | null;
    parent_type?: string | null;
    type: string;
};
export type Notification = {
    actor: Actor;
    created_at: string;
    id: string;
    read: boolean;
    target: Target;
    type: string;
};
export type NotificationPage = {
    items: Notification[];
    next_cursor?: string | null;
};
export type Problem = {
    code:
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
export type EmailPreferences = {
    /** Email me when someone follows me. Default true; the email is sent only while the operator has enabled the email channel */
    follow_email_enabled: boolean;
};
export type UnreadCount = {
    count: number;
};
export const {
    useListNotificationsApiV1NotificationsGetQuery,
    useLazyListNotificationsApiV1NotificationsGetQuery,
    useGetEmailPreferencesApiV1NotificationsEmailPreferencesGetQuery,
    useLazyGetEmailPreferencesApiV1NotificationsEmailPreferencesGetQuery,
    usePutEmailPreferencesApiV1NotificationsEmailPreferencesPutMutation,
    useMarkAllReadApiV1NotificationsReadAllPostMutation,
    useUnreadCountApiV1NotificationsUnreadCountGetQuery,
    useLazyUnreadCountApiV1NotificationsUnreadCountGetQuery,
    useMarkReadApiV1NotificationsNotificationIdReadPostMutation,
} = injectedRtkApi;
