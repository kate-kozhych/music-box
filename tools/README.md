# tools

| Script | Purpose | Added in |
|---|---|---|
| `check_service_isolation.py` | Fails if a service imports another service's package; only `musicbox_common` is shared (NFR-029). Runs in `make lint` | B-01 |
| `smoke_api.py` | End-to-end walkthrough through the gateway (accounts, avatars, catalog, ratings/reviews/diary, posts/interactions, moderation, feeds, notifications/read state and account erasure). `make smoke` | B-02 |
| `env_check.py` | Planned settings/example consistency check; this script does not exist yet | Not implemented |
| `export_openapi.py` | Writes `contracts/openapi/*.json` from the services; `--check` fails when stale. `make contracts`, `make contracts-check` | B-32 |
| `generate_dev_fixtures.py` | Development-only synthetic fixture generator; refuses to overwrite recorded MusicBrainz data | B-14 |
| `record_fixtures.py` | Records the MusicBrainz catalog fixtures once (core data CC0; supplementary genres CC BY-NC-SA, attributed) | B-14 |
| `similarity_check.sh` | jscpd clone check against a read-only legacy export (NFR-083) | B-53 |

Published Core interaction events can be replayed with `python manage.py replay_events`; preview first. See [`backend-handoff.md`](../docs/backend-handoff.md) for the cutoff, labels, timestamps and privacy limitations. D-1/k6 and similarity-check tooling remain evaluation work.
