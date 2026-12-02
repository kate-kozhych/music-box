from __future__ import annotations

from typing import Any

from django.core.management.base import BaseCommand, CommandError, CommandParser

from musicbox_core.apps.demo.seeding import DemoSeedError, seed_demo_content


class Command(BaseCommand):
    help = "Add the documented demo follows, ratings, reviews, diary, posts and interactions."

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument(
            "--wait",
            type=float,
            default=60.0,
            help="Seconds to wait for the demo accounts' Core profiles (default 60).",
        )

    def handle(self, *args: Any, **options: Any) -> None:
        try:
            report = seed_demo_content(timeout=options["wait"])
        except DemoSeedError as error:
            raise CommandError(str(error)) from error
        created = ", ".join(f"{kind}={n}" for kind, n in sorted(report.created.items()))
        self.stdout.write(f"Demo content ready. Created: {created or 'nothing'}.")
        for line in report.skipped:
            self.stderr.write(self.style.WARNING(f"Skipped {line}"))
