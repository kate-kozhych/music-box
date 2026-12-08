# Diagrams (Mermaid source)

These `.mmd` files are the **editable source of truth**. The same diagrams are embedded in the Markdown documents listed below. When you change a diagram, edit the `.mmd` file and copy it into the document (or render it to SVG/PNG for the thesis with `mmdc -i <file>.mmd -o <file>.svg`, using mermaid‑cli or https://mermaid.live).

| File | Diagram | Embedded in |
|---|---|---|
| `01-c4-container.mmd` | System architecture, C4 level 2 (containers) | `architecture.md` §2 |
| `02-backend-modules.mmd` | Services and internal modules, allowed dependencies | `architecture.md` §3 |
| `03-er-identity.mmd` | ER: Identity (PostgreSQL) | `database-design.md` §2 |
| `04-er-core.mmd` | ER: Musicbox Core (MySQL) | `database-design.md` §3 |
| `05-er-notification.mmd` | Conceptual ER: Notification (MongoDB) | `database-design.md` §4 |
| `06-seq-auth-jwt-refresh.mmd` | Login, authenticated request, refresh rotation, reuse detection, logout | `architecture.md` §5 |
| `07-seq-main-user-flow.mmd` | Search album → rate/review → follower's feed → notification | `architecture.md` §7 |
| `08-docker-deployment.mmd` | Local Docker Compose deployment (containers, networks, volumes, ports) | `architecture.md` §8 |
| `09-event-topology.mmd` | RabbitMQ exchanges, queues, dead‑lettering | `architecture.md` §4 |
| `10-implementation-order.mmd` | Implementation order / backlog dependencies | `implementation-plan.md` §4 |

Status: baseline diagrams describe the Phase 3 design; database diagrams include M5 deletion/visibility markers. Favourites and replies shown in the schema are deferred design, not implemented APIs. ADR-0010 records M5 implementation additions. *2026-12-02:* diagrams 01–08 were revised against the code (lazy JWKS fetch, per‑method Redis fail‑open, logout order, LATERAL feed query, `processed_events` written after the handler, 60 s polling lag, process models from the Dockerfiles); see `../documentation-reconciliation.md`. The embedded copies were re‑copied and compared byte for byte with the `.mmd` files. The syntax was checked by review only. Rendering wasn't possible in this environment, so render each file once before using it in the thesis.

*Target scope (2026-12-02):* diagrams 01, 02, 08 and 09 mark the planned new‑follower email (~~Mailpit~~ *2026‑12‑03: Amazon SES SMTP as an external system*, `channels`, `identity.contact.*`) and 02 the planned user search and artist page with the word "planned" or "PLANNED" and dashed arrows. These elements are not implemented. The ER diagrams (03–05) show only the implemented schema; planned data changes are listed in `database-design.md` §6. *2026‑12‑03:* the Mailpit container and port 8025 were removed from diagrams 01 and 08 and replaced by an external Amazon SES node with a dashed arrow from Notification; no new container or port. *2026‑12‑04:* the three features are implemented. Diagrams 01, 02, 08 and 09 drop the "PLANNED" markers: 02 adds the Notification `emails` module and shows user search and the artist page in Core; 09 shows the `identity.contact.email_set.v1` event with a solid arrow and the `identity.contact.#` binding on `notif.identity-events` only; in 01 and 08 the arrow to Amazon SES stays dashed because the channel is optional and off by default. Diagram 05 adds `email_contacts` and `email_jobs`. The real SES demonstration has not been run. Embedded copies were re‑copied and compared byte for byte; rendering was again checked by review only.
