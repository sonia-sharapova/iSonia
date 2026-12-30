// Lesson pages: fills the sidebar (one list, so a new lesson is added here once) and keeps checklist ticks in
// this browser. A lesson also needs its line in navigation/learning/seed/<guide>.md.
(function () {
    // [guide, its page, [[lesson, path]…]] in reading order
    const GUIDES = [
        ['Websites 101', '/navigation/learning/websites-101.html', [
            ['Make a Website', '/learning/www/make-a-website.html'],
            ['Getting Started', '/learning/www/getting-started.html'],
            ['Web Utilities', '/learning/www/web-utilities.html'],
            ['GitHub', '/learning/www/github.html'],
            ['HTML 101', '/learning/www/html-101.html'],
            ['CSS 101', '/learning/www/css-101.html'],
            ['Baby’s First Web Page', '/learning/www/first-web-page.html'],
            ['Your Online Portfolio', '/learning/www/online-portfolio.html'],
            ['Connecting Your Domain', '/learning/www/netlify-dns.html'],
            ['Setting Up a VPS', '/learning/www/vps.html'],
            ['Website Inspo', '/learning/www/inspo.html']
        ]],
        ['Privacy Tools', '/navigation/learning/privacy.html', [
            ['privacy4all', '/privacy4all/index.html'],
            ['Privacy Checklist', '/learning/www/privacy-checklist.html'],
            ['The Pirate Bay', '/learning/www/pirate-bay.html']
        ]],
        ['Fun Coding', '/navigation/learning/fun-coding.html', [
            ['Customizing the Terminal', '/learning/www/terminal.html'],
            ['ThinkPad Customizations', '/navigation/portfolio/os.html']
        ]],
        ['Guest Lessons', '/navigation/learning/guest-lessons.html', [
            ['Jailbreaking Your Kindle', '/learning/additional/kindle.html']
        ]]
    ];
    const here = location.pathname.split('/').pop().replace('.html', '');
    const guide = GUIDES.find(g => g[2].some(([, path]) => path === location.pathname));
    if (guide) {
        const [title, , lessons] = guide;
        document.getElementById('lesson-nav').innerHTML =
            `<div class="sidebar-section"><a class="sidebar-link" href="/navigation/learning/all.html">See All</a></div>
             <div class="sidebar-section"><h3 class="sidebar-title">${title}</h3>` +
            lessons.map(([name, path]) => `<a class="sidebar-link${path === location.pathname ? ' active" aria-current="page' : ''}" href="${path}"${path.startsWith('/privacy4all') ? ' target="_blank" rel="noopener"' : ''}>${name}</a>`).join('') + '</div>';
    }

    const boxes = document.querySelectorAll('.checklist input');
    const key = 'checklist:' + here;
    let done = [];
    try { done = JSON.parse(localStorage.getItem(key)) || []; } catch (e) { /* storage blocked: ticks just don't persist */ }
    boxes.forEach((box, i) => {
        box.checked = done.includes(i);
        box.addEventListener('change', () => {
            const on = [...boxes].map((b, n) => b.checked ? n : -1).filter(n => n >= 0);
            try { localStorage.setItem(key, JSON.stringify(on)); } catch (e) { /* as above */ }
        });
    });
})();
