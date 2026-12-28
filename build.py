"""サイトを組み立てる。Python 3.11 以上だけで動く(追加のインストールは不要)。

  python build.py                 dist/ にサイトを作る
  python build.py serve           作って、http://localhost:8000 で確認する
  python build.py add sim.html    HTML 1ファイルを works/ に追加する
"""
import datetime
import html
import http.server
import json
import os
import re
import shutil
import sys
from functools import partial
from pathlib import Path

try:
    import tomllib
except ModuleNotFoundError:
    sys.exit("Python 3.11 以上が必要です。いまのバージョン: " + sys.version.split()[0])

ROOT = Path(__file__).resolve().parent
WORKS, THEME, EDIT, DIST = ROOT / "works", ROOT / "theme", ROOT / "edit", ROOT / "dist"
IMAGES = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}
VIDEOS = {".mp4", ".webm"}
MONTHS = "January February March April May June July August September October November December".split()
# 言葉ごとの置き場所。日本語が本体で、ほかは /plain/ と /en/ の下に同じ形で並べる
LANGS = {"ja": {"dir": "", "html": "ja"}, "plain": {"dir": "plain/", "html": "ja"}, "en": {"dir": "en/", "html": "en"}}
WORDS = tomllib.loads((THEME / "words.toml").read_text(encoding="utf-8"))
esc = partial(html.escape, quote=True)

for stream in (sys.stdout, sys.stderr):      # Windows の端末で文字が出せなくても止まらないように
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(errors="replace")


class SiteError(Exception):
    """直し方を伝えて止めるためのエラー"""


# ---------- 読み込み ----------
def read_toml(path):
    try:
        return tomllib.loads(path.read_text(encoding="utf-8-sig"))
    except tomllib.TOMLDecodeError as e:
        raise SiteError(f"{path.relative_to(ROOT)} の書き方に誤りがあります: {e}")


def tr(data, key, lang):
    """その言葉での値。title_en のような項目がなければ、日本語のものを使う"""
    return data.get(key if lang == "ja" else f"{key}_{lang}") or data.get(key, "")


def when(w, lang):
    y, m = w["sort"][:2]
    kind = tr(w, "kind", lang)
    return (kind + WORDS[lang]["join"] if kind else "") + WORDS[lang]["when"].format(y=y, m=m, month=MONTHS[m - 1])


def read_work(folder, sections):
    name, info = folder.name, folder / "work.toml"
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", name):
        raise SiteError(f"works/{name}: フォルダ名は英小文字・数字・ハイフンだけにしてください")
    if not info.exists():
        raise SiteError(f"works/{name}: work.toml がありません。works/_template/work.toml をコピーしてください")
    w = read_toml(info)
    for key in ("title", "summary", "date", "section"):
        if not str(w.get(key, "")).strip():
            raise SiteError(f"works/{name}/work.toml: {key} がありません")
    if w["section"] not in sections:
        raise SiteError(f'works/{name}/work.toml: section の「{w["section"]}」は site.toml にありません。使えるのは {"、".join(sections)} です')
    w["date"] = str(w["date"])
    m = re.fullmatch(r"(\d{4})-(\d{1,2})(?:-(\d{1,2}))?", w["date"])
    if not m or not 1 <= int(m[2]) <= 12 or not 1 <= int(m[3] or 1) <= 31:
        raise SiteError(f"works/{name}/work.toml: date は 2027-01-15 の形で書いてください")
    w["sort"] = (int(m[1]), int(m[2]), int(m[3] or 0))
    w["slug"], w["dir"], w["part"], w["back"] = name, folder, sections[w["section"]], sections[w["section"]]["id"]

    if w.get("cover") and not (folder / w["cover"]).exists():
        raise SiteError(f"works/{name}: cover に書かれた {w['cover']} が見つかりません")
    if not w.get("cover"):
        w["cover"] = next((f.name for f in sorted(folder.glob("cover.*")) if f.suffix.lower() in IMAGES), None)

    media = [f for f in folder.iterdir() if f.suffix.lower() in IMAGES | VIDEOS and f.name != w["cover"]]
    w["type"] = ("link" if w.get("link") else "app" if (folder / "index.html").exists()
                 else "page" if (folder / "text.md").exists() or media else None)
    if not w["type"]:
        raise SiteError(f"works/{name}: 中身がありません。index.html、text.md、画像、link のどれかを入れてください")
    # どの言葉のページがあるか。文章の作品は text.en.md などがあるもの、動く作品は langs に書いたもの
    langs = w.get("langs", [])
    if not isinstance(langs, list) or any(x not in LANGS for x in langs):
        raise SiteError(f'works/{name}/work.toml: langs は ["plain", "en"] の形で書いてください')
    w["langs"] = ["ja"] + [x for x in LANGS if x != "ja" and (
        x in langs if w["type"] == "app" else w["type"] == "page" and (folder / f"text.{x}.md").exists())]
    # 動く作品の中の言葉。ない項目は日本語のものを使う
    if w["type"] == "app" and (folder / "words.toml").exists():
        ja = read_words(folder / "words.toml")
        w["words"] = {x: ja | (read_words(folder / f"words.{x}.toml") if x != "ja" else {}) for x in w["langs"]}
    return w


def read_words(path):
    words = read_toml(path) if path.exists() else {}
    if bad := next((k for k, v in words.items() if not isinstance(v, str)), None):
        raise SiteError(f'works/{path.parent.name}/{path.name}: {bad} は "" で囲んだ文字にしてください')
    return words


def read_site():
    site = read_toml(ROOT / "site.toml")
    for key in ("name", "headline", "url", "about", "sections"):
        if not site.get(key):
            raise SiteError(f"site.toml: {key} がありません")
    ids = [x.get("id", "") for x in site["sections"]]
    for x in site["sections"]:
        if x.get("order", "new") not in ("new", "old"):
            raise SiteError(f'site.toml: 「{x.get("name", "")}」の order は "new"(新しい順)か "old"(古い順)にしてください')
        if not x.get("name") or not re.fullmatch(r"[a-z][a-z0-9-]*", x.get("id", "")) or ids.count(x["id"]) > 1 or x["id"] in ("about", "ball", "say", "nums"):
            raise SiteError("site.toml: sections には name と、ほかと重ならない英小文字の id が要ります(about は自己紹介で使っています)")
    return site


def read_works(site):
    sections = {x["name"]: x for x in site["sections"]}
    works = [read_work(d, sections) for d in sorted(WORKS.iterdir()) if d.is_dir() and d.name[0] not in "._"]
    for w in works:
        if w.get("draft"):
            print(f"  下書きなので載せません: {w['title']}")
    works = [w for w in works if not w.get("draft")]
    return sorted(works, key=lambda w: (bool(w.get("pin")), w["sort"], w["slug"]), reverse=True)


# ---------- 部品 ----------
def fill(template, folder=THEME, **values):
    """theme/ や edit/ の HTML にある {{名前}} を置きかえる"""
    text = (folder / template).read_text(encoding="utf-8")
    return re.sub(r"\{\{(\w+)\}\}", lambda m: str(values[m[1]]), text)


def inline(s):
    s = re.sub(r"(?<=[^\x00-\x7f])\n|\n(?=[^\x00-\x7f])", "", s)      # 日本語の途中の改行が空白にならないように
    keep = []

    def stash(x):
        keep.append(x)
        return f"\0{len(keep) - 1}\0"
    s = re.sub(r"`([^`]+)`", lambda m: stash(f"<code>{esc(m[1])}</code>"), s)
    s = re.sub(r"\$[^$\n]+\$", lambda m: stash(esc(m[0])), s)          # 数式の中は変換しない
    s = esc(s)
    s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", r'<a href="\2">\1</a>', s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    return re.sub("\0(\\d+)\0", lambda m: keep[int(m[1])], s)


def switch(lang, langs, base, path=""):
    """言葉の切り替え。base はこのページからサイトの先頭まで、path は言葉のフォルダから先"""
    if len(langs) < 2:
        return ""
    return (f'<div class="lang" role="group" aria-label="{esc(WORDS[lang]["lang_name"])}">' + "".join(
        f'<a href="{base}{LANGS[x]["dir"]}{path}" lang="{LANGS[x]["html"]}"{" aria-current=" + chr(34) + "true" + chr(34) if x == lang else ""}>{WORDS[x]["label"]}</a>'
        for x in langs) + "</div>")


def figure(src, caption="", base="", big=False):
    cap = f"<figcaption>{inline(caption)}</figcaption>" if caption else ""
    if not src.startswith("http"):
        src = base + src
    if Path(src).suffix.lower() in VIDEOS:
        return f'<figure><video src="{esc(src)}" controls playsinline preload="metadata"></video>{cap}</figure>'
    # 図はタップすると原寸で開く。"大" をつけた図は、本文より広く出す
    return f'<figure{" class=" + chr(34) + "big" + chr(34) if big else ""}><a href="{esc(src)}"><img src="{esc(src)}" alt="{esc(caption)}" loading="lazy"></a>{cap}</figure>'


def markdown(text, where, base="", name="text.md"):
    """よく使う書き方だけの小さな Markdown(見出し、段落、箇条書き、コード、画像・動画、数式)"""
    out, code = [], []

    def hold(m):                                                      # ``` のコードと $$ の数式は先によけておく
        code.append(f"<pre><code>{esc(m[2])}</code></pre>" if m[2] is not None else f"<p>{esc(m[0])}</p>")
        return f"\n\n\1{len(code) - 1}\n\n"
    text = re.sub(r"(?ms)^```(\w*)\n(.*?)^```\s*?$|^\$\$.*?\$\$\s*?$", hold, text.replace("\r\n", "\n"))
    for block in re.split(r"\n\s*\n", text.strip()):
        block = block.strip("\n")
        lines = block.split("\n")
        if block.startswith("\1"):
            out.append(code[int(block[1:])])
        elif m := re.fullmatch(r'!\[([^\]]*)\]\(([^)\s]+)(\s+"大")?\)', block.strip()):
            if not m[2].startswith("http") and not (where / m[2]).exists():
                raise SiteError(f"works/{where.name}/{name}: {m[2]} が見つかりません")
            out.append(figure(m[2], m[1], base, bool(m[3])))
        elif m := re.match(r"(#{1,4})\s+(.+)", lines[0]):
            level = max(2, len(m[1]))
            out.append(f"<h{level}>{inline(m[2])}</h{level}>")
            if len(lines) > 1:
                out.append(markdown("\n".join(lines[1:]), where, base, name))
        elif re.match(r"\s*[-*]\s", lines[0]):                        # 「- 」のない行は、前の項目の続き(改行して出す)
            items = re.split(r"\n(?=\s*[-*]\s)", block)
            out.append("<ul>" + "".join("<li>" + "<br>".join(inline(x.strip()) for x in re.sub(r"^\s*[-*]\s+", "", i).split("\n")) + "</li>" for i in items) + "</ul>")
        else:                                                         # 全角の空白で始まる行は、字下げした新しい段落
            out += ["<p>" + inline(x) + "</p>" for x in re.split(r"\n(?=\u3000)", block)]
    return "\n".join(out)


def meta(site, title, summary, path="", image=None, lang="ja", langs=("ja",)):
    """検索結果と、X などでリンクを貼ったときの表示"""
    url = site["url"].rstrip("/") + "/"
    image, here = url + (image or "theme/og.jpg"), url + LANGS[lang]["dir"] + path
    # 検索には日本語と英語を対にして知らせる。やさしい版は、同じ日本語の別ページとして置く
    pair = [x for x in langs if x != "plain"]
    return "\n".join([
        *([f'<meta name="description" content="{esc(summary)}">', f'<meta property="og:description" content="{esc(summary)}">'] if summary else []),
        f'<link rel="canonical" href="{esc(here)}">',
        *([f'<link rel="alternate" hreflang="{LANGS[x]["html"]}" href="{esc(url + LANGS[x]["dir"] + path)}">' for x in pair] if len(pair) > 1 and lang in pair else []),
        '<meta property="og:type" content="website">',
        f'<meta property="og:site_name" content="{esc(site["name"])}">',
        f'<meta property="og:title" content="{esc(title)}">',
        f'<meta property="og:url" content="{esc(here)}">',
        f'<meta property="og:image" content="{esc(image)}">',
        '<meta name="twitter:card" content="summary_large_image">',
    ])


# ---------- ページ ----------
def work_item(w, lead, lang, base):
    cover = ""
    if w["cover"]:
        lazy = "" if lead else ' loading="lazy"'
        cover = f'<img src="{base}works/{w["slug"]}/{esc(w["cover"])}" alt="" width="1200" height="630"{lazy}>'
    # その言葉のページがなければ、日本語のページへつなぐ
    href = w["link"] if w["type"] == "link" else f'{"" if lang in w["langs"] else base}works/{w["slug"]}/'
    note = "" if lang in w["langs"] or w["type"] == "link" else WORDS[lang].get("only_ja", "")
    title, summary = tr(w, "title", lang), tr(w, "summary", lang)
    ja = ' lang="ja"' if lang == "en" and title == w["title"] else ""
    return (f'<li class="work{" lead" if lead else ""}{"" if cover else " plain"}">'
            f'<a href="{esc(href)}">{cover}<span class="words"><strong{ja}>{esc(title)}</strong>'
            f'<span class="sum"{ja}>{esc(summary)}</span>'
            f'<span class="when">{esc(when(w, lang) + (WORDS[lang]["join"] + note if note else ""))}</span></span></a></li>')


def section(x, works, lang, base):
    works = [w for w in works if w["section"] == x["name"]]
    if x.get("order") == "old":
        works.sort(key=lambda w: (not w.get("pin"), w["sort"], w["slug"]))
    lead = bool(works) and (bool(works[0].get("pin")) or len(works) % 2 == 1)   # 奇数なら先頭を大きくして、段を揃える
    parts = [f'<p class="intro">{inline(tr(x, "text", lang))}</p>'] if x.get("text") else []
    if works:
        parts.append('<ul class="works">\n' + "\n".join(work_item(w, lead and i == 0, lang, base) for i, w in enumerate(works)) + "\n</ul>")
    return (f'<section id="{x["id"]}">\n<h2>{esc(tr(x, "name", lang))}</h2>\n<div class="in">'
            + ("\n".join(parts) or f'<p class="intro">{WORDS[lang]["soon"]}</p>') + "</div>\n</section>")


def home(site, works, lang):
    base = "../" if LANGS[lang]["dir"] else ""
    facts = "".join(f'<div><dt>{esc(tr(f, "label", lang))}</dt><dd>{inline(tr(f, "text", lang))}</dd></div>' for f in site.get("facts", []))
    return fill(
        "home.html", **{f"w_{k}": esc(v) for k, v in WORDS[lang].items()}, lang=LANGS[lang]["html"], mode=lang, base=base, switch=switch(lang, list(LANGS), base or "./"),
        meta=meta(site, site["name"], tr(site, "summary", lang), lang=lang, langs=LANGS), name=esc(site["name"]), headline=esc(tr(site, "headline", lang)),
        nav="\n      ".join(f'<a href="#{x["id"]}">{esc(tr(x, "name", lang))}</a>' for x in site["sections"]),
        sections="\n".join(section(x, works, lang, base) for x in site["sections"]),
        about="".join("<p>" + "<br>".join(inline(x.strip()) for x in p.strip().split("\n")) + "</p>" for p in re.split(r"\n\s*\n", tr(site, "about", lang).strip())),
        facts=f'<dl class="facts">{facts}</dl>' if facts else "",
        links="".join(f'<li><a href="{esc(x["url"])}" rel="me">{esc(tr(x, "label", lang))}</a></li>' for x in site.get("links", [])))


def work_page(site, w, lang):
    """text.md と画像・動画からページを作る"""
    base = "../../../" if LANGS[lang]["dir"] else "../../"
    files = f'{base}works/{w["slug"]}/' if lang != "ja" else ""             # 図は日本語のページのものを使う
    folder, name = w["dir"], "text.md" if lang == "ja" else f"text.{lang}.md"
    if (folder / name).exists():
        body = markdown((folder / name).read_text(encoding="utf-8-sig"), folder, files, name)
    else:
        body = "\n".join(figure(f.name) for f in sorted(folder.iterdir())
                         if f.suffix.lower() in IMAGES | VIDEOS and f.name != w["cover"])
    math = (THEME / "math.html").read_text(encoding="utf-8") if "$" in body else ""
    return fill("page.html", meta=work_meta(site, w, lang), name=esc(site["name"]), title=esc(tr(w, "title", lang)), lang=LANGS[lang]["html"],
                base=base, home=base + LANGS[lang]["dir"], switch=switch(lang, w["langs"], base, f'works/{w["slug"]}/'), w_site_nav=WORDS[lang]["site_nav"],
                summary=esc(tr(w, "summary", lang)), when=esc(when(w, lang)), section=esc(tr(w["part"], "name", lang)), back=w["back"], body=body, math=math)


def work_meta(site, w, lang):
    return meta(site, tr(w, "title", lang), tr(w, "summary", lang), f'works/{w["slug"]}/', f'works/{w["slug"]}/{w["cover"]}' if w["cover"] else None, lang, w["langs"])


def put_words(src, w, lang):
    """words.toml の言葉をページに入れる。
      <p data-t="lead"></p>             中身に、"#lead" の HTML
      <input data-ta="size">            aria-label に、"@size" の文字
      <h1 data-title></h1>              作品のタイトル
      <script data-words></script>      ほかの言葉と tx()。tx('再生') は、words.toml に "再生" があればその文字を返す"""
    words, used, where = w["words"][lang], set(), f'works/{w["slug"]}'

    def word(k):
        used.add(k)
        if k not in words:
            raise SiteError(f"{where}/words.toml: {k} がありません(index.html で使っています)")
        return words[k]

    def body(m):
        if m[4]:
            raise SiteError(f'{where}/index.html: data-t="{m[3]}" の中身は、words.toml に書いてください')
        return m[1] + word("#" + m[3]) + m[5]
    src = re.sub(r'(?i)(<([a-z][a-z0-9]*)\b[^>]*\sdata-t="(\w+)"[^>]*>)(\s*[^<\s]?)(</\2>)', body, src)
    if left := [m[1] for m in re.finditer(r'<[a-z][^>]*\sdata-t="(\w+)"', src) if "#" + m[1] not in used]:
        raise SiteError(f'{where}/index.html: data-t="{left[0]}" の中身は、words.toml に書いてください')
    src = re.sub(r'(\sdata-ta="(\w+)")', lambda m: f'{m[1]} aria-label="{esc(word("@" + m[2]))}"', src)
    src = re.sub(r"(<h1\b[^>]*\sdata-title[^>]*>)(</h1>)", lambda m: m[1] + re.sub(r"\b\d-D\b", r'<span style="white-space:nowrap">\g<0></span>', esc(tr(w, "title", lang))) + m[2], src)
    rest = {k: v for k, v in words.items() if k not in used and k != v}
    code = f"const WORDS = {json.dumps(rest, ensure_ascii=False)};\nconst tx = (ja, ...v) => (WORDS[ja] ?? ja).replace(/\\{{(\\d)\\}}/g, (_, i) => v[i]);"
    return src.replace("<script data-words></script>", "<script>\n" + code.replace("</", "<\\/").replace("<!--", "<\\!--") + "\n</script>")


def work_app(site, w, lang):
    """ほかで作った HTML はそのまま使い、上端の「戻る」の帯とリンク用の情報だけを足す。words.toml があれば、その言葉も入れる。
    日本語以外では <html data-lang="en"> のようにして渡し、作品の中のプログラムが言葉を選ぶ"""
    src = (w["dir"] / "index.html").read_text(encoding="utf-8-sig")
    if "words" in w:
        src = put_words(src, w, lang)
    # オプショナルチェーン(window.claude?.)で書かれたものは、無くても動くので数えない
    if lang == "ja" and re.search(r"\bclaude\.(use|complete|db|storage)\b|cdn\.claude|claudeusercontent", src):
        warn(f'works/{w["slug"]}/index.html: Claude の中でしか動かない機能を使っているようです。公開後の動作を確かめてください')
    if not re.match(r"\s*<!doctype", src, re.I):
        src = "<!DOCTYPE html>\n" + src
    head = "" if re.search(r'property=["\']og:title', src) else work_meta(site, w, lang)
    for tag, pattern in (("charset", r"<meta[^>]+charset"), ("viewport", r'<meta[^>]+name=["\']?viewport')):
        if not re.search(pattern, src, re.I):
            head = {"charset": '<meta charset="utf-8">',
                    "viewport": '<meta name="viewport" content="width=device-width,initial-scale=1">'}[tag] + "\n" + head
    title = f'<title>{esc(tr(w, "title", lang))}</title>'
    if not re.search(r"<title", src, re.I):
        head += "\n" + title
    if lang != "ja" or "words" in w:
        src = re.sub(r"(?is)<title[^>]*>.*?</title>", lambda m: title, src, count=1)
    if lang != "ja":
        head = f'<base href="../../../works/{w["slug"]}/">\n' + head          # js や画像は日本語のページのものを使う
        attrs = f'lang="{LANGS[lang]["html"]}" data-lang="{lang}"'
        found = re.search(r"<html\b([^>]*)>", src, re.I)
        if found:
            old = re.sub(r"""(?i)\s+lang=("[^"]*"|'[^']*'|[^\s>]+)""", "", found[1])
            src = src[:found.start()] + f"<html {attrs}{old}>" + src[found.end():]
        else:
            src = re.sub(r"(?i)^(\s*<!doctype[^>]*>)", lambda m: f"{m[1]}<html {attrs}>", src, count=1)
    anchor = re.search(r"<head\b[^>]*>", src, re.I) or re.search(r"<html\b[^>]*>", src, re.I) or re.match(r"\s*<!doctype[^>]*>", src, re.I)
    src = src[:anchor.end()] + "\n" + head + src[anchor.end():]
    if w.get("bar", True):
        bar = fill("bar.html", back_to=esc(WORDS[lang]["back_to"].format(name=site["name"])), home="../../" + LANGS[lang]["dir"], back=w["back"],
                   switch=switch(lang, w["langs"], "../../", f'works/{w["slug"]}/')).strip()
        body = re.search(r"<body\b[^>]*>", src, re.I)
        if body:
            src = src[:body.end()] + "\n" + bar + src[body.end():]
        else:
            src += f"\n<script>document.body.insertAdjacentHTML('afterbegin',{json.dumps(bar)})</script>"
    return src


# ---------- 組み立て ----------
warnings = []


def warn(message):
    warnings.append(message)
    print(f"  注意: {message}")


def build():
    warnings.clear()
    site = read_site()
    works = read_works(site)
    shutil.rmtree(DIST, ignore_errors=True)
    DIST.mkdir(exist_ok=True)

    def write(path, text):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")
    (DIST / "theme").mkdir()
    for f in THEME.iterdir():
        if f.suffix not in (".html", ".toml"):
            shutil.copy2(f, DIST / "theme" / f.name)
    for lang, x in LANGS.items():
        write(DIST / x["dir"] / "index.html", home(site, works, lang))
    write(DIST / "404.html", fill("404.html", name=esc(site["name"]), url=esc(site["url"].rstrip("/") + "/")))
    write(DIST / ".nojekyll", "")
    write(DIST / "version.txt", os.environ.get("GITHUB_SHA", ""))      # 編集ページが、公開されたかを確かめるのに使う
    if site.get("repo") and EDIT.is_dir():
        shutil.copytree(EDIT, DIST / "edit", ignore=shutil.ignore_patterns("*.html", ".*"))
        write(DIST / "edit" / "index.html",
              fill("index.html", EDIT, name=esc(site["name"]), repo=esc(site["repo"]), url=esc(site["url"].rstrip("/") + "/")))
    for w in works:
        out = DIST / "works" / w["slug"]
        if w["type"] == "link":
            if w["cover"]:
                out.mkdir(parents=True)
                shutil.copy2(w["dir"] / w["cover"], out)
            continue
        shutil.copytree(w["dir"], out, ignore=shutil.ignore_patterns("work.toml", "text.md", "text.*.md", "words.toml", "words.*.toml", ".*", "__pycache__"))
        if len(w["langs"]) > 1 and w["type"] == "app" and "words" not in w and "dataset.lang" not in "".join(
                f.read_text(encoding="utf-8", errors="ignore") for f in w["dir"].iterdir() if f.suffix in (".html", ".js")):
            warn(f'works/{w["slug"]}: langs がありますが、作品の中で dataset.lang を見ていないので、言葉が切り替わりません')
        for lang in w["langs"]:
            write(DIST / LANGS[lang]["dir"] / "works" / w["slug"] / "index.html", (work_app if w["type"] == "app" else work_page)(site, w, lang))
        if not w["cover"]:
            warn(f'works/{w["slug"]}: cover.jpg(1200×630)を入れると、一覧とXのカードに絵が出ます')
    print(f"dist/ にサイトを作りました(作品 {len(works)} 件)")
    for x in site["sections"]:
        inside = [w["title"] for w in works if w["section"] == x["name"]]
        print(f'  {x["name"]}: {"、".join(inside) or "まだありません"}')


def add(path):
    src = Path(path)
    if not src.is_file():
        raise SiteError(f"{path} が見つかりません")
    found = re.search(r"(?is)<title[^>]*>(.*?)</title>", src.read_text(encoding="utf-8-sig", errors="replace"))
    guess = html.unescape(found[1]).strip() if found else src.stem

    names = [x["name"] for x in read_site()["sections"]]

    def ask(label, default=""):
        return input(f"{label}{f' [{default}]' if default else ''}: ").strip() or default
    slug = ask("フォルダ名(英小文字とハイフン)", re.sub(r"[^a-z0-9]+", "-", src.stem.lower()).strip("-"))
    folder = WORKS / slug
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", slug):
        raise SiteError("フォルダ名は英小文字・数字・ハイフンだけにしてください")
    if folder.exists():
        raise SiteError(f"works/{slug} はもうあります。別の名前にしてください")
    info = {"title": ask("タイトル", guess), "summary": ask("説明(1〜2文)", guess),
            "date": datetime.date.today().isoformat(),
            "section": ask("セクション(" + "、".join(f"{i}={n}" for i, n in enumerate(names, 1)) + ")", "3" if len(names) > 2 else "1")}
    pick = info["section"]
    info["section"] = names[int(pick) - 1] if pick.isdigit() and 1 <= int(pick) <= len(names) else pick
    if info["section"] not in names:
        raise SiteError(f"セクションは番号か、{'、'.join(names)} のどれかで答えてください")
    folder.mkdir()
    shutil.copy2(src, folder / "index.html")
    (folder / "work.toml").write_text(
        "".join(f"{k:<7} = {json.dumps(v, ensure_ascii=False)}\n" for k, v in info.items()), encoding="utf-8", newline="\n")
    print(f"works/{slug}/ に追加しました。cover.jpg(1200×630)を入れると、一覧に絵が出ます。")


def serve():
    build()
    handler = partial(http.server.SimpleHTTPRequestHandler, directory=str(DIST))
    print("http://localhost:8000 を開いてください(終わるときは Ctrl+C)")
    try:
        http.server.ThreadingHTTPServer(("127.0.0.1", 8000), handler).serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    args = sys.argv[1:]
    try:
        if not args:
            build()
        elif args == ["serve"]:
            serve()
        elif args[0] == "add" and len(args) == 2:
            add(args[1])
        else:
            sys.exit(__doc__)
    except SiteError as e:
        sys.exit(f"エラー: {e}")
