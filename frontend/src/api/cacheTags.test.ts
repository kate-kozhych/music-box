import { coreInvalidation } from "@/api/cacheTags";
import { coreApi } from "@/api/generated/coreApi";

test("every Core mutation declares which cached views it invalidates", () => {
  const mutations = Object.entries(coreApi.endpoints)
    .filter(([, endpoint]) => "useMutation" in endpoint)
    .map(([name]) => name)
    .sort();

  expect(Object.keys(coreInvalidation).sort()).toEqual(mutations);
});

test("rating an album refreshes album aggregates and the feed", () => {
  expect(coreInvalidation.albumsRatingUpdate).toEqual(
    expect.arrayContaining(["ratings", "catalog", "feed"]),
  );
});
