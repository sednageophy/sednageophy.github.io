/* 編集ページの土台: GitHub への読み書き、work.toml と site.toml の書き出し、画像の準備、文章のプレビュー */

class Trouble extends Error {}            // 画面にそのまま出す、直し方つきのエラー

// ---------- GitHub ----------
class GitHub {
  constructor(repo, token) { this.repo = repo; this.token = token; this.files = new Map(); }

  async api(path, method = 'GET', body) {
    let r;
    try {
      r = await fetch(`https://api.github.com/repos/${this.repo}${path}`, {
        method, cache: 'no-store', body: body && JSON.stringify(body),
        headers: { Authorization: `Bearer ${this.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      });
    } catch { throw new Trouble('GitHub につながりませんでした。通信を確かめて、もう一度押してください。書いた内容は残っています。'); }
    if (r.ok) return r.json();
    const why = (await r.json().catch(() => ({}))).message || '';
    if (r.status === 401) throw Object.assign(new Trouble('トークンが違うか、期限が切れています。作り直して入れてください。'), { login: true });
    if (r.status === 403 && /rate limit/i.test(why)) throw new Trouble('短い時間に操作が続いたため、GitHub に止められています。しばらく待ってから、もう一度押してください。');
    if (r.status === 403) throw new Trouble('このトークンでは書き込めません。Contents を「Read and write」にしたトークンが必要です。');
    if (r.status === 404) throw Object.assign(new Trouble(`${this.repo} を開けません。リポジトリがあるか、トークンの Repository access で選んであるかを確かめてください。`), { login: true });
    throw Object.assign(new Trouble(`GitHub がエラーを返しました(${r.status} ${why})。`), { status: r.status });
  }

  async head() {
    const commit = (await this.api('/git/ref/heads/main')).object.sha;
    const tree = (await this.api(`/git/commits/${commit}`)).tree.sha;
    const list = await this.api(`/git/trees/${tree}?recursive=1`);
    return { commit, tree, files: new Map(list.tree.filter(f => f.type === 'blob').map(f => [f.path, { sha: f.sha, size: f.size }])) };
  }

  async open() {
    const owner = (await this.api('')).owner;
    // 公開リポジトリなので、コミットに本人のメールアドレスを残さない
    this.who = { name: owner.login, email: `${owner.id}+${owner.login}@users.noreply.github.com` };
    this.files = (await this.head()).files;
  }

  async read(path) {
    const f = this.files.get(path);
    if (!f) throw new Trouble(`${path} が見つかりません。`);
    return this.blob(f.sha);
  }
  async blob(sha) {
    const b = await this.api(`/git/blobs/${sha}`);
    return Uint8Array.from(atob(b.content.replace(/\s/g, '')), c => c.charCodeAt(0));
  }

  // changes: パス → 文字列(文章)、Blob(画像など)、null(削除)
  // merge: パス → 関数。開いたあとに自動翻訳などで変わっていたら、いまの中身を渡し、こちらの変更を重ねた文字列を返してもらう
  async commit(message, changes, merge = new Map(), again = true) {
    const head = await this.head(); changes = new Map(changes);
    for (const path of changes.keys()) {
      if (head.files.get(path)?.sha !== this.files.get(path)?.sha) {
        if (merge.has(path) && head.files.has(path)) { changes.set(path, merge.get(path)(new TextDecoder().decode(await this.blob(head.files.get(path).sha)))); continue; }
        throw new Trouble(`${path} が、開いたあとに別の場所で変わっています。必要な文章をコピーしてから、ページを読み込み直してください。`);
      }
    }
    const tree = [];
    for (const [path, value] of changes) {
      const entry = { path, mode: '100644', type: 'blob' };
      if (value === null) { if (head.files.has(path)) tree.push({ ...entry, sha: null }); }
      else if (typeof value === 'string') tree.push({ ...entry, content: value });
      else tree.push({ ...entry, sha: (await this.api('/git/blobs', 'POST', { content: await base64(value), encoding: 'base64' })).sha });
    }
    const made = await this.api('/git/trees', 'POST', { base_tree: head.tree, tree });
    const next = await this.api('/git/commits', 'POST', { message, tree: made.sha, parents: [head.commit], author: this.who, committer: this.who });
    try { await this.api('/git/refs/heads/main', 'PATCH', { sha: next.sha, force: false }); } catch (e) {
      if (e.status === 422 && again) return this.commit(message, changes, merge, false);   // 保存中に別の更新が入ったので、その上に積み直す
      throw e;
    }
    this.files = (await this.head()).files;
    return next.sha;
  }

  // 公開されたか。サイトの version.txt が保存した版か、それより新しい版(自動翻訳のあとなど)になれば完了
  async published(sha, tries) {
    const r = await fetch(`../version.txt?${Date.now()}`, { cache: 'no-store' }).catch(() => null);
    const live = r?.ok ? (await r.text()).trim() : '';
    if (live === sha) return 'done';
    if (tries % 8 === 7) {
      const c = /^[0-9a-f]{40}$/.test(live) && await fetch(`https://api.github.com/repos/${this.repo}/compare/${sha}...${live}?per_page=1`, { cache: 'no-store' }).then(q => q.ok ? q.json() : null).catch(() => null);
      if (c?.status === 'ahead') return 'done';
      const a = await fetch(`https://api.github.com/repos/${this.repo}/actions/runs?head_sha=${sha}&per_page=1`, { cache: 'no-store' }).then(q => q.ok ? q.json() : null).catch(() => null);
      if (['failure', 'startup_failure', 'timed_out'].includes(a?.workflow_runs?.[0]?.conclusion)) return 'failed';
    }
    return '';
  }
}
const base64 = blob => new Promise((ok, ng) => {
  const f = new FileReader(); f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => ng(new Trouble('ファイルを読み込めませんでした。')); f.readAsDataURL(blob);
});

// ---------- TOML の書き出し ----------
const quote = s => JSON.stringify(String(s).replace(/[\ud800-\udfff]/gu, '')).replace(/\x7f/g, '\\u007f');
const block = s => `"""\n${String(s).replace(/\r\n?/g, '\n').replace(/\\/g, '\\\\').replace(/"""/g, '""\\"').trim()}\n"""`;
const plain = v => v instanceof Date ? v.toISOString() : v;
function rest(obj, known) {                // この画面で扱わない項目も、消さずに残す
  const more = Object.fromEntries(Object.entries(obj).filter(([k]) => !known.includes(k)));
  const flat = {}, deep = {};
  for (const [k, v] of Object.entries(more)) (v && typeof v === 'object' && !(v instanceof Date) && !(Array.isArray(v) && typeof v[0] !== 'object') ? deep : flat)[k] = v;
  const out = o => Object.keys(o).length ? TOML.stringify(o).trim() + '\n' : '';
  return [out(flat), out(deep)];
}
const LANGS = [['ja', '日本語'], ['plain', 'やさしく'], ['en', 'English']], OTHERS = ['plain', 'en'];      // build.py の LANGS と同じ
const inLang = (key, lang) => lang === 'ja' ? key : `${key}_${lang}`, textFile = lang => lang === 'ja' ? 'text.md' : `text.${lang}.md`;
const both = keys => OTHERS.flatMap(l => keys.map(k => inLang(k, l)));
const WORK_KEYS = ['title', 'summary', 'date', 'section', 'kind', 'link', 'cover', 'pin', 'draft', 'bar', ...both(['title', 'summary', 'kind'])];
function workToml(w) {
  const line = (k, v) => `${k.padEnd(7)} = ${v}\n`;
  let s = '';
  for (const k of ['title', 'summary', 'date', 'section']) s += line(k, quote(plain(w[k])));
  for (const k of ['kind', 'link', 'cover']) if (w[k]) s += line(k, quote(w[k]));
  for (const k of ['pin', 'draft']) if (w[k]) s += line(k, 'true');
  if (w.bar === false) s += line('bar', 'false');
  const [flat, deep] = rest(w, WORK_KEYS); s += flat;
  for (const k of both(['title', 'summary', 'kind'])) if (w[k]) s += line(k, quote(w[k]));
  return s + deep;
}
const SITE_KEYS = ['name', 'headline', 'summary', 'url', 'repo', 'about', 'sections', 'facts', 'links', ...both(['headline', 'summary', 'about'])];
function siteToml(s) {
  const [flat, deep] = rest(s, SITE_KEYS), table = (name, list, keys) => list.map(x => `[[${name}]]\n` + keys.filter(k => x[k]).map(k => `${k.padEnd(5)} = ${quote(x[k])}\n`).join('')).join('\n');
  return `# サイト全体の設定。ここを直して push すると、数分でサイトに反映されます。
# 名前の後ろに _plain をつけた項目はやさしい日本語版、_en は英語版で使います。なければ日本語のものが出ます。
# 編集ページ(/edit/)から保存すると、このファイルは書き直されます。

name     = ${quote(s.name)}
headline = ${quote(s.headline)}
summary  = ${quote(s.summary || '')}
${both(['headline', 'summary']).filter(k => s[k]).map(k => `${k} = ${quote(s[k])}\n`).join('')}
# 公開先のアドレス(最後は / で終える)と、編集ページが書き込む GitHub のリポジトリ
url  = ${quote(s.url)}
repo = ${quote(s.repo)}
${flat}
# 自己紹介。改行はそのまま出て、空行で段落が分かれます
about = ${block(s.about)}
${both(['about']).filter(k => s[k]).map(k => `${k} = ${block(s[k])}\n`).join('')}
# トップページのセクション。この順に並びます。
#   name  見出し。作品の work.toml の section には、これと同じ言葉を書きます
#   id    アドレスの # の後ろ(英小文字)
#   text  見出しの下の説明(なくても可)
#   order "old" と書くと、作品が古い順に並びます(書かなければ新しい順)
${table('sections', s.sections, ['name', 'id', 'text', 'order', ...both(['name', 'text'])])}
# 自己紹介の横に並ぶ項目。[[facts]] に label と text を書きます(なくても可)
${table('facts', s.facts || [], ['label', 'text', ...both(['label', 'text'])])}
# 自己紹介の下のリンク
${table('links', s.links || [], ['label', 'url', ...both(['label'])])}${deep && '\n' + deep}`;
}

// 開いたときの base から mine で変えた項目だけを、いまの theirs に重ねる
function overlay(theirs, base, mine) {
  const out = { ...theirs }, same = (a, b) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));
  for (const k of new Set([...Object.keys(base), ...Object.keys(mine)])) if (!same(base[k], mine[k])) { if (mine[k] === undefined) delete out[k]; else out[k] = mine[k]; }
  return out;
}

// ---------- 画像と動画 ----------
const extOf = n => (n.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
const MEDIA = /\.(png|jpe?g|webp|gif|svg|mp4|webm)$/i, VIDEO = /\.(mp4|webm)$/i, LIMIT = 25e6;
function safeName(name, taken) {
  const ext = extOf(name), stem = name.slice(0, name.length - (ext ? ext.length + 1 : 0)).toLowerCase().normalize('NFKC').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || (VIDEO.test(name) ? 'movie' : 'fig');
  let n = `${stem}.${ext}`; for (let i = 2; taken.has(n) || /^(index|cover)\./.test(n); i++) n = `${stem}-${i}.${ext}`;
  return n;
}
async function picture(blob) {
  const img = new Image(), url = URL.createObjectURL(blob); img.src = url;
  try { await img.decode(); } catch { throw new Trouble('この画像は開けませんでした。PNG か JPEG で試してください。'); } finally { setTimeout(() => URL.revokeObjectURL(url), 1e3); }
  return img;
}
const toJpeg = (cv, q) => new Promise((ok, ng) => cv.toBlob(b => b ? ok(b) : ng(new Trouble('画像を変換できませんでした。小さめの画像で試してください。')), 'image/jpeg', q));
function cleanPng(b) {                     // PNG は画質を変えず、撮影情報や書き込みだけを取り除く
  const v = new DataView(b.buffer, b.byteOffset), keep = [b.subarray(0, 8)];
  if (b.length < 8 || v.getUint32(0) !== 0x89504e47) throw new Trouble('この PNG は開けませんでした。');
  for (let p = 8; p + 12 <= b.length;) {
    const n = v.getUint32(p) + 12, type = String.fromCharCode(...b.subarray(p + 4, p + 8));
    if (!['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'].includes(type)) keep.push(b.subarray(p, p + n));
    p += n; if (type === 'IEND') break;
  }
  return new Blob(keep, { type: 'image/png' });
}
function hasPlace(b) {                     // 動画に撮影場所(©xyz、ISO6709)が入っているか
  for (let i = 0; i < b.length - 9; i++) {
    if (b[i] === 0xa9 && b[i + 1] === 0x78 && b[i + 2] === 0x79 && b[i + 3] === 0x7a && (b[i + 8] === 43 || b[i + 8] === 45)) return true;
    if (b[i] === 73 && b[i + 1] === 83 && b[i + 2] === 79 && b[i + 3] === 54 && b[i + 4] === 55 && b[i + 5] === 48 && b[i + 6] === 57) return true;
  }
  return false;
}
/* 公開してよい形に整える。写真の撮影場所などの情報は、ここで必ず落とす */
async function prepare(file) {
  const ext = extOf(file.name), base = file.name.replace(/\.[^.]*$/, '');
  if (file.size > LIMIT * 2) throw new Trouble(`${file.name} は大きすぎます。25MB までにしてください。`);
  let out = file, name = file.name;
  if (ext === 'png') out = cleanPng(new Uint8Array(await file.arrayBuffer()));
  else if (VIDEO.test(name)) {
    if (hasPlace(new Uint8Array(await file.arrayBuffer()))) throw new Trouble(`${name} には撮影場所の情報が入っています。iPhone なら、写真アプリの共有画面の「オプション」で位置情報を切って書き出してから選んでください。`);
  } else if (ext === 'mov') throw new Trouble('mov の動画は、見られないブラウザがあります。mp4 にしてから選んでください。');
  else if (file.type.startsWith('image/') && !['gif', 'svg'].includes(ext) || ['heic', 'heif'].includes(ext)) {
    const img = await picture(file), k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
    out = await toJpeg(cv, 0.9); name = `${base}.${ext === 'jpeg' ? 'jpeg' : 'jpg'}`;
  }
  if (out.size > LIMIT) throw new Trouble(`${file.name} は大きすぎます。25MB までにしてください。`);
  return { name, blob: out };
}

// ---------- 文章のプレビュー(build.py の markdown と同じ書き方) ----------
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' })[c]);
function inline(s) {
  const keep = [], stash = x => `\0${keep.push(x) - 1}\0`;
  s = s.replace(/(?<=[^\x00-\x7f])\n|\n(?=[^\x00-\x7f])/g, '').replace(/`([^`]+)`/g, (_, c) => stash(`<code>${esc(c)}</code>`)).replace(/\$[^$\n]+\$/g, m => stash(esc(m)));
  s = esc(s).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return s.replace(/\0(\d+)\0/g, (_, i) => keep[i]);
}
function markdown(text, src) {
  const code = [], hold = x => `\n\n\x01${code.push(x) - 1}\n\n`;
  text = text.replace(/\r\n/g, '\n').replace(/^```\w*\n([\s\S]*?)^```[ \t]*$/gm, (_, c) => hold(`<pre><code>${esc(c)}</code></pre>`)).replace(/^\$\$[\s\S]*?\$\$[ \t]*$/gm, m => hold(`<p>${esc(m)}</p>`));
  return text.trim().split(/\n\s*\n/).map(b => {
    const lines = b.split('\n'); let m;
    if (b[0] === '\x01') return code[+b.slice(1)];
    if ((m = b.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(\s+"大")?\)$/))) {
      const u = src(m[2]), cap = m[1] && `<figcaption>${inline(m[1])}</figcaption>`;
      return !u ? `<p class="bad">${esc(m[2])} が見つかりません</p>` : `<figure>${VIDEO.test(m[2]) ? `<video src="${esc(u)}" controls playsinline></video>` : `<img src="${esc(u)}" alt="">`}${cap}</figure>`;
    }
    if ((m = lines[0].match(/^(#{1,4})\s+(.+)/))) { const n = Math.max(2, m[1].length); return `<h${n}>${inline(m[2])}</h${n}>` + (lines.length > 1 ? markdown(lines.slice(1).join('\n'), src) : ''); }
    if (/^\s*[-*]\s/.test(lines[0])) return '<ul>' + b.split(/\n(?=\s*[-*]\s)/).map(i => `<li>${i.replace(/^\s*[-*]\s+/, '').split('\n').map(x => inline(x.trim())).join('<br>')}</li>`).join('') + '</ul>';
    return b.trim() ? b.split(/\n(?=\u3000)/).map(x => `<p>${inline(x)}</p>`).join('\n') : '';
  }).join('\n');
}
