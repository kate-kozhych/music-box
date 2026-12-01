import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { StarRating } from "./StarRating";

function Interactive({ initial, clearLabel }: { initial: number | null; clearLabel?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <StarRating
      label="Your rating"
      value={value}
      onChange={setValue}
      {...(clearLabel === undefined ? {} : { clearLabel })}
    />
  );
}

const meta = { title: "Primitives/StarRating" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const HalfStars: Story = { render: () => <Interactive initial={3.5} /> };
export const Unrated: Story = { render: () => <Interactive initial={null} /> };
export const OptionalInForms: Story = {
  render: () => <Interactive initial={null} clearLabel="No rating" />,
};
export const Disabled: Story = {
  render: () => <StarRating label="Your rating" value={4} onChange={() => {}} disabled />,
};
