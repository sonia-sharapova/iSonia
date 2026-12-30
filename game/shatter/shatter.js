// flowers 4 u: a photo of a flower vending machine with four glass doors. Each door cracks on its own, a trunk
// with a few split-offs per hit (shatter-fractals.js), and lets out its bouquet after 3 to 6 hits.
// The bouquet then comes forward over the dimmed page (#won): Restart puts in new glass, a click beside it goes back to the other doors. The photo is an <img>; everything that moves
// is drawn on one canvas over the whole stage, so pieces can fall out onto the floor. Sound: shatter-sound.js.
(() => {
    const $ = id => document.getElementById(id);
    const stage = $('stage'), machine = $('machine'), canvas = $('glass'), ctx = canvas.getContext('2d');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const S = { thick: 0, arms: 3, splits: 2, angle: 42, chaos: 0.4 };

    // the glass of each door: its four corners in the photo (1560 × 1716), and the flowers behind it
    const PHOTO = [1560, 1716];
    const DOORS = [
        { at: [[124, 566], [538, 580], [534, 1001], [124, 1005]], flowers: 'flowers-pastel.webp' },
        { at: [[1013, 589], [1388, 592], [1381, 998], [1008, 996]], flowers: 'flowers-pink.webp' },
        { at: [[131, 1122], [538, 1115], [532, 1545], [122, 1561]], flowers: 'flowers-yellow.webp' },
        { at: [[1007, 1108], [1373, 1104], [1368, 1508], [999, 1518]], flowers: 'flowers-blue.webp' }
    ];
    DOORS.forEach(d => { d.img = new Image(); d.img.onload = () => wake(); d.img.src = d.flowers; });

    let dpr = 1, W = 0, H = 0, unit = 1, box = null;      // unit = stage pixels per photo pixel
    let shards = [], flash = null, lit = null, last = 0, running = false;

    // ── the panes ──
    function measure() {
        const s = stage.getBoundingClientRect(), r = machine.getBoundingClientRect(), b = 2;
        dpr = Math.min(window.devicePixelRatio || 1, 2); W = s.width; H = s.height;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        box = { x: r.left - s.left + b, y: r.top - s.top + b, w: r.width - 2 * b, h: r.height - 2 * b };
        unit = box.w / PHOTO[0];
    }
    const path = (c, poly) => { c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
    function fresh(d) {
        d.poly = d.at.map(p => [box.x + p[0] * unit, box.y + p[1] * box.h / PHOTO[1]]);
        const xs = d.poly.map(p => p[0]), ys = d.poly.map(p => p[1]);
        d.x = Math.min(...xs); d.y = Math.min(...ys); d.w = Math.max(...xs) - d.x; d.h = Math.max(...ys) - d.y;
        d.tex = document.createElement('canvas'); d.tex.width = Math.ceil(d.w * dpr); d.tex.height = Math.ceil(d.h * dpr);      // its cracks so far
        d.t = d.tex.getContext('2d'); d.t.scale(dpr, dpr); d.t.translate(-d.x, -d.y); path(d.t, d.poly); d.t.clip(); d.t.lineCap = 'round';
        d.growing = []; d.hits = 0; d.need = 3 + Math.floor(Math.random() * 4); d.glow = 0; d.broken = false; d.open = 0; d.taken = false;
    }
    function newGlass() { measure(); DOORS.forEach(fresh); shards = []; flash = lit = null; putAway(); status(); wake(); }

    // ── hitting one ──
    function inside(poly, x, y) {
        return poly.every((p, i) => { const q = poly[(i + 1) % 4]; return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) >= 0; });
    }
    const doorAt = (x, y) => DOORS.find(d => !d.broken && inside(d.poly, x, y));
    function hit(d, x, y) {
        d.hits++;
        const force = 1 - S.thick, size = Math.min(d.w, d.h) * (0.6 + 0.2 * force), mx = d.x + d.w / 2 - x, my = d.y + d.h / 2 - y;
        // the trunk heads for the emptier side of the pane
        const segs = Fractals.cracks(size, S, Math.atan2(my, mx) + rnd(-0.7, 0.7)).map(s => [s[0] + x, s[1] + y, s[2] + x, s[3] + y, s[4], s[5]]).sort((a, b) => a[5] - b[5]);
        d.growing.push({ segs, i: 0, r: 0, speed: size * 3.2 });
        lit = d; d.glow = 1;
        flash = { x, y, a: 1 };
        chips(x, y, 2 + Math.round(force * 4));
        if (d.hits < d.need) GlassSound.hit(S.thick, force); else shatter(d, x, y);
        status(); wake();
    }
    // slivers that fly off with every hit
    function chips(x, y, n) {
        for (let i = 0; i < n; i++) {
            const s = rnd(1.2, 3.6), poly = [0, 1, 2].map(k => { const a = k * 2.1 + rnd(-0.6, 0.6); return [Math.cos(a) * s, Math.sin(a) * s]; });
            shards.push({ poly, x, y, vx: rnd(-150, 150), vy: rnd(-220, 40), a: 0, va: rnd(-12, 12), wait: 0, floor: H - rnd(3, 20), chip: true });
        }
    }
    function drawSegs(d, g, n) {
        const c = d.t, thick = Math.max(1.6, Math.min(d.w, d.h) * 0.017);
        for (const [colour, extra] of [['rgba(20, 30, 40, 0.35)', 1.2], ['#fff', 0]]) {      // a thin shadow, so the white also shows on the light parts
            c.strokeStyle = colour;
            for (let i = g.i; i < n; i++) { const s = g.segs[i]; c.lineWidth = 0.5 + thick * s[4] * s[4] + extra; c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke(); }
        }
        g.i = n;
    }

    // ── one breaks ──
    function shatter(d, x, y) {
        d.broken = true; d.growing.forEach(g => drawSegs(d, g, g.segs.length)); d.growing = [];
        const pieces = Fractals.shards(d.poly, x, y, S), all = Fractals.area(d.poly), diag = Math.hypot(d.w, d.h), G = 1500, landings = [];
        const big = Math.max(...pieces.map(p => p.area));
        const onEdge = q => d.poly.some((a, i) => { const b = d.poly[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / l < 0.5; });
        pieces.forEach(p => {
            const dx = p.c[0] - x, dy = p.c[1] - y, far = Math.hypot(dx, dy) || 1, near = 1 - Math.min(1, far / diag);
            const edge = p.poly.some(onEdge), stuck = edge && p.area < all * 0.014 && Math.random() < 0.5;      // teeth left in the frame
            const push = (60 + 260 * near * near) * rnd(0.6, 1.3), wait = far / diag * 0.2 + rnd(0, 0.1) + (edge ? rnd(0, 0.3) : 0);
            const s = {
                poly: p.poly.map(q => [q[0] - p.c[0], q[1] - p.c[1]]), c: p.c, door: d, x: p.c[0], y: p.c[1],
                vx: dx / far * push, vy: dy / far * push * 0.6 - rnd(20, 130), a: 0, va: rnd(-3.4, 3.4) * (0.4 + near), wait, stuck, floor: H - rnd(2, Math.min(30, H * 0.04)) - 0.6 * Math.max(...p.poly.map(q => Math.hypot(q[0] - p.c[0], q[1] - p.c[1])))
            };
            shards.push(s);
            if (!stuck) {
                const land = (-s.vy + Math.sqrt(s.vy * s.vy + 2 * G * Math.max(0, s.floor - s.y))) / G;
                landings.push({ t: wait + land, size: Math.sqrt(p.area / big), pan: Math.max(-0.9, Math.min(0.9, (s.x + s.vx * land) / W * 2 - 1)) });
            }
        });
        landings.sort(() => Math.random() - 0.5);
        GlassSound.shatter(S.thick, landings.slice(0, 60));
        waiting = setTimeout(() => present(d), 1700);      // a moment to look at it in its window first
    }
    // ── the prize ──
    let waiting = 0;
    const won = $('won'), prize = $('prize');
    function place(d) {      // where the bouquet stands in its window, in stage pixels
        const k = Math.min(d.w * 1.12 / d.img.naturalWidth, d.h * 1.08 / d.img.naturalHeight), w = d.img.naturalWidth * k, h = d.img.naturalHeight * k;
        return { x: d.x + (d.w - w) / 2, y: d.y + (d.h - h) / 2, w, h };
    }
    function present(d) {
        waiting = 0;
        if (!d.img.naturalWidth) return;
        prize.src = d.flowers; prize.style.aspectRatio = `${d.img.naturalWidth} / ${d.img.naturalHeight}`;
        won.hidden = false; won.classList.remove('on');
        // it starts exactly over the one in the window, then grows into the middle
        const from = place(d), s = stage.getBoundingClientRect(), to = prize.getBoundingClientRect();
        prize.style.transform = `translate(${s.left + from.x + from.w / 2 - to.left - to.width / 2}px, ${s.top + from.y + from.h / 2 - to.top - to.height / 2}px) scale(${from.w / to.width})`;
        void prize.offsetWidth;
        d.taken = true; wake();
        won.classList.add('on'); prize.style.transform = '';
        $('restart').focus({ preventScroll: true });
    }
    function putAway() { clearTimeout(waiting); waiting = 0; won.hidden = true; won.classList.remove('on'); prize.style.transform = ''; }
    $('restart').addEventListener('click', e => { e.stopPropagation(); newGlass(); canvas.focus({ preventScroll: true }); });
    won.addEventListener('click', () => { if (DOORS.every(d => d.broken)) newGlass(); else putAway(); });
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && !won.hidden) won.click(); });

    function step(s, dt) {
        if (s.stuck || s.rest) return false;
        if (s.wait > 0) { s.wait -= dt; return true; }
        s.vy += 1500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt;
        if (s.y >= s.floor) {
            s.y = s.floor;
            if (s.vy > 160 && !s.bounced) { s.bounced = true; s.vy *= -rnd(0.12, 0.26); s.vx *= 0.45; s.va *= 0.5; }
            else s.rest = true;
        }
        return true;
    }
    function drawShard(s) {
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
        path(ctx, s.poly);
        if (s.chip) { ctx.fillStyle = '#fff'; ctx.fill(); }
        else {
            const moved = s.rest || s.wait <= 0 && !s.stuck, d = s.door;
            ctx.fillStyle = `rgba(214, 232, 238, ${moved ? 0.72 : 0.22})`; ctx.fill();
            ctx.save(); ctx.clip(); ctx.drawImage(d.tex, d.x - s.c[0], d.y - s.c[1], d.w, d.h); ctx.restore();
        }
        ctx.lineWidth = 0.8; ctx.strokeStyle = s.stuck ? '#fff' : '#445'; ctx.stroke();
        ctx.restore();
    }
    // behind a broken pane: the case goes dark and its bouquet pops out, a little bigger than the door
    const pop = t => { const u = t - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };
    function drawFlowers(d) {
        const i = d.img, t = Math.min(1, d.open);
        ctx.save(); path(ctx, d.poly); ctx.fillStyle = `rgba(14, 17, 20, ${0.85 * Math.min(1, t * 3)})`; ctx.fill(); ctx.restore();
        const late = Math.max(0, (t - 0.2) / 0.8);
        if (d.taken || !late || !i.complete || !i.naturalWidth) return;
        const k = Math.min(d.w * 1.12 / i.naturalWidth, d.h * 1.08 / i.naturalHeight) * pop(late), w = i.naturalWidth * k, h = i.naturalHeight * k;
        ctx.save(); ctx.translate(d.x + d.w / 2, d.y + d.h / 2); ctx.rotate((1 - late) * -0.25);
        ctx.imageSmoothingQuality = 'high'; ctx.drawImage(i, -w / 2, -h / 2, w, h); ctx.restore();
    }

    // the door that was just hit: its frame lights up, then keeps a thin line until another one is hit
    function drawLight(d) {
        const mx = d.x + d.w / 2, my = d.y + d.h / 2, out = 34 * unit;
        const frame = d.poly.map(p => [p[0] + Math.sign(p[0] - mx) * out, p[1] + Math.sign(p[1] - my) * out]);
        ctx.save(); path(ctx, frame);
        if (!d.broken) { ctx.fillStyle = `rgba(200, 236, 243, ${0.32 * d.glow})`; ctx.fill(); }
        ctx.shadowColor = 'rgb(200, 236, 243)'; ctx.shadowBlur = (6 + 22 * d.glow) * dpr;
        ctx.strokeStyle = `rgba(225, 246, 250, ${0.6 + 0.4 * d.glow})`; ctx.lineWidth = 1.5 + 2.5 * d.glow; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
    }

    // ── frames, only while something moves ──
    function frame(now) {
        const dt = Math.max(0, Math.min(0.033, (now - last) / 1000));       // (a frame's time can be just before wake()'s)
        last = now;
        let busy = false;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
        DOORS.forEach(d => {
            d.growing = d.growing.filter(g => {
                g.r += g.speed * (calm ? 1 : dt);
                let n = g.i; while (n < g.segs.length && g.segs[n][5] <= g.r) n++;
                drawSegs(d, g, n); busy = true;
                return n < g.segs.length;
            });
            if (!d.broken) ctx.drawImage(d.tex, d.x, d.y, d.w, d.h);
            else { if (d.open < 1) { d.open += calm ? 1 : dt * 1.5; busy = true; } drawFlowers(d); }
        });
        if (lit) { if (lit.glow > 0) { lit.glow = Math.max(0, lit.glow - (calm ? 1 : dt * 1.3)); busy = true; } drawLight(lit); }
        for (const s of shards) { if (step(s, calm ? 0.1 : dt)) busy = true; drawShard(s); }
        if (flash) {
            ctx.strokeStyle = `rgba(255, 255, 255, ${flash.a})`; ctx.lineWidth = 1;
            [34, 20, 9].forEach(r => { ctx.beginPath(); ctx.arc(flash.x, flash.y, r * (1.3 - Math.max(0, flash.a)), 0, 6.284); ctx.stroke(); });
            flash.a -= dt * 4; busy = true; if (flash.a <= 0) flash = null;
        }
        if (busy) requestAnimationFrame(frame); else running = false;
    }
    function wake() { if (!running && box) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

    // ── input ──
    const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { const p = at(e), d = !waiting && doorAt(...p); if (d) hit(d, ...p); });
    canvas.addEventListener('pointermove', e => canvas.classList.toggle('over', !!doorAt(...at(e))));
    canvas.addEventListener('keydown', e => {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault(); if (waiting) return;
        const d = DOORS.find(o => !o.broken && o.hits) || DOORS.find(o => !o.broken);
        if (d) hit(d, d.x + d.w * rnd(0.25, 0.75), d.y + d.h * rnd(0.25, 0.75)); else newGlass();
    });

    function status() {
        const n = DOORS.filter(d => d.broken).length, any = DOORS.some(d => d.hits);
        $('status').textContent = n === 4 ? 'All the flowers are yours <3' : n ? `${n} of 4 bouquets` : any ? 'Keep going…' : 'Go on, hit a door >:)';
    }

    // ── the panel ──
    function preview() {      // the cracks of one hit
        const c = $('preview'), r = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, p = c.getContext('2d');
        c.width = w * r; c.height = h * r; p.scale(r, r); p.lineCap = 'round';
        const segs = Fractals.cracks(100, S, -Math.PI / 2), xs = segs.flatMap(s => [s[0], s[2]]), ys = segs.flatMap(s => [s[1], s[3]]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min((w - 24) / (x1 - x0 || 1), (h - 24) / (y1 - y0)), ox = (w - (x0 + x1) * k) / 2, oy = (h - (y0 + y1) * k) / 2;
        p.strokeStyle = '#666';
        segs.forEach(s => { p.lineWidth = 0.7 + 4 * s[4] * s[4]; p.beginPath(); p.moveTo(ox + s[0] * k, oy + s[1] * k); p.lineTo(ox + s[2] * k, oy + s[3] * k); p.stroke(); });
    }
    function show() {
        $('thick').value = S.thick * 100; $('splits').value = S.splits; $('arms').value = S.arms; $('angle').value = S.angle; $('chaos').value = S.chaos * 100;
        $('thick-out').textContent = (1 + S.thick * 11).toFixed(0) + ' mm'; $('splits-out').textContent = S.splits; $('arms-out').textContent = S.arms;
        $('angle-out').textContent = S.angle + '°'; $('chaos-out').textContent = Math.round(S.chaos * 100) + '%';
        preview();
    }
    [['splits', 1], ['arms', 1], ['angle', 1], ['chaos', 100]].forEach(([k, d]) => $(k).addEventListener('input', e => { S[k] = e.target.value / d; show(); }));
    $('thick').addEventListener('input', e => { S.thick = e.target.value / 100; $('thick-out').textContent = (1 + S.thick * 11).toFixed(0) + ' mm'; });
    $('thick').addEventListener('change', () => { newGlass(); GlassSound.tap(S.thick); });       // different glass goes in
    $('reset').addEventListener('click', newGlass);
    $('random').addEventListener('click', () => { S.splits = Math.round(rnd(1, 5)); S.arms = Math.round(rnd(2, 5)); S.angle = Math.round(rnd(20, 75)); S.chaos = Math.round(rnd(10, 80)) / 100; show(); });
    GlassSound.MODULES.forEach(([k, name, v]) => {
        const l = document.createElement('label'); l.className = 'row';
        l.innerHTML = `<span>${name}</span><output>${v}</output><input type="range" min="0" max="100" value="${v}">`;
        l.querySelector('input').addEventListener('input', e => { l.querySelector('output').textContent = e.target.value; GlassSound.set(k, e.target.value / 100); });
        $('modules').append(l);
    });

    // a resize puts in fresh glass, but doors that were open stay open (phones fire it for the address bar: only when the size of the photo changes)
    let timer;
    window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => {
        if (box && Math.abs(machine.getBoundingClientRect().width - 4 - box.w) < 2) { measure(); wake(); return; }
        const open = DOORS.map(d => d.broken); newGlass(); DOORS.forEach((d, i) => { if (open[i]) { d.broken = d.taken = true; d.open = 1; } }); status(); preview();
    }, 200); });
    const go = () => { newGlass(); show(); };
    if (machine.complete) go(); else machine.addEventListener('load', go);
})();
