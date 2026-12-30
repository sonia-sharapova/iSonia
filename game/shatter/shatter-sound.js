// The sound of the glass: a small modular synth (Web Audio, no samples). Each hit goes through five modules, each
// with its own level in the panel:
//   Impact   the hammer: a noise burst and a falling thump
//   Pang     the pane's own resonance: a bright strike that bends down a little and rings on
//   Crackle  the fracture running through the glass: a spray of tiny filtered clicks
//   Tinkle   shards landing: one small bell per shard, pitched by its size
//   Room     reverb
// Everything is tuned from one base pitch, set by the thickness: thin glass is high and short, thick is low and heavy.
const GlassSound = (() => {
    const MODULES = [['impact', 'Impact', 30], ['ring', 'Pang', 80], ['crackle', 'Crackle', 25], ['tinkle', 'Tinkle', 50], ['room', 'Room', 45]];
    const level = Object.fromEntries(MODULES.map(([k, , v]) => [k, v / 100]));
    const rnd = (a, b) => a + Math.random() * (b - a);
    let ctx = null, bus = {}, noise = null;

    function start() {
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return false;
            ctx = new AC();
            const out = ctx.createDynamicsCompressor();
            out.threshold.value = -14; out.ratio.value = 5; out.attack.value = 0.002;
            const master = ctx.createGain(); master.gain.value = 0.5;
            out.connect(master).connect(ctx.destination);
            // reverb: a short burst of decaying noise as the room
            const len = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, len, ctx.sampleRate);
            for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
            const verb = ctx.createConvolver(); verb.buffer = ir;
            bus.room = ctx.createGain(); bus.room.connect(verb).connect(out);
            ['impact', 'ring', 'crackle', 'tinkle'].forEach(k => { bus[k] = ctx.createGain(); bus[k].connect(out); bus[k].connect(bus.room); });
            noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
            const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            Object.keys(level).forEach(k => set(k, level[k]));
        }
        if (ctx.state !== 'running') ctx.resume();
        return true;
    }
    function set(k, v) { level[k] = v; if (bus[k]) bus[k].gain.value = k === 'room' ? v * 0.7 : v; }

    const basePitch = thick => 2700 * Math.pow(0.2, thick);      // 0 = thin (2700 Hz) … 1 = thick (540 Hz)
    const cap = f => Math.min(f, ctx.sampleRate * 0.45);

    function env(peak, t, decay) {
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + 0.0015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.0015 + decay);
        return g;
    }
    function tone(to, f, peak, t, decay, pan) {
        const o = ctx.createOscillator(), g = env(peak, t, decay);
        o.frequency.value = cap(f);
        let n = o.connect(g);
        if (pan !== undefined && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); }
        n.connect(to); o.start(t); o.stop(t + decay + 0.03);
        return o;
    }
    function burst(to, type, f, q, peak, t, decay, sweepTo) {
        const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = env(peak, t, decay);
        s.buffer = noise; b.type = type; b.Q.value = q;
        b.frequency.setValueAtTime(cap(f), t);
        if (sweepTo) b.frequency.exponentialRampToValueAtTime(cap(sweepTo), t + decay);
        s.connect(b).connect(g).connect(to); s.start(t, Math.random() * 1.5); s.stop(t + decay + 0.03);
    }

    const PLATE = [1, 1.59, 2.14, 2.92, 3.6, 4.83, 6.2];   // roughly a plate's modes: nothing in tune with anything else
    function impact(base, thick, t, force) {
        burst(bus.impact, 'bandpass', base * 1.5, 0.8, 1.1 * force, t, 0.035 + thick * 0.04);
        const o = tone(bus.impact, base / 3, (0.35 + thick * 0.55) * force, t, 0.07 + thick * 0.13);
        o.frequency.setValueAtTime(cap(base / 3), t); o.frequency.exponentialRampToValueAtTime(base / 9, t + 0.09);
    }
    function ring(base, thick, t, force) {
        PLATE.forEach((r, i) => {
            const f = base * 0.62 * r * rnd(0.99, 1.01), d = (1.25 - thick * 0.35) * rnd(0.85, 1.15) / (1 + i * 0.45);
            const o = tone(bus.ring, f * 1.07, 0.2 * force / (1 + i * 0.5), t, d);
            o.frequency.setValueAtTime(cap(f * 1.07), t); o.frequency.exponentialRampToValueAtTime(cap(f), t + 0.06);      // the "ang"
            if (i < 2) tone(bus.ring, f * 1.006, 0.09 * force, t, d);                                                     // a near-twin, so it shimmers
        });
    }
    function crackle(base, t, length, n, force) {
        for (let i = 0; i < n; i++) {
            const at = t + length * Math.pow(Math.random(), 1.9);
            burst(bus.crackle, 'bandpass', base * rnd(1.4, 5.5), rnd(2, 9), rnd(0.25, 1.5) * force * (1 - 0.6 * (at - t) / length), at, rnd(0.003, 0.016));
        }
    }

    return {
        MODULES, set, start, pitch: basePitch,
        // one hit that doesn't go through; `force` 0…1
        hit(thick, force) {
            if (!start()) return;
            const t = ctx.currentTime + 0.01, base = basePitch(thick) * rnd(0.93, 1.07);
            impact(base, thick, t, 1);
            ring(base, thick, t, 1.6);
            crackle(base, t + 0.006, 0.1 + force * 0.14, 5 + Math.round(force * 7), 1.2);
        },
        // the pane giving way. landings = [{ t: seconds from now, size: 0…1, pan: -1…1 }]
        shatter(thick, landings) {
            if (!start()) return;
            const t = ctx.currentTime + 0.01, base = basePitch(thick);
            impact(base, thick, t, 1.25);
            ring(base * 0.93, thick, t, 1); ring(base * 1.31, thick, t + 0.025, 0.7);
            burst(bus.crackle, 'highpass', base * 3.2, 0.5, 0.75, t + 0.01, 0.42, base * 1.3);     // the rush of it all letting go
            crackle(base, t, 0.5, 60, 0.9);
            landings.forEach(l => {
                const f = base * rnd(1.1, 1.5) * (0.85 + 1.5 * Math.pow(1 - l.size, 2)), at = t + l.t, v = 0.09 + l.size * 0.2, d = rnd(0.07, 0.2) + l.size * 0.2;
                tone(bus.tinkle, f, v, at, d, l.pan);
                tone(bus.tinkle, f * 2.74, v * 0.5, at, d * 0.55, l.pan);
                if (l.size > 0.3) burst(bus.tinkle, 'highpass', f * 1.6, 1, v * 1.4, at, 0.018);
            });
        },
        // a fingernail on the glass, to hear a setting
        tap(thick) {
            if (!start()) return;
            const t = ctx.currentTime + 0.01, base = basePitch(thick);
            ring(base, thick, t, 0.55); burst(bus.impact, 'bandpass', base * 2, 1, 0.25, t, 0.012);
        }
    };
})();
