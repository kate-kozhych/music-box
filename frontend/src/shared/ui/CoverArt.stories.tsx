import type { Meta, StoryObj } from "@storybook/react-vite";

import { CoverArt } from "./CoverArt";

const meta = {
  component: CoverArt,
  title: "Catalog/CoverArt",
  args: {
    mbid: "217ae580-5ebf-4f6c-8d59-f501525c8340",
    title: "Windowlicker",
    artistCredit: "Aphex Twin",
    size: 200,
  },
} satisfies Meta<typeof CoverArt>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OfflineSleeve: Story = { args: { coverUrl: null } };
export const AnotherSleeve: Story = {
  args: {
    mbid: "e0209efa-b755-4d00-81f5-c1908545d695",
    title: "Utterances from Below",
    artistCredit: "Night Hag / Burial",
    coverUrl: null,
  },
};
export const BrokenImageFallsBack: Story = { args: { coverUrl: "/missing-cover.jpg" } };
