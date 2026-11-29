import type { Preview } from "@storybook/react-vite";

import "../src/shared/tokens.css";

const preview: Preview = {
  parameters: {
    a11y: { test: "error" },
    backgrounds: { disable: true },
    layout: "padded",
  },
};

export default preview;
