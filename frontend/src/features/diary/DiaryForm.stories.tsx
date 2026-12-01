import type { Meta, StoryObj } from "@storybook/react-vite";

import { DiaryForm } from "./DiaryForm";

const meta = {
  component: DiaryForm,
  title: "Diary/DiaryForm",
  args: {
    mode: "create",
    initial: { listened_on: "2026-11-30", rating: null, note: "", visibility: "public" },
    currentAlbumRating: 3.5,
    busy: false,
    onSubmit: () => {},
    onCancel: () => {},
  },
} satisfies Meta<typeof DiaryForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NewListen: Story = {};
export const PrivateWithRating: Story = {
  args: {
    initial: { listened_on: "2026-11-30", rating: 4, note: "Late night", visibility: "private" },
  },
};
export const Editing: Story = {
  args: {
    mode: "edit",
    initial: { listened_on: "2026-11-20", rating: 4.5, note: "Second spin", visibility: "public" },
  },
};
