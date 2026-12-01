import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";

import { NotificationRow } from "./NotificationRow";
import { UnreadBadge } from "./UnreadBadge";

const actor = { user_id: "u-1", username: "bob", display_name: "Bob Listener", avatar_url: null };

const meta = {
  component: NotificationRow,
  title: "Notifications/NotificationRow",
  decorators: [
    (Story) => (
      <MemoryRouter>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, maxWidth: "48rem" }}>
          <Story />
        </ul>
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof NotificationRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const UnreadComment: Story = {
  args: {
    notification: {
      id: "n1",
      type: "COMMENT",
      actor,
      target: {
        type: "comment",
        id: "c1",
        parent_type: "post",
        parent_id: "p1",
        excerpt: "Great pick, the B-side is the real find.",
      },
      created_at: "2026-12-01T10:00:00Z",
      read: false,
    },
  },
};
export const ReadFollow: Story = {
  args: {
    notification: {
      id: "n2",
      type: "FOLLOW",
      actor,
      target: { type: "user", id: "u-1" },
      created_at: "2026-11-30T10:00:00Z",
      read: true,
    },
  },
};
export const UnavailableTarget: Story = {
  args: {
    notification: {
      id: "n3",
      type: "LIKE",
      actor: { user_id: "u-2", username: null, display_name: null, avatar_url: null },
      target: { type: "diary_entry", id: "d1" },
      created_at: "2026-11-29T10:00:00Z",
      read: false,
    },
  },
};

export const Badges: Story = {
  args: UnreadComment.args,
  render: () => (
    <li style={{ display: "flex", gap: "1.5rem", alignItems: "center" }}>
      Notifications <UnreadBadge count={3} />
      Notifications <UnreadBadge count={150} />
    </li>
  ),
};
