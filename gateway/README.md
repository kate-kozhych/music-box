# gateway

Nginx gateway: single origin on `localhost:8080`, routing by prefix (`architecture.md` §4.1):

| Path | Upstream |
|---|---|
| `/api/v1/auth/*`, `/api/v1/account*`, `/api/v1/admin/users*` | identity |
| `/api/v1/notifications*` | notification |
| `/api/v1/*` (everything else) | core-api |
| `/media/avatars/` | Identity's avatar volume (read-only) |
| `/` | static files (SPA from B-32; a landing page for now) |

It adds `X-Request-ID`, `X-Real-IP`, body limits (1 MB generally, 3 MB for avatar multipart overhead; the application enforces a 2 MB file limit) and security headers. `/.well-known/jwks.json` is not exposed.
