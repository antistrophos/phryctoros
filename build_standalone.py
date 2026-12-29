"""build_standalone.py — inline every <script src> into one self-contained HTML.

python build_standalone.py [receive.html ...]   (default: receive.html)
python build_standalone.py --check [pages]       say whether dist/ is current

Output: dist/<page>-standalone.html — the sneakernet artifact (spec §9.1): one
file, no network, no folder structure; the file-input decode path needs no
camera and no secure context. Re-run after any src/ or harness change the
page inlines. --check builds in memory and compares with the committed file
(the build-date stamp aside): exit 0 when current, 1 when stale — the guard
against committing an old build over a newer source.
"""
import re
import sys
import datetime
import pathlib

ROOT = pathlib.Path(__file__).parent.resolve()
STAMP_RE = re.compile(r"<!-- single-file build \d{4}-\d{2}-\d{2} — regenerate with build_standalone.py -->\n")


def render(page: str) -> str:
    src_html = (ROOT / "harness" / page).read_text(encoding="utf-8")

    def repl(m: "re.Match[str]") -> str:
        target = (ROOT / "harness" / m.group(1)).resolve()
        js = target.read_text(encoding="utf-8")
        if "</script" in js.lower():
            raise SystemExit(f"refusing: {target.name} contains a literal </script>")
        return f"<script>\n/* inlined: {target.name} */\n{js}\n</script>"

    out = re.sub(r'<script src="([^"]+)"></script>', repl, src_html)
    # the top bar (harness/nav.js) links the harness's pages: a single file has
    # no neighbours, so the tag goes rather than the script (2026-12-29)
    out = re.sub(r'[ \t]*<script src="nav\.js"[^>]*></script>\r?\n?', '', out)
    stamp = f"<!-- single-file build {datetime.date.today().isoformat()} — regenerate with build_standalone.py -->\n"
    return out.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n" + stamp, 1)


def dest_of(page: str) -> pathlib.Path:
    return ROOT / "dist" / page.replace(".html", "-standalone.html")


def build(page: str) -> pathlib.Path:
    out = render(page)
    dest = dest_of(page)
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(out, encoding="utf-8")
    return dest


def check(page: str) -> bool:
    """True when the committed build equals a fresh one, the date stamp aside."""
    dest = dest_of(page)
    if not dest.exists():
        print(f"STALE: {dest} is missing - run python build_standalone.py")
        return False
    fresh = STAMP_RE.sub("", render(page), count=1)
    have = STAMP_RE.sub("", dest.read_text(encoding="utf-8"), count=1)
    if fresh == have:
        print(f"current: {dest}")
        return True
    print(f"STALE: {dest} differs from a fresh build - run python build_standalone.py")
    return False


if __name__ == "__main__":
    args = sys.argv[1:]
    checking = "--check" in args
    pages = [a for a in args if a != "--check"] or ["receive.html"]
    if checking:
        sys.exit(0 if all([check(p) for p in pages]) else 1)
    for p in pages:
        d = build(p)
        print(f"{d}  ({d.stat().st_size // 1024} KB)")
