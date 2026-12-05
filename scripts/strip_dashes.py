"""Replace em dashes and en dashes with plain hyphens.

House style: use "-" everywhere in prose, UI copy and documentation.
Run from the repository root:

    python scripts/strip_dashes.py
"""

from __future__ import annotations

import sys
from pathlib import Path

SKIP_DIRS = {
    ".git",
    "node_modules",
    ".pnpm-store",
    ".npm-cache",
    "target",
    "dist",
    "release",
    ".artifacts",
    "gen",
}

SUFFIXES = {
    ".ts",
    ".tsx",
    ".css",
    ".md",
    ".json",
    ".rs",
    ".sql",
    ".toml",
    ".mjs",
    ".js",
    ".ps1",
    ".py",
    ".html",
}

REPLACEMENTS = [
    (" \u2014 ", " - "),
    (" \u2013 ", " - "),
    ("\u2014", "-"),
    ("\u2013", "-"),
]


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    changed: list[Path] = []

    for path in root.rglob("*"):
        if not path.is_file() or path.suffix not in SUFFIXES:
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue

        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue

        updated = text
        for old, new in REPLACEMENTS:
            updated = updated.replace(old, new)

        if updated != text:
            path.write_text(updated, encoding="utf-8")
            changed.append(path.relative_to(root))

    for path in changed:
        print(f"updated {path}")
    print(f"{len(changed)} files updated")
    return 0


if __name__ == "__main__":
    sys.exit(main())
