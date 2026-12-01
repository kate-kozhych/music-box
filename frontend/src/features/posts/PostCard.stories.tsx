import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";

import { PostCard } from "./PostCard";

const post = {
  id: "post-1",
  author: { user_id: "u-1", username: "bob", display_name: "Bob Listener", avatar_url: null },
  body: "Spinning this all week.\nhttps://example.com stays plain text.",
  album: {
    id: "album-1",
    mbid: "217ae580-5ebf-4f6c-8d59-f501525c8340",
    title: "Windowlicker",
    artist_credit: "Aphex Twin",
    year: 1999,
    type: "EP",
    cover_url: null,
  },
  created_at: "2026-11-30T10:00:00Z",
  edited: true,
  edited_at: "2026-11-30T11:00:00Z",
  hidden: false,
  hidden_reason: null,
  like_count: 4,
  comment_count: 2,
  liked_by_me: false,
};

const meta = {
  component: PostCard,
  title: "Posts/PostCard",
  args: { post },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof PostCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithAlbum: Story = {};
export const TextOnly: Story = { args: { post: { ...post, album: null, edited: false } } };
export const HiddenForAuthor: Story = {
  args: { post: { ...post, hidden: true, hidden_reason: "Spam" } },
};
