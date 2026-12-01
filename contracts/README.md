# contracts

Machine-readable contracts, generated from code and committed (NFR-075):

- `openapi/` — `identity.json`, `core.json`, `notification.json` (from FastAPI / drf-spectacular). Regenerate with `make contracts`; `make contracts-check` and CI fail if they are stale.
- `events/` — `*.v1.json`, exported from `musicbox_common.events` (B-46, B-48).

`docs/api-design.md` stays the design source for what is not generated yet.
