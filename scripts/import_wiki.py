"""Import the wiki (wiki/doc of the workspace, GitLab great-war/wiki) into the site: src/content/docs/wiki.

    python scripts/import_wiki.py [--src ../wiki/doc] [--check]

The structure of folders and file names is kept, so `wiki/doc/<path>.md` becomes
`src/content/docs/wiki/<path>.md` (README.md -> index.md) and the page URL is `/wiki/<path>/`.
What the script changes in every page:
  - the H1 becomes the `title` of the frontmatter ("Раздел "X"" -> "X"), the menu label and order come from the old
    hand-made tables of contents and section indexes, `importedUpdated` is the date of the last edit in the git
    history of the old wiki (src/lib/wikiDates.ts: later edits in this repo take the date from git);
  - hand-made navigation is removed: "### Оглавление:" blocks, {{TOC}} markers, "← [back](...)" lines;
  - links to https://gitlab.com/great-war/wiki/... and relative .md links become relative site links, anchors are
    recomputed from the GitLab heading ids to the ids Starlight generates (github-slugger);
  - images are copied to src/assets/wiki; links outside the wiki (plans, other files) become inline code;
  - raw <tags> that are not HTML (e.g. <name> in text) are escaped.
Fenced code blocks and inline code are never changed.
--check: do not write, exit 1 if the output differs from the files on disk.
"""
import argparse
import json
import os
import posixpath
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
OUT_DOCS = SITE / "src" / "content" / "docs" / "wiki"
OUT_ASSETS = SITE / "src" / "assets" / "wiki"

GITLAB_RE = re.compile(r"https?://gitlab\.com/great-war/wiki(?:/-/(?:tree|blob)/master)?/?((?:doc/)?[^\s)#\"'>]*)?(#[^\s)\"'>]*)?")
# pages that are only placeholders or stale copies
SKIP = {"descr.md", "repositories.md", "develop/prepare copy 2.md"}
TITLE_FIX = {"Клонирвание": "Клонирование", "Раработка": "Разработка"}
HTML_TAGS = set(
    "a abbr b blockquote br code dd del details div dl dt em h1 h2 h3 h4 h5 h6 hr i img ins kbd li mark ol p pre q s "
    "samp small span strong sub summary sup table tbody td tfoot th thead tr u ul var video source picture figure "
    "figcaption iframe center font".split()
)


# --------------------------------------------------------------------------------------------------------------------
# slugs

def gh_slug(text, seen):
    """github-slugger (used by Astro for heading ids)."""
    s = text.strip().lower()
    s = "".join(ch for ch in s if ch in " -_" or unicodedata.category(ch)[0] in "LNM" or ch == "_")
    s = s.replace(" ", "-")
    base, n = s, seen.get(s, 0)
    if n:
        while f"{base}-{n}" in seen:
            n += 1
        s = f"{base}-{n}"
    seen[base] = n + 1
    seen.setdefault(s, 1)
    return s


def gitlab_slug(text, seen):
    """GitLab heading ids: lowercase, punctuation removed, spaces -> '-', runs of '-' collapsed, -1/-2 for repeats."""
    s = text.strip().lower()
    s = "".join(ch for ch in s if ch in " -_" or unicodedata.category(ch)[0] in "LNM")
    s = re.sub(r"\s", "-", s)
    s = re.sub(r"-{2,}", "-", s)
    base = s
    if base in seen:
        seen[base] += 1
        s = f"{base}-{seen[base]}"
    else:
        seen[base] = 0
    return s


def heading_text(md):
    t = re.sub(r"!\[([^\]]*)\]\([^)]*\)", r"\1", md)
    t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"</?([A-Za-z][\w-]*)[^<>]*>", lambda m: "" if m.group(1).lower() in HTML_TAGS else m.group(0), t)
    t = t.replace("`", "").replace("**", "").replace("__", "")
    t = re.sub(r"(?<!\w)[*_](.+?)[*_](?!\w)", r"\1", t)
    return t.strip()


def url_slug_segment(seg):
    """Astro glob loader id of one path segment (github-slugger without the repeat counter)."""
    return gh_slug(seg, {})


# --------------------------------------------------------------------------------------------------------------------
# markdown helpers

def split_code(text):
    """Yield (is_code, chunk) by fenced code blocks."""
    out, buf, in_code, fence = [], [], False, ""
    for line in text.split("\n"):
        m = re.match(r"^\s*(```+|~~~+)", line)
        if m and (not in_code or m.group(1)[0] == fence[0] and len(m.group(1)) >= len(fence)):
            if not in_code:
                out.append((False, "\n".join(buf)))
                buf, in_code, fence = [line], True, m.group(1)
            else:
                buf.append(line)
                out.append((True, "\n".join(buf)))
                buf, in_code, fence = [], False, ""
            continue
        buf.append(line)
    out.append((in_code, "\n".join(buf)))
    return out


def map_outside_inline_code(text, fn):
    parts = re.split(r"(`+[^`\n]*?`+)", text)
    return "".join(p if i % 2 else fn(p) for i, p in enumerate(parts))


def code_spans(text):
    """[(start, end)] of inline code spans."""
    return [m.span() for m in re.finditer(r"`+[^`\n]*?`+", text)]


def headings(text):
    res = []
    for is_code, chunk in split_code(text):
        if is_code:
            continue
        for line in chunk.split("\n"):
            m = re.match(r"^(#{1,6})\s+(.*?)\s*#*\s*$", line)
            if m:
                res.append((len(m.group(1)), heading_text(m.group(2))))
    return res


# --------------------------------------------------------------------------------------------------------------------

class Page:
    def __init__(self, rel, text):
        self.rel = rel  # posix path relative to doc/, e.g. addons/howto/README.md
        self.text = text
        out_rel = re.sub(r"(^|/)README\.md$", r"\1index.md", rel)
        self.out_rel = out_rel
        no_ext = out_rel[:-3]
        segs = [s for s in no_ext.split("/") if s != "index"] if no_ext.endswith("index") else no_ext.split("/")
        self.url = "wiki/" + "/".join(url_slug_segment(s) for s in segs) if segs else "wiki"
        self.url = self.url.rstrip("/")
        hs = headings(text)
        self.h1 = next((t for lvl, t in hs if lvl == 1), Path(rel).stem)
        # anchor map: GitLab id -> Starlight id (h1 is the page title, it is not in the content)
        self.anchors = {}
        seen_gl, seen_gh = {}, {}
        for lvl, t in hs:
            gl = gitlab_slug(t, seen_gl)
            gh = gh_slug(t, seen_gh) if lvl > 1 else None
            if gh:
                self.anchors[gl] = gh
                self.anchors.setdefault(gh, gh)


def clean_title(h1):
    t = h1.strip()
    m = re.match(r'^Раздел\s+["«](.*)["»]$', t)
    if m:
        t = m.group(1)
    for a, b in TITLE_FIX.items():
        t = t.replace(a, b)
    return t


def git_dates(wiki_root):
    """{path relative to repo: YYYY-MM-DD of the last commit}"""
    try:
        out = subprocess.run(["git", "-C", str(wiki_root), "log", "--format=@%cs", "--name-only", "--", "doc"],
                             capture_output=True, text=True, encoding="utf-8", check=True).stdout
    except Exception:
        return {}
    dates, cur = {}, None
    for line in out.splitlines():
        if line.startswith("@"):
            cur = line[1:]
        elif line.strip() and cur:
            dates.setdefault(line.strip().replace("\\", "/"), cur)
    return dates


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=str(SITE.parent / "wiki" / "doc"))
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    src = Path(args.src).resolve()
    wiki_root = src.parent

    pages = {}
    for f in sorted(src.rglob("*.md")):
        rel = f.relative_to(src).as_posix()
        if rel in SKIP:
            print(f"skip {rel}")
            continue
        text = f.read_text(encoding="utf-8-sig").replace("\r\n", "\n")
        pages[rel] = Page(rel, text)
    by_dir_index = {posixpath.dirname(r): p for r, p in pages.items() if r.endswith("README.md")}

    def resolve_doc_path(path):
        """doc-relative path (file or folder) -> Page or None"""
        path = path.strip("/")
        if path in ("", "doc") or path in SKIP or path.removeprefix("doc/") in SKIP:
            return "HOME"
        if path.startswith("doc/"):
            path = path[4:]
        if path in pages:
            return pages[path]
        if path.endswith("/README.md") or path == "README.md":
            return by_dir_index.get(posixpath.dirname(path))
        if not path.endswith(".md"):
            return by_dir_index.get(path)
        return None

    # ---- menu labels and order: hand-made tables of contents and section indexes, in order of first appearance
    labels, order = {}, {}
    link_re = re.compile(r"\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^)\s]+)\)")
    idx_first = sorted(pages.values(), key=lambda p: (not p.rel.endswith("README.md"), p.rel.count("/"), p.rel))
    counter = 0
    for p in idx_first:
        for is_code, chunk in split_code(p.text):
            if is_code:
                continue
            for m in link_re.finditer(chunk):
                label, url = m.group(1), m.group(2)
                target = None
                gm = GITLAB_RE.match(url)
                if gm:
                    target = resolve_doc_path(gm.group(1) or "")
                elif url.endswith(".md") and not url.startswith("http"):
                    target = resolve_doc_path(posixpath.normpath(posixpath.join(posixpath.dirname(p.rel), url)))
                if not isinstance(target, Page):
                    continue
                lab = heading_text(label)
                for a, b in TITLE_FIX.items():
                    lab = lab.replace(a, b)
                if lab and target.rel not in labels and len(lab) <= 60:
                    labels[target.rel] = lab
                if target.rel not in order:
                    order[target.rel] = counter
                    counter += 1

    dates = git_dates(wiki_root)
    images = {}
    problems = []

    def rel_url(frm, to, anchor=""):
        r = posixpath.relpath(to, frm)
        return (r if r != "." else ".") + "/" + anchor

    def fix_anchor(target, anchor, where):
        if not anchor:
            return ""
        a = anchor[1:]
        try:
            from urllib.parse import unquote
            a = unquote(a)
        except Exception:
            pass
        if a in target.anchors:
            return "#" + target.anchors[a]
        low = a.lower()
        if low in target.anchors:
            return "#" + target.anchors[low]
        problems.append(f"{where}: anchor #{a} not found in {target.rel}")
        return "#" + a

    def convert_links(p, text):
        def repl_link(m):
            # a link written inside inline code is code, not a link; `code` inside a link label is fine
            if any(s <= m.start() < e for s, e in spans):
                return m.group(0)
            bang, label, url, title = m.group(1), m.group(2), m.group(3), m.group(4) or ""
            gm = GITLAB_RE.match(url)
            if gm and gm.end() == len(url):
                target = resolve_doc_path(gm.group(1) or "")
                anchor = gm.group(2) or ""
                if target == "HOME":
                    return f"{bang}[{label}]({rel_url(p.url, 'wiki')}{title})"
                if target is None:
                    problems.append(f"{p.rel}: unknown wiki link {url}")
                    return m.group(0)
                return f"{bang}[{label}]({rel_url(p.url, target.url, fix_anchor(target, anchor, p.rel))}{title})"
            if url.startswith("#"):
                return f"{bang}[{label}]({fix_anchor(p, url, p.rel)}{title})"
            if re.match(r"^[a-z]+:", url) or url.startswith("//"):
                return m.group(0)
            # relative path
            path, _, anchor = url.partition("#")
            full = posixpath.normpath(posixpath.join(posixpath.dirname(p.rel), path))
            target = resolve_doc_path(full) if path.endswith(".md") or not posixpath.splitext(path)[1] else None
            if isinstance(target, Page):
                return f"{bang}[{label}]({rel_url(p.url, target.url, fix_anchor(target, '#' + anchor if anchor else '', p.rel))}{title})"
            src_file = (src / full).resolve()
            if bang and src_file.is_file():
                name = src_file.name
                if name in images and images[name] != src_file:
                    raise SystemExit(f"two images named {name}: {images[name]} and {src_file}")
                images[name] = src_file
                out_md_dir = (OUT_DOCS / posixpath.dirname(p.out_rel))
                rel_img = os.path.relpath(OUT_ASSETS / name, out_md_dir).replace("\\", "/")
                return f"![{label}]({rel_img}{title})"
            # outside the wiki (plans, other files): keep the text, drop the link
            problems.append(f"{p.rel}: link outside the wiki -> text: {url}")
            return f"{label} (`{path}`)" if not bang else f"`{path}`"

        pat = re.compile(r"(!?)\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^)\s]+)(\s+\"[^\"]*\")?\)")
        spans = code_spans(text)
        return pat.sub(repl_link, text)

    def escape_tags(text):
        def repl(m):
            name = m.group(2).lower()
            return m.group(0) if name in HTML_TAGS else m.group(0).replace("<", "&lt;").replace(">", "&gt;")
        return re.sub(r"<(/?)([A-Za-z][\w:.-]*)([^<>]*)>", repl, text)

    def process_body(p):
        lines = p.text.split("\n")
        out, i, h1_done = [], 0, False
        # strip navigation outside code
        chunks = split_code(p.text)
        res = []
        for is_code, chunk in chunks:
            if is_code:
                res.append(chunk)
                continue
            new, skip_block = [], False
            for line in chunk.split("\n"):
                s = line.strip()
                if not h1_done and re.match(r"^#\s+", s):
                    h1_done = True
                    continue
                # hand-made tables of contents (the site has the sidebar and the "On this page" list):
                # the heading and the list right after it
                if re.match(r"^#{1,6}\s*(Оглавление|Содержание)\s*:?\s*$", s):
                    skip_block = True
                    continue
                if skip_block:
                    if s == "" or re.match(r"^\s*([-*+]|\d+\.)\s", line):
                        continue
                    skip_block = False
                if s == "{{TOC}}" or s.startswith("← [") or s == "**...раздел все еще в разработке...**":
                    continue
                new.append(line)
            text = "\n".join(new)
            text = map_outside_inline_code(convert_links(p, text), escape_tags)
            res.append(text)
        body = "\n".join(res)
        body = re.sub(r"\n{3,}", "\n\n", body).strip() + "\n"
        return body

    def description(body):
        for is_code, chunk in split_code(body):
            if is_code:
                continue
            for para in chunk.split("\n\n"):
                s = para.strip()
                if not s or s[0] in "#|>-*!<" or re.match(r"^\d+\.", s):
                    continue
                s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
                s = re.sub(r"[`*_]", "", s)
                s = re.sub(r"&lt;|&gt;", "", s)
                s = " ".join(s.split())
                if len(s) < 30:
                    continue
                return s if len(s) <= 180 else s[:177].rsplit(" ", 1)[0] + "…"
            break
        return ""

    outputs = {}
    for rel, p in pages.items():
        body = process_body(p)
        title = clean_title(p.h1)
        fm = ["---", f"title: {json.dumps(title, ensure_ascii=False)}"]
        desc = description(body)
        if desc:
            fm.append(f"description: {json.dumps(desc, ensure_ascii=False)}")
        side = []
        lab = labels.get(rel)
        if rel.endswith("README.md"):
            side.append("  order: 0")
            side.append(f"  label: {json.dumps('Обзор раздела', ensure_ascii=False)}")
        else:
            if lab and lab != title:
                side.append(f"  label: {json.dumps(lab, ensure_ascii=False)}")
            side.append(f"  order: {order.get(rel, 900) + 1}")
        fm.append("sidebar:")
        fm += side
        d = dates.get("doc/" + rel)
        if d:
            fm.append(f"importedUpdated: {d}")
        fm.append("---")
        outputs[OUT_DOCS / p.out_rel] = "\n".join(fm) + "\n\n" + body

    for name, path in images.items():
        outputs[OUT_ASSETS / name] = path.read_bytes()

    changed = []
    for path, content in outputs.items():
        data = content if isinstance(content, bytes) else content.encode("utf-8")
        if not path.exists() or path.read_bytes() != data:
            changed.append(path)
    stale = [f for d in (OUT_DOCS, OUT_ASSETS) if d.exists() for f in d.rglob("*") if f.is_file() and f not in outputs]

    for msg in problems:
        print("note:", msg)
    print(f"pages: {len(pages)}, images: {len(images)}, changed: {len(changed)}, stale: {len(stale)}, notes: {len(problems)}")
    if args.check:
        return 1 if changed or stale else 0
    for f in stale:
        f.unlink()
    for path, content in outputs.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(content, bytes):
            path.write_bytes(content)
        else:
            path.write_text(content, encoding="utf-8", newline="\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
