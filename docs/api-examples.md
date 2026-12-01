# API examples (local stack)

Everything goes through the gateway at `http://localhost:8080`. Errors are RFC 9457 `application/problem+json` with a stable `code`.

Interactive docs (Swagger UI, "Authorize" accepts the access token):

| Service | Swagger UI | OpenAPI |
|---|---|---|
| Identity | http://localhost:8080/api/v1/auth/docs | `/api/v1/auth/openapi.json` |
| Core | http://localhost:8080/api/v1/docs | `/api/v1/schema?format=json` |
| Notification | http://localhost:8080/api/v1/notifications/docs | health only in this iteration |

The commands below use `curl` and `jq`. `-c/-b cookies.txt` keeps the HttpOnly refresh cookie between calls.

## 1. Register two users (US-001)

```bash
curl -s -c alice.txt -X POST localhost:8080/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"alice","email":"alice@example.com","display_name":"Alice","password":"Secret123"}' | jq

curl -s -c bob.txt -X POST localhost:8080/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"bob","email":"bob@example.com","display_name":"Bob","password":"Secret123"}' | jq
```

`201` → `{"user": {...}, "access_token": "...", "token_type": "Bearer", "expires_in": 900}` plus `Set-Cookie: musicbox_rt=...; HttpOnly; SameSite=Strict; Path=/api/v1/auth`.

Validation failures are `422` with per-field errors; a taken username is `409 username_taken`; a taken email is the deliberately generic `409 registration_conflict`.

## 2. Log in (US-002) — username or email

```bash
TOKEN=$(curl -s -c alice.txt -X POST localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"alice@example.com","password":"Secret123"}' | jq -r .access_token)
```

Wrong password and unknown user both give `401 invalid_credentials`; 5 failures from one IP in 15 min give `429` with `Retry-After`.

## 3. My account (US-004 AC5, US-005)

```bash
curl -s localhost:8080/api/v1/account -H "Authorization: Bearer $TOKEN" | jq

curl -s -X PATCH localhost:8080/api/v1/account -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"display_name":"Alice A.","bio":"Shoegaze and jazz"}' | jq
```

Sending `username`, `email` or `role` returns `422 unknown_field`.

## 4. Public profile (Core, US-004)

```bash
curl -s localhost:8080/api/v1/users/bob | jq                                   # guest
curl -s localhost:8080/api/v1/users/bob -H "Authorization: Bearer $TOKEN" | jq  # viewer.follows
```

The display name/bio come from Core's projection, updated by `identity.user.profile_updated` within about a second.

## 5. Follow / unfollow (US-010)

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X PUT    localhost:8080/api/v1/users/bob/follow -H "Authorization: Bearer $TOKEN"   # 204
curl -s -o /dev/null -w '%{http_code}\n' -X PUT    localhost:8080/api/v1/users/bob/follow -H "Authorization: Bearer $TOKEN"   # 204 (idempotent)
curl -s -X PUT localhost:8080/api/v1/users/alice/follow -H "Authorization: Bearer $TOKEN" | jq                                 # 422 self_follow
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE localhost:8080/api/v1/users/bob/follow -H "Authorization: Bearer $TOKEN"   # 204
```

## 6. Followers / following (US-011)

```bash
curl -s 'localhost:8080/api/v1/users/bob/followers?limit=20' | jq
curl -s 'localhost:8080/api/v1/users/alice/following' -H "Authorization: Bearer $TOKEN" | jq
# next page: ?cursor=<next_cursor from the previous response>
```

## 7. Refresh and log out (US-003)

```bash
curl -s -b alice.txt -c alice.txt -X POST localhost:8080/api/v1/auth/refresh -H 'X-CSRF: 1' | jq
curl -s -o /dev/null -w '%{http_code}\n' -b alice.txt -c alice.txt -X POST localhost:8080/api/v1/auth/logout \
  -H 'X-CSRF: 1' -H "Authorization: Bearer $TOKEN"                                                       # 204
curl -s localhost:8080/api/v1/account -H "Authorization: Bearer $TOKEN" | jq .code                      # "token_invalid"
```

Replaying an already-rotated refresh cookie revokes the whole session family (reuse detection).

## 8. Admin (USER/ADMIN permissions)

The `seed` job creates the admin from `IDENTITY_ADMIN_*` in `.env` (default `admin` / `change-me-Admin-Passw0rd`).

```bash
ADMIN=$(curl -s -X POST localhost:8080/api/v1/auth/login -H 'Content-Type: application/json' \
  -d '{"identifier":"admin","password":"change-me-Admin-Passw0rd"}' | jq -r .access_token)

curl -s 'localhost:8080/api/v1/admin/users?sort=username' -H "Authorization: Bearer $ADMIN" | jq
curl -s 'localhost:8080/api/v1/admin/users' -H "Authorization: Bearer $TOKEN" | jq .code       # "forbidden" for a USER

BOB_ID=$(curl -s 'localhost:8080/api/v1/admin/users?username=bob' -H "Authorization: Bearer $ADMIN" | jq -r '.items[0].id')
curl -s -o /dev/null -w '%{http_code}\n' -X POST localhost:8080/api/v1/admin/users/$BOB_ID/block \
  -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"reason":"spam"}'   # 204
curl -s localhost:8080/api/v1/users/bob | jq .code                                              # "not_found" (blocked)
```

Blocking takes effect on the blocked user's very next request (Redis auth state) and hides the profile in Core once the `status_changed` event is applied.

## Automated smoke run

`python3 tools/smoke_api.py` performs steps 1–7 with fresh usernames and exits non-zero on the first failure.
