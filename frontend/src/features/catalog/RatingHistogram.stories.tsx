import type { Meta, StoryObj } from "@storybook/react-vite";

import { RatingHistogram } from "./RatingHistogram";

const meta = {
  component: RatingHistogram,
  title: "Catalog/RatingHistogram",
} satisfies Meta<typeof RatingHistogram>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rated: Story = { args: { distribution: [0, 1, 0, 2, 3, 6, 9, 7, 4, 2] } };
export const Unrated: Story = { args: { distribution: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } };
