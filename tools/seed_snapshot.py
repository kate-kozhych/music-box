"""Row counts and content checksums of every service database in a Compose project.

Run it before and after a repeated seed to show that nothing changed (NFR-005):

    COMPOSE_PROJECT_NAME=<project> python3 tools/seed_snapshot.py > before.json
    COMPOSE_PROJECT_NAME=<project> python3 tools/seed_snapshot.py --compare before.json
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

VOLATILE = frozenset({"identity.refresh_tokens", "core.django_session"})

POSTGRES = r"""
psql -U "$POSTGRES_USER" -d identity -At -F '|' -c "
SELECT 'identity.' || relname FROM pg_stat_user_tables WHERE schemaname = 'public' ORDER BY 1
" | while IFS='|' read -r name; do
  table=${name#identity.}
  psql -U "$POSTGRES_USER" -d identity -At -c "
    SELECT '$name', count(*), coalesce(md5(string_agg(t::text, ',' ORDER BY t::text)), '')
    FROM public.\"$table\" t" | tr -d '\r'
done
"""

MYSQL = r"""
mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B musicbox_core -e "SHOW TABLES" 2>/dev/null |
while read -r table; do
  count=$(mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B musicbox_core \
    -e "SELECT COUNT(*) FROM \`$table\`" 2>/dev/null)
  sum=$(mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B musicbox_core \
    -e "CHECKSUM TABLE \`$table\` EXTENDED" 2>/dev/null | cut -f2)
  echo "core.$table|$count|$sum"
done
"""

MONGO = r"""
mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" \
  --authenticationDatabase admin notifications --eval '
const crypto = require("crypto");
db.getCollectionNames().sort().forEach((name) => {
  const docs = db.getCollection(name).find().sort({ _id: 1 }).toArray();
  const digest = crypto.createHash("md5").update(EJSON.stringify(docs)).digest("hex");
  print(`notification.${name}|${docs.length}|${digest}`);
});
'
"""


def compose_exec(service: str, script: str) -> list[str]:
    result = subprocess.run(
        ["docker", "compose", "exec", "-T", service, "sh", "-c", script],
        check=True,
        capture_output=True,
        text=True,
    )
    return [line for line in result.stdout.splitlines() if line.count("|") == 2]


def snapshot() -> dict[str, dict[str, str]]:
    rows: dict[str, dict[str, str]] = {}
    for service, script in (("postgres", POSTGRES), ("mysql", MYSQL), ("mongo", MONGO)):
        for line in compose_exec(service, script):
            name, count, digest = line.split("|")
            rows[name] = {"rows": count, "checksum": digest}
    return rows


def differences(before: dict[str, dict[str, str]], after: dict[str, dict[str, str]]) -> list[str]:
    changed = []
    for name in sorted(before.keys() | after.keys()):
        if name in VOLATILE:
            continue
        if before.get(name) != after.get(name):
            changed.append(f"{name}: {before.get(name)} -> {after.get(name)}")
    return changed


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare", type=Path, help="Earlier snapshot to compare against.")
    args = parser.parse_args()
    if not os.environ.get("COMPOSE_PROJECT_NAME"):
        print("Set COMPOSE_PROJECT_NAME to the Compose project to inspect.")
        return 2
    current = snapshot()
    if args.compare is None:
        print(json.dumps(current, indent=1, sort_keys=True))
        return 0
    changed = differences(json.loads(args.compare.read_text()), current)
    for line in changed:
        print(line)
    print(f"{len(current)} tables compared; {len(changed)} changed.")
    return 1 if changed else 0


if __name__ == "__main__":
    sys.exit(main())
