import { identityEmptyApi as api } from "../identityEmptyApi";
export const addTagTypes = ["account", "admin", "auth"] as const;
const injectedRtkApi = api
    .enhanceEndpoints({
        addTagTypes,
    })
    .injectEndpoints({
        endpoints: (build) => ({
            deleteMyAccountApiV1AccountDelete: build.mutation<
                DeleteMyAccountApiV1AccountDeleteApiResponse,
                DeleteMyAccountApiV1AccountDeleteApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/account`,
                    method: "DELETE",
                    body: queryArg.accountDeleteRequest,
                }),
                invalidatesTags: ["account"],
            }),
            getAccountApiV1AccountGet: build.query<
                GetAccountApiV1AccountGetApiResponse,
                GetAccountApiV1AccountGetApiArg
            >({
                query: () => ({ url: `/api/v1/account` }),
                providesTags: ["account"],
            }),
            patchAccountApiV1AccountPatch: build.mutation<
                PatchAccountApiV1AccountPatchApiResponse,
                PatchAccountApiV1AccountPatchApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/account`,
                    method: "PATCH",
                    body: queryArg.profilePatch,
                }),
                invalidatesTags: ["account"],
            }),
            deleteAvatarApiV1AccountAvatarDelete: build.mutation<
                DeleteAvatarApiV1AccountAvatarDeleteApiResponse,
                DeleteAvatarApiV1AccountAvatarDeleteApiArg
            >({
                query: () => ({
                    url: `/api/v1/account/avatar`,
                    method: "DELETE",
                }),
                invalidatesTags: ["account"],
            }),
            putAvatarApiV1AccountAvatarPut: build.mutation<
                PutAvatarApiV1AccountAvatarPutApiResponse,
                PutAvatarApiV1AccountAvatarPutApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/account/avatar`,
                    method: "PUT",
                    body: queryArg.bodyPutAvatarApiV1AccountAvatarPut,
                }),
                invalidatesTags: ["account"],
            }),
            postPasswordApiV1AccountPasswordPost: build.mutation<
                PostPasswordApiV1AccountPasswordPostApiResponse,
                PostPasswordApiV1AccountPasswordPostApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/account/password`,
                    method: "POST",
                    body: queryArg.passwordChangeRequest,
                }),
                invalidatesTags: ["account"],
            }),
            listUsersEndpointApiV1AdminUsersGet: build.query<
                ListUsersEndpointApiV1AdminUsersGetApiResponse,
                ListUsersEndpointApiV1AdminUsersGetApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/admin/users`,
                    params: {
                        username: queryArg.username,
                        role: queryArg.role,
                        status: queryArg.status,
                        sort: queryArg.sort,
                        page: queryArg.page,
                        size: queryArg.size,
                    },
                }),
                providesTags: ["admin"],
            }),
            moderationLogEndpointApiV1AdminUsersModerationLogGet: build.query<
                ModerationLogEndpointApiV1AdminUsersModerationLogGetApiResponse,
                ModerationLogEndpointApiV1AdminUsersModerationLogGetApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/admin/users/moderation-log`,
                    params: {
                        limit: queryArg.limit,
                        cursor: queryArg.cursor,
                    },
                }),
                providesTags: ["admin"],
            }),
            blockEndpointApiV1AdminUsersUserIdBlockPost: build.mutation<
                BlockEndpointApiV1AdminUsersUserIdBlockPostApiResponse,
                BlockEndpointApiV1AdminUsersUserIdBlockPostApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/admin/users/${queryArg.userId}/block`,
                    method: "POST",
                    body: queryArg.blockRequest,
                }),
                invalidatesTags: ["admin"],
            }),
            unblockEndpointApiV1AdminUsersUserIdUnblockPost: build.mutation<
                UnblockEndpointApiV1AdminUsersUserIdUnblockPostApiResponse,
                UnblockEndpointApiV1AdminUsersUserIdUnblockPostApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/admin/users/${queryArg.userId}/unblock`,
                    method: "POST",
                }),
                invalidatesTags: ["admin"],
            }),
            loginEndpointApiV1AuthLoginPost: build.mutation<
                LoginEndpointApiV1AuthLoginPostApiResponse,
                LoginEndpointApiV1AuthLoginPostApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/auth/login`,
                    method: "POST",
                    body: queryArg.loginRequest,
                }),
                invalidatesTags: ["auth"],
            }),
            registerEndpointApiV1AuthRegisterPost: build.mutation<
                RegisterEndpointApiV1AuthRegisterPostApiResponse,
                RegisterEndpointApiV1AuthRegisterPostApiArg
            >({
                query: (queryArg) => ({
                    url: `/api/v1/auth/register`,
                    method: "POST",
                    body: queryArg.registerRequest,
                }),
                invalidatesTags: ["auth"],
            }),
        }),
        overrideExisting: false,
    });
export { injectedRtkApi as identityApi };
export type DeleteMyAccountApiV1AccountDeleteApiResponse = unknown;
export type DeleteMyAccountApiV1AccountDeleteApiArg = {
    accountDeleteRequest: AccountDeleteRequest;
};
export type GetAccountApiV1AccountGetApiResponse =
    /** status 200 Successful Response */ AccountOut;
export type GetAccountApiV1AccountGetApiArg = void;
export type PatchAccountApiV1AccountPatchApiResponse =
    /** status 200 Successful Response */ AccountOut;
export type PatchAccountApiV1AccountPatchApiArg = {
    profilePatch: ProfilePatch;
};
export type DeleteAvatarApiV1AccountAvatarDeleteApiResponse = unknown;
export type DeleteAvatarApiV1AccountAvatarDeleteApiArg = void;
export type PutAvatarApiV1AccountAvatarPutApiResponse =
    /** status 200 Successful Response */ AvatarOut;
export type PutAvatarApiV1AccountAvatarPutApiArg = {
    bodyPutAvatarApiV1AccountAvatarPut: BodyPutAvatarApiV1AccountAvatarPut;
};
export type PostPasswordApiV1AccountPasswordPostApiResponse = unknown;
export type PostPasswordApiV1AccountPasswordPostApiArg = {
    passwordChangeRequest: PasswordChangeRequest;
};
export type ListUsersEndpointApiV1AdminUsersGetApiResponse =
    /** status 200 Successful Response */ AdminUserPage;
export type ListUsersEndpointApiV1AdminUsersGetApiArg = {
    username?: string | null;
    role?: ("USER" | "ADMIN") | null;
    status?: ("active" | "blocked") | null;
    sort?: "created_at" | "username";
    page?: number;
    size?: number;
};
export type ModerationLogEndpointApiV1AdminUsersModerationLogGetApiResponse =
    /** status 200 Successful Response */ ModerationLogPage;
export type ModerationLogEndpointApiV1AdminUsersModerationLogGetApiArg = {
    /** 1-50, default 20 */
    limit?: string | null;
    /** next_cursor from the previous page */
    cursor?: string | null;
};
export type BlockEndpointApiV1AdminUsersUserIdBlockPostApiResponse = unknown;
export type BlockEndpointApiV1AdminUsersUserIdBlockPostApiArg = {
    userId: string;
    blockRequest: BlockRequest;
};
export type UnblockEndpointApiV1AdminUsersUserIdUnblockPostApiResponse =
    unknown;
export type UnblockEndpointApiV1AdminUsersUserIdUnblockPostApiArg = {
    userId: string;
};
export type LoginEndpointApiV1AuthLoginPostApiResponse =
    /** status 200 Successful Response */ AuthResponse;
export type LoginEndpointApiV1AuthLoginPostApiArg = {
    loginRequest: LoginRequest;
};
export type RegisterEndpointApiV1AuthRegisterPostApiResponse =
    /** status 201 Successful Response */ AuthResponse;
export type RegisterEndpointApiV1AuthRegisterPostApiArg = {
    registerRequest: RegisterRequest;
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
export type AccountDeleteRequest = {
    password: string;
};
export type AccountOut = {
    avatar_url: string | null;
    bio: string;
    created_at: string;
    display_name: string;
    email: string;
    id: string;
    role: string;
    username: string;
};
export type ProfilePatch = {
    bio?: string | null;
    display_name?: string | null;
};
export type AvatarOut = {
    avatar_url: string;
};
export type BodyPutAvatarApiV1AccountAvatarPut = {
    /** JPEG, PNG or WebP image, at most 2 MB */
    file: string;
};
export type PasswordChangeRequest = {
    current_password: string;
    new_password: string;
};
export type AdminUserOut = {
    created_at: string;
    display_name: string;
    id: string;
    role: string;
    status: string;
    username: string;
};
export type AdminUserPage = {
    items: AdminUserOut[];
    page: number;
    size: number;
    total: number;
};
export type ModerationLogEntryOut = {
    account_id: string;
    account_username: string;
    action: string;
    admin_id: string;
    admin_username: string;
    created_at: string;
    id: string;
    reason: string | null;
};
export type ModerationLogPage = {
    items: ModerationLogEntryOut[];
    next_cursor: string | null;
};
export type BlockRequest = {
    reason: string;
};
export type AuthResponse = {
    access_token: string;
    expires_in: number;
    token_type?: string;
    user: AccountOut;
};
export type LoginRequest = {
    identifier: string;
    password: string;
};
export type RegisterRequest = {
    display_name: string;
    email: string;
    password: string;
    username: string;
};
export const {
    useDeleteMyAccountApiV1AccountDeleteMutation,
    useGetAccountApiV1AccountGetQuery,
    useLazyGetAccountApiV1AccountGetQuery,
    usePatchAccountApiV1AccountPatchMutation,
    useDeleteAvatarApiV1AccountAvatarDeleteMutation,
    usePutAvatarApiV1AccountAvatarPutMutation,
    usePostPasswordApiV1AccountPasswordPostMutation,
    useListUsersEndpointApiV1AdminUsersGetQuery,
    useLazyListUsersEndpointApiV1AdminUsersGetQuery,
    useModerationLogEndpointApiV1AdminUsersModerationLogGetQuery,
    useLazyModerationLogEndpointApiV1AdminUsersModerationLogGetQuery,
    useBlockEndpointApiV1AdminUsersUserIdBlockPostMutation,
    useUnblockEndpointApiV1AdminUsersUserIdUnblockPostMutation,
    useLoginEndpointApiV1AuthLoginPostMutation,
    useRegisterEndpointApiV1AuthRegisterPostMutation,
} = injectedRtkApi;
