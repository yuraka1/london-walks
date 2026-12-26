#!/usr/bin/env python3
"""Dependency-free validation for the single-file London Walks PWA."""
import json
import re
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "index.html"

html = HTML.read_text(encoding="utf-8")
scripts = re.findall(r"<script\b([^>]*)>(.*?)</script\s*>", html, flags=re.IGNORECASE | re.DOTALL)
checked = 0
for attrs, source in scripts:
    if re.search(r"\bsrc\s*=", attrs, flags=re.IGNORECASE):
        continue
    type_match = re.search(r"""\btype\s*=\s*["']([^"']+)["']""", attrs, flags=re.IGNORECASE)
    script_type = type_match.group(1).lower() if type_match else "text/javascript"
    if script_type not in ("text/javascript", "application/javascript", "module"):
        continue
    with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as tmp:
        tmp.write(source)
        path = tmp.name
    try:
        subprocess.run(["node", "--check", path], check=True)
    finally:
        Path(path).unlink(missing_ok=True)
    checked += 1

json_files = [ROOT / "manifest.webmanifest", *sorted((ROOT / "routes").glob("*.json"))]
for path in json_files:
    json.loads(path.read_text(encoding="utf-8"))

if checked == 0:
    raise SystemExit("No inline JavaScript blocks were checked.")

print(f"Validated {checked} inline JavaScript blocks and {len(json_files)} JSON files.")
