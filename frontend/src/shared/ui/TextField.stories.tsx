import type { Meta, StoryObj } from "@storybook/react-vite";

import { TextField } from "./TextField";

const meta = {
  component: TextField,
  title: "Primitives/TextField",
  args: { label: "Username" },
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithHint: Story = { args: { hint: "3–30 letters, digits or underscores." } };
export const WithError: Story = {
  args: { defaultValue: "ab", error: "Use 3–30 letters, digits or underscores." },
};
