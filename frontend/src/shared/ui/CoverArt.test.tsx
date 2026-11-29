import { fireEvent, render, screen } from "@testing-library/react";

import { CoverArt } from "./CoverArt";
import { hueFromId, initialsOf } from "./coverArtPlaceholder";

const album = { mbid: "f5093c06", title: "Kid A", artistCredit: "Radiohead" };
const NAME = "Cover of Kid A by Radiohead";

test("offline artwork is a labelled local placeholder", () => {
  const { container } = render(<CoverArt {...album} coverUrl={null} />);

  expect(screen.getByRole("img", { name: NAME })).toHaveTextContent("KA");
  expect(container.querySelector("img")).toBeNull();
});

test("a failed image falls back, and a new url is tried again", () => {
  const { container, rerender } = render(<CoverArt {...album} coverUrl="/missing" />);
  fireEvent.error(screen.getByAltText(NAME));
  expect(container.querySelector("img")).toBeNull();

  rerender(<CoverArt {...album} coverUrl="/present" />);

  expect(screen.getByAltText(NAME)).toHaveAttribute("src", "/present");
});

test("placeholders are deterministic and handle any script", () => {
  expect(hueFromId(album.mbid)).toBe(hueFromId(album.mbid));
  expect(initialsOf("さよなら")).toBe("さ");
  expect(initialsOf("  ")).toBe("?");
});
