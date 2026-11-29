#!/usr/bin/env python3
"""Keep the sandboxed Google API helper identical in every Google plugin."""
from pathlib import Path
import sys

root = Path(__file__).resolve().parent.parent
source = (root / "scripts/google-api-common.js").read_bytes()
plugins = ("search-console", "google-drive", "google-docs", "google-sheets", "google-tasks", "google-calendar")
check = "--check" in sys.argv
for plugin in plugins:
    target = root / plugin / "scripts/google-api.js"
    if check:
        if not target.exists() or target.read_bytes() != source:
            raise SystemExit(f"Outdated shared Google helper: {target}")
    else:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(source)
