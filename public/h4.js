// v2.0 H4 찹쌀반달 renderer. Every frame in assets/h4/h4data.json was composed on the 40x64 cell grid and transformed
// (squash -> mirror+relight -> whole-cell shift -> props) by the art pipeline (char_v3/.../h4_stages_v2/integration/export_game.py).
// Worn adult items are per-frame diff layers applied here in slot order back->face->neck->eyes->head->hand, so they move
// with the body in every frame and are never hidden. No rotation, no resampling: 1 cell -> 1 canvas pixel, then scaled
// up with smoothing off.
(function (root) {
  const H4R = { data: null, ready: false };
  const cache = new Map(); let dec = [], ddec = [];
  fetch('assets/h4/h4data.json?v=wings').then(r => r.json()).then(d => { H4R.data = d; dec = new Array(d.frames.length); ddec = new Array(d.diffs.length); H4R.ready = true; }).catch(e => console.warn('h4 data', e));
  const AL = () => H4R.data.alphabet;
  function frameGrid(i) { // -> Int16Array(40*64), -1 empty, else palette slot
    if (dec[i]) return dec[i]; const D = H4R.data, [W, Hh] = D.grid, g = new Int16Array(W * Hh).fill(-1), s = D.frames[i];
    let c = 0; const p = []; for (let k = 0; k < 3; k++) { const n = s.indexOf(',', c); p.push(+s.slice(c, n)); c = n + 1; }
    const [y0, x0, w] = p, a = AL(); for (let j = c; j < s.length; j++) { const ch = s[j]; if (ch === '.') continue; const q = j - c; g[(y0 + Math.floor(q / w)) * W + x0 + q % w] = a.indexOf(ch); }
    return (dec[i] = g); }
  function diffList(i) { if (ddec[i]) return ddec[i]; const s = H4R.data.diffs[i], a = AL(), o = new Int16Array(s.length);
    for (let j = 0; j < s.length; j += 3) { o[j] = a.indexOf(s[j]); o[j + 1] = a.indexOf(s[j + 1]); o[j + 2] = s[j + 2] === '.' ? -1 : a.indexOf(s[j + 2]); } return (ddec[i] = o); }
  const PAL = {};
  function palette(color) { if (PAL[color]) return PAL[color]; const D = H4R.data, bc = D.bodycol[color] || D.bodycol.white, p = D.palette.map(c => c.slice());
    p[D.body_idx[0]] = bc[0]; p[D.body_idx[1]] = bc[1]; const [t, a] = D.lens_tint; p[D.lens_idx] = bc[0].map((v, k) => Math.round(v * (1 - a) + t[k] * a)); return (PAL[color] = p); }
  // worn adult items -> list of diff keys in slot order (cape loses its chest tie when a neck item is worn)
  function wornKeys(look) { const w = look.wear || {}, out = [], S = H4R.data.slots;
    for (const sl of H4R.data.order) { const it = sl === 'head' ? look.acc : w[sl]; if (!it || it === 'none' || !S[sl].includes(it)) continue;
      out.push(it === 'cape' && w.neck && w.neck !== 'none' ? 'cape_notie' : it); } return out; }
  function sprite(clip, fi, items, color) { // cached 40x64 canvas for one composed frame
    const key = clip.id + ':' + fi + ':' + items.join(',') + ':' + color; let cv = cache.get(key); if (cv) return cv;
    const D = H4R.data, [W, Hh] = D.grid, g = Int16Array.from(frameGrid(clip.c.frames[fi]));
    if (clip.c.items) for (const it of items) { const L = clip.c.items[it]; if (!L) continue; const d = diffList(L[fi]); for (let j = 0; j < d.length; j += 3) g[d[j] * W + d[j + 1]] = d[j + 2]; }
    cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const x = cv.getContext('2d'), im = x.createImageData(W, Hh), pal = palette(color);
    for (let k = 0; k < g.length; k++) { const v = g[k]; if (v < 0) continue; const c = pal[v]; im.data[k * 4] = c[0]; im.data[k * 4 + 1] = c[1]; im.data[k * 4 + 2] = c[2]; im.data[k * 4 + 3] = 255; }
    x.putImageData(im, 0, 0); if (cache.size > 400) cache.clear(); cache.set(key, cv); return cv; }
  // clips: stage anims (idle walk walkL walkR happy eat sleep sad sick) + egg idle/hatch + evolve baby_child/child_adult
  function clipOf(stage, name) { const D = H4R.data;
    if (name === 'hatch') return { id: 'hatch', c: D.egg.hatch };
    if (name === 'evolve_child') return { id: 'evbc', c: D.evolve.baby_child };
    if (name === 'evolve_adult') return { id: 'evca', c: D.evolve.child_adult };
    if (stage === 'egg') return { id: 'egg', c: D.egg.idle };
    const S = D.stages[stage] || D.stages.baby; return { id: stage + '.' + name, c: S.anims[name] || S.anims.idle }; }
  function clipLen(c) { return c.hold ? c.hold.reduce((a, b) => a + b, 0) * 1000 / c.fps : c.frames.length * 1000 / c.fps; }
  function frameAt(c, ms, once) { const n = c.frames.length; if (!c.hold) { const i = Math.floor(ms * c.fps / 1000); return once ? Math.min(n - 1, i) : i % n; }
    let u = ms * c.fps / 1000; const tot = c.hold.reduce((a, b) => a + b, 0); u = once ? Math.min(u, tot - 0.001) : u % tot;
    for (let i = 0; i < n; i++) { u -= c.hold[i]; if (u < 0) return i; } return n - 1; }
  const BODY_H = { egg: 20, baby: 12, child: 16, adult: 21 };
  // pick the animation from the pet state: transition clip > sleep > sick > care action > walking > sad > idle (home wanders)
  function pick(look, opts) { if (opts.clip) return opts.clip; if (opts.still) return 'idle';
    if (look.sleeping) return 'sleep'; if (look.sick) return 'sick'; if (opts.action) return opts.action;
    if (opts.walking) return opts.dir < 0 ? 'walkL' : opts.dir > 0 ? 'walkR' : 'walk';
    if (look.stats && look.stats.happy < 25) return 'sad';
    if (opts.wander) return (opts.t / 4000 | 0) % 3 === 2 ? 'walk' : 'idle'; return 'idle'; }
  // cx: centre x, by: feet y, size: target body height in px (same meaning as drawPet). Returns false if data isn't loaded yet.
  H4R.draw = function (ctx, cx, by, size, look, t = 0, opts = {}) {
    if (!H4R.ready) return false; look = look || {}; const stage = look.stage || 'egg', D = H4R.data;
    const name = pick(look, { ...opts, t }), clip = clipOf(stage, name), once = !!opts.clip || !!opts.action;
    const ms = opts.still ? 0 : (opts.t0 != null ? t - opts.t0 : t); const fi = opts.still ? 0 : frameAt(clip.c, Math.max(0, ms), once);
    const showItems = stage === 'adult' && (!opts.clip || opts.clip === 'evolve_adult'); // accessories unlock at ADULT; kept but not drawn before
    const cv = sprite(clip, fi, showItems ? wornKeys(look) : [], D.bodycol[look.color] ? look.color : root.Game ? root.Game.h4Color(look) : 'white');
    let px = size / (BODY_H[opts.pxStage || stage] || 16); if (px >= 1.5) px = Math.round(px);
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    const [W, Hh] = D.grid, x0 = Math.round(cx - D.axis_col * px), y0 = Math.round(by - D.bottom_row * px);
    ctx.drawImage(cv, 0, 0, W, Hh, x0, y0, W * px, Hh * px); ctx.imageSmoothingEnabled = prev; return true; };
  H4R.clipMs = (stage, name) => H4R.ready ? clipLen(clipOf(stage, name).c) : 0;
  // icon of the adult wearing one item (wardrobe / gacha): bbox-cropped, integer scale, transparent background
  H4R.iconUrl = function (look, size = 64) { if (!H4R.ready) return null; const clip = clipOf('adult', 'idle');
    const sp = sprite(clip, 0, wornKeys(look), H4R.data.bodycol[look.color] ? look.color : 'white'), [W, Hh] = H4R.data.grid;
    const d = sp.getContext('2d').getImageData(0, 0, W, Hh).data; let x0 = W, y0 = Hh, x1 = 0, y1 = 0;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.max(1, Math.floor(size / Math.max(w, h))), c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(sp, x0, y0, w, h, Math.round((size - w * k) / 2), Math.round((size - h * k) / 2), w * k, h * k); return c.toDataURL(); };
  root.H4R = H4R;
})(window);
