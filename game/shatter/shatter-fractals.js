// The cracks: a trunk that wanders off from the hit, with a few branches splitting off it at random places; now and then
// a branch splits once more. A branch is 0.618 (1/φ) of what is left of its trunk, and 0.618 as wide.
// tree() returns segments [x1, y1, x2, y2, width 0…1, how far along the crack it starts]; shards() cuts the pane into pieces.
const Fractals = (() => {
    const TAU = Math.PI * 2, rad = d => d * Math.PI / 180;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const PHI = 0.618;

    function tree(x, y, dir, len, o, w = 1, at = 0, level = 0) {
        const segs = [], steps = [9, 5, 3][level], step = len / steps;
        // where it splits: a few different places, never right at the start or the tip
        const spots = Array.from({ length: steps - 2 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
        const splits = level === 0 ? Math.max(1, o.splits + Math.round(rnd(-1, 1))) : level === 1 && Math.random() < 0.4 ? 1 : 0;
        const from = new Set(spots.slice(0, splits));
        let a = dir, side = Math.random() < 0.5 ? 1 : -1;
        for (let i = 0; i < steps; i++) {
            if (from.has(i)) {
                const left = len - i * step;
                segs.push(...tree(x, y, a + side * rad(o.angle) * rnd(1 - o.chaos * 0.5, 1 + o.chaos * 0.5), Math.max(left, len * 0.35) * PHI * rnd(0.7, 1.15), o, w * PHI, at + i * step, level + 1));
                side = Math.random() < 0.75 ? -side : side;
            }
            a += (dir - a) * 0.4 + rnd(-0.75, 0.75) * o.chaos;
            const l = step * rnd(1 - o.chaos * 0.4, 1 + o.chaos * 0.4), x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
            segs.push([x, y, x2, y2, w * (1 - 0.6 * i / steps), at + i * step]); x = x2; y = y2;
        }
        return segs;
    }
    // the cracks of one hit, around 0,0; `dir` is where the first trunk heads
    function cracks(size, o, dir) {
        const out = [];
        for (let i = 0; i < o.arms; i++) out.push(...tree(0, 0, dir + TAU * i / o.arms + rnd(-0.5, 0.5), size * rnd(0.8, 1.1), o));
        return out;
    }

    // ── the pane into pieces ──
    const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
    const centre = p => { const c = p.reduce((s, a) => [s[0] + a[0], s[1] + a[1]], [0, 0]); return [c[0] / p.length, c[1] / p.length]; };
    function cut(poly, x, y, a) {      // a convex polygon, by the line through x,y at angle a
        const nx = -Math.sin(a), ny = Math.cos(a), A = [], B = [];
        poly.forEach((p, i) => {
            const q = poly[(i + 1) % poly.length], dp = (p[0] - x) * nx + (p[1] - y) * ny, dq = (q[0] - x) * nx + (q[1] - y) * ny;
            if (Math.abs(dp) < 1e-6) { A.push(p); B.push(p); return; }      // the line goes through this corner: it belongs to both
            (dp > 0 ? A : B).push(p);
            if (Math.abs(dq) > 1e-6 && dp * dq < 0) { const t = dp / (dp - dq), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; A.push(m); B.push(m); }
        });
        return [A, B].filter(p => p.length > 2 && area(p) > 0.5);
    }
    function shards(pane, x, y, o) {
        let polys = [pane];
        const spin = rnd(0, Math.PI), n = 3;
        for (let i = 0; i < n; i++) polys = polys.flatMap(p => cut(p, x, y, spin + Math.PI * (i + rnd(-0.3, 0.3) * o.chaos) / n));
        // every piece breaks again, and again, at the golden section: smaller near the hit
        const all = area(pane), diag = Math.sqrt(all) * 1.42, unit = all / (5 * 11), out = [], MAX = 170, G = 0.118;
        while (polys.length) {
            const p = polys.shift(), c = centre(p), d = Math.hypot(c[0] - x, c[1] - y) / diag;
            if (area(p) < unit * (0.3 + 3 * d) || out.length + polys.length > MAX) { out.push(p); continue; }
            let best = 0, dir = 0;      // across the longest way
            p.forEach((a, i) => p.forEach((b, j) => { if (j > i) { const l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (l > best) { best = l; dir = Math.atan2(b[1] - a[1], b[0] - a[0]); } } }));
            const g = best * G * (Math.random() < 0.5 ? 1 : -1);
            polys.push(...cut(p, c[0] + Math.cos(dir) * g, c[1] + Math.sin(dir) * g, dir + Math.PI / 2 + rnd(-0.8, 0.8) * (0.3 + o.chaos)));
        }
        return out.map(p => ({ poly: p, c: centre(p), area: area(p) }));
    }
    return { cracks, tree, shards, area };
})();
