import type { Meta, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";

import { AlbumCard, AlbumGrid } from "./AlbumCard";

const albums = [
  ["217ae580-5ebf-4f6c-8d59-f501525c8340", "Windowlicker", "Aphex Twin", 1999, "EP", 4.5, 12],
  [
    "e0209efa-b755-4d00-81f5-c1908545d695",
    "Utterances from Below",
    "Night Hag / Burial",
    2023,
    "ALBUM",
    null,
    0,
  ],
  [
    "e609a38e-aad7-4626-8338-2cc439239f56",
    "Carnegie 25",
    "Buena Vista Social Club",
    2023,
    "ALBUM",
    3.5,
    1,
  ],
  [
    "0f4b1e2a-11aa-4c57-9e0f-5a4a0c2b7d31",
    "A very long album title that needs to be truncated in the grid",
    "Somebody & The Orchestra",
    2010,
    "ALBUM",
    4.0,
    3,
  ],
] as const;

const meta = {
  title: "Catalog/AlbumCard",
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Grid: Story = {
  render: () => (
    <AlbumGrid label="Sample albums">
      {albums.map(([mbid, title, artist, year, type, average, count]) => (
        <li key={mbid}>
          <AlbumCard
            album={{
              id: mbid,
              mbid,
              title,
              artist_credit: artist,
              year,
              type,
              cover_url: null,
              average,
              rating_count: count,
            }}
          />
        </li>
      ))}
    </AlbumGrid>
  ),
};
