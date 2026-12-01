import type { Meta, StoryObj } from "@storybook/react-vite";
import { createRef } from "react";

import { ReasonDialog } from "./ReasonDialog";
import type { SubmitOutcome } from "./ReasonDialog";

const meta = {
  component: ReasonDialog,
  title: "Moderation/ReasonDialog",
  args: {
    title: "Hide Bob's post?",
    description:
      "Hidden content disappears for everyone except its author and admins. The author sees your reason.",
    confirmLabel: "Hide",
    busyLabel: "Hiding…",
    reasonHint: "Required, up to 500 characters. Shown to the author.",
    openerRef: createRef<HTMLButtonElement>(),
    onSubmit: (): Promise<SubmitOutcome> => Promise.resolve("done"),
    onClose: () => {},
  },
} satisfies Meta<typeof ReasonDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithReason: Story = {};

export const Confirmation: Story = {
  args: {
    title: "Restore Bob's post?",
    description: "It becomes visible again to everyone who could see it before.",
    confirmLabel: "Restore",
    busyLabel: "Restoring…",
    variant: "primary",
    reasonHint: undefined,
  },
};

export const Refused: Story = {
  args: {
    title: "Block @eve?",
    confirmLabel: "Block",
    busyLabel: "Blocking…",
    onSubmit: (): Promise<SubmitOutcome> =>
      Promise.resolve({
        message: "This is the last active administrator, so the account can't be blocked.",
        settled: true,
      }),
  },
};
