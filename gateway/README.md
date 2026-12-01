# gateway

Nginx gateway: single origin on `localhost:8080`, routing by prefix (`architecture.md` §4.1):

| Path | Upstream |
|---|---|
| `/api/v1/auth/*`, `/api/v1/account*`, `/api/v1/admin/users*` | identity |
| `/api/v1/notifications*` | notification |
| `/api/v1/*` (everything else) | core-api |
| `/media/avatars/` | Identity's avatar volume (read-only) |
| `/` | the React SPA, compiled in the `node:24-alpine` build stage of `gateway/Dockerfile`; unknown paths fall back to `index.html`, `/assets/` is served with long-lived caching and `/api/` paths that match no upstream return 404 |

It adds `X-Request-ID`, `X-Real-IP`, body limits (1 MB generally, 3 MB for avatar multipart overhead; the application enforces a 2 MB file limit) and security headers. `/.well-known/jwks.json` is not exposed.
