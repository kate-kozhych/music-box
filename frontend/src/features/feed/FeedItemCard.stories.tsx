import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";

import { FeedItemCard } from "./FeedItemCard";

const base = {
  id: "item-1",
  actor: { user_id: "u-1", username: "bob", display_name: "Bob Listener", avatar_url: null },
  album: {
    id: "album-1",
    mbid: "217ae580-5ebf-4f6c-8d59-f501525c8340",
    title: "Windowlicker",
    artist_credit: "Aphex Twin",
    year: 1999,
    type: "EP",
    cover_url: null,
  },
  rating: 4.5,
  created_at: "2026-11-30T09:00:00Z",
  like_count: 3,
  comment_count: 1,
  liked_by_me: false,
};

const meta = {
  component: FeedItemCard,
  title: "Feed/FeedItemCard",
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof FeedItemCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Review: Story = {
  args: {
    item: {
      ...base,
      verb: "REVIEW",
      object: { id: "r-1", type: "review", excerpt: "Warmer than I remembered.", edited: true },
    },
  },
};
export const Post: Story = {
  args: {
    item: {
      ...base,
      verb: "POST",
      rating: null,
      object: { id: "p-1", type: "post", excerpt: "Spinning this all week.", edited: false },
    },
  },
};
export const Rating: Story = {
  args: {
    item: {
      ...base,
      verb: "RATING",
      object: { id: "x", type: "rating", excerpt: "", edited: false },
    },
  },
};
export const Listen: Story = {
  args: {
    item: {
      ...base,
      verb: "DIARY",
      rating: null,
      object: { id: "d-1", type: "diary_entry", excerpt: "Late night, headphones.", edited: false },
    },
  },
};
