#!/usr/bin/env python3
"""Package the shared, legacy-compatible account helper in standalone plugins."""
import argparse
import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true')
args = parser.parse_args()
source = (root / 'scripts/account-info/helper.js').read_bytes()
for path in sorted(root.glob('*/plugin.json')):
    manifest = json.loads(path.read_text())
    key = 'scripts/00-account-info.js'
    if key not in manifest['files']:
        continue
    target = path.parent / key
    if args.check:
        if not target.is_file() or target.read_bytes() != source:
            raise SystemExit(f'{target.relative_to(root)} is out of date')
    else:
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(source)
print('Shared account helpers are synchronized')
