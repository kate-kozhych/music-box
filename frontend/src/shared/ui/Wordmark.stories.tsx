import type { Meta, StoryObj } from "@storybook/react-vite";

import { Wordmark } from "./Wordmark";

const meta = { component: Wordmark, title: "Brand/Wordmark" } satisfies Meta<typeof Wordmark>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Small: Story = { args: { size: "sm" } };
export const Medium: Story = { args: { size: "md" } };
export const Hero: Story = { args: { size: "lg" } };
