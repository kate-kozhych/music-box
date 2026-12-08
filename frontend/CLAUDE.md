# Music Box frontend

Instructions for work inside `frontend/`. The root `CLAUDE.md` and repository rules still apply
and take precedence; this file only adds frontend specifics.

## Sources of truth

- Stories and acceptance criteria: `../docs/requirements.md` (US-001…US-043, NFR-050…NFR-056).
- Who may do what: `../docs/permission-matrix.md`.
- Endpoints, errors, pagination and frontend notes: `../docs/api-design.md` §1–§5.
- Backlog scope: `../docs/backlog.md` (B-32 foundation, B-33…B-39 screens).
- Executable API contracts: `../contracts/openapi/*.json`.

Link to these instead of restating them. If a screen needs something the contracts do not
offer, stop and report it; never invent a backend capability. Not available today:
favourites, replies, role changes, a global popular-reviews list and a per-album ratings
list. User search (`/search?type=users`), artist pages (`/artists/:artistId`) and the
top-rated Discover ranking (`/?sort=top_rated`) exist since 2026-12-04. "My diary" is `/users/{username}/diary`.

## Product and access

- Guests browse Discover, Explore, Search, albums, reviews, posts and public profiles.
- Writes, the home feed, the private diary view, notifications, settings and admin need a
  session; admin pages also need role `ADMIN`. Guards live in `src/app/routing/guards.tsx`.
- Routes not built yet render `PendingPage`: an honest unfinished state, never mock data
  presented as live.
- Keep the return URL when redirecting to login (`src/app/routing/returnTo.ts` accepts only
  same-origin paths).

## Design direction

- Black/charcoal is the primary theme. Do not add a light "paper" theme.
- Layered dark surfaces (`--color-bg` → `--color-surface` → `-raised` → `-overlay`), readable
  hierarchy and one restrained warm accent. All colours come from `src/shared/tokens.css`;
  `tokens.test.ts` enforces contrast (text ≥ 4.5:1, UI ≥ 3:1).
- Artwork leads browsing. Offline albums use the deliberate record-sleeve placeholder in
  `CoverArt`; keep it recognisable and deterministic per MBID.
- Wordmark: lowercase "musicbox" in Mr Dafoe (`Wordmark`). Body and UI type: Source Sans 3
  (variable, weights via `--weight-*` tokens; tabular figures for counts and dates).
- Fonts are self-hosted under `src/assets/fonts/<family>/` with their `OFL.txt`. Any new font
  must have a verified licence that permits self-hosting, and its licence file must ship
  beside it. No font CDNs (the gateway CSP only allows `'self'`).
- A personal music journal with familiar album and social browsing. Do not clone Spotify or
  Letterboxd branding, and never add play, queue or streaming controls.
- Responsive: top navigation from 768 px, bottom navigation below it. No horizontal scrolling
  at 360, 768, 1280 and 1920 px. Touch targets ≥ 24 px (we use 44 px).
- Visible focus on everything, a skip link first, landmarks, one `h1` per page, and
  `prefers-reduced-motion` respected.

## Architecture

- React 19, TypeScript (strict), Vite, Redux Toolkit/RTK Query, React Router 7,
  react-hook-form + yup, Jest + Testing Library, Storybook 9.
- `src/api/generated/*` is produced by `npm run codegen` from `openapi-config.cts`. Never edit
  it by hand. Regenerate after contract changes and commit the result.
- Hand-written API code stays outside `generated/`: `*EmptyApi.ts` (slices),
  `baseQuery.ts` (auth and refresh), `cacheTags.ts` (cross-tag invalidation; its test fails
  when a new mutation has no entry), `problem.ts` (RFC 9457 error mapping).
- `src/app`: store, routes, layout, guards. `src/features/<area>`: screens and logic.
  `src/shared/ui`: primitives (`Button`, `TextField`, `CoverArt`, `AlbumCard`, `States`,
  `PageHeader`, `Wordmark`, `Icon`). Reuse them before writing new ones.
- Every data view shows loading (after 300 ms), empty and error states from `States.tsx`;
  `QueryErrorState` maps 401/403/404/5xx/`catalog_unavailable`.

## Session rules (do not regress)

- The access token lives only in `src/api/tokenStore.ts` memory. The refresh token is the
  HttpOnly cookie; refresh and logout send `X-CSRF: 1`.
- Refresh is single-flight per tab and serialised across tabs with the Web Lock
  `musicbox-refresh`. Logout takes the same lock.
- Epoch and subject guards: a response or refresh from an ended session, or a token for a
  different user, is discarded. Login, logout and session switches reset every RTK Query
  cache.
- Only authenticated requests trigger a refresh; `/auth/*` calls and guest 401s never do.
  Failed logins are not retried.
- A 5xx or network failure never ends a valid session: boot shows the "couldn't restore"
  state with Retry instead.
- Tabs follow each other through the `musicbox-session` BroadcastChannel.

## Coding conventions

- No comments or docstrings in new code; keep licence files, generated headers and required
  tool directives.
- Semantic, native controls first; ARIA only where needed. Errors linked with
  `aria-describedby`.
- CSS Modules plus tokens; no hard-coded colours outside `tokens.css` and artwork styles.
- Prefer classes. The gateway CSP has `style-src 'self'` without `'unsafe-inline'`, so `style`
  attributes in markup, `setAttribute("style", …)` and `<style>` blocks are blocked. React's
  `style` prop goes through the CSSOM, which the CSP allows (verified in Chrome against the
  gateway build); keep it to per-item values such as the `--sleeve-hue` custom property.
- Tests name the requirement they cover (`US-003 …`, `NFR-055 …`). Every fix gets a test.
- Every shared UI component gets Storybook stories.

## Commands

```bash
npm ci
npm run codegen          # regenerate clients from ../contracts/openapi
npm run lint             # ESLint (jsx-a11y, hooks), zero warnings
npm run format:check
npm run typecheck
npm test                 # Jest; npm run test:coverage enforces 60 %
npm run build
npm run build-storybook
MUSICBOX_GATEWAY_URL=http://localhost:8080 npm run dev   # proxies /api and /media
```

From the repository root: `make lint`, `make test-fe`, `make contracts`, `make contracts-check`.
Codegen reproducibility: `npm run codegen && git diff --exit-code -- src/api/generated`.

## Boundaries

- Do not change backend services, contracts, migrations, Compose or gateway files, or any
  other documentation, without explicit authorisation. Report required follow-ups instead.
- Preserve unrelated staged and unstaged files and stashes.
- Commit coherent increments with the owner's identity, staging explicit paths only. Pushing
  needs a task-specific instruction.
