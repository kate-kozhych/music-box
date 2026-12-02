import { screen } from "@testing-library/react";

import { json, serve } from "@/test/http";
import { renderApp, resetSession } from "@/test/renderApp";

beforeEach(() => {
  resetSession();
});

test.each([
  ["/posts/post-1", "/api/v1/posts/post-1"],
  ["/reviews/review-1", "/api/v1/reviews/review-1"],
  ["/diary/entry-1", "/api/v1/diary-entries/entry-1"],
  ["/albums/album-1", "/api/v1/albums/album-1"],
  ["/u/bob", "/api/v1/users/bob"],
])("NFR-053 a failed page load at %s still has one h1 and a retry", async (path, api) => {
  serve((call) =>
    call.url === api
      ? json(503, { code: "service_unavailable", status: 503 })
      : json(200, { items: [], next_cursor: null, count: 0 }),
  );
  renderApp(path);
  const heading = await screen.findByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent("Something went wrong on our side");
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
});
