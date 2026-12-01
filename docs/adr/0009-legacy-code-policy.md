# ADR‑0009 — Legacy code policy and implementation independence

**Status:** Proposed · **Date:** 2026‑10‑18 (revised) · **Related:** `requirements.md` §10, `backlog.md` B‑00, B‑53 and §7, `implementation-plan.md` §6, LEGACY §7.5

## Context

The legacy code isn't authorized for distribution (confirmed, *Project Context*). The chosen architecture (ADR‑0001) repeats the legacy **service split** and two of its frameworks. The author also wrote the legacy code. Together, these raise the risk of the new code *looking like* the old code, even without any copying.

## Decision

1. Until written permission is obtained (OQ‑01 / B‑00), **no legacy source, tests, configuration, migrations or names are copied or adapted**. New code is written from the requirements, the ADRs and `implementation-plan.md`, without legacy files open.
2. **The implementation must differ from the legacy code by design.** The concrete differences (vertical slices, unit of work, opaque refresh tokens, outbox, per‑type likes, activity feed, new API surface and configuration names, and others) are listed in `implementation-plan.md` §6.2. Each one is justified technically, not cosmetically.
3. **Independence is measured:** a jscpd cross‑repository clone check against a read‑only export of the legacy code at every milestone (B‑53, NFR‑083). Target: zero clones of ≥ 50 tokens outside framework‑generated files.
4. If permission is granted, adapted parts are re‑shaped into the new structure, listed in a NOTICE file, and declared in the thesis (backlog §7).

## Consequences

- No time saving from legacy code is planned. Behavioural knowledge (rules, edge cases, known defects) is still reused, which is allowed (requirements §10.2, categories 1–2).
- The thesis can present the similarity results as evidence of independent implementation.
