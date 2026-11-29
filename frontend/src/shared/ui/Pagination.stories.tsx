import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";

import { Pagination } from "./Pagination";

const meta = {
  component: Pagination,
  title: "Primitives/Pagination",
  args: { page: 2, pageCount: 5, label: "Search result pages" },
  decorators: [
    (Story) => (
      <MemoryRouter initialEntries={["/search?q=burial&page=2"]}>
        <Story />
      </MemoryRouter>
    ),
  ],
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Middle: Story = {};
export const FirstPage: Story = { args: { page: 1 } };
export const LastPage: Story = { args: { page: 5 } };
