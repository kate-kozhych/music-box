# Documentation audit

| Item | Value |
|---|---|
| Date | 2026-12-01 |
| Code state compared | branch `feat/frontend-accounts-catalog` at `f5edb47` (30 commits ahead of `origin/main` `0fc9903`), plus `compose.yaml`, `compose.dev.yaml`, `gateway/`, `Makefile`, `.github/workflows/ci.yml` and `contracts/openapi/*.json` |
| Scope | `README.md`; every file under `docs/` (requirements, permission matrix, architecture, ADRs, diagrams, API and database design, backlog, implementation plan, tech stack, diploma alignment, backend handoff, API examples); `gateway/`, `tools/`, `e2e/`, `load/`, `contracts/` and `packages/musicbox-common/` READMEs |
| Not changed | `AGENTS.md`, `CLAUDE.md`, `frontend/CLAUDE.md`, application code. The restricted legacy repositories were not opened; legacy facts come only from the existing documents (`LEGACY.md` lives outside this repository) |

**Method.** Each document was read once and its claims were checked against the code paths named in the table. Historical statements were not deleted: superseded text is struck through or labelled *Superseded*/*As designed* with the date and its replacement. Original requirements and Phase 3 rationale stay as written; implementation notes are added beside them.

**Evidence kinds used below.** *Mocked*: Jest/RTL with mocked HTTP. *Service suite*: pytest against real datastores in Compose. *Smoke*: `tools/smoke_api.py` through the gateway. *Browser*: headless Chrome driven through the DevTools protocol against a running stack. *Fresh build*: images built from source in that run. *Cached image*: dependency images reused from an earlier build. *Local CI equivalent*: the same commands as CI, run locally. *GitHub Actions*: a recorded remote run.

---

## 1. Issues and corrections

| # | Issue | Correction / status | Evidence / source | Remaining action |
|---|---|---|---|---|
| 1 | README status said the frontend was uncommitted, had no screens and was not served by the gateway | Rewritten as a dated 2026-12-01 status (B-32 on `main`, B-33–B-37 on the local branch, gateway serves the SPA). Updated again the same day after the merge (`948c298`) and B-38 | `git log origin/main..HEAD`; `gateway/Dockerfile` (`node:24-alpine` stage); `gateway/nginx.conf` SPA block | Update when B-38 is merged |
| 2 | README URL table described `/` as a landing page | Now describes the SPA with the `index.html` fallback | `gateway/nginx.conf` `location /` | — |
| 3 | README layout described the gateway "landing page", `e2e/`/`load/` as tools in use, and `contracts/` without the event schemas | Gateway line names the SPA build; `e2e/`/`load/` marked as placeholders; `contracts/events/` added | `gateway/Dockerfile`; `load/README.md`; `e2e/` has only `package.json` | — |
| 4 | README test commands omitted frontend lint, build and Storybook | Added `make lint-fe` and the `npm run build` / `build-storybook` line | `Makefile` `lint-fe`; `frontend/package.json` scripts | — |
| 5 | `gateway/README.md` said `/` was a landing page | Describes the SPA build stage, fallback, asset caching and `/api/` 404 | `gateway/nginx.conf` lines 66–90 | — |
| 6 | `backend-handoff.md` (2026-11-26) described stale clients, an uncommitted frontend and an API landing page | Kept as a historical record; added a dated status note and struck through the four superseded statements | Same as #1; `make contracts-check` | — |
| 7 | `backlog.md` §2 said B-32 was partial/uncommitted and named the pre-merge branch | Added a 2026-12-01 implementation update; marked the old sentence superseded; stated that M6's exit criterion is not yet evaluated | `git log`; PR #5 (`0fc9903`) | Record M6 acceptance after B-38/B-39 |
| 8 | Effort figures in `backlog.md` §6 and `implementation-plan.md` §8 read as current deadlines | Labelled as historical manual-effort estimates; no actual effort log exists | `backlog.md` §4 ("Status: pending") | Author to supply real effort data if the thesis compares estimates with actual effort |
| 9 | `implementation-plan.md` §9 said "not started" | Heading changed to "historical plan" with a status note; missing P4 outputs named | `docs/evaluation/` and `similarity-M1.md` do not exist | Produce or drop `baseline.md` and similarity reports (B-53) |
| 10 | `architecture.md` listed role change in `administration`, replies in `interactions` and REPLY notifications | Marked deferred / reserved | `backlog.md` B-25, B-26; `services/notification/src/notifier/notifications/__init__.py` (FOLLOW/LIKE/COMMENT only); Identity audit-log check constraint reserves `role_change` | — |
| 11 | `architecture.md` §8 and diagram 08 showed a `mailpit` profile, a single `migrate`/`seed` job with demo users, a `tools` profile for the RabbitMQ UI, `rabbitmq:4-management` and an `avatars` volume | Diagram source and embedded copy updated to `compose.yaml`; Mailpit labelled planned; a dated implementation note and "as implemented" totals added under the table | `compose.yaml` services, images and volumes; `compose.dev.yaml` ports | — |
| 12 | `architecture.md` §8 said the dev override runs a Vite dev server behind the gateway | Corrected: the dev server runs on the host and proxies to the gateway | `compose.dev.yaml` (no frontend service); `frontend/CLAUDE.md` commands | — |
| 13 | Diagram 02 listed "role" under administration; diagram 05 listed REPLY as a normal type | Labels marked deferred/reserved in the `.mmd` sources and the embedded copies (`architecture.md`, `database-design.md`); all ten embedded copies re-checked identical to their sources | `diff` of each include block against `docs/diagrams/*.mmd` | Render check with Mermaid CLI was not run |
| 14 | `diploma-alignment.md` rows 12, 15, 16 promise reply notifications, an SMTP channel, user search and Playwright/k6 as if delivered | "As implemented" notes added; Phase 3 text kept | `compose.yaml` (no SMTP service); backlog B-31; `e2e/`, `load/` READMEs | See decisions D2, D3 |
| 15 | Supervisor approval status unknown | Status row notes that no record of sending or approval exists | No ADR or file records an answer (B-00, P4-00) | Author to record the supervisor's answer, if any |
| 16 | Draft supervisor message (§5) mentions replies and MusicBrainz genres | Draft kept unchanged; note lists what to adjust if not yet sent | Albums store `genres` (`contracts/openapi/core.json`); genre browsing deferred (B-18) | See decision D3 |
| 17 | `tech-stack.md` listed versions only as "current major" and planned tools as if in use | Implementation note records pinned frontend versions; Playwright/k6 planned; Testcontainers and Mailpit unused | `frontend/package.json`; `e2e/package.json`; `compose.yaml` | — |
| 18 | `api-design.md` §5 described per-entity cache tags (`Album:{id}`) and optimistic like/rating mutations | Original kept as "as designed"; implemented coarse tags, the cross-tag invalidation map and the actual optimistic behaviour described | `frontend/src/api/cacheTags.ts`; `features/ratings/useAlbumRating.ts`; `features/interactions/useLike.ts` | — |
| 19 | Permission matrix rows AZ-05 and AZ-09 depend on deferred features | Notes added; rows kept as requirements | Backlog B-25, B-26; matrix line 69 already noted the deferral | Add tests if role change or owner deletion is ever built |
| 20 | `requirements.md` reads as if every Should story is delivered | Added an implementation note: original specification, deferrals listed in backlog §5 | `backlog.md` §5 | — |
| 21 | ADR-0001…0009 are implemented but still "Proposed" | Status kept; note added to `adr/README.md` | No recorded acceptance | See decision D1 |
| 22 | Name varies: "Music Box" (README, CLAUDE.md), "Musicbox 2.0" (all design documents), "musicbox" (wordmark, package and Compose names) | Not changed | Document titles; `frontend` wordmark; `pyproject.toml` names | See decision D4 |
| 23 | Broken links | None found: every relative Markdown link in the audited files resolves | Link check script over README and `docs/**/*.md` | Code paths quoted from `LEGACY.md` refer to the restricted repositories and are intentionally not resolvable here |
| 24 | `tools/`, `e2e/`, `load/`, `contracts/`, `packages/musicbox-common/` READMEs | Accurate; no change | `Makefile` `test-e2e`, `load-test`, `similarity` targets fail with explicit "added in B-4x/B-53" messages | — |

---

## 2. Validation evidence register

Reported results are listed with the commit and environment they apply to. A result is only as strong as its row; none of these establishes p95 latency, a completed accessibility or security audit, or GitHub Actions status for later commits.

| Claim | Commit | Environment and kind | Limitations |
|---|---|---|---|
| M5 backend suites: Core 654, Identity 134, Notification 112, 130 smoke checks | export of `45fd01c` | Service suites and smoke, as reported by the M5 handoff | Earlier session's report, not re-run in this audit |
| Erasure follow-up: Identity 138, Notification 114, 130 smoke checks | `de98e33`, `799fb56` | Service suites on real datastores with **cached** `mbm5snap` images and read-only source mounts | Fresh-image build failed (package download); Core/common not re-run |
| GitHub Actions green | `fd2883b`; PR #5 head `ae9bd7a` (CI run #12) | GitHub Actions | No remote run is known for any commit on `feat/frontend-accounts-catalog` |
| Gateway smoke 140/140 with SPA build | B-35 state of `feat/frontend-accounts-catalog` | Stack `mbfresh1129`, all images **freshly built** on 2026-11-29, gateway rebuilt per milestone | Registration rate limit makes repeated runs return 429 |
| Frontend B-37: 202 Jest tests (93 % lines), lint, Prettier, typecheck, build, Storybook build, codegen reproducibility, `contracts-check` | `f5edb47` | **Mocked** tests and a **local CI equivalent** on macOS with Node 26 (CI and the gateway image pin Node 24) | Not run on Node 24 locally; no GitHub Actions run |
| Notifications in a real browser: inbox, read-one/read-all, recipient isolation (404), guest 401, 60 s polling only when visible, cross-tab logout stops polling | `f5edb47` | **Browser**: headless Chrome against `mbfresh1129` | Hidden tab simulated by overriding `document.visibilityState`; Firefox and WebKit not available |
| Accessibility: axe 0 violations, no horizontal overflow at 360/768/1280/1920 px | `f5edb47` and earlier milestones, on the pages checked | **Browser** + axe-core | Automated subset of WCAG only; no manual screen-reader audit; B-39 not done |

---

## 3. Decisions for the author

| # | Decision | Options | Note |
|---|---|---|---|
| D1 | ADR status | Mark ADR-0001…0009 *Accepted* (author decision), or keep *Proposed* until the supervisor answers | Only the author can accept; nothing was changed |
| D2 | Notification channel claim | Implement the optional email channel (Could, Mailpit) or state in the thesis that only in-app notifications exist | The diploma description named SES email |
| D3 | Supervisor message | If unsent, update the draft (no replies, no genre browsing, no email); if sent, record the date and answer | `diploma-alignment.md` §5 |
| D4 | Product name | "Music Box", "Musicbox 2.0" or "musicbox" as the single name in the thesis and docs | Wordmark is lowercase "musicbox" |
| D5 | Replies, user search, role change | Keep deferred and report as limitations, or schedule after B-39 | Each is a Should/Must sub-item in `requirements.md` |

---

## 4. Unresolved diploma-evidence gaps

- **Performance:** no p95 measurement for feeds, catalog search, notification propagation or deletion; no D-1 dataset (B-40) and no k6 scripts (B-42).
- **End-to-end and accessibility:** no Playwright suite (B-41); axe checks were ad hoc browser runs; B-39 and a manual accessibility review are open.
- **Similarity evidence:** none. B-53 and B-44 were removed from scope by the author on 2026-12-02 and were not executed.
- **Update 2026-12-02 (Pass 1):** B-40 (demo seed, D-1 generator) and B-41 (Playwright suite with axe checks) now exist; see `evaluation/pass1.md`. Performance measurements remain Pass 2.
- **Effort and schedule:** no actual effort log; the M1 checkpoint (backlog §4) is unevaluated; capacity A-01 unconfirmed.
- **Approvals:** no recorded supervisor answer (B-00/P4-00) and no OQ-01 reuse answer.
- **Privacy:** ADR-0010 documents that historical erasure is not complete (retained outbox and replay caveats); no retention or security audit has been run.
- **Remote CI:** the frontend branch has never run on GitHub Actions; RAM/start-up baseline (P4-02) not measured.
