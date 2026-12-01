import type { Meta, StoryObj } from "@storybook/react-vite";

import { Avatar } from "./Avatar";

const meta = {
  component: Avatar,
  title: "Primitives/Avatar",
  args: { name: "Ann Listener", seed: "user-ann", url: null },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Placeholder: Story = { args: { size: "lg" } };
export const Small: Story = { args: { size: "sm", seed: "user-bob", name: "Bob" } };
export const BrokenImageFallsBack: Story = { args: { size: "md", url: "/missing-avatar.png" } };
