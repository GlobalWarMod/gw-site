"""English wiki pages: map the Russian anchors of links to the English ones and check the heading structure.

    python scripts/i18n_anchors.py [--check]

Translations (src/content/docs/en/wiki/<path>.md) keep the headings of the Russian page 1:1 (same count, levels and
order) and keep the links of the Russian text, anchors included. This script replaces every "#anchor" of a link in an
English page by the id of the heading at the same position in the English target page:
    ru target page, heading with id "anchor" -> its index i -> i-th heading of the en target page -> its id.
A target page that is not translated yet keeps the Russian anchor (the link then leads to the Russian fallback text,
which has those ids). Problems (heading count or levels differ, unknown anchor) are printed; exit 1 with --check when
something is wrong or would change.
"""
import os
import re
import sys
import unicodedata

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RU = os.path.join(SITE, "src", "content", "docs", "wiki")
EN = os.path.join(SITE, "src", "content", "docs", "en", "wiki")
HTML = set("a abbr b br code del em i img kbd mark q s samp small span strong sub sup u var".split())


def slug(text, seen):
    """github-slugger (the heading ids of the site)."""
    s = "".join(ch for ch in text.strip().lower() if ch in " -_" or unicodedata.category(ch)[0] in "LNM")
    s = s.replace(" ", "-")
    base, n = s, seen.get(s, 0)
    if n:
        while "%s-%d" % (base, n) in seen:
            n += 1
        s = "%s-%d" % (base, n)
    seen[base] = n + 1
    seen.setdefault(s, 1)
    return s


def heading_text(md):
    t = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", md)
    t = re.sub(r"</?([A-Za-z][\w-]*)[^<>]*>", lambda m: "" if m.group(1).lower() in HTML else m.group(0), t)
    t = t.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")
    t = t.replace("`", "").replace("**", "").replace("__", "")
    return re.sub(r"(?<!\w)[*_](.+?)[*_](?!\w)", r"\1", t).strip()


def split_code(text):
    """[(is_code, chunk)] by fenced code blocks."""
    out, buf, fence = [], [], None
    for line in text.split("\n"):
        m = re.match(r"^\s*(```+|~~~+)", line)
        if m and (fence is None or (m.group(1)[0] == fence[0] and len(m.group(1)) >= len(fence))):
            if fence is None:
                out.append((False, "\n".join(buf)))
                buf, fence = [line], m.group(1)
            else:
                buf.append(line)
                out.append((True, "\n".join(buf)))
                buf, fence = [], None
            continue
        buf.append(line)
    out.append((fence is not None, "\n".join(buf)))
    return out


def headings(path):
    """[(level, id)] of h2..h6 of a page (h1 is the title), or None when there is no such file."""
    if not os.path.isfile(path):
        return None
    text = open(path, encoding="utf-8").read()
    text = re.sub(r"^---\n.*?\n---\n", "", text, flags=re.S)
    res, seen = [], {}
    for is_code, chunk in split_code(text):
        if is_code:
            continue
        for line in chunk.split("\n"):
            m = re.match(r"^(#{2,6})\s+(.*?)\s*#*\s*$", line)
            if m:
                res.append((len(m.group(1)), slug(heading_text(m.group(2)), seen)))
    return res


def page_file(root, rel_url):
    """"addons/slots" -> <root>/addons/slots.md or <root>/addons/slots/index.md."""
    a = os.path.join(root, *rel_url.split("/")) + ".md"
    b = os.path.join(root, *rel_url.split("/"), "index.md") if rel_url else os.path.join(root, "index.md")
    return a if os.path.isfile(a) or not os.path.isfile(b) else b


def main():
    check = "--check" in sys.argv
    problems, changed = [], 0
    cache = {}

    def pair(url):
        if url not in cache:
            ru = headings(page_file(RU, url))
            en = headings(page_file(EN, url))
            cache[url] = (ru, en)
        return cache[url]

    for dirpath, _, files in os.walk(EN):
        for name in files:
            if not name.endswith(".md"):
                continue
            path = os.path.join(dirpath, name)
            rel = os.path.relpath(path, EN).replace("\\", "/")[:-3]
            here = rel[:-len("/index")] if rel.endswith("/index") else ("" if rel == "index" else rel)
            ru, en = pair(here)
            if ru is not None and en is not None and [l for l, _ in ru] != [l for l, _ in en]:
                problems.append("%s: headings differ from the Russian page (ru %d, en %d)" % (rel, len(ru), len(en)))
            text = open(path, encoding="utf-8").read()

            def repl(m):
                nonlocal changed
                url, anchor = m.group(2), m.group(3)
                if re.match(r"^[a-z]+:|^//", url):
                    return m.group(0)
                if url == "":
                    target = here
                else:
                    target = os.path.normpath(os.path.join("/" + here, url)).replace("\\", "/").strip("/")
                    if target.startswith("..") or "/assets/" in "/" + target + "/":
                        return m.group(0)
                tru, ten = pair(target)
                if tru is None or ten is None:
                    return m.group(0)  # target not translated (or not a page): the Russian anchor stays
                ids = [i for _, i in tru]
                if anchor in [i for _, i in ten]:
                    return m.group(0)  # already an English id
                if anchor not in ids:
                    problems.append("%s: #%s not found in %s" % (rel, anchor, target or "wiki"))
                    return m.group(0)
                k = ids.index(anchor)
                if k >= len(ten):
                    problems.append("%s: #%s -> %s has fewer headings in English" % (rel, anchor, target))
                    return m.group(0)
                changed += 1
                return "%s(%s#%s)" % (m.group(1), url, ten[k][1])

            out = []
            for is_code, chunk in split_code(text):
                if not is_code:
                    chunk = re.sub(r"(\])\(([^)\s#]*)#([^)\s]+)\)", repl, chunk)
                out.append(chunk)
            new = "\n".join(out)
            if new != text and not check:
                open(path, "w", encoding="utf-8", newline="\n").write(new)

    for p in problems:
        print("problem:", p)
    print("anchors mapped: %d, problems: %d" % (changed, len(problems)))
    return 1 if check and (changed or problems) else 0


if __name__ == "__main__":
    sys.exit(main())
