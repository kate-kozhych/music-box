import type { Preview } from "@storybook/react-vite";
import { createElement } from "react";
import { Provider } from "react-redux";

import { store } from "../src/app/store";

import "../src/shared/tokens.css";

const preview: Preview = {
  parameters: {
    a11y: { test: "error" },
    backgrounds: { disable: true },
    layout: "padded",
  },
  decorators: [(Story) => createElement(Provider, { store }, createElement(Story))],
};

export default preview;
