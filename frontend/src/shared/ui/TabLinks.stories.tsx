import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";

import { TabLinks } from "./TabLinks";

const meta = {
  component: TabLinks,
  title: "Primitives/TabLinks",
  args: {
    label: "Search in",
    active: "albums",
    tabs: [
      { id: "albums", label: "Albums", to: "/search?q=burial" },
      { id: "users", label: "People", to: "/search?type=users&q=burial" },
    ],
  },
  decorators: [
    (Story) => (
      <MemoryRouter initialEntries={["/search?q=burial"]}>
        <Story />
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof TabLinks>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FirstActive: Story = {};
export const SecondActive: Story = { args: { active: "users" } };
