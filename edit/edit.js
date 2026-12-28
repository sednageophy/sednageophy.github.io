/* 編集ページの画面。保存すると GitHub に1つのコミットとして入り、数分で公開される */
(() => {
  const $ = id => document.getElementById(id), app = $('app'), { repo: REPO, site: SITE } = document.body.dataset;
  const SLUG = /^[a-z0-9][a-z0-9-]*$/, text = b => new TextDecoder().decode(b);
  let store = null, site = null, works = [], auto = false, dirty = false, here = '#/', watching = 0;

  // ---- 小さな部品 ----
  function h(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false)); return e;
  }
  let ids = 0;
  function field(label, input, note) {
    const id = input.id || (input.id = `f${++ids}`), n = note && h('p', { className: 'note', id: `${id}n` }, note);
    if (n) input.setAttribute('aria-describedby', n.id);
    return h('div', { className: 'field' }, h('label', { htmlFor: id }, label), input, n);
  }
  const check = (label, on, set) => h('label', { className: 'check' }, h('input', { type: 'checkbox', checked: !!on, onchange: e => { set(e.target.checked); touch(); } }), h('span', {}, label));
  const file = (label, accept, many, use) => {
    const i = h('input', { type: 'file', accept, multiple: many, className: 'pick', onchange: async () => { const f = [...i.files]; i.value = ''; if (f.length) await run(() => use(f)); } });
    return h('label', { className: 'btn' }, label, i);
  };
  const area = (value, rows, oninput) => { const t = h('textarea', { value: value || '', rows, oninput }); t.style.minHeight = `${rows * 1.7 + 1.3}em`; return t; };
  const line = (value, oninput, more = {}) => h('input', { type: 'text', value: value || '', oninput, ...more });
  const touch = () => { dirty = true; };
  // 言葉の切り替え。押すと、同じ画面をその言葉で描き直す
  const langBar = (now, go) => h('div', { className: 'tabs', role: 'group', 'aria-label': '直す言葉' }, LANGS.map(([l, name]) => h('button', { type: 'button', 'aria-pressed': String(l === now), onclick: () => go(l) }, name)));
  function say(kind, ...what) { const s = $('status'); s.className = kind; s.replaceChildren(...what); s.hidden = !what.length; if (kind === 'bad') s.scrollIntoView({ block: 'nearest' }); }
  async function run(job, button, busy = '保存しています') {        // 処理中は二重に押せないようにし、失敗したら理由を出す
    if (button?.disabled) return; const label = button?.textContent;
    if (button) { button.disabled = true; button.textContent = busy; }
    try { return await job(); } catch (e) {
      if (!(e instanceof Trouble)) console.error(e);
      say('bad', e instanceof Trouble ? e.message : `うまくいきませんでした(${e.message})。`);
      if (e.login && !works.length) login();
    } finally { if (button) { button.disabled = false; button.textContent = label; } }
  }
  function ask(message, no, yes) {
    const d = $('ask'); d.querySelector('p').textContent = message;
    const [a, b] = d.querySelectorAll('button'); a.textContent = no; b.textContent = yes;
    return new Promise(ok => { const end = v => { d.close(); ok(v); }; a.onclick = () => end(false); b.onclick = () => end(true); d.oncancel = () => ok(false); d.showModal(); });
  }
  // 書きかけの文章だけを、この端末に残しておく(トークンは残さない)
  const draft = {
    key: k => `site-edit:${k}`,
    get(k) { try { return JSON.parse(localStorage.getItem(this.key(k))); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(this.key(k), JSON.stringify(v)); } catch { /* 保存できない環境では、残さないだけ */ } },
    drop(k) { try { localStorage.removeItem(this.key(k)); } catch { /* 同上 */ } },
  };

  // ---- 読み込み ----
  async function load() {
    site = TOML.parse(text(await store.read('site.toml')));
    site.sections ||= []; site.links ||= []; site.facts ||= [];
    // 日本語を直すと、ほかの言葉が自動で直るようになっているか(tools/translate.py が記録する)
    auto = store.files.has('tools/synced.json') && JSON.parse(text(await store.read('tools/synced.json'))).on === true;
    const slugs = [...store.files.keys()].map(p => p.match(/^works\/([^/_.][^/]*)\/work\.toml$/)?.[1]).filter(Boolean);
    works = await Promise.all(slugs.map(async slug => ({ slug, data: TOML.parse(text(await store.read(`works/${slug}/work.toml`))) })));
    works.sort((a, b) => !!b.data.pin - !!a.data.pin || String(plain(b.data.date)).localeCompare(String(plain(a.data.date))));
  }
  const inside = slug => [...store.files.keys()].filter(p => p.startsWith(`works/${slug}/`)).map(p => p.slice(`works/${slug}/`.length));
  const kindOf = w => w.data.link ? 'link' : inside(w.slug).includes('index.html') ? 'app' : 'page';
  const coverOf = w => w.data.cover || inside(w.slug).filter(f => /^cover\.(png|jpe?g|webp|gif|svg)$/i.test(f)).sort()[0];
  const urls = new Map();
  async function urlOf(path) {             // リポジトリの中の画像を表示用に読む
    const f = store.files.get(path), k = path + f?.sha; if (!f) return null;
    if (!urls.has(k)) urls.set(k, store.read(path).then(b => URL.createObjectURL(new Blob([b], { type: extOf(path) === 'svg' ? 'image/svg+xml' : VIDEO.test(path) ? `video/${extOf(path)}` : '' }))));
    return urls.get(k);
  }

  // ---- 保存 ----
  async function save(message, changes, back, key, merge, others) {
    watching++; say('ok', '保存しています。');
    const sha = await store.commit(message, changes, merge);
    dirty = false; if (key) draft.drop(key); await load(); location.hash = back; if (location.hash === here) route();
    follow(sha, others);
  }
  const later = 'やさしい日本語と英語は、このあと数分で自動で直ります。';
  async function follow(sha, others) {
    const me = ++watching, link = () => h('a', { href: SITE, target: '_blank', rel: 'noopener' }, 'サイトを見る');
    if (!sha) { say('ok', 'この画面の中だけで保存しました。お試し版なので、サイトには出ません。'); setTimeout(() => { if (me === watching) say(''); }, 5000); return; }
    say('ok', '保存しました。サイトに出るまで1〜2分かかります。');
    for (let i = 0; i < 60 && me === watching; i++) {
      await new Promise(r => setTimeout(r, 7000)); if (me !== watching) return;
      const s = await store.published(sha, i); if (me !== watching) return;
      if (s === 'done') { say('ok', `サイトに出ました。${others ? later : ''}`, link()); return; }
      if (s === 'failed') { say('bad', '保存はできましたが、サイトを作る途中で止まりました。', h('a', { href: `https://github.com/${REPO}/actions`, target: '_blank', rel: 'noopener' }, '理由を見る')); return; }
    }
    if (me === watching) say('ok', '保存はできています。サイトに出るのが遅れているようです。', h('a', { href: `https://github.com/${REPO}/actions`, target: '_blank', rel: 'noopener' }, '様子を見る'));
  }

  // ---- 入口 ----
  function login() {
    const make = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'サイトの編集', description: `${REPO} を編集ページから直すため`, target_name: REPO.split('/')[0], expires_in: '90', contents: 'write' })}`;
    const token = h('input', { type: 'password', autocomplete: 'current-password', required: true, name: 'password' }), go = h('button', { className: 'main' }, '編集をはじめる');
    app.replaceChildren(h('form', { className: 'login', onsubmit: e => {
      e.preventDefault(); const t = token.value.trim(); if (!t) return;
      run(async () => { say(''); const s = new GitHub(REPO, t); await s.open(); store = s; await load(); token.value = ''; route(); }, go, '確かめています');
    } },
    h('h1', {}, 'トークンを入れてください'),
    h('p', {}, 'GitHub が発行する、このサイトだけを書きかえられる合言葉です。'),
    h('input', { type: 'text', name: 'username', autocomplete: 'username', value: REPO, className: 'gone', tabIndex: -1, 'aria-hidden': 'true', readOnly: true }),
    field('トークン', token, 'このページには残しません。ブラウザのパスワード保存を使うと、次から自動で入ります。'), go,
    h('h2', {}, 'はじめて使うとき'),
    h('ol', {}, h('li', {}, h('a', { href: make, target: '_blank', rel: 'noopener' }, 'GitHub のトークン作成画面'), 'を開きます。名前と権限は入力済みです。'),
      h('li', {}, 'Repository access で「Only select repositories」を選び、', h('b', {}, REPO.split('/')[1]), ' だけを選びます。'),
      h('li', {}, 'Permissions に Contents: Read and write があることを確かめて、いちばん下の「Generate token」を押します。'),
      h('li', {}, '出てきた文字列をコピーして、上の欄に貼ります。90日で切れるので、切れたら同じ手順で作り直します。'))));
  }

  // ---- 一覧 ----
  const tabs = on => h('nav', { className: 'tabs' }, h('a', { href: '#/', 'aria-current': on === 'works' && 'page' }, '作品'), h('a', { href: '#/site', 'aria-current': on === 'site' && 'page' }, 'サイトの文章'));
  function list() {
    const row = w => {
      const pic = h('span', { className: 'thumb' }), cover = coverOf(w);
      if (cover) urlOf(`works/${w.slug}/${cover}`).then(u => u && pic.append(h('img', { src: u, alt: '' }))).catch(() => {});
      const [y, m] = String(plain(w.data.date)).split('-');
      return h('li', {}, h('a', { href: `#/w/${w.slug}` }, pic, h('span', {}, h('b', {}, String(w.data.title)), h('small', {}, `${w.data.draft ? '下書き、' : ''}${+y}年${+m}月`))));
    };
    const known = site.sections.map(s => s.name), lost = works.filter(w => !known.includes(w.data.section));
    app.replaceChildren(tabs('works'), h('a', { className: 'btn main', href: '#/new' }, '作品を足す'),
      ...site.sections.map(s => { const mine = works.filter(w => w.data.section === s.name); if (s.order === 'old') mine.sort((a, b) => !!b.data.pin - !!a.data.pin || String(plain(a.data.date)).localeCompare(String(plain(b.data.date)))); return h('section', {}, h('h2', {}, s.name), mine.length ? h('ul', { className: 'rows' }, mine.map(row)) : h('p', { className: 'note' }, 'まだありません。')); }),
      ...(lost.length ? [h('section', {}, h('h2', {}, 'セクションが決まっていないもの'), h('ul', { className: 'rows' }, lost.map(row)))] : []));
  }
  function choose() {
    const item = (to, name, note) => h('li', {}, h('a', { href: to }, h('span', {}, h('b', {}, name), h('small', {}, note))));
    app.replaceChildren(h('h1', {}, '何を載せますか'), h('ul', { className: 'rows' },
      item('#/new/app', 'ブラウザで動くもの', 'シミュレーションやツールなど、HTML のファイル'),
      item('#/new/page', '図、動画、文章', 'Python で作った図や動画に、説明をつけて載せる'),
      item('#/new/link', '別の場所へのリンク', 'YouTube や論文のページなど')), h('a', { className: 'btn', href: '#/' }, 'やめる'));
  }

  // ---- 作品の編集 ----
  async function edit(slug, type) {
    const old = works.find(w => w.slug === slug), fresh = !old;
    if (slug && !old) { location.hash = '#/'; return; }
    const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const data = old ? structuredClone(old.data) : { title: '', summary: '', date: today, section: site.sections.find(s => s.name === { app: 'ツール', page: '最近の解析', link: 'その他' }[type])?.name || site.sections[0].name };
    if (old) { type = kindOf(old); data.date = plain(old.data.date); }
    const had = old ? inside(slug) : [], key = old ? slug : `new-${type}`, changes = new Map();       // changes: ファイル名 → 文字列、Blob、null
    const bodies = {}; for (const [l] of LANGS) bodies[l] = had.includes(textFile(l)) ? text(await store.read(`works/${slug}/${textFile(l)}`)).replace(/^\ufeff/, '') : '';
    // 動くページの中の言葉。words: 言葉 → {名前: 文章}、edits: 直したところだけ(言葉 → {名前: 文章、消したら null})
    const words = {}, edits = { ja: {}, plain: {}, en: {} }, talks = old && type === 'app' && had.includes('words.toml');
    if (talks) for (const [l] of LANGS) words[l] = had.includes(wordsFile(l)) ? TOML.parse(text(await store.read(`works/${slug}/${wordsFile(l)}`))) : {};
    let L = 'ja', name = '', nameTouched = false, coverNew = null;
    const bodies0 = { ...bodies }, data0 = structuredClone(data), keep = () => { touch(); draft.set(key, { data, bodies, name, data0, bodies0, edits }); };
    const files = () => new Set([...had.filter(f => changes.get(f) !== null), ...[...changes].filter(c => c[1] !== null).map(c => c[0])]);
    const shown = async f => changes.has(f) ? (changes.get(f) instanceof Blob ? URL.createObjectURL(changes.get(f)) : null) : had.includes(f) ? urlOf(`works/${slug}/${f}`) : null;

    const back = draft.get(key); if (back && !back.bodies) back.bodies = { ...bodies, ja: back.body || '' };      // 言葉が1つだったころの書きかけ
    if (back?.bodies0) {                   // 書きかけのあとに自動で直った訳を、古い訳で上書きしない
      for (const [l] of LANGS) if (back.bodies[l] === back.bodies0[l]) back.bodies[l] = bodies[l];
      back.data = overlay(data, back.data0, back.data);
    }
    const paint = () => {
      const ja = L === 'ja', own = k => inLang(k, L), set = k => e => { data[k] = e.target.value; keep(); }, show = l => { L = l; paint(); };
      const title = line(data[own('title')], e => { data[own('title')] = e.target.value; if (ja && fresh && !nameTouched) { name = guess(data.title) || name; addr.value = name; } keep(); }, { required: ja, placeholder: ja ? '' : data.title });
      const guess = s => s.toLowerCase().normalize('NFKC').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
      const addr = line(name, e => { name = e.target.value.trim(); nameTouched = true; keep(); }, { autocapitalize: 'none', autocorrect: 'off', spellcheck: false, inputMode: 'url' });
      const summary = area(data[own('summary')], 3, set(own('summary'))); if (!ja) summary.placeholder = data.summary;
      const date = h('input', { type: 'date', value: /^\d{4}-\d\d?$/.test(data.date) ? `${data.date.replace(/-(\d)$/, '-0$1')}-01` : String(data.date).replace(/-(\d)(?=-|$)/g, '-0$1'), oninput: set('date'), required: true });
      const section = h('select', { onchange: set('section') }, site.sections.map(s => h('option', { value: s.name, selected: s.name === data.section }, s.name)));
      if (!site.sections.some(s => s.name === data.section)) data.section = section.value;

      // 中身
      let main;
      if (type === 'link') {
        main = field('リンク先', h('input', { type: 'url', value: data.link || '', placeholder: 'https://', oninput: set('link') }));
      } else if (type === 'app') {
        const state = h('p', { className: 'note' }), size = () => { const f = changes.get('index.html'), n = f !== undefined ? new Blob([f]).size : store.files.get(`works/${slug}/index.html`)?.size; state.textContent = n === undefined ? 'まだ選んでいません。' : `${f !== undefined ? '新しい HTML' : 'いまの HTML'}: ${n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.ceil(n / 1e3) + ' KB'}`; };
        const take = s => {
          if (!/<[a-z!]/i.test(s)) throw new Trouble('HTML ではないようです。.html のファイルか、HTML のソース全体を入れてください。');
          if (new Blob([s]).size > LIMIT) throw new Trouble('大きすぎます。25MB までにしてください。');
          changes.set('index.html', s); touch(); const doc = new DOMParser().parseFromString(s, 'text/html');
          if (!data.title && doc.title) { data.title = title.value = doc.title.trim(); if (fresh && !nameTouched) addr.value = name = guess(data.title); }
          const d = doc.querySelector('meta[name=description]')?.content; if (!data.summary && d) data.summary = summary.value = d.trim();
          say(''); size();
          if (/\bclaude\.(use|complete|db|storage)\b|cdn\.claude|claudeusercontent/.test(s)) say('bad', 'この HTML は、Claude の中でしか動かない機能を使っているようです。公開したら、動くかどうかを確かめてください。');
        };
        const paste = area('', 5), box = h('details', {}, h('summary', {}, 'ソースを貼りつける'), paste, h('button', { type: 'button', className: 'btn', onclick: () => run(() => { take(paste.value); paste.value = ''; box.open = false; }) }, 'これを使う'));
        paste.setAttribute('aria-label', 'HTML のソース');
        size(); main = h('fieldset', {}, h('legend', {}, 'HTML'), state, h('div', { className: 'row' }, file(old ? 'HTML を差しかえる' : 'HTML を選ぶ', '.html,.htm,text/html', false, async ([f]) => take(await f.text()))), box);
      } else {
        const t = area(bodies[L], 14, e => { bodies[L] = e.target.value; keep(); }), view = h('div', { className: 'view', hidden: true });
        const look = h('button', { type: 'button', className: 'btn', onclick: () => run(async () => {
          view.hidden = !view.hidden; t.hidden = !view.hidden; look.textContent = view.hidden ? '仕上がりを見る' : '書くほうに戻る'; if (view.hidden) return;
          const u = new Map(await Promise.all([...files()].filter(f => MEDIA.test(f)).map(async f => [f, await shown(f)]))); view.innerHTML = markdown(bodies[L], f => /^https?:/.test(f) ? null : u.get(f)) || '<p>まだ何も書いていません。</p>';
        }) }, '仕上がりを見る');
        const put = file('図や動画を入れる', 'image/*,video/mp4,video/webm,video/quicktime', true, async list => {
          let add = ''; for (const f of list) { const p = await prepare(f), n = safeName(p.name, files()); changes.set(n, p.blob); add += `\n\n![](${n})`; }
          const body = bodies[L], at = t.selectionStart ?? body.length; t.value = bodies[L] = (body.slice(0, at).trimEnd() + add + '\n\n' + body.slice(at).trimStart()).trimStart(); keep(); say(''); rows();
        });
        main = h('fieldset', {}, h('legend', { id: 'bodyL' }, '本文'), h('div', { className: 'row' }, put, look, !ja && !bodies[L].trim() && bodies.ja.trim() && h('button', { type: 'button', className: 'btn', onclick: () => { bodies[L] = bodies.ja; keep(); paint(); } }, '日本語の本文を写す')), t, view,
          !ja && h('p', { className: 'note' }, auto ? '日本語を直すと、ここも自動で直ります。ここで直した言い回しは、そのまま残ります。' : '空のままなら、この言葉のページは作られず、日本語のページにつながります。'), h('p', { className: 'note' }, '段落は空行で分けます。## で見出し、- で箇条書き、**太字**、[文字](アドレス) でリンク、$ $ で数式になります。図の説明は、![ ] の [ ] の中に書きます。図を本文より大きく出すには、![説明](fig1.png "大") のように「 "大"」をつけます。'));
        t.setAttribute('aria-labelledby', 'bodyL');
      }

      // カバー画像
      const pic = h('div', { className: 'cover' }), slide = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 0.5 }), slideBox = h('div', { hidden: true }, field('見せる位置', slide));
      const showCover = async () => { const f = coverNew ? null : old && coverOf({ slug, data }), u = coverNew ? null : f && changes.get(f) !== null && await shown(f); pic.replaceChildren(coverNew || (u ? h('img', { src: u, alt: 'いまのカバー画像' }) : h('p', { className: 'note' }, 'まだありません。'))); };
      const pickCover = file('画像を選ぶ', 'image/*', false, async ([f]) => {
        const img = await picture(f), cv = h('canvas', { width: 1200, height: 630 }), k = Math.max(1200 / img.naturalWidth, 630 / img.naturalHeight), W = img.naturalWidth * k, H = img.naturalHeight * k;
        const draw = () => { const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 1200, 630); c.drawImage(img, (1200 - W) * slide.value, (630 - H) * slide.value, W, H); };
        slide.value = 0.5; slide.oninput = () => { draw(); touch(); }; slideBox.hidden = W - 1200 < 2 && H - 630 < 2; draw(); coverNew = cv; touch(); say(''); showCover();
      });
      showCover();

      // ほかのファイル
      const others = h('ul', { className: 'files' }), rows = () => {
        const names = [...files()].filter(f => !/^(work\.toml|index\.html|text(\.\w+)?\.md)$/.test(f) && f !== coverOf({ slug, data })).sort();
        others.replaceChildren(...names.map(f => h('li', {}, h('span', {}, f), h('button', { type: 'button', className: 'plain', onclick: () => { if (had.includes(f)) changes.set(f, null); else changes.delete(f); touch(); rows(); } }, '外す')))); others.hidden = !names.length;
      };
      rows();
      const extra = type === 'app' && h('fieldset', {}, h('legend', {}, 'いっしょに使うファイル'), h('p', { className: 'note' }, 'HTML から読み込む js、データ、画像があるときだけ。名前は変えずに置きます。'), others,
        h('div', { className: 'row' }, file('ファイルを足す', '', true, async list => { for (const f of list) { if (['index.html', 'work.toml', 'text.md'].includes(f.name)) throw new Trouble(`${f.name} という名前のファイルは、ここには足せません。`); const p = await prepare(f); changes.set(p.name, p.blob); } touch(); say(''); rows(); })));
      const go = h('button', { type: 'button', className: 'main', onclick: () => run(store_, go) }, data.draft ? '下書きを保存' : '保存して公開');

      async function store_() {
        const miss = [[!data.title.trim(), title, 'タイトルを入れてください。'], [!data.summary.trim(), summary, '説明を入れてください。一覧に出る文です。'], [!/^\d{4}-\d\d?(-\d\d?)?$/.test(data.date), date, '日付を選んでください。'],
          [fresh && !SLUG.test(name), addr, 'アドレスは英小文字、数字、ハイフンで書いてください。'], [fresh && [...store.files.keys()].some(p => p.startsWith(`works/${name}/`)), addr, 'このアドレスはもう使っています。別の名前にしてください。'],
          [type === 'link' && !/^https?:\/\/\S+$/.test(data.link || ''), main.querySelector?.('input'), 'リンク先は https:// から書いてください。'], [type === 'app' && !files().has('index.html'), null, 'HTML を選んでください。'],
          [type === 'page' && !bodies.ja.trim() && ![...files()].some(f => MEDIA.test(f)), null, '本文を書くか、図を入れてください。']].find(m => m[0]);
        if (miss) { if (ja) miss[1]?.focus(); else show('ja'); throw new Trouble(miss[2]); }
        if (talks) for (const [l, label] of LANGS) { const bad = checkWords(words, edits, l); if (bad) { if (L !== l) show(l); throw new Trouble(`${l === 'ja' ? '' : label + 'の'}${bad}`); } }
        if (type === 'page') {
          for (const [l, label] of LANGS) {
            const body = bodies[l], f = textFile(l), gone = [...body.matchAll(/^!\[[^\]]*\]\(([^)\s]+)(?:\s+"大")?\)\s*$/gm)].map(m => m[1]).find(x => !/^http/.test(x) && !files().has(x));
            if (gone) throw new Trouble(`${label}の本文にある ${gone} が見つかりません。図を入れ直すか、その行を消してください。`);
            if (body !== bodies0[l]) changes.set(f, body.trim() ? body.trim() + '\n' : had.includes(f) ? null : undefined);
          }
        }
        // 日本語だけを直したときは、ほかの言葉と食い違わないように知らせる
        const moved = l => bodies[l] !== bodies0[l] || Object.keys(edits[l]).length > 0 || ['title', 'summary'].some(k => (data[inLang(k, l)] || '') !== (data0[inLang(k, l)] || ''));
        const stale = LANGS.filter(([l]) => l !== 'ja' && (bodies0[l].trim() || talks && had.includes(wordsFile(l)) || data0[inLang('title', l)] || data0[inLang('summary', l)]) && !moved(l));
        if (!auto && !fresh && moved('ja') && stale.length && !await ask(`日本語だけが変わっています。${stale.map(x => `「${x[1]}」`).join('と')}の文章は前のままです。`, 'そちらも直す', 'このまま公開')) { show(stale[0][0]); return; }
        if (coverNew) { const was = old && coverOf(old); if (was && had.includes(was)) changes.set(was, null); delete data.cover; changes.set('cover.jpg', await toJpeg(coverNew, 0.88)); }
        const to = fresh ? name : slug; for (const k of ['title', 'summary', 'kind', 'link', ...both(['title', 'summary', 'kind'])]) if (typeof data[k] === 'string') data[k] = data[k].trim();
        const all = new Map([...changes].filter(c => c[1] !== undefined).map(([f, v]) => [`works/${to}/${f}`, v])); all.set(`works/${to}/work.toml`, workToml(data));
        const toml = `works/${to}/work.toml`, merge = fresh ? undefined : new Map([[toml, now => workToml(overlay(TOML.parse(now), data0, data))]]);
        const renew = (was, l) => { const out = { ...was }; for (const [k, v] of Object.entries(edits[l])) if (v === null) delete out[k]; else out[k] = v; return wordsToml(Object.fromEntries(Object.keys(words.ja).filter(k => k in out).map(k => [k, out[k]]).concat(Object.entries(out).filter(([k]) => !(k in words.ja)))), l); };
        if (talks) for (const [l] of LANGS) if (Object.keys(edits[l]).length) { const f = `works/${to}/${wordsFile(l)}`; all.set(f, renew(words[l], l)); merge.set(f, now => renew(TOML.parse(now), l)); }
        await save(`${fresh ? '作品を追加' : '作品を更新'}: ${data.title}`, all, '#/', key, merge, auto && !data.draft && (fresh || moved('ja') || !!data0.draft));
      }
      const live = old && !old.data.draft && type !== 'link' && !window.editDemo;
      app.replaceChildren(h('h1', {}, fresh ? { app: 'ブラウザで動くものを足す', page: '図、動画、文章を足す', link: 'リンクを足す' }[type] : String(old.data.title)),
        live ? h('p', {}, h('a', { href: `../${!ja && (had.includes(textFile(L)) || type === 'app' && data.langs?.includes(L)) ? L + '/' : ''}works/${slug}/`, target: '_blank', rel: 'noopener' }, '公開中のページを見る')) : '',
        back && (JSON.stringify([back.data, back.bodies]) !== JSON.stringify([data, bodies]) || Object.values(back.edits || {}).some(x => Object.keys(x).length)) && !dirty ? h('div', { className: 'back' }, h('p', {}, '保存していない書きかけがあります。図やファイルは残っていないので、入れ直してください。'), h('div', { className: 'row' },
          h('button', { type: 'button', className: 'btn', onclick: () => { Object.assign(data, back.data); Object.assign(bodies, back.bodies); for (const l in back.edits) Object.assign(edits[l], back.edits[l]); name = back.name; nameTouched = !!name; touch(); paint(); } }, '書きかけに戻す'), h('button', { type: 'button', className: 'btn', onclick: e => { draft.drop(key); e.target.closest('.back').remove(); } }, '捨てる'))) : '',
        langBar(L, show),
        ...(type === 'app' && ja ? [main] : []),
        field('タイトル', title, talks && !('#h1' in words.ja) ? '一覧のほか、ページの中の見出しにも出ます。' : undefined), field('説明', summary, '一覧と、X に貼ったときのカードに出ます。何が見られるかを1〜2文で。'),
        ...(type === 'page' || type === 'link' && ja ? [main] : []),
        talks ? inPage(L, words, edits, keep, auto) : !ja && type === 'app' ? h('p', { className: 'note' }, 'ここで変わるのは、一覧に出る文だけです。動くページの中の言葉は、HTML の側で切り替えます。') : '',
        type === 'page' && files().size ? others : '',
        ...(ja ? [
        fresh ? field('アドレス', addr, `英小文字、数字、ハイフン。${SITE}works/ の後ろにつきます。あとから変えられません。`) : '',
        h('div', { className: 'two' }, field('セクション', section), field('日付', date)),
        h('fieldset', {}, h('legend', {}, 'カバー画像'), pic, slideBox, h('div', { className: 'row' }, pickCover), h('p', { className: 'note' }, '一覧と X のカードに出ます。横長に切り抜きます。')),
        extra || '',
        ] : []),
        field('日付の前に添える言葉', line(data[own('kind')], set(own('kind'))), '「シミュレーション」など。なくてもかまいません。'),
        ...(ja ? [
        check('セクションのいちばん上に大きく出す', data.pin, v => { data.pin = v; }), check('下書きにする(サイトに出さない)', data.draft, v => { data.draft = v; go.textContent = v ? '下書きを保存' : '保存して公開'; }),
        h('p', { className: 'note' }, 'リポジトリは公開なので、下書きも GitHub からは見えます。'),
        ] : []),
        h('div', { className: 'bar' }, h('a', { className: 'btn', href: '#/' }, 'やめる'), go),
        old && ja ? h('button', { type: 'button', className: 'plain del', onclick: async e => {
          if (!await ask(`「${old.data.title}」をサイトから消します。元に戻すときは、GitHub の履歴から取り出すことになります。`, 'やめる', '消す')) return;
          run(() => save(`作品を削除: ${old.data.title}`, new Map(had.map(f => [`works/${slug}/${f}`, null])), '#/', key), e.target);
        } }, 'この作品を消す') : '');
    };
    paint();
  }

  // ---- 動くページの中の言葉 ----
  /* 直せるもの(長い文章のかたまり、短い言葉)を、見出しごとにたたんで並べる。edits に、直した項目だけを入れる */
  const rich = (k, ja) => k[0] === '#' || /<[a-z/]/i.test(ja);           // HTML として出る言葉
  function inPage(L, words, edits, keep, auto) {
    const ja = L === 'ja', groups = [], short = [], every = [], now = k => k in edits[L] ? edits[L][k] ?? undefined : words[L][k];
    const group = title => { let g = groups.find(x => x.title === title); if (!g) groups.push(g = { title, rows: [] }); return g; };
    const set = (k, v) => { if (v === (words[L][k] ?? null)) delete edits[L][k]; else edits[L][k] = v; keep(); };
    for (const [k, own] of Object.entries(words.ja)) {
      if (!rich(k, own)) {                 // ボタンやグラフの言葉
        const shown = edits.ja[k] ?? own, t = area(now(k), 1, e => { const v = e.target.value.replace(/\s*\n\s*/g, ' '); set(k, v.trim() ? v : ja ? k[0] === '@' ? '' : k : null); });
        if (!ja) t.placeholder = shown; else t.setAttribute('aria-label', own);
        const row = ja ? h('div', { className: 'leaf' }, t, shown !== k && k[0] !== '@' && h('p', { className: 'note' }, `はじめの言葉: ${k}`)) : field(shown, t);
        short.push({ row, text: () => `${t.value} ${shown}` }); continue;
      }
      const list = pieces(now(k) ?? words.ja[k]), put = () => set(k, joined(list)), long = list.filter(p => typeof p !== 'string');
      let g = null;
      const make = (p, home) => {          // かたまり1つぶんの欄。home は、入っているまとまり
        const t = area(p.text, 1, e => { p.text = e.target.value; put(); }); t.setAttribute('aria-label', { h2: '見出し', h3: '小見出し', li: '箇条書きの1つ', p: '段落', td: '表の1マス', th: '表の見出し', summary: '開くところの名前' }[p.tag] || '文章');
        const row = h('div', { className: `leaf ${p.tag}` }, t, (p.tag === 'li' || p.tag === 'p') && h('div', { className: 'row' },
          h('button', { type: 'button', className: 'plain', onclick: () => { const q = piece(p.tag, `<${p.tag}>`, '', `</${p.tag}>`), it = make(q, home); list.splice(list.indexOf(p) + 1, 0, '\n', q); home.rows.splice(home.rows.indexOf(me) + 1, 0, it); row.after(it.row); every.push(it); it.row.querySelector('textarea').focus(); } }, '下に足す'),
          h('button', { type: 'button', className: 'plain', onclick: () => run(() => { const id = p.marks.some(m => /\bid=/.test(m.open)); if (id) throw new Trouble('この文には、数字が自動で入るところがあるので消せません。'); list.splice(list.indexOf(p), 1); home.rows.splice(home.rows.indexOf(me), 1); every.splice(every.indexOf(me), 1); put(); row.remove(); say(''); }) }, '消す')));
        const me = { row, text: () => p.text }; return me;
      };
      if (long.length === 1 && !long[0].tag && long[0].text.length < 40 && !['#lead', '#h1'].includes(k)) { const it = make(long[0]); if (!ja) it.row.prepend(h('p', { className: 'note' }, pieces(edits.ja[k] ?? words.ja[k])[0].text)); short.push(it); continue; }
      let cells = [];                       // 表の1行ぶん。横に並べる
      const lay = () => { for (const x of cells) x.row.classList.add(`c${Math.min(cells.length, 6)}`); cells = []; };
      for (const p of list) {
        if (typeof p === 'string') { if (/<\/tr>/.test(p)) lay(); if (g && p.includes('<math')) { const box = h('div', { className: 'lock' }); box.innerHTML = p.replace(/<\/?(?:section|ul|article)\b[^>]*>|\sstyle="[^"]*"/g, ''); g.rows.push({ row: box, text: () => '' }); } continue; }
        if (p.tag === 'h2' || p.tag === 'summary' && !g) g = group(p.text); else g ||= group(k === '#lead' || k === '#h1' ? 'はじめの文章' : '図や操作の説明');
        const it = make(p, g); g.rows.push(it); if (/^t[dh]$/.test(p.tag)) cells.push(it);
      }
    }
    if (short.length) groups.push({ title: `ボタンや図の言葉`, rows: short });
    const found = h('div', { className: 'found', hidden: true }), none = h('p', { className: 'note' }, 'この言葉は見つかりません。');
    const boxes = groups.map(g => { every.push(...g.rows.filter(x => x.text())); const inside = h('div', { className: 'leaves' }), d = h('details', { ontoggle: () => { if (d.open) inside.append(...g.rows.map(x => x.row)); } }, h('summary', {}, g.title), inside); return d; });
    const seek = h('input', { type: 'search', placeholder: '直したい言葉をさがす', 'aria-label': '直したい言葉をさがす', oninput: () => {
      const q = seek.value.trim().toLowerCase(), hit = q ? every.filter(x => x.text().toLowerCase().includes(q)) : [];
      for (const d of boxes) { d.open = false; d.hidden = !!q; } found.hidden = !q; found.replaceChildren(...(q ? hit.length ? hit.map(x => x.row) : [none] : []));
    } });
    return h('fieldset', { className: 'inpage' }, h('legend', {}, 'ページの中の文章'), !ja && h('p', { className: 'note' }, auto ? '日本語を直すと、ここも自動で直ります。ここで直した言い回しは、そのまま残ります。' : '空のままなら、日本語のものが出ます。'), seek, found, ...boxes,
      h('p', { className: 'note' }, '**太字**、[文字](アドレス)、r^{2}(上つき)、M_{0}(下つき)が使えます。{0} や {{1}} は、数字や数式が入るところです。消さずに残してください。数式と、図の中の動きは、ここでは直せません。'));
  }
  function checkWords(words, edits, l) {
    for (const [k, v] of Object.entries(edits[l])) {
      if (v === null) continue; const ja = words.ja[k], was = words[l][k] ?? ja;
      if (/\{\{|\}\}/.test(v)) return `文章に {{ }} が残っています。番号が違うか、かっこが閉じていません: 「${v.replace(/<[^>]*>/g, '').match(/.{0,12}(?:\{\{|\}\}).{0,12}/)[0]}」`;
      if (holes(v) !== holes(was)) return `「${v.slice(0, 20)}」の {0} のような印が、もとと違います。数字が入るところなので、同じ数だけ残してください。`;
      if (rich(k, ja)) { const need = s => (s.match(/\bid="[^"]+"|<math/g) || []).sort().join(); if (need(v) !== need(was)) return `「${pieces(v).find(p => typeof p !== 'string')?.text.slice(0, 20)}」のあたりで、{{ }} の印が消えたか、2つになっています。数字や数式が入るところなので、もとの形に戻してください。`; }
    }
    return '';
  }

  // ---- サイトの文章 ----
  function words() {
    const s = structuredClone(site), names = new Map(s.sections.map(x => [x, x.name])), set = k => e => { s[k] = e.target.value; touch(); };
    const draw = L => {
    const ja = L === 'ja', own = k => inLang(k, L);
    const several = (title, list, cols, make, guard) => {
      const box = h('fieldset', {}), paint = () => box.replaceChildren(h('legend', {}, title), ...list.map((x, i) => h('div', { className: 'item' },
        ...cols.filter(c => ja || c[0] !== 'url' && x[c[0]]).map(([k0, label, big]) => [k0 === 'url' ? k0 : own(k0), ja ? label : `${label}: ${x[k0] || ''}`, big]).map(([k, label, big]) => field(label, big ? area(x[k], 2, e => { x[k] = e.target.value; touch(); }) : line(x[k], e => { x[k] = e.target.value; touch(); }))),
        ja && h('div', { className: 'row' }, h('button', { type: 'button', className: 'plain', disabled: !i, onclick: () => { [list[i - 1], list[i]] = [x, list[i - 1]]; touch(); paint(); } }, '上へ'),
          h('button', { type: 'button', className: 'plain', disabled: i === list.length - 1, onclick: () => { [list[i + 1], list[i]] = [x, list[i + 1]]; touch(); paint(); } }, '下へ'),
          h('button', { type: 'button', className: 'plain', onclick: () => run(() => { guard?.(x); list.splice(i, 1); touch(); say(''); paint(); }) }, '消す')))),
      ...(!ja ? [] : [h('div', { className: 'row' }, h('button', { type: 'button', className: 'btn', onclick: () => { list.push(make()); touch(); paint(); box.querySelectorAll('.item')[list.length - 1].querySelector('input').focus(); } }, '1つ足す'))]));
      paint(); return box;
    };
    const newId = () => { for (let i = 1; ; i++) if (!s.sections.some(x => x.id === `section-${i}`)) return `section-${i}`; };
    const go = h('button', { type: 'button', className: 'main', onclick: () => run(async () => {
      for (const [k, label] of [['headline', '見出し'], ['name', '名前'], ['about', '自己紹介']]) if (!String(s[k] || '').trim()) throw new Trouble(`${label}を入れてください。`);
      s.headline = s.headline.replace(/\s*\n\s*/g, '').trim(); for (const l of OTHERS) if (s[inLang('headline', l)]) s[inLang('headline', l)] = s[inLang('headline', l)].replace(/\s*\n\s*/g, l === 'en' ? ' ' : '').trim();
      for (const x of s.sections) { x.name = x.name.trim(); if (!x.name) throw new Trouble('名前のないセクションがあります。'); }
      if (!s.sections.length) throw new Trouble('セクションは1つ以上要ります。');
      if (new Set(s.sections.map(x => x.name)).size < s.sections.length) throw new Trouble('同じ名前のセクションがあります。');
      s.links = s.links.filter(x => x.label?.trim() || x.url?.trim()); s.facts = s.facts.filter(x => x.label?.trim() || x.text?.trim());
      for (const x of s.links) if (!x.label?.trim() || !/^(https?:\/\/|mailto:)\S+$/.test(x.url || '')) throw new Trouble('リンクには、表示する文字と https:// から始まるアドレスが要ります。');
      for (const x of s.facts) if (!x.label?.trim() || !x.text?.trim()) throw new Trouble('自己紹介の横の項目には、見出しと内容の両方が要ります。');
      const all = new Map([['site.toml', siteToml(s)]]), moved = new Map([...names].filter(([x, was]) => was && x.name !== was).map(([x, was]) => [was, x.name]));
      for (const w of works) if (moved.has(w.data.section)) all.set(`works/${w.slug}/work.toml`, workToml({ ...w.data, section: moved.get(w.data.section) }));   // 名前を変えたセクションの作品もついてくる
      const texts = x => JSON.stringify([x.headline, x.summary, x.about, x.sections.map(y => [y.name, y.text]), x.facts, x.links.map(y => y.label)]);
      await save('サイトの文章を更新', all, '#/site', undefined, undefined, auto && texts(s) !== texts(site));
    }, go) }, '保存して公開');
    app.replaceChildren(tabs('site'), langBar(L, draw), ja ? '' : h('p', { className: 'note' }, auto ? '日本語を直すと、ここも自動で直ります。' : '空のままなら、日本語のものが出ます。'), field('見出し', area(s[own('headline')], 2, set(own('headline'))), 'トップページのいちばん大きな文字です。'), ja ? field('名前', line(s.name, set('name'))) : '',
      field('自己紹介', area((s[own('about')] || '').trim(), 7, set(own('about'))), '改行はそのまま出ます。空行を入れると段落が分かれます。'), field('検索結果などに出る説明(なくても可)', area(s[own('summary')], 2, set(own('summary'))), 'トップページを X に貼ったときのカードにも出ます。'),
      several('セクション', s.sections, [['name', '名前'], ['text', '説明(なくても可)', true]], () => ({ name: '', id: newId(), text: '' }), x => { const n = works.filter(w => w.data.section === names.get(x)).length; if (n) throw new Trouble(`「${names.get(x)}」には作品が ${n} 件あります。先にほかのセクションへ移してください。`); }),
      !ja && !s.links.length ? '' : several('リンク', s.links, [['label', '表示する文字'], ['url', 'アドレス']], () => ({ label: '', url: '' })), !ja && !s.facts.length ? '' : several('自己紹介の横の項目', s.facts, [['label', '見出し'], ['text', '内容', true]], () => ({ label: '', text: '' })),
      h('div', { className: 'bar' }, h('a', { className: 'btn', href: '#/' }, 'やめる'), go));
    };
    draw('ja');
  }

  // ---- 画面の切りかえ ----
  async function route() {
    if (!store) { login(); return; }
    here = location.hash || '#/'; const [, a, b] = here.split('/'); window.scrollTo(0, 0);
    if (a === 'site') words(); else if (a === 'new' && ['app', 'page', 'link'].includes(b)) await run(() => edit(null, b)); else if (a === 'new') choose(); else if (a === 'w') await run(() => edit(b)); else list();
  }
  let holding = false;
  const setHash = to => { try { history.replaceState(null, '', to); } catch { location.hash = to; } };
  addEventListener('hashchange', async () => {
    if ((location.hash || '#/') === here || holding) return;
    if (dirty) {
      const to = location.hash; holding = true; setHash(here);
      const leave = await ask('保存していない変更があります。', '編集を続ける', '保存せずに移る'); holding = false;
      if (!leave) return; dirty = false; setHash(to || '#/');
    }
    if ($('status').className === 'bad') say('');
    route();
  });
  addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

  if (window.top !== window.self && !window.editDemo) { app.textContent = 'このページは、ほかのページの中では開けません。'; return; }
  if (window.editDemo) run(async () => { store = window.editDemo; await store.open(); await load(); route(); }); else login();
})();
