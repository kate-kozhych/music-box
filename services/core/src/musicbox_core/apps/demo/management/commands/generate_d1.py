from __future__ import annotations

from typing import Any

from django.core.management.base import BaseCommand, CommandError, CommandParser

from musicbox_common.benchmark import D1Spec
from musicbox_core.apps.demo.benchmark import BenchmarkTargetError, generate_d1


class Command(BaseCommand):
    help = "Write the synthetic D-1 benchmark dataset directly, with projections backfilled."

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("--scale", type=float, default=1.0)
        parser.add_argument("--benchmark-stack", action="store_true", required=True)

    def handle(self, *args: Any, **options: Any) -> None:
        try:
            report = generate_d1(D1Spec().scaled(options["scale"]))
        except BenchmarkTargetError as error:
            raise CommandError(str(error)) from error
        if report.already_present:
            self.stdout.write("D-1 dataset already present; nothing written.")
            return
        created = ", ".join(f"{kind}={n}" for kind, n in sorted(report.created.items()))
        self.stdout.write(f"D-1 dataset written: {created}.")
