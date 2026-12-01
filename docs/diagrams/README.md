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

Status: baseline diagrams describe the Phase 3 design; database diagrams include M5 deletion/visibility markers. Favourites and replies shown in the schema are deferred design, not implemented APIs. ADR-0010 records M5 implementation additions. The syntax was checked by review only. Rendering wasn't possible in this environment, so render each file once before using it in the thesis.
