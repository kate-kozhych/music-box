# musicbox-common

Shared library for the three Musicbox 2.0 services. Installed into each service as a Poetry path dependency.

| Module | Contents (B-46) |
|---|---|
| `auth` | JWKS client, EdDSA token verifier, Redis auth-state reader, `Principal`, `Permission`, role → permission map |
| `events` | Event envelope, versioned payload models, routing keys, JSON Schema export |
| `errors` | `AppError` hierarchy, RFC 9457 `Problem` model, `ErrorCode` catalogue |
| `pagination` | Opaque keyset cursor codec |
| `logging` | JSON logging, `request_id` context, ASGI/WSGI middleware |
| `adapters` | Thin Django (`[django]` extra) and FastAPI (`[fastapi]` extra) glue |

Rules: **no models, no business rules, no imports from any service**. Checked by `tools/check_service_isolation.py`.

Status: `errors`, `logging`, `pagination`, `auth`, `events`, `ids` and both adapters are implemented (B-46 core). Event JSON Schemas are exported and committed under `contracts/events/`. Services use the shared cached JWKS/token verification interfaces; notification access remains scoped by the recipient.
