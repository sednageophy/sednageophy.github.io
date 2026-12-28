/* 動くページの中の言葉(words.toml、words.plain.toml、words.en.toml)を、HTML を見せずに直すための土台。
   長い文章は、段落・箇条書き・見出しなどの「1かたまり」に分け、直したかたまりだけを HTML に戻す。直していないところは一字も変えない */

const wordsFile = lang => lang === 'ja' ? 'words.toml' : `words.${lang}.toml`;
const WORDS_HEAD = { ja: '日本語', plain: 'やさしい日本語。ない項目は日本語が出る', en: '英語' };
function wordsToml(d, lang) {              // tools/translate.py の words_toml と同じ形で書き出す
  const value = v => v.includes('\n') && !v.includes("'''") && !v.endsWith("'") ? `'''\n${v}'''` : v.includes('"') && !v.includes("'") && !v.includes('\n') ? `'${v}'` : quote(v);
  return `# ページの中の言葉(${WORDS_HEAD[lang]})。編集ページ(/edit/)から直せる。#で始まるのは index.html の data-t、@で始まるのは data-ta(読み上げ用)、ほかはプログラムの中の言葉\n` + Object.entries(d).map(([k, v]) => `${quote(k)} = ${value(v)}\n`).join('');
}

const PIECE = /^(?:p|li|h[1-6]|t[hd]|summary|figcaption|option|legend|dt|dd)$/, VOID = /^(?:br|img|input|hr|wbr|source|col)$/;
/* HTML を、文字列(そのまま残すところ)と、直せるかたまり {tag, open, close, inner} の並びに分ける */
function pieces(html) {
  const open = [], found = [];
  for (const m of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>/gi)) {
    const tag = m[2].toLowerCase(), end = m.index + m[0].length; if (!PIECE.test(tag)) continue;
    if (!m[1]) { if (open.length) open.at(-1).holds = true; open.push({ tag, from: m.index, a: end }); continue; }
    const o = open.pop(); if (o?.tag !== tag) return [whole(html)];
    if (!o.holds) found.push({ ...o, b: m.index, to: end });
  }
  if (!found.length) return [whole(html)];
  const out = []; let at = 0;
  for (const f of found.sort((x, y) => x.from - y.from)) { out.push(html.slice(at, f.from), piece(f.tag, html.slice(f.from, f.a), html.slice(f.a, f.b), html.slice(f.b, f.to))); at = f.to; }
  out.push(html.slice(at)); return out;
}
function piece(tag, open, inner, close) { const marks = [], text = toText(inner, marks); return { tag, open, close, inner, marks, was: text, text }; }
const whole = html => piece('', '', html, '');
const joined = list => list.map(p => typeof p === 'string' ? p : p.open + (p.text === p.was ? p.inner : toHtml(p.text, p.marks)) + p.close).join('');

/* かたまりの中の HTML ⇔ 書きやすい文字。**太字**、[文字](アドレス)、r^{2}、M_{0}、改行 = <br>。
   ほかのタグは {{1|中の文字}}、数式や、あとから数字が入るところは {{1}} にして、中身を marks に取っておく */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', apos: "'" };
function toText(html, marks) {
  let out = ''; const stack = [], re = /<(\/?)([a-z][a-z0-9]*)\b([^>]*)>|&(#\d+|#x[0-9a-f]+|\w+);|[^<&]+|[<&]/gi; let m;
  while ((m = re.exec(html))) {
    const tag = m[2]?.toLowerCase();
    if (m[4]) { out += m[4][0] === '#' ? String.fromCodePoint(m[4][1] === 'x' ? parseInt(m[4].slice(2), 16) : +m[4].slice(1)) : ENT[m[4]] ?? m[0]; continue; }
    if (!tag) { out += m[0].replace(/(?<=[^\x00-\x7f])\s*\n\s*|\s*\n\s*(?=[^\x00-\x7f])/g, '').replace(/[ \t]*\n\s*/g, ' '); continue; }
    if (m[1]) { const o = stack.pop(); if (!o) continue; if (o.mark !== undefined && out.length === o.at) { out = out.slice(0, o.from) + `{{${o.mark + 1}}}`; } else out += o.end; continue; }
    if (tag === 'br') { out += '\n'; continue; }
    if (VOID.test(tag) || tag === 'math' || tag === 'svg') {
      let end = re.lastIndex; if (!VOID.test(tag)) end = html.indexOf(`</${tag}>`, end) + tag.length + 3;
      out += `{{${marks.push({ open: html.slice(m.index, end), close: '' })}}}`; re.lastIndex = end; continue;
    }
    const href = tag === 'a' && m[3].match(/^\s+href="([^"\s()]+)"\s*$/)?.[1], bare = !m[3].trim();
    const pair = bare && (tag === 'b' || tag === 'strong') ? ['**', '**'] : bare && tag === 'sup' ? ['^{', '}'] : bare && tag === 'sub' ? ['_{', '}'] : href ? ['[', `](${href.replace(/&amp;/g, '&')})`] : null;
    if (pair) { out += pair[0]; stack.push({ end: pair[1] }); continue; }
    const mark = marks.push({ open: m[0], close: `</${tag}>` }) - 1, from = out.length; out += `{{${mark + 1}|`; stack.push({ end: '}}', mark, from, at: out.length });
  }
  return out;
}
function toHtml(text, marks) {
  let s = text.trim().replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(/\u00a0/g, '&nbsp;');
  s = s.replace(/\[([^\]\n]+)\]\(([^()\s]+)\)/g, (_, t, u) => `<a href="${u.replace(/"/g, '%22')}">${t}</a>`).replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>').replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>').replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>').replace(/\n/g, '<br>');
  for (let was = ''; was !== s;) { was = s; s = s.replace(/\{\{(\d+)\|((?:(?!\{\{|\}\})[\s\S])*)\}\}/g, (a, n, t) => marks[n - 1] ? marks[n - 1].open + t + marks[n - 1].close : a); }
  return s.replace(/\{\{(\d+)\}\}/g, (a, n) => marks[n - 1] ? marks[n - 1].open + marks[n - 1].close : a);
}
/* 保存する前の点検。まずいところがあれば、直し方を返す */
function wrongPiece(p) {
  if (typeof p === 'string' || p.text === p.was) return '';
  const used = [...p.text.matchAll(/\{\{(\d+)(?:\||\}\})/g)].map(m => +m[1]), head = `「${p.text.trim().slice(0, 18)}…」の`;
  for (const n of used) if (!p.marks[n - 1]) return `${head} {{${n}}} は、もとの文にない番号です。消してください。`;
  if (new Set(used).size < used.length) return `${head} {{ }} の同じ番号が2つあります。1つにしてください。`;
  const lost = p.marks.findIndex((x, i) => !used.includes(i + 1) && /\bid=|<math/.test(x.open)); if (lost >= 0) return `${head} {{${lost + 1}}} が消えています。数式か、数字が自動で入るところなので、戻してください。`;
  if (/\{\{|\}\}/.test(toHtml(p.text, p.marks))) return `${head} {{ }} のかっこが閉じていません。`;
  return '';
}
const holes = s => (s.match(/(?<!\{)\{\d\}(?!\})/g) || []).sort().join();        // {0} のような、数字が入るところ
