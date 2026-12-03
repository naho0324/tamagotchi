// Raid bosses (client drawing only): v3 sprite-atlas animation + hazard drawing for 부들 · 쿠키 · 메체 · 독이.
// All rules/numbers live on the server (raid_bosses.js); this file only draws what r:state sends.
(function (root) {
  const BASE = 'assets/boss/', ATLAS = {}, FX = {};
  const NAMES = ['cap', 'cap_spin', 'crumb_0', 'crumb_1', 'crumb_2', 'crumb_3', 'dash_trail', 'ditto_blob', 'ditto_giant', 'ditto_goo', 'ditto_splat', 'heart_sparks', 'heart_splash', 'heartbeam', 'heartlaser', 'hit_star', 'mimikyu_key', 'shockwave', 'switch_thick', 'warn_mark', 'yawn_ring', 'zcloud', 'zzz'];
  const ld = src => { const i = new Image(); i.src = src; return i; };
  function load(id) { if (ATLAS[id]) return ATLAS[id]; const a = ATLAS[id] = { img: ld(BASE + 'atlas/' + id + '.png'), meta: null };
    fetch(BASE + 'atlas/' + id + '.json').then(r => r.json()).then(j => { a.meta = j; }).catch(() => {}); return a; }
  const fx = n => { const i = FX[n] || (FX[n] = ld(BASE + 'fx/' + n + '.png')); return i.complete && i.naturalWidth ? i : null; };
  const ANM = { 3: 'n1', 4: 'n2', 5: 'spw', 6: 'spm', 7: 'tired', 8: 'hold', 9: 'enrage' };
  const rdy = id => { const a = ATLAS[id]; return !!(a && a.meta && a.img.complete && a.img.naturalWidth); };
  function preload(id) { if (id && id !== 'mongu') load(id); for (const n of NAMES) fx(n); }
  // which atlas frame to show: { name, idx }
  function pose(m, o) {
    const an = o.anim; let name = 'idle', idx = 0;
    const seqOf = n => m.anims[n], loopIdx = (a, tt) => Math.floor(tt * 33 / a.ms) % a.seq.length;
    if (an && ANM[an[0]] && seqOf(ANM[an[0]])) { const [c, t, w, n, loop] = an, a = seqOf(ANM[c]), tt = Math.min(n + 1, t + o.dt), len = a.seq.length; name = ANM[c];
      if (loop) idx = loopIdx(a, tt + (o.now / 33 | 0) * 0);
      else if (a.rel != null && n > w) idx = tt < w ? Math.floor(tt / w * a.rel) : a.rel + Math.floor((tt - w) / (n - w) * (len - a.rel));
      else idx = Math.floor(tt / Math.max(1, n) * len);
      idx = Math.max(0, Math.min(len - 1, idx)); }
    else if (o.hitMs != null && seqOf('hit') && o.hitMs < seqOf('hit').seq.length * seqOf('hit').ms) { name = 'hit'; idx = Math.floor(o.hitMs / seqOf('hit').ms); }
    else { name = o.walk && seqOf('walk') ? 'walk' : 'idle'; idx = Math.floor(o.now / seqOf(name).ms) % seqOf(name).seq.length; }
    return { name, idx };
  }
  function drawFrame(c, A, m, name, idx, x, y, left, tint) {
    const a = m.anims[name], f = m.frames[a.seq[Math.min(idx, a.seq.length - 1)]], img = tint || A.img, dx = -m.px + f[4], dy = -m.feet + f[5];
    c.save(); c.translate(x, y); if (left) c.scale(-1, 1); c.drawImage(img, f[0], f[1], f[2], f[3], dx, dy, f[2], f[3]); c.restore(); }
  // o: { id, x, y, face (1 right / 0 left), anim, walk, flinch, enr, tired, say, now, dt, hitMs }
  function drawBoss(c, o) {
    if (!rdy(o.id)) { load(o.id); return false; } const A = ATLAS[o.id], m = A.meta, { name, idx } = pose(m, o);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(o.x, o.y + 1, 44, 8, 0, 0, 7); c.fill();
    const tint = o.enr && name !== 'enrage' && root.tinted ? root.tinted(A.img, '#ff2040', 0.2) : null, shake = o.flinch ? (Math.random() - 0.5) * 4 : 0;
    drawFrame(c, A, m, name, idx, o.x + shake, o.y, !o.face, tint);
    if (o.flinch > 2 && Math.floor(o.now / 60) % 2 && root.tinted) { c.globalAlpha = 0.35; drawFrame(c, A, m, name, idx, o.x + shake, o.y, !o.face, root.tinted(A.img, '#ffffff', 0.85)); c.globalAlpha = 1; }
    return true; }
  function defeat(c, o) { if (!rdy(o.id)) return; const A = ATLAS[o.id], m = A.meta, a = m.anims.defeat, idx = Math.min(a.seq.length - 1, Math.floor(o.ms / a.ms)); c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(o.x, o.y + 1, 44, 8, 0, 0, 7); c.fill(); drawFrame(c, A, m, 'defeat', idx, o.x, o.y, !o.face); }
  function preview(cv, id) { const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); if (!rdy(id)) { load(id); return false; } const A = ATLAS[id], m = A.meta; x.imageSmoothingEnabled = false; drawFrame(x, A, m, 'idle', 0, cv.width / 2, cv.height - 3, false); return true; }

  // ---- drawing helpers
  const FLOOR = { y0: 205, y1: 285 };
  function bubble(c, x, y, text, a) { c.save(); c.globalAlpha = a; c.font = '11px Galmuri11, monospace'; const w = c.measureText(text).width + 14, h = 20, bx = Math.max(4, Math.min(476 - w, x - w / 2));
    c.fillStyle = '#fff'; c.strokeStyle = '#221428'; c.lineWidth = 2; c.beginPath(); c.roundRect(bx, y - h, w, h, 5); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - 5, y - 1); c.lineTo(x + 3, y - 1); c.lineTo(x - 7, y + 8); c.closePath(); c.fill(); c.stroke(); c.fillRect(x - 4, y - 2, 7, 2);
    c.fillStyle = '#221428'; c.textAlign = 'center'; c.fillText(text, bx + w / 2, y - 6); c.restore(); }
  const redA = (k, t) => 0.12 + 0.2 * k + 0.08 * Math.sin(t / 60);
  function beamCol(c, x, half, now, full) { const img = fx('heartbeam'), w = half * 2 + 2;
    c.fillStyle = 'rgba(255,80,130,.35)'; c.fillRect(x - half - 3, 0, w + 6, 300); c.fillStyle = 'rgba(255,60,110,.85)'; c.fillRect(x - half, 0, half * 2, 300); c.fillStyle = '#ffe0ec'; c.fillRect(x - 3, 0, 6, 300);
    if (img) for (let y = -((now / 20) % 112); y < 300; y += 112) c.drawImage(img, x - w / 2, y, w, 112); }
  function dashed(c, col, w, dash, off) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.lineDashOffset = off; }
  // floor layer = things lying on the ground; air layer = beams, flying things
  function drawHz(c, z, o, layer) {
    const now = o.now, dt = o.dt;
    for (const h of z) {
      const k0 = h[0];
      if (layer === 'floor') {
        if (k0 === 'a') { const [, st, x0, y0, dx, dy, warn, w0] = h, k = 1 - warn / w0, cols = { key: '255,90,120', crumb: '255,170,70', cap: '255,235,120', z: '170,160,255' }[st] || '255,90,120', len = st === 'cap' ? 1 : 560;
          const ex = x0 + dx * len, ey = y0 + dy * len; c.save(); dashed(c, `rgba(${cols},${0.35 + 0.5 * k})`, 2, [5, 5], -now / 40); c.beginPath(); c.moveTo(x0, y0); c.lineTo(ex, ey); c.stroke();
          if (st === 'cap') { c.beginPath(); c.moveTo(ex, ey); c.lineTo(x0, y0 - 6); c.stroke(); const wm = fx('warn_mark'); if (wm) c.drawImage(wm, ex - 11, ey - 11); } c.restore(); }
        else if (k0 === 'g') { const [, x, y, r, warn, w0, trk] = h, k = 1 - warn / w0, lock = (w0 - warn) > trk; c.save();
          c.fillStyle = lock ? `rgba(255,40,70,${0.18 + 0.3 * k})` : 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
          dashed(c, lock ? '#ff3050' : '#fff', 2, lock ? [] : [4, 4], -now / 30); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
          const wm = fx('warn_mark'); if (wm && lock) c.drawImage(wm, x - 11, y - 38 - Math.sin(now / 80) * 2); c.restore(); }
        else if (k0 === 'l') { const [, st, y0, y1, x0, x1, warn, w0, gy0, gy1] = h, k = 1 - warn / w0, act = warn <= 0; c.save();
          if (st === 'yawn') { const g = gy0, g1 = gy1; if (!act) { c.fillStyle = `rgba(255,50,90,${redA(k, now)})`; c.fillRect(x0, y0, x1 - x0, g - y0); c.fillRect(x0, g1, x1 - x0, y1 - g1); }
            c.fillStyle = `rgba(80,230,140,${0.18 + 0.12 * Math.sin(now / 90)})`; c.fillRect(x0, g, x1 - x0, g1 - g); dashed(c, '#52e08c', 2, [6, 5], -now / 40); c.strokeRect(x0 + 1, g, x1 - x0 - 2, g1 - g);
            c.fillStyle = '#9dffc4'; c.font = '11px Galmuri11, monospace'; c.textAlign = 'center'; c.fillText('여기가 안전!', 62, (g + g1) / 2 + 4); }
          else { c.fillStyle = act ? 'rgba(255,40,60,.32)' : `rgba(255,50,80,${redA(k, now)})`; c.fillRect(x0, y0, x1 - x0, y1 - y0); dashed(c, '#ff3050', 2, [6, 5], -now / 40); c.strokeRect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2);
            c.fillStyle = '#ff6a82'; c.font = '14px Galmuri11, monospace'; c.textAlign = 'center';
            const right = st === 'kick' ? x1 >= 480 : o.bx < 240; c.fillText(right ? '▶▶▶' : '◀◀◀', (x0 + x1) / 2, (y0 + y1) / 2 + 5); }
          c.restore(); }
        else if (k0 === 'e') { const [, st, x, y, rx, ry, dl, warn, w0, t, hold, n] = h; c.save();
          if (dl > 0) { dashed(c, 'rgba(255,255,255,.35)', 1, [3, 4], 0); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(255,255,255,.5)'; c.font = '9px Galmuri9, monospace'; c.textAlign = 'center'; c.fillText(n, x, y + 3); }
          else if (warn > 0) { const k = 1 - warn / w0; c.fillStyle = st === 'ditto' ? `rgba(190,90,255,${0.16 + 0.26 * k})` : `rgba(255,40,70,${0.2 + 0.35 * k})`; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill();
            dashed(c, st === 'ditto' ? '#d9a0ff' : '#ff3050', 2, [], 0); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.stroke(); if (n) { c.fillStyle = '#fff'; c.font = '10px Galmuri9, monospace'; c.textAlign = 'center'; c.fillText(n, x, y + 3); } }
          else if (t < hold) { const a = 1 - t / hold; if (st === 'ditto') { const goo = fx('ditto_goo'); if (goo) { c.globalAlpha = 0.4 + 0.6 * a; c.drawImage(goo, x - rx, y - 20, rx * 2, 40 + (ry - 30) * 0.4); c.globalAlpha = 1; } }
            else { c.fillStyle = `rgba(255,230,150,${0.5 * a})`; c.beginPath(); c.ellipse(x, y, rx * (1 + (1 - a) * 0.3), ry * (1 + (1 - a) * 0.3), 0, 0, 7); c.fill(); } }
          c.restore(); }
      } else {
        if (k0 === 'c') { const [, x, half, warn, w0, t, hold] = h; if (warn > 0) { const k = 1 - warn / w0; c.fillStyle = `rgba(255,40,70,${0.12 + 0.22 * k})`; c.fillRect(x - half, 0, half * 2, 300);
            c.save(); dashed(c, `rgba(255,60,90,${0.5 + 0.4 * k})`, 2, [6, 5], -now / 40); c.strokeRect(x - half, 0, half * 2, 300); c.restore(); const wm = fx('warn_mark'); if (wm) c.drawImage(wm, x - 11, 198 - Math.sin(now / 70) * 2); }
          else beamCol(c, x, half, now); }
        else if (k0 === 's') { const [, x0, x1, half, warn, w0, t, dur] = h, lo = Math.min(x0, x1) - half, hi = Math.max(x0, x1) + half;
          if (warn > 0) { const k = 1 - warn / w0; c.fillStyle = `rgba(255,40,70,${0.1 + 0.16 * k + 0.05 * Math.sin(now / 60)})`; c.fillRect(lo, 0, hi - lo, 300); c.save(); dashed(c, '#ff3050', 2, [6, 6], -now / 40); c.strokeRect(lo + 1, 1, hi - lo - 2, 298); c.restore();
            c.fillStyle = '#ff6a82'; c.font = '14px Galmuri11, monospace'; c.textAlign = 'center'; c.fillText('◀▶', (lo + hi) / 2, 226); c.font = '10px Galmuri11, monospace'; c.fillText('빨간 띠 밖이 안전!', (lo + hi) / 2, 242); c.textAlign = 'left'; }
          else beamCol(c, x0 + (x1 - x0) * Math.min(1, (t + dt) / dur), half, now); }
        else if (k0 === 'e' && h[1] === 'ditto' && h[7] > 0 && h[7] < 28) { const [, , x, y, rx, , , warn] = h, img = fx('ditto_giant'); if (img) { const f = 1 - warn / 28, w = rx * 2 * 0.95, hh = w * img.naturalHeight / img.naturalWidth; c.globalAlpha = 0.5 + 0.5 * f; c.drawImage(img, x - w / 2, y - 20 - hh * (1 - f) * 2.2 - hh * 0.6 * f, w, hh); c.globalAlpha = 1; } }
        else if (k0 === 'e' && h[1] === 'whip' && h[6] <= 0 && h[7] <= 0 && h[9] < h[10]) { const [, , x, y, , , , , , t, hold] = h, img = fx('switch_thick'), ang = -(1 - Math.min(1, t / 3)) * 1.1;
          if (img) { c.save(); c.translate(x, y); c.rotate(ang); c.scale(1, -1); /* grip (dark end) up, tip on the spot */ c.drawImage(img, -14, -4); c.restore(); } const st = fx('hit_star'); if (st && t < 6) c.drawImage(st, x - 16, y - 20); }
        else if (k0 === 'v') { const [, st, x, vx, y0, y1, gy0, gy1] = h, dir = vx >= 0 ? 1 : -1, xx = x + vx * dt;
          if (st === 'k') { const img = fx('shockwave'), hh = y1 - y0 + 8; if (img) { c.save(); c.translate(xx, (y0 + y1) / 2 + 2); if (dir < 0) c.scale(-1, 1); c.drawImage(img, -img.naturalWidth * 0.5, -hh * 0.65, img.naturalWidth * hh / img.naturalHeight * 0.9, hh * 1.3); c.restore(); }
            const tr = fx('dash_trail'); if (tr) { c.save(); c.globalAlpha = 0.5; c.translate(xx - dir * 8, (y0 + y1) / 2); if (dir < 0) c.scale(-1, 1); c.drawImage(tr, -tr.naturalWidth, -tr.naturalHeight / 2); c.restore(); } }
          else { const img = fx('yawn_ring'); for (let y = y0; y < y1; y += 24) { if (y + 24 > gy0 && y < gy1) continue; if (img) { c.save(); c.translate(xx, y + 12); if (dir < 0) c.scale(-1, 1); c.globalAlpha = 0.9; c.drawImage(img, -10, -17, 20, 34); c.restore(); } else { c.fillStyle = '#c9a7ff'; c.fillRect(xx - 3, y, 6, 24); } } } }
        else if (k0 === 'p') { const [, kind, x, y, vx, vy, v, back] = h, xx = x + vx * dt, yy = y + vy * dt;
          if (kind === 'key') { const img = fx('mimikyu_key'); if (img) { c.save(); c.translate(xx, yy); c.rotate(Math.sin(now / 90) * 0.4); c.drawImage(img, -img.naturalWidth * 0.4, -img.naturalHeight * 0.4, img.naturalWidth * 0.8, img.naturalHeight * 0.8); c.restore(); } }
          else if (kind === 'crumb') { const img = fx('crumb_' + (v % 4)); if (img) { c.save(); c.translate(xx, yy); c.rotate(now / 90); c.drawImage(img, -img.naturalWidth * 0.4, -img.naturalHeight * 0.4, img.naturalWidth * 0.8, img.naturalHeight * 0.8); c.restore(); } }
          else if (kind === 'cap') { const img = fx('cap_spin'); if (img) { const fw = img.naturalWidth / 4, fi = Math.floor(now / 70) % 4; c.drawImage(img, fi * fw, 0, fw, img.naturalHeight, x - fw * 0.6, y - img.naturalHeight * 0.6, fw * 1.2, img.naturalHeight * 1.2); } if (back) { c.strokeStyle = 'rgba(255,235,120,.4)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 14, 0, 7); c.stroke(); } }
          else if (kind === 'cloud') { const img = fx('zcloud'); c.globalAlpha = 0.9; if (img) c.drawImage(img, xx - 28, yy - 20 + Math.sin(now / 300 + v) * 2, 56, 41); else { c.fillStyle = '#bcd'; c.beginPath(); c.arc(xx, yy, 20, 0, 7); c.fill(); }
            const zz = fx('zzz'); if (zz) c.drawImage(zz, xx + 8, yy - 36 - ((now / 40) % 8), 24, 17); c.globalAlpha = 1; } }
      }
    }
  }
  root.RaidBoss = { preload, drawBoss, defeat, preview, drawHz, bubble, ready: rdy };
})(window);
