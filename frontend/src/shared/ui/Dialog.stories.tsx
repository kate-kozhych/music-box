import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { TextField } from "./TextField";

function Example() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Open dialog
      </Button>
      {open && (
        <Dialog
          title="Log a listen"
          description="Windowlicker"
          onClose={() => {
            setOpen(false);
          }}
        >
          <TextField label="Listened on" type="date" defaultValue="2026-11-30" />
          <Button
            variant="ghost"
            onClick={() => {
              setOpen(false);
            }}
          >
            Cancel
          </Button>
        </Dialog>
      )}
    </>
  );
}

const meta = { title: "Primitives/Dialog" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = { render: () => <Example /> };
