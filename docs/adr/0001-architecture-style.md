# ADR‑0001 — Architecture style: three coarse‑grained microservices

**Status:** Proposed · **Date:** 2026‑10‑18 · **Related:** requirements §3, §8.2, §12.2; LEGACY §6.5, §8; `diploma-alignment.md`

## 1. Context

Confirmed facts:

- The submitted thesis title is *"Projektowanie i implementacja platformy społecznościowej w architekturze mikroserwisów z interfejsem SPA"*. The description promises Clean Architecture, independent services that communicate **asynchronously**, JWT with refresh and revocation, RBAC, Component Driven Development, and Docker/Compose. It names exactly three backend services (Musicbox, User Management, Notification) plus a React SPA (`Praca dyplomowa.docx`).
- The legacy system already has that split, but with severe integration defects: an unauthenticated email lookup, stale permissions, silent message loss, three coupled Compose projects and mandatory AWS (LEGACY §3.3, §6).
- Phase 2 estimated ≈ 81–106 developer‑days of work against ≈ 85–95 days of capacity, *before* any distributed‑system overhead (backlog §6).
- The legacy code can't be copied without authorization (requirements §10), so every option means writing new code.

## 2. Options

| Criterion | **A.** Strict legacy split (same 3 services, same stacks and responsibilities, mandatory S3/SES) | **B.** Modular monolith (one Django or FastAPI app) | **C.** Three coarse‑grained services along bounded contexts (recommended) |
|---|---|---|---|
| Matches the thesis title | ✅ | ❌ Title and core assumption change (formal procedure) | ✅ |
| Matches the described services | ✅ fully | ❌ | ✅ Same three services, redrawn responsibilities |
| Extra effort vs B | ≈ +25–30 days (cloud adapters, cross‑service feed, email pipeline) | baseline | ≈ **+10–13 days** (§4) |
| Data consistency | Eventual everywhere, including the feed (cross‑service joins) | ACID everywhere | ACID inside each context; eventual only at 3 well‑defined seams |
| Feed implementation | Hard: content and the social graph sit in different services | Easy | Easy: all feed sources live in one service |
| Local reproducibility | Weak without AWS | Strong | Strong (no cloud; one Compose project) |
| Academic value for **this** title | High topic fit, weak engineering story | High engineering value, but a different thesis | High: shows *how to draw service boundaries well* and fixes the legacy integration defects with measured results |
| Risk of an unfinished product | High | Low | Medium (mitigated by the scope plan in §5) |

Rewriting is mandatory in every option (ADR‑0009). So the choice is about *which* design to write, not whether to rewrite.

## 3. Decision

**Option C.** Three services, each owning its data, plus a gateway and a SPA:

1. **Identity Service** (successor of User Management): accounts, credentials, tokens, profile master data, avatars, user administration.
2. **Musicbox Core Service** (successor of Musicbox): music catalog, ratings, reviews, diary, posts, comments, likes, follows, unified feed, content moderation. It's internally modular (Django apps with enforced import contracts).
3. **Notification Service**: consumes domain events and stores and serves in‑app notifications. Email is an optional channel.

Boundaries follow **consistency needs**. Everything the feed and aggregates must join or count transactionally stays in Core. Only identity (security‑critical, a different change rate) and notifications (asynchronous by nature, a different data shape) are separated. That's the main argument against splitting further (for example a separate catalog or feed service). It would add network hops and eventual consistency where the requirements need joins (FR‑042…044, FR‑034).

## 4. Consequences

- **Additional work vs a monolith** (backlog v0.2): shared library B‑46 (M); gateway B‑47 (S); messaging spine with outbox, relays, consumers, DLQ and contract tests B‑48 (M); projections B‑49 (M); separate Notification Service B‑51 (S); distributed‑flow tests B‑52 (S); larger Compose B‑02 (M → L). **Total ≈ 10–13 days** (lower bound to midpoint). The first Phase 3 draft estimated 15–19 days; folding contract tests into B‑48 and reducing B‑52 brought it down.
- Requirements that assumed one database transaction across contexts must change to *eventual consistency with bounded delay* (applied in requirements v0.2: DR‑44, DR‑70, NFR‑079, NFR‑080, US‑009, US‑036; see `implementation-plan.md` §7).
- The thesis gains measurable evaluation dimensions: event latency, behaviour when a service is down, and the effect of the boundary choice compared with the legacy system.

## 5. Making it fit the schedule (confirmed scope consequence)

With +10–13 days on top of the Phase 2 backlog, the plan clearly exceeds the capacity (≈ 85–95 days). Therefore:

1. **Items are deferred up front** (backlog v0.2 §5): genre browsing, "listen on" links, S3 adapter, usability study, user search, artist page, favourites, comment replies, content‑owner comment deletion and the role‑change API/UI. **Avatars and the explore (global) feed are kept**, because the submitted thesis description names them.
2. The email channel in Notification is **Could** (Mailpit only).
3. If B‑00 authorizes adapting legacy User Service code, M1 can shrink by ≈ 3–5 days. **Not planned on.**

**Resulting estimate (backlog v0.2 §6): ≈ 88.5 days (lower bounds) to ≈ 117 days (midpoints), against ≈ 85–95 days of capacity.** For comparison, a modular monolith with the same scope comes to ≈ 79–104 days. **Keeping the title therefore costs about 10–13 days, and the plan only fits if most items land near their lower estimates.** That's a real risk, not a rounding issue. It's accepted here because the title, and the thesis's central claim, are microservices. But it makes the checkpoint in §6 mandatory. The schedule check is in `backlog.md` §4 and §6.

## 6. Fallback (decision checkpoint)

If, at the end of M1 (the vertical slice in backlog §4), the actual velocity puts the Must scope more than 10 % over capacity even after the reductions in `architecture.md` §10.2, **ask the supervisor about Option B**. Core already holds every content module, so a fallback means re‑implementing the Identity slices as a Django app inside Core, merging Notification as another app, and replacing events with in‑process handlers. That's ≈ 1–2 weeks of work, so the fallback only pays off if it's taken **at the checkpoint, not later**. It needs the title change described in `diploma-alignment.md` §4. If your real capacity turns out to be ≤ 90 days, take this decision at the start of Phase 4 instead (backlog §6). **Assumption:** the faculty allows a title change at that point. Verify this with the supervisor early.
