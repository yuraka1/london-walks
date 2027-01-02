#!/usr/bin/env python3
"""Dependency-free validation for the Any Walks PWA."""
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

# The parts of the page: each exists, has the number of the version, is stored for the time without a connection, and can be read.
parts = re.findall(r"""(?:src|href)="(assets/[^"?]+)([^"]*)\"""", html)
sw = (ROOT / "sw.js").read_text(encoding="utf-8")
stored = re.search(r"const PARTS=\[(.*?)\]", sw)
if not stored or ["assets/" + p for p in re.findall(r"'([^']+)'", stored.group(1))] != [p for p, _ in parts]:
    raise SystemExit("PARTS in sw.js and the files in index.html must be the same, in the same order.")
on_disk = {str(p.relative_to(ROOT)) for p in (ROOT / "assets").rglob("*") if p.is_file()}
# The page of a child with a link stands beside the app and has one part of its own; both are stored too.
beside = set(re.findall(r'src="(assets/[^"?]+)"', (ROOT / "child.html").read_text(encoding="utf-8")))
if not all("'./" + p + "'" in sw for p in beside | {"child.html"}):
    raise SystemExit("sw.js has to store child.html and its parts.")
used = {p for p, _ in parts} | beside
if on_disk != used:
    raise SystemExit("Files in assets that the page does not use, or the other way round: " + ", ".join(sorted(on_disk ^ used)))
for path in sorted(on_disk):
    if path.endswith(".js"):
        subprocess.run(["node", "--check", str(ROOT / path)], check=True)
        checked += 1

# What waits for a decision lies in later/ and is no part of the page. The tests put it in themselves.
if "later/" in html or "later/" in sw:
    raise SystemExit("Nothing of later/ may be in index.html or sw.js.")
for path in sorted((ROOT / "later").glob("*.js")):
    subprocess.run(["node", "--check", str(path)], check=True)
    checked += 1

# The look for a dark phone is made from the styles of the day, never by hand.
if subprocess.run(["node", str(ROOT / "scripts/build_dark.mjs"), "--check"]).returncode:
    raise SystemExit(1)

# main is the live site. The page for creators with the draft of its Privacy Notice, and everything for work on the project, must not go out with it.
kept_back = re.search(r"^exclude: \[(.*)\]$", (ROOT / "_config.yml").read_text(encoding="utf-8") if (ROOT / "_config.yml").exists() else "", flags=re.MULTILINE)
missing = {"creators", "audio-test", "docs", "later", "tests", "supabase"} - set(re.split(r",\s*", kept_back.group(1)) if kept_back else [])
if missing or (ROOT / ".nojekyll").exists():
    raise SystemExit("_config.yml has to keep these out of the live site: " + ", ".join(sorted(missing)))

json_files = [ROOT / "manifest.webmanifest", *sorted((ROOT / "routes").glob("*.json"))]
for path in json_files:
    json.loads(path.read_text(encoding="utf-8"))

cache_version = re.search(r"london-walks-v(\d+)", (ROOT / "sw.js").read_text(encoding="utf-8"))
page_version = re.search(r"const APP_VERSION=(\d+);", html)
if not cache_version or not page_version or cache_version.group(1) != page_version.group(1):
    raise SystemExit("APP_VERSION in index.html and CACHE in sw.js must have the same number.")

if any(query != "?v=" + page_version.group(1) for _, query in parts):
    raise SystemExit("Every file from assets in index.html needs ?v= with the number of APP_VERSION.")

# Only one file may know an AI service by its address, and it is on the server. The page has none, and the workflows have no key and no setting for one.
AI = re.compile(r"api\.groq\.com|openrouter\.ai|api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis|GROQ_API_KEY|OPENROUTER_API_KEY")
DOOR = "supabase/functions/_shared/provider.ts"
named = [str(p.relative_to(ROOT)) for d in ("assets", "supabase/functions", "scripts") for p in (ROOT / d).rglob("*") if p.suffix in (".js", ".ts", ".mjs", ".css") and str(p.relative_to(ROOT)) != DOOR and AI.search(p.read_text(encoding="utf-8"))]
if AI.search(html) or named:
    raise SystemExit("AI services are asked only through " + DOOR + ", but they are also named in: " + ", ".join(named or ["index.html"]))
for flow in sorted((ROOT / ".github" / "workflows").glob("*.y*ml")):
    if re.search(r"GROQ_|OPENROUTER_|AI_PROVIDER|trial-live|LW_TEST_PROJECT", flow.read_text(encoding="utf-8")):
        raise SystemExit(flow.name + ": no key of an AI provider and no live test in a workflow. docs/AI_TESTING.md")

if checked == 0:
    raise SystemExit("No inline JavaScript blocks were checked.")

print(f"Validated {checked} pieces of JavaScript and {len(json_files)} JSON files.")
