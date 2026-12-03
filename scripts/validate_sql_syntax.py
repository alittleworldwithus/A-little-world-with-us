#!/usr/bin/env python3
"""Parse every canonical Supabase bootstrap and forward migration SQL file.

This is a syntax-only CI check. It does not connect to, mutate, or apply anything
to a Supabase project. Function bodies are parsed as PostgreSQL string literals;
PL/pgSQL runtime validation still requires a database-backed test environment.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

from pglast import parse_sql


ROOT = Path(__file__).resolve().parents[1]
SUPABASE = ROOT / "apps" / "web-platform" / "backend" / "supabase"
DIRECTORIES = (SUPABASE / "bootstrap", SUPABASE / "migrations")


def main() -> int:
    files = [
        path
        for directory in DIRECTORIES
        for path in sorted(directory.glob("*.sql"))
        if path.is_file()
    ]
    if not files:
        print("[SQL syntax] ERROR: no Supabase SQL files found.", file=sys.stderr)
        return 1

    migration_versions: list[str] = []
    for path in sorted((SUPABASE / "migrations").glob("*.sql")):
        match = re.match(r"^(\d+)_", path.name)
        if not match:
            print(f"[SQL syntax] ERROR: migration filename has no timestamp: {path}", file=sys.stderr)
            return 1
        migration_versions.append(match.group(1))
    if len(migration_versions) != len(set(migration_versions)):
        print("[SQL syntax] ERROR: duplicate migration version detected.", file=sys.stderr)
        return 1

    failures = 0
    for path in files:
        try:
            parse_sql(path.read_text(encoding="utf-8"))
        except Exception as error:  # pglast exposes parser errors as exceptions
            failures += 1
            print(f"[SQL syntax] ERROR in {path.relative_to(ROOT)}: {error}", file=sys.stderr)

    if failures:
        print(f"[SQL syntax] Failed: {failures}/{len(files)} file(s).", file=sys.stderr)
        return 1

    print(
        f"[SQL syntax] Parsed {len(files)} Supabase SQL files "
        f"({len(migration_versions)} timestamped migrations); no syntax errors."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
