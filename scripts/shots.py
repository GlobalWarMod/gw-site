"""Screenshots of the running site (astro preview / dev) with headless Edge.

    npm run build && npx astro preview --port 4321
    python scripts/shots.py [--base http://127.0.0.1:4321/gw-site/] [--out shots] [name-filter ...]

Desktop 1440x900 and narrow (Edge cannot make a window narrower than ~492 px, so "narrow" is 500 px wide —
the same layout as a phone). Each page: <name>.png (first screen) and <name>-full.png (the whole page).
"""
import argparse
import subprocess
import tempfile
from pathlib import Path

EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
PAGES = [
    ("home", ""), ("news", "news/"), ("addons", "addons/"), ("addon", "addons/gwd_companion_extended/"),
    ("download", "download/"), ("wiki", "wiki/"), ("article", "wiki/addons/howto/lua_events/"),
    ("api", "wiki/plugins/api/events/"), ("en-home", "en/"), ("en-article", "en/wiki/addons/howto/lua_events/"),
    ("404", "404.html"),
]
SIZES = {"": (1440, 900), "m-": (500, 900)}


def edge(args, profile):
    base = [EDGE, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
            f"--user-data-dir={profile}", "--virtual-time-budget=8000"]
    subprocess.run(base + args, capture_output=True, timeout=180)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:4321/gw-site/")
    ap.add_argument("--out", default="shots")
    ap.add_argument("--full-height", type=int, default=5000)
    ap.add_argument("filter", nargs="*")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as profile:
        for name, path in PAGES:
            if a.filter and not any(f in name for f in a.filter):
                continue
            for prefix, (w, h) in SIZES.items():
                url = a.base + path
                edge([f"--window-size={w},{h}", f"--screenshot={out / f'{prefix}{name}.png'}", url], profile)
                edge([f"--window-size={w},{a.full_height}", f"--screenshot={out / f'{prefix}{name}-full.png'}", url], profile)
                print(f"{prefix}{name}: {url}", flush=True)


if __name__ == "__main__":
    main()
