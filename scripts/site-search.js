// Site search: [ search 🔍 ] at the end of the board list, where the admin link was (that moves to after
// [github][linkedin][about]) — same font and size as the board's links, grey while idle. Loaded by nav-menu.js, so every page with the board bar gets it.
// The index is built the first time the box is focused, all client-side: the site's main pages, blog posts
// (data/posts.json), the media collections (data/*.json) and every link in the Resources / Guides
// trees (their markdown, read the same way hub.js does — markdown/ first, then seed/). Typing shows a small
// preview of the best matches under the box; Enter opens the highlighted one. The board bar is hidden on phones
// (mobile.css), so this is desktop only.
(function () {
    const PAGES = [
        ['Home', '/index.html'],
        ['Portfolio', '/navigation/portfolio.html'],
        ['Projects', '/creations/projects.html'],
        ['Games', '/creations/games.html'],
        ['Resume', '/navigation/portfolio/resume.html'],
        ['Cardiac Imaging', '/navigation/portfolio/imaging.html'],
        ['Ray Tracing', '/navigation/portfolio/tracing.html'],
        ['Neural Network in C', '/navigation/portfolio/nn.html'],
        ['ThinkPad Customizations', '/navigation/portfolio/os.html'],
        ['Web Design', '/navigation/portfolio/web.html'],
        ['Graphic Design', '/navigation/resources/design.html'],
        ['References and Guides', '/navigation/learning/all.html'],
        ['Casual Terrorist Games', '/creations/casual-games.html'],
        ['Resources', '/navigation/resources.html'],
        ['Technology Resources', '/navigation/resources.html#tech'],
        ['Educational Resources', '/navigation/resources.html#educational'],
        ['General Resources', '/navigation/resources.html#general'],
        ['Media Resources', '/navigation/resources.html#media'],
        ['Archives', '/navigation/resources.html#archives'],
        ['Collections', '/navigation/resources.html#collections'],
        ['About', '/navigation/about.html'],
        ['Writing', '/creations/blogs.html'],
        ['Photography', '/photos.html'],
        ['My Creations (Art)', '/creations/art.html'],
        ['Personal Collections', '/navigation/about.html#libraries'],
        ['My Media Shelf', '/personal/media.html'],
        ['Special Movies', '/personal/movies.html'],
        ['Favourite Sounds (Music)', '/personal/music.html'],
        ['My Bookshelf', '/personal/books.html'],
        ['My Anime List', '/personal/anime.html'],
        ['My Electronics', '/personal/electronics.html'],
        ['My Pokémon Card Collection', '/personal/cards.html'],
        ['Ghost Lines', '/projects/camera/ghostLines.html'],
        ['ASCII Cam', '/projects/camera/ascii_cam.html'],
        ['Draw ASCII Art', '/projects/camera/drawASCII.html'],
        ['Web Shape Maker', '/projects/camera/shapePhotos.html'],
        ['Identification Camera', '/projects/camera/recognition.html'],
        ['Connect the Dots', '/projects/dots/dots.html'],
        ['Synthesizer', '/projects/synth.html'],
        ['Plotting Bezier Curves', '/projects/bezier.html'],
        ['River Crossing', '/game/riverPass/riverPass.html'],
        ['Flowers 4 U (break glass)', '/game/shatter/shatter.html']
    ];
    // collection data files → the page that shows them, and the field shown after the title
    const COLLECTIONS = [
        ['books', 'My Bookshelf', '/personal/books.html', 'author'],
        ['movies', 'Special Movies', '/personal/movies.html', 'director'],
        ['music', 'Favourite Sounds', '/personal/music.html', 'artist'],
        ['anime', 'My Anime List', '/personal/anime.html', 'director'],
        ['electronics', 'My Electronics', '/personal/electronics.html', '']
    ];
    // the hub sections whose pages are link trees, and where each tree lives
    const TREE_SECTIONS = { tech: 'Resources', topics: 'Resources', archive: 'Resources', guides: 'References and Guides' };
    const MAX = 8;

    const css = `
.site-search-wrap { white-space: nowrap; margin-left: 0.4em; }
.site-search { position: relative; display: inline-flex; align-items: baseline; gap: 5px; margin: 0 2px; font: inherit; color: #888f8d; transition: color 0.2s ease; }
.site-search input {
    width: 7ch; padding: 0; margin: 0; border: none; border-radius: 0; -webkit-appearance: none; appearance: none;
    background: transparent; outline: none; font: inherit; color: inherit; letter-spacing: inherit;
    transition: width 0.25s ease;
}
.site-search input::placeholder { color: inherit; opacity: 1; }
.site-search input::-webkit-search-cancel-button { display: none; }
.site-search-icon { width: 0.8em; height: 0.8em; color: inherit; align-self: center; flex: 0 0 auto; cursor: pointer; }
/* grey while idle, the bar's link blue once you're in it (or it holds a query) */
.site-search:hover, .site-search:focus-within, .site-search.has-q { color: #47649a; }
.site-search:focus-within input, .site-search.has-q input { width: 16ch; }
.site-search-results {
    position: absolute; top: calc(100% + 8px); left: 0; width: 330px; max-height: 360px; overflow-y: auto;
    padding: 4px 0; margin: 0; list-style: none; background: whitesmoke; border: 1px solid #ddd; border-radius: 2px;
    box-shadow: 0 6px 18px rgba(0,0,0,0.08); z-index: 45; white-space: normal;
    font-family: 'Optima', arial, sans-serif; text-align: left;
}
.site-search-results[hidden] { display: none; }
.site-search-results a {
    display: block !important; min-height: 0 !important; padding: 6px 12px; color: #555 !important; text-decoration: none !important;
}
.site-search-results a:hover, .site-search-results li.on a { background: #fff; color: #45a049 !important; }
.site-search-title { display: block; font-size: 14px; line-height: 1.3; }
.site-search-title mark { background: none; color: #45a049; }
.site-search-meta { display: block; margin-top: 1px; font-size: 11px; letter-spacing: 0.04em; color: #999; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.site-search-empty { padding: 6px 12px; font-size: 13px; color: #999; }`;

    let index = null, building = null;

    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    async function getJson(url) {
        try { const r = await fetch(url, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch (e) { return null; }
    }
    async function getMarkdown(dir, slug) {
        for (const sub of ['markdown', 'seed']) {
            try {
                const r = await fetch(`/navigation/${dir}/${sub}/${slug}.md`, { cache: 'no-cache' });
                if (r.ok) { const t = await r.text(); if (!/^\s*<(!doctype|html)/i.test(t)) return t; }
            } catch (e) { /* next */ }
        }
        return null;
    }
    function loadHubData() {
        if (typeof HubData !== "undefined") return Promise.resolve();   // a top-level const, so not on window
        return new Promise(res => {
            const s = document.createElement('script');
            s.src = '/navigation/resources/hub-data.js?v=20261230';
            s.onload = s.onerror = () => res();
            document.head.appendChild(s);
        });
    }

    async function build() {
        const out = PAGES.map(([title, url]) => ({ title, url, meta: 'Page', rank: 0 }));

        const posts = await getJson('/data/posts.json');
        (posts || []).forEach(p => out.push({ title: p.title, url: '/creations/blogs/entry.html?post=' + encodeURIComponent(p.slug), meta: 'Writing · ' + (p.date || ''), text: p.excerpt, rank: 1 }));

        await Promise.all(COLLECTIONS.map(async ([name, label, url, by]) => {
            const items = await getJson(`/data/${name}.json`);
            (items || []).forEach(it => it && it.title && out.push({ title: it.title, url, meta: label + (by && it[by] ? ' · ' + it[by] : ''), text: it.description, rank: 2 }));
        }));

        await loadHubData();
        if (typeof HubData !== "undefined") {
            const hub = HubData.normalize((await getJson('/data/resources.json')) || []);
            const pages = hub.filter(s => s.id in TREE_SECTIONS).flatMap(s => (s.items || []).map(it => ({ sec: s.id, it })));
            await Promise.all(pages.map(async ({ sec, it }) => {
                const dir = /(^|\/)learning\//.test(it.href) ? 'learning' : 'resources';
                const slug = it.href.split('/').pop().replace('.html', '');
                const pageUrl = `/navigation/${dir}/${slug}.html`;
                out.push({ title: it.title, url: pageUrl, meta: TREE_SECTIONS[sec], text: it.desc, rank: 0 });
                const md = await getMarkdown(dir, slug);
                if (!md) return;
                HubData.parseMarkdown(md).folders.forEach(f => {
                    const where = [it.title, f.name];
                    const add = (items, sub) => items.forEach(l => out.push({
                        title: l.name, url: l.link || pageUrl, external: /^https?:/i.test(l.link || ''),
                        meta: where.concat(sub ? [sub] : []).join(' › '), text: l.description, rank: 3
                    }));
                    add(f.items);
                    f.subfolders.forEach(sf => add(sf.items, sf.name));
                });
            }));
        }
        out.forEach(e => { e.t = norm(e.title); e.x = norm(e.meta + ' ' + (e.text || '')); });
        index = out;
    }
    function ensureIndex() { return building || (building = build()); }

    // every word has to appear in the title or its section/description; title matches (and earlier ones) rank first
    function search(q) {
        const words = norm(q).split(/\s+/).filter(Boolean);
        if (!words.length || !index) return [];
        const seen = new Set();
        return index.map(e => {
            let score = e.rank * 2;
            for (const w of words) {
                const at = e.t.indexOf(w);
                if (at === 0) score += 0;
                else if (at > 0) score += /\W/.test(e.t[at - 1]) ? 1 : 3;
                else if (e.x.includes(w)) score += 8;
                else return null;
            }
            return [score + e.t.length / 100, e];
        }).filter(Boolean).sort((a, b) => a[0] - b[0]).map(([, e]) => e)
            .filter(e => { const k = e.title + '|' + e.url; if (seen.has(k)) return false; seen.add(k); return true; })
            .slice(0, MAX);
    }
    function highlight(title, q) {
        let html = esc(title);
        norm(q).split(/\s+/).filter(w => w.length > 1).forEach(w => {
            const i = norm(title).indexOf(w);
            if (i >= 0 && norm(title).length === title.length) {
                html = esc(title.slice(0, i)) + '<mark>' + esc(title.slice(i, i + w.length)) + '</mark>' + esc(title.slice(i + w.length));
            }
        });
        return html;
    }

    function mount() {
        const socials = document.querySelector('.board-bar .board-socials');   // (empty on the home page, whose links are in its sidebar)
        if (!socials || document.querySelector('.board-bar .site-search')) return;
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);

        const box = document.createElement('form');
        box.className = 'site-search';
        box.setAttribute('role', 'search');
        box.innerHTML = `<input type="search" placeholder="search" aria-label="Search the site" autocomplete="off" spellcheck="false">
            <svg class="site-search-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="6.8" cy="6.8" r="5"/><path d="M10.6 10.6 15 15"/></svg>
            <ul class="site-search-results" role="listbox" hidden></ul>`;
        // The search takes the admin link's place at the end of the board list, in its own [ ], and the admin link
        // ([ADMIN LOGIN (moi)] — admin.js fills it by id, so moving it is fine) goes after [github][linkedin][about].
        const admin = document.querySelector('.board-bar .board-admin');
        const wrap = document.createElement('span');
        wrap.className = 'site-search-wrap';
        wrap.append('[', box, ']');
        if (admin) {
            admin.replaceWith(wrap);
            socials.append(' ', admin);
        } else socials.append(' ', wrap);

        const input = box.querySelector('input');
        const list = box.querySelector('.site-search-results');
        let results = [], sel = 0;

        function draw() {
            const q = input.value.trim();
            if (!q) { list.hidden = true; return; }
            results = search(q);
            sel = Math.min(sel, Math.max(results.length - 1, 0));
            list.innerHTML = !index ? '<li class="site-search-empty">Searching…</li>'
                : !results.length ? '<li class="site-search-empty">Nothing found</li>'
                : results.map((e, i) => `<li class="${i === sel ? 'on' : ''}" role="option"><a href="${esc(e.url)}"${e.external ? ' target="_blank" rel="noopener"' : ''}>
                    <span class="site-search-title">${highlight(e.title, q)}</span><span class="site-search-meta">${esc(e.meta)}</span></a></li>`).join('');
            list.hidden = false;
        }
        function go(e) {
            if (!e) return;
            if (e.external) window.open(e.url, '_blank', 'noopener');
            else location.href = e.url;
        }

        input.addEventListener('focus', () => { ensureIndex().then(draw); draw(); });
        input.addEventListener('input', () => { sel = 0; box.classList.toggle('has-q', !!input.value); draw(); });
        input.addEventListener('keydown', ev => {
            if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
                ev.preventDefault();
                if (!results.length) return;
                sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
                draw();
                const on = list.querySelector('li.on');
                if (on) on.scrollIntoView({ block: 'nearest' });
            } else if (ev.key === 'Escape') { input.value = ''; box.classList.remove('has-q'); list.hidden = true; input.blur(); }
        });
        box.addEventListener('submit', ev => { ev.preventDefault(); go(results[sel]); });
        box.querySelector('.site-search-icon').addEventListener('click', () => input.focus());
        document.addEventListener('click', ev => { if (!box.contains(ev.target)) list.hidden = true; });
        // "/" focuses the search from anywhere (except while typing in a field)
        document.addEventListener('keydown', ev => {
            if (ev.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) {
                ev.preventDefault(); input.focus();
            }
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
})();
