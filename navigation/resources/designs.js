// navigation/designs.html — five alternative layouts for the Resources / Archive link trees, side by side as
// prototypes. All of them read the live data the trees do: data/resources.json (through HubData.normalize) for
// the sections and their pages, then each page's markdown (markdown/ first, then seed/), parsed with
// HubData.parseMarkdown. ?d=<id> picks the layout (the switcher at the top keeps it in the address).
(function () {
    const SECTIONS = [['tech', 'Technology Resources'], ['topics', 'General Resources'], ['archive', 'Archive']];
    const LAYOUTS = [
        ['index', 'Index', 'One outline, every level opening in place — [+] to open, [-] to close. After a studio site\'s tag menu.'],
        ['tags', 'Tags A–Z', 'Every section and sub-section as a tag, alphabetised with a letter gutter. Tick tags to collect their links.'],
        ['board', 'Board', 'A card per page, sections folded into ▸ toggles under a "quick links" line. After a Notion "open tabs" archive.'],
        ['directory', 'Directory', 'Pages down a dotted middle rail, the open page\'s links as name ( note ) to the right, chapters numbered across the top.'],
        ['ledger', 'Ledger', 'Every link in one sortable, filterable table.']
    ];

    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const slug = s => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const ext = u => /^https?:/i.test(u || '');
    const linkAttrs = it => `href="${esc(it.link || '#')}"${ext(it.link) ? ' target="_blank" rel="noopener"' : ''}`;
    const short = (s, n) => (s = String(s || '').trim()).length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;

    // ── Data ──
    async function md(slugName) {
        for (const dir of ['markdown', 'seed']) {
            try {
                const r = await fetch(`resources/${dir}/${slugName}.md`, { cache: 'no-cache' });
                if (r.ok) { const t = await r.text(); if (!/^\s*<(!doctype|html)/i.test(t)) return t; }
            } catch (e) { /* next */ }
        }
        return null;
    }
    // a page as a plain tree: { name, items, children } at every level (topic → section → sub-section)
    function pageTree(p) {
        const folder = f => ({ name: f.name, items: f.items, children: f.subfolders.map(sf => ({ name: sf.name, items: sf.items, children: [] })) });
        const loose = p.folders.filter(f => !p.topics.some(t => t.name === f.topic)).map(folder);
        const topics = p.topics.map(t => ({ name: t.name, items: [], children: p.folders.filter(f => f.topic === t.name).map(folder) }));
        return loose.concat(topics);
    }
    const count = n => n.items.length + n.children.reduce((a, c) => a + count(c), 0);

    async function load() {
        let raw = [];
        try { const r = await fetch('../data/resources.json?t=' + Date.now()); raw = r.ok ? await r.json() : []; } catch (e) { /* defaults */ }
        const hub = HubData.normalize(raw);
        return Promise.all(SECTIONS.map(async ([id, title]) => {
            const sec = hub.find(s => s.id === id) || { items: [] };
            const pages = await Promise.all((sec.items || []).map(async it => {
                const s = it.href.split('/').pop().replace('.html', '');
                const text = await md(s);
                if (!text) return null;
                const parsed = HubData.parseMarkdown(text);
                const page = { slug: s, title: it.title, desc: it.desc || parsed.intro.description, href: 'resources/' + s + '.html', ...parsed };
                page.tree = pageTree(page);
                page.count = page.tree.reduce((a, n) => a + count(n), 0);
                return page;
            }));
            return { id, title, pages: pages.filter(Boolean) };
        }));
    }

    // ── 1. Index ── one outline: section → page → topic → section → sub-section → links, opened in place
    function index(data) {
        const node = (name, n, kids, depth, open) => `<li class="ix-node${open ? ' open' : ''}">
            <button class="ix-toggle" aria-expanded="${open}" data-depth="${depth}"><span class="ix-box"></span>${esc(name)}<span class="ix-count">${n}</span></button>
            <div class="ix-kids"><div class="ix-inner">${kids}</div></div></li>`;
        const links = items => items.length ? `<ul class="ix-links">${items.map(it =>
            `<li><a ${linkAttrs(it)}>${esc(it.name)}</a>${it.description ? `<span class="ix-paren">( ${esc(short(it.description, 70))} )</span>` : ''}</li>`).join('')}</ul>` : '';
        const tree = (n, d) => node(n.name, count(n), links(n.items) + (n.children.length ? `<ul class="ix-list">${n.children.map(c => tree(c, d + 1)).join('')}</ul>` : ''), d, false);
        const html = data.map((sec, si) => node(sec.title, sec.pages.reduce((a, p) => a + p.count, 0),
            `<ul class="ix-list">${sec.pages.map(p => node(p.title, p.count, `<ul class="ix-list">${p.tree.map(n => tree(n, 2)).join('')}</ul>`, 1, false)).join('')}</ul>`, 0, si === 0)).join('');
        return `<div class="dz-index">
            <div class="ix-head">SONIAPOLIS / RESOURCES <span class="ix-tools"><button class="ix-all" data-open="1">[+] open all</button> <button class="ix-all" data-open="0">[-] close all</button></span></div>
            <ul class="ix-list ix-root">${html}</ul>
          </div>`;
    }
    function indexBind(stage) {
        stage.addEventListener('click', e => {
            const t = e.target.closest('.ix-toggle');
            if (t) { const li = t.parentElement; li.classList.toggle('open'); t.setAttribute('aria-expanded', li.classList.contains('open')); return; }
            const all = e.target.closest('.ix-all');
            if (all) stage.querySelectorAll('.ix-node').forEach(li => {
                const on = all.dataset.open === '1' ? li.querySelector('.ix-toggle').dataset.depth < 2 : false;   // "open all" opens to the page level
                li.classList.toggle('open', on);
                li.querySelector('.ix-toggle').setAttribute('aria-expanded', on);
            });
        });
    }

    // ── 2. Tags A–Z ── every section / sub-section name as a #tag; ticked tags collect their links on the right
    let tagMap = null;
    function tags(data) {
        tagMap = new Map();
        const add = (name, it, where) => {
            const k = slug(name);
            if (!tagMap.has(k)) tagMap.set(k, { name, links: [] });
            tagMap.get(k).links.push({ it, where });
        };
        data.forEach(sec => sec.pages.forEach(p => {
            const walk = (n, path) => {
                n.items.forEach(it => add(n.name, it, path.concat(n.name).join(' › ')));
                n.children.forEach(c => walk(c, path.concat(n.name)));
            };
            p.tree.forEach(n => walk(n, [p.title]));
        }));
        const list = [...tagMap.entries()].filter(([, t]) => t.links.length).sort((a, b) => a[1].name.localeCompare(b[1].name));
        let letter = '';
        const rows = list.map(([k, t]) => {
            const L = (t.name.match(/[a-z0-9]/i) || ['#'])[0].toUpperCase();
            const first = L !== letter; letter = L;
            return `<label class="tg-row${first ? ' tg-first' : ''}"><span class="tg-letter">${first ? L : ''}</span><input type="checkbox" value="${k}"><span class="tg-box"></span><span class="tg-name">#${esc(t.name.toLowerCase())}</span><span class="tg-n">${t.links.length}</span></label>`;
        }).join('');
        return `<div class="dz-tags">
            <div class="tg-col">
              <div class="tg-head">[-] SEARCH BY TAGS <input class="tg-filter" type="text" placeholder="filter…" aria-label="Filter tags"> <button class="tg-clear">[ clear ]</button></div>
              <div class="tg-list">${rows}</div>
            </div>
            <aside class="tg-out"><p class="tg-empty">Tick a tag or two.</p></aside>
          </div>`;
    }
    function tagsBind(stage) {
        const out = stage.querySelector('.tg-out');
        const draw = () => {
            const on = [...stage.querySelectorAll('.tg-row input:checked')].map(i => tagMap.get(i.value));
            out.innerHTML = !on.length ? '<p class="tg-empty">Tick a tag or two.</p>' : on.map(t => `<section class="tg-group">
                <h3>#${esc(t.name.toLowerCase())}</h3>
                <ul>${t.links.map(({ it, where }) => `<li><a ${linkAttrs(it)}>${esc(it.name)}</a><span>${esc(where)}</span></li>`).join('')}</ul></section>`).join('');
            out.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
        };
        stage.addEventListener('change', e => { if (e.target.matches('.tg-row input')) draw(); });
        stage.querySelector('.tg-filter').addEventListener('input', e => {
            const q = e.target.value.trim().toLowerCase();
            stage.querySelectorAll('.tg-row').forEach(r => { r.hidden = !!q && !r.querySelector('.tg-name').textContent.includes(q); });
        });
        stage.querySelector('.tg-clear').addEventListener('click', () => { stage.querySelectorAll('.tg-row input').forEach(i => { i.checked = false; }); draw(); });
    }

    // ── 3. Board ── a card per page: banner, highlighted title, "quick links", then each section as a ▸ toggle
    const BUBBLES = `<div class="bd-bubbles" aria-hidden="true">o ˚ ·O° ˳ · o˚ ⋅ ˚ · ° o</div>`;
    function board(data) {
        let n = 0;
        const card = p => {
            const hue = (n++ * 47) % 360;
            const banner = p.intro && p.intro.image
                ? `<img src="${esc(p.intro.image)}" alt="">`
                : `<span class="bd-pattern" style="--h:${hue}"></span>`;
            const toggles = p.tree.map(t => `<details class="bd-toggle"><summary>${esc(t.name)}</summary><div class="bd-body">
                ${t.items.length ? `<ul>${t.items.map(it => `<li><a ${linkAttrs(it)}>${esc(it.name)}</a></li>`).join('')}</ul>` : ''}
                ${t.children.map(c => `<details class="bd-toggle bd-sub"><summary>${esc(c.name)}</summary><div class="bd-body"><ul>${c.items.map(it => `<li><a ${linkAttrs(it)}>${esc(it.name)}</a></li>`).join('')}${c.children.map(g => g.items.map(it => `<li><a ${linkAttrs(it)}>${esc(it.name)}</a></li>`).join('')).join('')}</ul></div></details>`).join('')}
              </div></details>`).join('');
            return `<article class="bd-card">
                <div class="bd-banner">${banner}</div>
                <h3 class="bd-title"><a href="${esc(p.href)}">${esc(p.title)}</a></h3>
                <div class="bd-quick"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 9.5l3-3M5 7.5L3.6 8.9a2.3 2.3 0 003.3 3.3L8.3 10.8M11 8.5l1.4-1.4a2.3 2.3 0 00-3.3-3.3L7.7 5.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>quick links <span>${p.count}</span></div>
                ${toggles}
                ${BUBBLES}
              </article>`;
        };
        return `<div class="dz-board">${data.map(sec => `<section class="bd-section"><h2 class="bd-sec-title">${esc(sec.title)}</h2>
            <div class="bd-grid">${sec.pages.map(card).join('')}</div></section>`).join('')}</div>`;
    }

    // ── 4. Directory ── typographic left, dotted page rail in the middle, links as "name ( note )" on the right
    let dirData = null, dirSec = 0, dirPage = 0, dirChap = 0;
    function directory(data) {
        dirData = data;
        return `<div class="dz-dir">
            <div class="dr-type" aria-hidden="true">
              <span class="dr-big">r</span><span class="dr-e">e</span><span class="dr-of">display of</span>
              <span class="dr-ghost">the art of keeping links</span>
              <span class="dr-word">sources</span>
              <span class="dr-circle">i</span>
            </div>
            <div class="dr-rule"></div>
            <div class="dr-bar"></div>
            <nav class="dr-rail"></nav>
            <div class="dr-list"></div>
          </div>`;
    }
    function dirDraw(stage, fade) {
        const sec = dirData[dirSec], page = sec.pages[dirPage] || sec.pages[0];
        const chapters = page.tree;
        const chap = chapters[dirChap] || chapters[0];
        stage.querySelector('.dr-bar').innerHTML = `<span class="dr-tag">${dirData.map((s, i) => `<button class="dr-sec${i === dirSec ? ' on' : ''}" data-sec="${i}">${esc(s.title.split(' ')[0])}</button>`).join('')}</span>
            <span class="dr-chaps">┌ ${esc(page.title.toUpperCase())}: ${chapters.map((c, i) => `<button class="dr-chap${c === chap ? ' on' : ''}" data-chap="${i}" title="${esc(c.name)}">${i + 1}</button>`).join(' ')} ┐</span>`;
        stage.querySelector('.dr-rail').innerHTML = sec.pages.map((p, i) => `<button class="dr-page${p === page ? ' on' : ''}" data-page="${i}">.${esc(slug(p.title).replace(/-/g, ''))}</button>`).join('');
        const rows = n => n.items.map(it => `<li><a ${linkAttrs(it)}>${esc(it.name.toLowerCase())}</a>${it.description ? `<span>( ${esc(short(it.description, 48).toLowerCase())} )</span>` : ''}</li>`).join('');
        const block = (n, d) => (d ? `<h4>${esc(n.name.toLowerCase())}</h4>` : '') + rows(n) + n.children.map(c => block(c, d + 1)).join('');
        const list = stage.querySelector('.dr-list');
        list.innerHTML = chap ? `<h3>${esc(chap.name.toLowerCase())}</h3><ul>${block(chap, 0)}</ul>` : '';
        if (fade) list.animate([{ opacity: 0, transform: 'translateX(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.3,0.1,0.2,1)' });
    }
    function directoryBind(stage) {
        dirDraw(stage, false);
        stage.addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b) return;
            if (b.dataset.sec) { dirSec = +b.dataset.sec; dirPage = 0; dirChap = 0; }
            else if (b.dataset.page) { dirPage = +b.dataset.page; dirChap = 0; }
            else if (b.dataset.chap) dirChap = +b.dataset.chap;
            else return;
            dirDraw(stage, true);
        });
    }

    // ── 5. Ledger ── every link as a row: filter by text or section, sort by any column
    let rows = [], sortKey = 'name', sortDir = 1;
    function ledger(data) {
        rows = [];
        data.forEach(sec => sec.pages.forEach(p => {
            const walk = (n, path) => {
                n.items.forEach(it => rows.push({ it, name: it.name, sec: sec.title, where: path.concat(n.name).join(' › '), desc: it.description || '' }));
                n.children.forEach(c => walk(c, path.concat(n.name)));
            };
            p.tree.forEach(n => walk(n, [p.title]));
        }));
        return `<div class="dz-ledger">
            <div class="lg-tools"><input class="lg-q" type="search" placeholder="filter ${rows.length} links…" aria-label="Filter links">
              <span class="lg-chips">${['All'].concat(data.map(s => s.title)).map((t, i) => `<button class="lg-chip${i ? '' : ' on'}" data-sec="${i ? esc(t) : ''}">${esc(t)}</button>`).join('')}</span>
              <span class="lg-count"></span></div>
            <table class="lg-table"><thead><tr>
              <th data-k="name">Name</th><th data-k="where">Where</th><th data-k="desc">Note</th></tr></thead><tbody></tbody></table>
          </div>`;
    }
    function ledgerBind(stage) {
        let q = '', sec = '';
        const body = stage.querySelector('tbody');
        const draw = () => {
            const words = q.toLowerCase().split(/\s+/).filter(Boolean);
            const shown = rows.filter(r => (!sec || r.sec === sec) && words.every(w => (r.name + ' ' + r.where + ' ' + r.desc).toLowerCase().includes(w)))
                .sort((a, b) => sortDir * a[sortKey].localeCompare(b[sortKey]));
            body.innerHTML = shown.slice(0, 400).map(r => `<tr><td><a ${linkAttrs(r.it)}>${esc(r.name)}</a></td><td>${esc(r.where)}</td><td>${esc(short(r.desc, 90))}</td></tr>`).join('');
            stage.querySelector('.lg-count').textContent = shown.length + (shown.length > 400 ? ' (first 400)' : '') + ' links';
            stage.querySelectorAll('th').forEach(th => { th.dataset.sort = th.dataset.k === sortKey ? (sortDir > 0 ? '↑' : '↓') : ''; });
        };
        stage.querySelector('.lg-q').addEventListener('input', e => { q = e.target.value; draw(); });
        stage.addEventListener('click', e => {
            const chip = e.target.closest('.lg-chip');
            if (chip) { sec = chip.dataset.sec; stage.querySelectorAll('.lg-chip').forEach(c => c.classList.toggle('on', c === chip)); draw(); }
            const th = e.target.closest('th');
            if (th) { if (sortKey === th.dataset.k) sortDir = -sortDir; else { sortKey = th.dataset.k; sortDir = 1; } draw(); }
        });
        draw();
    }

    const RENDER = { index, tags, board, directory, ledger };
    const BIND = { index: indexBind, tags: tagsBind, directory: directoryBind, ledger: ledgerBind };

    async function start() {
        const data = await load();
        const sw = document.getElementById('dz-switch'), note = document.getElementById('dz-note');
        let cur = new URLSearchParams(location.search).get('d');
        if (!RENDER[cur]) cur = LAYOUTS[0][0];
        const show = id => {
            cur = id;
            history.replaceState(null, '', '?d=' + id);
            sw.innerHTML = LAYOUTS.map(([k, label], i) => `<button class="dz-tab${k === id ? ' on' : ''}" data-d="${k}"><span>${i + 1}</span>${esc(label)}</button>`).join('');
            note.textContent = LAYOUTS.find(l => l[0] === id)[2];
            const stage = document.getElementById('dz-stage');
            const fresh = stage.cloneNode(false);      // a fresh stage, so the previous layout's listeners go with it
            stage.replaceWith(fresh);
            fresh.id = 'dz-stage';
            fresh.innerHTML = RENDER[id](data);
            if (BIND[id]) BIND[id](fresh);
            fresh.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' });
        };
        sw.addEventListener('click', e => { const b = e.target.closest('.dz-tab'); if (b) show(b.dataset.d); });
        show(cur);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
