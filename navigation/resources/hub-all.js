// "See all" on the Resources / Archive hubs (hub.js): every tab's pages at once, as a printed-directory layout —
// page by page down newspaper columns, in IBM Plex Mono rather than the site's Optima. Every heading
// (page, topic, section, sub-section) has a [-] that folds what's under it (and turns into [+]).
// hub.js passes the data as plain trees:
//   groups = [{ title, intro, pages: [{ title, href, image, desc, tree: [{ name, items, children }] }] }]
// where items are the markdown's links ({ name, description, link, links }).
const HubAll = (() => {
    const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const attrs = u => `href="${esc(u || '#')}"${/^https?:/i.test(u || '') ? ' target="_blank" rel="noopener"' : ''}`;
    const count = n => n.items.length + n.children.reduce((a, c) => a + count(c), 0);

    const fold = (cls, head, body, n) => `<div class="hl-fold ${cls}">
        <button class="hl-toggle" data-fold aria-expanded="true"><span class="hl-box"></span>${head}${n !== undefined ? `<span class="hl-n">${n}</span>` : ''}</button>
        <div class="hl-kids"><div class="hl-inner">${body}</div></div></div>`;

    function block(n, d) {
        const links = n.items.length ? `<ul>${n.items.map(it => `<li><a ${attrs(it.link)}>${esc(it.name)}</a></li>`).join('')}</ul>` : '';
        return fold('hl-d' + d, esc(n.name), links + n.children.map(c => block(c, Math.min(d + 1, 2))).join(''), count(n));
    }

    function render(groups) {
        return `<div class="ha-columns">
            <div class="hl-tools"><button data-all="1">[+] open all</button><button data-all="0">[-] close all</button></div>
            ${groups.map(g => `<section class="hl-group"><h2 class="hl-group-title">${esc(g.title)}</h2>
              ${g.pages.map(p => `<div class="hl-page">${fold('hl-p', `<a href="${esc(p.href)}">${esc(p.title)}</a>`, p.tree.map(n => block(n, 0)).join(''))}</div>`).join('')}
            </section>`).join('')}
          </div>`;
    }

    // folding happens in place (no re-render), so it can animate
    function bind(root) {
        if (!root) return;
        root.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
        root.addEventListener('click', e => {
            if (e.target.closest('.hl-toggle a')) return;   // a page's own name still goes to that page
            const t = e.target.closest('[data-fold]');
            if (t) {
                const closed = t.parentElement.classList.toggle('closed');
                t.setAttribute('aria-expanded', !closed);
                return;
            }
            const all = e.target.closest('[data-all]');
            if (all) root.querySelectorAll('.hl-fold').forEach(f => {
                const closed = all.dataset.all === '0' && !f.classList.contains('hl-p');   // close all: down to the sections
                f.classList.toggle('closed', closed);
                f.firstElementChild.setAttribute('aria-expanded', !closed);
            });
        });
    }

    return { render, bind };
})();
