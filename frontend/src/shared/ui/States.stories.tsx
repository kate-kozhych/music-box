import type { Meta, StoryObj } from "@storybook/react-vite";

import { DegradedNotice, EmptyState, ErrorState, LoadingState, SkeletonGrid } from "./States";
import { Button } from "./Button";

const meta = { title: "Feedback/States" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = { render: () => <LoadingState label="Loading albums" delayMs={0} /> };
export const LoadingGrid: Story = { render: () => <SkeletonGrid items={6} delayMs={0} /> };
export const Empty: Story = {
  render: () => (
    <EmptyState
      title="Your diary is empty"
      description="Search albums to start your diary."
      action={<Button>Search albums</Button>}
    />
  ),
};
export const Failed: Story = {
  render: () => (
    <ErrorState
      title="Can't reach musicbox"
      description="Check your connection and try again."
      onRetry={() => {}}
    />
  ),
};
export const Degraded: Story = {
  render: () => (
    <DegradedNotice>Some results may be missing while MusicBrainz is unavailable.</DegradedNotice>
  ),
};
