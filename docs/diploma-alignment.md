# Musicbox 2.0 — Alignment with the Submitted Diploma Description

| Item | Value |
|---|---|
| Source | `Praca dyplomowa.docx` (submitted topic and description) |
| Status | Proposal for discussion with the supervisor. **Nothing has been changed with the university yet.** *Note (2026-12-01):* the repository holds no record that the §5 message was sent or answered; supervisor approval is therefore unconfirmed |
| Related | ADR‑0001, ADR‑0002, `architecture.md` §1, `tech-stack.md` |

**Assumption [A]:** the faculty distinguishes between the **title** (which needs a formal change procedure) and the **description/scope** (which the supervisor can approve). Check the faculty rules. This document doesn't claim to know them.

---

## 1. Commitment‑by‑commitment comparison

| # | Commitment in the submitted description | Phase 3 design | Status | Approval |
|---|---|---|---|---|
| 1 | Title: social platform **in a microservice architecture with a SPA** | Three microservices + SPA (ADR‑0001) | ✅ Kept | None |
| 2 | Twitter‑inspired web application | A music‑oriented social network (Letterboxd + Twitter/X): posts, follows, likes, comments and a feed are kept; albums, ratings, reviews and a diary are added | 🔶 **Domain changed** | **Supervisor** (scope) |
| 3 | Clean Architecture | Ports and adapters in Identity and Notification; service/selector layering with enforced import contracts in the Django Core | ✅ Kept (pragmatic in Django, explained in the thesis) | None |
| 4 | Independent services communicating **asynchronously** | RabbitMQ events with an outbox, idempotent consumers and DLQ; no synchronous calls between services at request time | ✅ Kept, made stronger | None |
| 5 | JWT with refresh and revocation | Access JWT + rotating refresh with reuse detection; revocation by JTI and per‑user timestamp in Redis | ✅ Kept | None |
| 6 | Shared `JWT_SECRET_KEY` | EdDSA key pair, public key distributed through JWKS | 🔷 Improved | Inform |
| 7 | RBAC | Roles USER/ADMIN + a permission map + ownership policies; `MODERATOR`/groups removed | 🔷 Simplified | Inform |
| 8 | Component Driven Development (Storybook) | Kept: Storybook for all shared UI components | ✅ Kept | None |
| 9 | Docker + Docker Compose, separate dev and prod stages | One Compose project, multi‑stage Dockerfiles with dev/prod targets | ✅ Kept | None |
| 10 | Musicbox: DRF + MySQL + Celery + Redis; pages, posts, follows, tags | Core: DRF (5.2 LTS) + MySQL (8.4 LTS) + Celery + Redis. Pages → removed; tags → MusicBrainz genres; follows → user‑to‑user; new catalog/ratings/reviews/diary/feed | 🔶 Same stack, responsibilities changed | **Supervisor** (part of #2) |
| 11 | User Management: FastAPI + PostgreSQL + Redis; registration, login, avatars (**AWS S3**), RBAC | Identity: the same stack and responsibilities. Avatars on a local volume by default; the S3 adapter is optional | 🔷 AWS optional | Inform (local run requirement) |
| 12 | Notification: Python + RabbitMQ + MongoDB + **AWS SES**; asynchronous **email** notifications | Same stack plus FastAPI. **In‑app** notifications (follow, like, comment, reply); email only as an optional channel via a local SMTP catcher; SES not used. *As implemented:* FOLLOW/LIKE/COMMENT in‑app notifications; replies are deferred and no email channel or SMTP catcher exists | 🔶 **Channel changed** | **Supervisor** |
| 13 | React + TypeScript, Vite, Redux Toolkit, RTK Query, React Router v6 | Kept; React Router 7 (compatible API) | 🔷 Version | None |
| 14 | Formik + Yup | **React Hook Form** + Yup (Formik is in maintenance mode). Formik can stay if the supervisor prefers, with React 18 | 🔷 Library swap | Inform (or keep Formik) |
| 15 | Jest + React Testing Library | Kept; Playwright (E2E, accessibility) and k6 (load) added. *As implemented:* Jest + RTL and a Playwright + axe browser suite (B‑41, `e2e/`) are used; k6 (B‑42) has no scripts | ✅ Kept + additions | None |
| 16 | Responsive UI; logged‑in vs guest states; global and private board; profile; search | Kept: explore feed (global), home feed (private), profile, album/user search. *As implemented:* album search only; user search (B‑31) is deferred | ✅ Kept | None |

Legend: ✅ unchanged · 🔷 technical refinement (inform the supervisor) · 🔶 content change (needs explicit approval).

## 2. Changes that need explicit approval

1. **Domain:** from a generic Twitter‑like platform to a **music‑oriented** social platform with integration of an external metadata source (MusicBrainz). The title still fits ("platforma społecznościowa").
2. **Notifications:** from asynchronous **email** (AWS SES) to asynchronous **in‑app** notifications, with an optional email channel.
3. **Responsibilities of the Musicbox service:** pages and tags are removed; the music catalog, ratings, reviews, diary and unified feed are added.

## 3. Changes to report (no approval expected)

Versions (Django 5.2 LTS, MySQL 8.4 LTS, RabbitMQ 4, React 19/Router 7); EdDSA instead of a shared secret; AWS S3/SES optional (local run requirement); Formik → React Hook Form; added testing tools; the gateway; the transactional outbox.

## 4. Only if the fallback is triggered (ADR‑0001 §6)

Switching to a modular monolith would **change the title** (e.g. *"…w architekturze modularnego monolitu…"*) and the central assumption #4. That needs the formal procedure. Ask the supervisor **now** whether, and until when, a title change would still be possible. That keeps the fallback realistic.

---

## 5. Draft message to the supervisor (Polish)

*Note (2026-12-01):* the draft below is unchanged from Phase 3. If it has not been sent yet, adjust it to the implemented scope before sending: replies ("odpowiedź") are deferred, genres are stored on albums but genre browsing is deferred, and the optional email channel is not implemented.

> **Temat:** Doprecyzowanie zakresu pracy dyplomowej — Musicbox 2.0
>
> Szanowny Panie Promotorze / Szanowna Pani Promotor,
>
> chciałabym doprecyzować zakres części praktycznej pracy *„Projektowanie i implementacja platformy społecznościowej w architekturze mikroserwisów z interfejsem SPA"*, **bez zmiany tytułu**.
>
> **Proponowane zmiany zakresu:**
> 1. Platforma zachowuje model społecznościowy (posty, obserwowanie, polubienia, komentarze, tablica), ale otrzymuje **profil muzyczny**: katalog albumów i artystów zasilany z zewnętrznego API **MusicBrainz** (z cache'owaniem, limitem zapytań i trybem offline), oceny i recenzje albumów, dziennik odsłuchów oraz ujednoliconą tablicę aktywności.
> 2. Serwis powiadomień pozostaje asynchronicznym mikroserwisem (RabbitMQ + MongoDB), ale zamiast wysyłki e‑mail przez AWS SES realizuje **powiadomienia w aplikacji** (obserwowanie, polubienie, komentarz, odpowiedź); kanał e‑mail pozostaje opcjonalny (lokalny serwer SMTP).
> 3. Z serwisu Musicbox usuwam „strony" i dowolne tagi; zastępują je katalog muzyczny i gatunki z MusicBrainz.
>
> **Bez zmian:** trzy mikroserwisy (Musicbox — Django REST Framework + MySQL + Celery + Redis; User Management — FastAPI + PostgreSQL + Redis; Notification — Python + RabbitMQ + MongoDB), komunikacja asynchroniczna przez RabbitMQ, JWT z odświeżaniem i unieważnianiem (JTI w Redis), RBAC, Clean Architecture, frontend React + TypeScript (Vite, Redux Toolkit, RTK Query, React Router, Storybook, Jest + RTL), Docker Compose z etapami dev/prod.
>
> **Doprecyzowania techniczne:** aktualne wersje LTS (Django 5.2, MySQL 8.4), podpis tokenów kluczem asymetrycznym (EdDSA) zamiast współdzielonego sekretu, usługi AWS (S3, SES) jako opcjonalne — cały system uruchamia się lokalnie jednym poleceniem; biblioteka formularzy React Hook Form zamiast Formik (Formik nie jest już aktywnie rozwijany), walidacja nadal Yup.
>
> Czy taki zakres jest akceptowalny bez formalnej zmiany tematu? Dodatkowo chciałabym zapytać, do kiedy ewentualna zmiana tytułu byłaby jeszcze możliwa — na wypadek, gdyby w trakcie realizacji konieczne okazało się uproszczenie architektury.
>
> Z poważaniem,
> Katsiaryna Kozhych
