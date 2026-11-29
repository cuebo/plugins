#!/usr/bin/env python3
"""Build the public plugin catalog from first-level plugin manifests."""
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.json"
ENGLISH = ROOT / "catalog_en.json"


def build():
    entries = []
    english = json.loads(ENGLISH.read_text(encoding="utf-8"))
    for manifest in sorted(ROOT.glob("*/plugin.json")):
        plugin = json.loads(manifest.read_text(encoding="utf-8"))
        if not isinstance(plugin.get("tools"), list) or not plugin.get("id"):
            raise ValueError(f"invalid manifest: {manifest}")
        minimum = plugin.get("minAppVersion")
        minimum_build = plugin.get("minAppBuild")
        if minimum is not None and (not isinstance(minimum, str) or not re.fullmatch(r"[0-9]+(?:\.[0-9]+){0,2}", minimum) or len(minimum) > 32):
            raise ValueError(f"invalid minAppVersion: {manifest}")
        if minimum_build is not None and (minimum is None or type(minimum_build) is not int or not 0 < minimum_build <= 1_000_000_000):
            raise ValueError(f"invalid minAppBuild: {manifest}")
        translation = english.get(plugin["id"])
        if not isinstance(translation, dict) or not all(
            isinstance(translation.get(key), str) and translation[key].strip()
            for key in ("name", "description")
        ):
            raise ValueError(f"missing English catalog text: {manifest}")
        entry = {
            "id": plugin["id"],
            "name": plugin["name"],
            "description": plugin.get("description", ""),
            "localizations": {"en": translation},
            "iconURL": plugin.get("iconURL"),
            "version": plugin["version"],
            "path": manifest.parent.name,
            "toolCount": len(plugin["tools"]),
            "networkHosts": plugin.get("networkHosts", []),
        }
        if minimum is not None:
            entry["minAppVersion"] = minimum
        if minimum_build is not None:
            entry["minAppBuild"] = minimum_build
        entries.append(entry)
    if len({entry["id"] for entry in entries}) != len(entries):
        raise ValueError("duplicate plugin ID")
    if set(english) != {entry["id"] for entry in entries}:
        raise ValueError("English catalog has unknown plugin IDs")
    return json.dumps({"schemaVersion": 1, "plugins": entries}, ensure_ascii=False, indent=2) + "\n"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail if index.json needs an update")
    args = parser.parse_args()
    content = build()
    if args.check:
        if not INDEX.exists() or INDEX.read_text(encoding="utf-8") != content:
            raise SystemExit("index.json is out of date; run scripts/generate-index.py")
    else:
        INDEX.write_text(content, encoding="utf-8")


if __name__ == "__main__":
    main()
