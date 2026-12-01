# ADR‑0002 — Technology stack

**Status:** Proposed · **Date:** 2026‑10‑18 (revised) · **Related:** ADR‑0001, ADR‑0003, `tech-stack.md` (authoritative list), `diploma-alignment.md`

## Context

Confirmed facts: the submitted description names Django REST Framework + MySQL + Celery + Redis (Musicbox), FastAPI + PostgreSQL + Redis (User Management), Python + RabbitMQ + MongoDB + AWS SES (Notification), and React + TypeScript with Vite, Redux Toolkit, RTK Query, React Router v6, Formik + Yup, Storybook, and Jest + React Testing Library. The author has used all of them (LEGACY §1.2). Some named versions or libraries are no longer supported (Django 4.2, MySQL 8.0, Motor) or are in maintenance mode (Formik).

## Decision

**Keep every named technology, move to the currently supported lines, and change a library only when it's unsupported or causes real work.** The full table, with versions, reasons and rejected alternatives, is in `tech-stack.md`.

Deviations from the description:

1. Django 5.2 LTS, MySQL 8.4 LTS, RabbitMQ 4, React 19, React Router 7 (versions only).
2. **EdDSA key pair + JWKS** instead of a shared `JWT_SECRET_KEY` (ADR‑0005).
3. **React Hook Form** instead of Formik (Yup kept). Formik is the fallback if the supervisor insists.
4. **FastAPI added to the Notification Service**, for the in‑app notification API.
5. **AWS S3/SES optional** adapters (local by default).
6. Additions: Nginx gateway, Playwright, k6, import‑linter, jscpd similarity check.

## Consequences

Two web frameworks remain. Cross‑cutting code lives once in `musicbox-common` (framework‑agnostic core + thin adapters). Differences in implementation style from the legacy code are listed in `implementation-plan.md` §6.
