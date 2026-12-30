/* Graphic Design (design.html): fills its four sections from where their content lives, so nothing is kept twice. */
(async () => {
    const body = id => document.querySelector(`#${id} .gd-body`);
    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const key = u => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

    // the edited copy if there is one, else the one that ships with the site
    async function load(name) {
        for (const dir of ['markdown', 'seed']) {
            const r = await fetch(`${dir}/${name}.md`, { cache: 'no-cache' }).catch(() => null);
            if (r && r.ok) return HubData.parseMarkdown(await r.text());
        }
        return { intro: {}, folders: [] };
    }
    function list(items) {
        const bare = !items.some(it => it.description);      // names only: a closer, four-column list
        return `<ul class="gd-list${bare ? ' gd-names' : ''}">` + items.map(it => `<li><a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(it.name)}</a>${it.description ? `<span>${esc(it.description)}</span>` : ''}</li>`).join('') + '</ul>';
    }
    function show(id, md, skip) {
        const keep = items => items.filter(it => it.link && !(skip && skip.has(key(it.link))));
        body(id).innerHTML = (md.intro.description ? `<p class="gd-intro">${esc(md.intro.description)}</p>` : '') + md.folders.map(f => {
            const parts = [f, ...f.subfolders].map(p => [p, keep(p.items)]).filter(([, items]) => items.length);
            return !parts.length ? '' : `<div class="gd-group" id="${slug(f.name)}"><h3>${esc(f.name)}</h3><div>${parts.map(([p, items]) => (p === f ? '' : `<h4>${esc(p.name)}</h4>`) + list(items)).join('')}</div></div>`;
        }).join('');
    }

    async function websites() {
        const url = new URL('../portfolio.html', location.href);
        const doc = new DOMParser().parseFromString(await (await fetch(url)).text(), 'text/html');
        const grid = doc.getElementById('soniapolis').closest('.pf-grid');
        for (const at of ['href', 'src']) grid.querySelectorAll(`[${at}]`).forEach(el => el.setAttribute(at, new URL(el.getAttribute(at), url).href));
        body('websites').append(document.importNode(grid, true));
    }
    const [careers, tools, design] = await Promise.all([load('design-careers'), load('design-tools'), load('design'), websites().catch(console.error)]);
    show('careers', careers);
    const all = design.folders.flatMap(f => [f, ...f.subfolders]).flatMap(f => f.items);
    show('tools', tools, new Set(all.map(it => key(it.link))));      // links that are also under Design Resources show only there
    show('resources', design);
    const to = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)).split('/')[0]);
    if (to) to.scrollIntoView();
})();
