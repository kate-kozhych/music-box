import { albumSummary } from "@/test/catalog";

export const bobAuthor = {
  user_id: "user-bob",
  username: "bob",
  display_name: "Bob",
  avatar_url: null,
};

export function post(extra: Record<string, unknown> = {}) {
  return {
    id: "post-1",
    author: bobAuthor,
    body: "Spinning this all week",
    album: albumSummary(),
    created_at: "2026-11-30T10:00:00Z",
    edited: false,
    edited_at: null,
    hidden: false,
    hidden_reason: null,
    like_count: 2,
    comment_count: 0,
    liked_by_me: false,
    ...extra,
  };
}

export function comment(index: number, extra: Record<string, unknown> = {}) {
  return {
    id: `comment-${index}`,
    author: bobAuthor,
    body: `Comment ${index}`,
    created_at: "2026-11-30T11:00:00Z",
    deleted: false,
    edited: false,
    edited_at: null,
    hidden: false,
    hidden_reason: null,
    like_count: 0,
    liked_by_me: false,
    target_id: "post-1",
    target_type: "post",
    ...extra,
  };
}
