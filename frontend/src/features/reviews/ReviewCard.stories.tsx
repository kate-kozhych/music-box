import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";

import { ReviewCard } from "./ReviewCard";

const review = {
  id: "review-1",
  author: { user_id: "u-1", username: "bob", display_name: "Bob Listener", avatar_url: null },
  body: "Glitchy, gorgeous and much warmer than I remembered.\nThe B-side is the real find.",
  rating: 4.5,
  created_at: "2026-11-01T10:00:00Z",
  edited: false,
  hidden: false,
  hidden_reason: null,
  truncated: false,
  like_count: 12,
  comment_count: 3,
  album: {
    id: "album-1",
    mbid: "217ae580-5ebf-4f6c-8d59-f501525c8340",
    title: "Windowlicker",
    artist_credit: "Aphex Twin",
    cover_url: null,
  },
};

const meta = {
  component: ReviewCard,
  title: "Reviews/ReviewCard",
  args: { review },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof ReviewCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithAlbum: Story = {};
export const OnAlbumPage: Story = { args: { showAlbum: false } };
export const Truncated: Story = { args: { review: { ...review, truncated: true, rating: null } } };
export const HiddenForAuthor: Story = {
  args: { review: { ...review, hidden: true, hidden_reason: "Spoilers", edited: true } },
};
