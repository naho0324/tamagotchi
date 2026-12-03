// Boss raid: the four extra bosses (부들 · 쿠키 · 메체 · 독이) — data table + attack logic.
// 몽꾸 keeps its original logic in raid.js; it only shows up here as a table row (rewards). The boss is picked at random each raid.
// All numbers come from the design table (attacks_table.md). Ticks are 30/s. Difficulty then scales telegraphs (D.tele),
// intervals (D.gap), damage (D.dmg) and HP (D.hp) exactly like 몽꾸.
const s30 = s => Math.round(s * 30);
module.exports = K => {
  const { W, GY0, GY1, BOSS_Y } = K;
  const BOSSES = {
    mongu: { id: 'mongu', name: '몽꾸', order: 0, stars: 0, hp: 1, coin: 1, energy: null, first: null, sp: null },
    budeul: { id: 'budeul', name: '부들', order: 1, stars: 1, hp: 1.0, coin: 1.0, energy: { easy: 15, normal: 20, hard: 30 }, drift: 0.6,
      first: { coins: 100, title: '하트 눈빔 정복자' },
      n1: { name: '하트 눈빔', dmg: 10, tele: s30(1.2), gap: 84, jit: 15, beams: 2, half: 12, hold: 14, enr: { gap: s30(1.8), beams: 3, tele: s30(0.9), dmg: 12 } },
      n2: { name: '미미큐 키링', dmg: 8, tele: s30(0.8), gap: 84, jit: 15, speed: 3.0, keys: 1, enr: { gap: s30(1.8), keys: 2, fan: 20 } },
      sp: { name: '하트 레이저!!', dmg: 20, tele: s30(2.5), cd: s30(15), first: s30(8), dur: 45, half: 14, from: 120, to: 360, enr: { cd: s30(12), tele: s30(2.2), dmg: 24, pillar: 1 } } },
    cookie: { id: 'cookie', name: '쿠키', order: 2, stars: 2, hp: 1.25, coin: 1.3, energy: { easy: 15, normal: 20, hard: 30 }, drift: 0.6,
      first: { coins: 150, title: '디토 사냥꾼' },
      n1: { name: '쿠키 조각 던지기', dmg: 6, tele: s30(0.8), gap: s30(2.6), speed: 3.0, fan: 12, enr: { gap: s30(1.8), tele: s30(0.6), rays: 5 } },
      n2: { name: '붙잡기', dmg: 12, stun: s30(1.0), tele: s30(0.9), track: s30(0.4), cd: s30(7), speed: 4.0, r: 22, say: '네가 뭘 할수 있지', enr: { tele: s30(0.7), dmg: 14, cd: s30(5.5) } },
      sp: { name: '딧토 대변신!!', dmg: 28, sticky: s30(4), tele: s30(3.0), cd: s30(16), first: s30(9), rx: 96, ry: 50, enr: { dittos: 2, tele: s30(2.6), dmg: 32, cd: s30(13), rx: 80 } } },
    meche: { id: 'meche', name: '메체', order: 3, stars: 3, hp: 1.5, coin: 1.7, energy: { easy: 20, normal: 25, hard: 35 }, drift: 0.6,
      first: { coins: 200, title: '봄버 브레이커' },
      n1: { name: '캡 던지기', dmg: 8, back: 6, tele: s30(0.8), gap: s30(2.7), speed: 4.5, enr: { caps: 2, fan: 15 } },
      n2: { name: '발차기 충격파', dmg: 9, tele: s30(1.0), gap: s30(3.0), speed: 3.0, half: 12, enr: { lanes: 2 } },
      sp: { name: '봄버 돌진!!', dmg: 26, tele: s30(2.2), cd: s30(15), first: s30(8), speed: 7, enr: { dashes: 2, tele: s30(1.8), dmg: 30, cd: s30(12) } } },
    dogi: { id: 'dogi', name: '독이', order: 4, stars: 4, hp: 1.8, coin: 2.2, energy: { easy: 20, normal: 30, hard: 40 }, drift: 0,
      first: { coins: 300, title: '졸음 깨운 자' },
      n1: { name: 'Z 구름', dmg: 7, slow: s30(1.5), tele: s30(1.0), gap: s30(3.4), speed: 0.8, clouds: 2, enr: { clouds: 3 } },
      n2: { name: '하품 파동', dmg: 10, tele: s30(1.2), gap: s30(3.6), speed: 1.5, hole: 34, enr: { waves: 2, shift: 27, every: s30(1.3) } },
      sp: { name: '독이의 회초리!!', dmg: 14, hits: 5, r: 30, windup: s30(1.5), tele: s30(1.0), step: s30(0.7), tired: s30(2), mult: 1.5, cd: s30(18), first: s30(10),
        enr: { hits: 7, tele: s30(0.8), step: s30(0.5), dmg: 18, tired: s30(1.5) } } },
  };
  const ORDER = ['mongu', 'budeul', 'cookie', 'meche', 'dogi'];
  const RANK = { easy: 1, normal: 2, hard: 3 };
  const lh = (GY1 - GY0) / 3, LANES = [0, 1, 2].map(i => [GY0 + i * lh, GY0 + (i + 1) * lh + (i === 2 ? 1 : 0)]);
  const laneOf = y => Math.max(0, Math.min(2, Math.floor((y - GY0) / lh)));
  const ANIM = { n1: 3, n2: 4, spw: 5, spm: 6, tired: 7, hold: 8, enr: 9 }; // client maps these to atlas strips
  const rnd = (a, b) => a + Math.random() * (b - a), clampX = x => Math.max(16, Math.min(W - 16, x));
  const r1 = v => Math.round(v * 10) / 10;
  const alive = L => L.fighters.filter(f => f.alive);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const T = (L, v) => Math.round(v * L.D.tele);
  const gapOf = (L, base, jit) => Math.max(20, Math.round((base + (jit != null ? (Math.random() * 2 - 1) * jit : (Math.random() * 2 - 1) * base * 0.18)) * L.D.gap));
  const dirOf = (x0, y0, x1, y1) => { const d = Math.hypot(x1 - x0, y1 - y0) || 1; return [(x1 - x0) / d, (y1 - y0) / d]; };
  const rot = (d, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [d[0] * c - d[1] * s, d[0] * s + d[1] * c]; };
  const src = b => ({ x: b.x + b.face * 24, y: b.y - 56 });
  const setAnim = (b, name, w, n) => { b.anim = { c: ANIM[name], t: 0, w, n }; };
  const cfgOf = (L, k) => { const b = L.boss, B = BOSSES[b.id][k]; return b.enr ? { ...B, ...B.enr } : B; };

  // ---- hazards (all server-side; the client only draws them)
  const aim = (L, st, x0, y0, d, warn, go, extra) => L.hz.push({ k: 'aim', st, x0, y0, dx: d[0], dy: d[1], warn, w0: warn, go, extra: extra || 0 });
  const proj = (L, kind, x, y, d, speed, o) => L.hz.push({ k: 'proj', kind, x, y, vx: d[0] * speed, vy: d[1] * speed, v: Math.floor(Math.random() * 4), born: L.ticks, hit: new Set(), ...o });
  const hitProj = (L, h, r) => { for (const f of L.fighters) if (f.alive && !h.hit.has(f.sid) && Math.hypot(f.x - h.x, f.y - 14 - h.y) < r) return f; return null; };
  const affect = (L, f, dmg, h) => { const ok = L.hurt(f, dmg); if (h && h.slow) f.slow = Math.max(f.slow || 0, h.slow); return ok; };

  function stepHz(L) {
    const b = L.boss;
    for (const h of L.hz) switch (h.k) {
      case 'aim': if (--h.warn <= 0) { h.done = true; h.go(); } break;
      case 'col': if (h.warn > 0) { h.warn--; break; } h.t++;
        for (const f of L.fighters) if (f.alive && !h.hit.has(f.sid) && Math.abs(f.x - h.x) < h.half) { h.hit.add(f.sid); L.hurt(f, h.dmg); }
        if (h.t >= h.hold) h.done = true; break;
      case 'sweep': if (h.warn > 0) { h.warn--; break; } h.t++; { const sx = h.x0 + (h.x1 - h.x0) * (h.t / h.dur);
        for (const f of L.fighters) if (f.alive && !h.hit.has(f.sid) && Math.abs(f.x - sx) < h.half) { h.hit.add(f.sid); L.hurt(f, h.dmg); } }
        if (h.t >= h.dur) h.done = true; break;
      case 'ell': if (h.dl > 0) { h.dl--; break; } if (h.warn > 0) { h.warn--; break; }
        if (!h.fired) { h.fired = true; for (const f of L.fighters) if (f.alive && ((f.x - h.x) / h.rx) ** 2 + ((f.y - h.y) / h.ry) ** 2 < 1) { L.hurt(f, h.dmg); if (h.slow) f.slow = Math.max(f.slow || 0, h.slow); } }
        if (++h.t >= h.hold) h.done = true; break;
      case 'ln': if (h.warn > 0) { if (--h.warn === 0 && h.go) { h.go(); if (h.st === 'kick') h.hold = 8; } break; }
        if (h.st === 'yawn' && !L.hz.some(w => w.k === 'wave' && w.gy0 === h.gy0)) h.done = true; // the green gap stays while its waves are out
        else if (h.hold != null && ++h.t >= h.hold) h.done = true; break; // 'dash' lanes are removed by the dash itself
      case 'wave': h.x += h.vx; for (const f of L.fighters) if (f.alive && !h.hit.has(f.sid) && Math.abs(f.x - h.x) < h.half && f.y >= h.y0 && f.y < h.y1 && !(h.gy0 != null && f.y >= h.gy0 && f.y <= h.gy1)) { h.hit.add(f.sid); L.hurt(f, h.dmg); }
        if (h.x < -30 || h.x > W + 30) h.done = true; break;
      case 'proj': {
        if (h.kind === 'cap') { // out to the aim point, then back to the boss
          const tx = h.back ? b.x : h.px, ty = h.back ? b.y - 56 : h.py, d = Math.hypot(tx - h.x, ty - h.y);
          if (d <= h.speed) { if (h.back) { h.done = true; break; } h.back = true; h.hit = new Set(); }
          else { h.x += (tx - h.x) / d * h.speed; h.y += (ty - h.y) / d * h.speed; }
          const f = hitProj(L, h, 18); if (f) { h.hit.add(f.sid); L.hurt(f, h.back ? h.dmgBack : h.dmg); } break; }
        h.x += h.vx; h.y += h.vy;
        if (h.kind === 'cloud') { const f = hitProj(L, h, 24); if (f) { h.hit.add(f.sid); affect(L, f, h.dmg, h); } if (L.ticks - h.born > 700) h.done = true; }
        else { const f = hitProj(L, h, 17); if (f) { h.done = true; L.hurt(f, h.dmg); } }
        if (h.x < -30 || h.x > W + 30 || h.y > 330 || h.y < -50) h.done = true; break; }
    }
    L.hz = L.hz.filter(h => !h.done);
  }
  function hzSnap(h) {
    switch (h.k) {
      case 'aim': return ['a', h.st, r1(h.x0), r1(h.y0), r1(h.dx), r1(h.dy), h.warn, h.w0, h.extra];
      case 'col': return ['c', h.x, h.half, h.warn, h.w0, h.t, h.hold];
      case 'sweep': return ['s', h.x0, h.x1, h.half, h.warn, h.w0, h.t, h.dur];
      case 'ell': return ['e', h.st, r1(h.x), r1(h.y), h.rx, h.ry, h.dl, h.warn, h.w0, h.t, h.hold, h.n || 0];
      case 'ln': return ['l', h.st, r1(h.y0), r1(h.y1), r1(h.x0), r1(h.x1), h.warn, h.w0, h.gy0 == null ? -1 : h.gy0, h.gy1 == null ? -1 : h.gy1, h.t || 0];
      case 'wave': return ['v', h.st, r1(h.x), h.vx, h.y0, h.y1, h.gy0 == null ? -1 : h.gy0, h.gy1 == null ? -1 : h.gy1];
      case 'proj': return ['p', h.kind, r1(h.x), r1(h.y), r1(h.vx), r1(h.vy), h.v, h.back ? 1 : 0, r1(h.px || 0), r1(h.py || 0)];
      case 'gr': return ['g', r1(h.x), r1(h.y), h.r, h.warn, h.w0, h.trk];
    }
  }

  // ---- 부들
  const budeul = {
    n1(L, b) { const C = cfgOf(L, 'n1'), t = pick(alive(L)), tele = T(L, C.tele), xs = [clampX(t.x)];
      for (let tries = 0; xs.length < C.beams && tries < 80; tries++) { const x = clampX(xs[xs.length - 1] + (Math.random() < 0.5 ? -1 : 1) * rnd(70, 120)); if (xs.every(v => Math.abs(v - x) >= 60)) xs.push(x); }
      while (xs.length < C.beams) xs.push(clampX(xs[0] + 60 * xs.length * (xs[0] > W / 2 ? -1 : 1)));
      for (const x of xs) L.hz.push({ k: 'col', x, half: C.half, warn: tele, w0: tele, hold: C.hold, t: 0, dmg: C.dmg, hit: new Set() });
      setAnim(b, 'n1', tele, tele + 24); return gapOf(L, C.gap, C.jit); },
    n2(L, b) { const C = cfgOf(L, 'n2'), t = pick(alive(L)), tele = T(L, C.tele), s = src(b), d0 = dirOf(s.x, s.y, t.x, t.y - 10), n = C.keys, fan = n > 1 ? C.fan : 0;
      for (let i = 0; i < n; i++) { const d = n > 1 ? rot(d0, i ? fan : -fan) : d0; aim(L, 'key', s.x, s.y, d, tele, () => proj(L, 'key', s.x, s.y, d, C.speed, { dmg: C.dmg })); }
      setAnim(b, 'n2', tele, tele + 24); return gapOf(L, C.gap, C.jit); },
    sp(L, b) { const C = cfgOf(L, 'sp'), tele = T(L, C.tele), dur = C.dur, dmg = C.dmg;
      L.hz.push({ k: 'sweep', x0: C.from, x1: C.to, half: C.half, warn: tele, w0: tele, t: 0, dur, dmg, hit: new Set() });
      L.hz.push({ k: 'sweep', x0: C.to, x1: C.from, half: C.half, warn: tele, w0: tele, t: 0, dur, dmg, hit: new Set() });
      if (C.pillar) L.hz.push({ k: 'col', x: W / 2, half: C.half, warn: tele, w0: tele, hold: dur, t: 0, dmg, hit: new Set(), pillar: 1 });
      b.act = { name: 'sp', t: 0, run(L, b, a) { b.anim = a.t <= tele ? { c: ANIM.spw, t: a.t, w: tele, n: tele } : { c: ANIM.spm, t: a.t - tele, w: dur + 14, n: dur + 14 }; return a.t >= tele + dur + 14; } }; },
  };

  // ---- 쿠키
  const cookie = {
    n1(L, b) { const C = cfgOf(L, 'n1'), t = pick(alive(L)), tele = T(L, C.tele), s = src(b), d0 = dirOf(s.x, s.y, t.x, t.y - 10), n = C.rays || 3, off = [];
      for (let i = 0; i < n; i++) off.push((i - (n - 1) / 2) * C.fan);
      for (const a of off) { const d = rot(d0, a); aim(L, 'crumb', s.x, s.y, d, tele, () => proj(L, 'crumb', s.x, s.y, d, C.speed, { dmg: C.dmg })); }
      setAnim(b, 'n1', tele, tele + 24); return gapOf(L, C.gap); },
    n2(L, b) { const C = cfgOf(L, 'n2'), t = pick(alive(L)), tele = T(L, C.tele), g = { k: 'gr', x: t.x, y: t.y, r: C.r, warn: tele, w0: tele, trk: C.track, sid: t.sid };
      b.gcd = Math.round(C.cd * L.D.gap); L.hz.push(g); b.face = t.x >= b.x ? 1 : -1; let dur = 0, x0, y0, ex, ey, held = 0, whiff = 0;
      b.act = { name: 'grab', t: 0, run(L, b, a) {
        if (a.t <= tele) { // aim circle follows the target for the first 0.4 s, then locks
          const tf = L.fighters.find(f => f.sid === g.sid); if (a.t <= C.track && tf && tf.alive) { g.x = tf.x; g.y = tf.y; }
          g.warn = tele - a.t; b.anim = { c: ANIM.n2, t: a.t, w: tele, n: tele + 14 };
          if (a.t === tele) { b.face = g.x >= b.x ? 1 : -1; ex = g.x - b.face * 30; ey = g.y; x0 = b.x; y0 = b.y; dur = Math.max(14, Math.ceil(Math.hypot(ex - x0, ey - y0) / C.speed)); a.d0 = a.t; }
          return false; }
        const k = a.t - tele;
        if (k <= dur) { b.x = x0 + (ex - x0) * (k / dur); b.y = y0 + (ey - y0) * (k / dur); b.anim = { c: ANIM.n2, t: tele + k, w: tele, n: tele + dur };
          if (k === dur) { g.done = true; let any = false;
            for (const f of L.fighters) if (f.alive && Math.hypot(f.x - g.x, f.y - g.y) < C.r + 4 && L.hurt(f, C.dmg)) { any = true; f.stun = C.stun; }
            if (any) { held = C.stun; b.say = C.stun + 16; } else whiff = 12; }
          return false; }
        const m = k - dur; // hold (grab pose) or whiff, then float back up
        if (m <= Math.max(held, whiff)) { b.anim = { c: ANIM.hold, t: m, w: 1, n: 1, loop: 1 }; return false; }
        b.anim = null; b.y += (BOSS_Y - b.y) * 0.18; if (Math.abs(b.y - BOSS_Y) < 2) { b.y = BOSS_Y; g.done = true; return true; } return false; } }; return 60; },
    sp(L, b) { const C = cfgOf(L, 'sp'), tele = T(L, C.tele), n = C.dittos || 1, al = alive(L), xs = n > 1 ? [110, W - 110] : [Math.max(100, Math.min(W - 100, pick(al).x))], land = 40;
      for (const x of xs) L.hz.push({ k: 'ell', st: 'ditto', x, y: 245, rx: C.rx, ry: C.ry, dl: 0, warn: tele, w0: tele, t: 0, hold: 26, dmg: C.dmg, slow: C.sticky });
      b.act = { name: 'sp', t: 0, run(L, b, a) { b.anim = a.t <= tele ? { c: ANIM.spw, t: a.t, w: tele, n: tele } : { c: ANIM.spm, t: a.t - tele, w: land, n: land }; return a.t >= tele + land; } }; },
  };

  // ---- 메체
  const meche = {
    n1(L, b) { const C = cfgOf(L, 'n1'), t = pick(alive(L)), tele = T(L, C.tele), s = src(b), n = C.caps || 1, d0 = dirOf(s.x, s.y, t.x, t.y - 10), dist = Math.hypot(t.x - s.x, t.y - 10 - s.y);
      for (let i = 0; i < n; i++) { const d = n > 1 ? rot(d0, i ? C.fan : -C.fan) : d0, px = Math.max(20, Math.min(W - 20, s.x + d[0] * dist)), py = Math.max(30, Math.min(GY1, s.y + d[1] * dist));
        aim(L, 'cap', s.x, s.y, [px - s.x, py - s.y], tele, () => proj(L, 'cap', s.x, s.y, [0, 0], 0, { px, py, speed: C.speed, dmg: C.dmg, dmgBack: C.back, back: 0 }), 0); }
      setAnim(b, 'n1', tele, tele + 40); return gapOf(L, C.gap); },
    n2(L, b) { const C = cfgOf(L, 'n2'), t = pick(alive(L)), tele = T(L, C.tele), dir = t.x >= b.x ? 1 : -1, lanes = [laneOf(t.y)];
      b.face = dir; if (C.lanes > 1) { const o = [0, 1, 2].filter(i => i !== lanes[0]); lanes.push(pick(o)); } // never all three lanes: one is always safe
      for (const li of lanes) { const [y0, y1] = LANES[li], x = b.x + dir * 10;
        L.hz.push({ k: 'ln', st: 'kick', y0, y1, x0: dir > 0 ? x : 0, x1: dir > 0 ? W : x, warn: tele, w0: tele, go: () => L.hz.push({ k: 'wave', st: 'k', x, vx: C.speed * dir, y0, y1, half: C.half, dmg: C.dmg, hit: new Set() }) }); }
      setAnim(b, 'n2', tele, tele + 18); return gapOf(L, C.gap); },
    sp(L, b) { const C = cfgOf(L, 'sp'), tele = T(L, C.tele), n = C.dashes || 1, al = alive(L), first = laneOf(pick(al).y), lanes = [first];
      if (n > 1) lanes.push(pick([0, 1, 2].filter(i => i !== first)));
      const dashT = Math.ceil((W - 72) / C.speed), hzs = lanes.map((li, i) => { const h = { k: 'ln', st: 'dash', y0: LANES[li][0], y1: LANES[li][1], x0: 0, x1: W, warn: tele + (i ? dashT + 14 : 0), w0: tele + (i ? dashT + 14 : 0) }; L.hz.push(h); return h; });
      let side = b.x < W / 2 ? -1 : 1, di = 0, phase = 0, pt = 0; // side: which edge the boss starts at (-1 left, +1 right)
      const edge = s => s < 0 ? 36 : W - 36, cy = li => (LANES[li][0] + LANES[li][1]) / 2;
      b.act = { name: 'sp', t: 0, run(L, b, a) {
        if (phase === 0) { // glide to the start edge and down into the lane
          const k = Math.min(1, a.t / tele); b.face = -side; if (a.t === 1) { a.x0 = b.x; a.y0 = b.y; }
          b.x = a.x0 + (edge(side) - a.x0) * k; b.y = a.y0 + (cy(lanes[0]) - a.y0) * k; b.anim = { c: ANIM.spw, t: a.t, w: tele, n: tele };
          if (a.t >= tele) { phase = 1; pt = 0; } return false; }
        if (phase === 1) { pt++; const li = lanes[di], [y0, y1] = LANES[li], dir = -side; b.face = dir; b.x += dir * C.speed; b.y = cy(li); b.anim = { c: ANIM.spm, t: pt, w: 70, n: 70, loop: 1 };
          for (const f of L.fighters) if (f.alive && f.y >= y0 && f.y < y1 && Math.abs(f.x - b.x) < 24) L.hurt(f, C.dmg);
          if ((dir > 0 && b.x >= edge(1)) || (dir < 0 && b.x <= edge(-1))) { b.x = edge(dir); hzs[di].done = true; side = dir; di++; if (di < lanes.length) { phase = 2; pt = 0; } else { phase = 3; } }
          return false; }
        if (phase === 2) { pt++; const k = Math.min(1, pt / 14); b.y += (cy(lanes[di]) - b.y) * k; b.face = -side; b.anim = { c: ANIM.spw, t: 0, w: 1, n: 1 }; if (pt >= 14) { phase = 1; pt = 0; } return false; }
        pt++; b.anim = null; b.y += (BOSS_Y - b.y) * 0.18; if (pt > 6 && Math.abs(b.y - BOSS_Y) < 2) { b.y = BOSS_Y; hzs.forEach(h => { h.done = true; }); return true; } return false; } }; },
  };

  // ---- 독이 (sits; never walks)
  const dogi = {
    n1(L, b) { const C = cfgOf(L, 'n1'), al = alive(L), tele = T(L, C.tele), s = { x: b.x + b.face * 22, y: b.y - 62 }, n = C.clouds, picked = [];
      for (let i = 0; i < n; i++) { const t = al[(i + Math.floor(Math.random() * al.length)) % al.length], d0 = dirOf(s.x, s.y, t.x, t.y - 10), d = rot(d0, n > 1 ? (i - (n - 1) / 2) * 16 : 0); picked.push(d);
        aim(L, 'z', s.x, s.y, d, tele, () => proj(L, 'cloud', s.x, s.y, d, C.speed, { dmg: C.dmg, slow: C.slow })); }
      setAnim(b, 'n1', tele, tele + 30); return gapOf(L, C.gap); },
    n2(L, b) { const C = cfgOf(L, 'n2'), tele = T(L, C.tele), waves = C.waves || 1; let g0 = Math.round(rnd(GY0, GY1 - C.hole));
      for (let i = 0; i < waves; i++) { const gy0 = g0, gy1 = g0 + C.hole, x = b.x, warn = tele + i * (C.every || 0);
        L.hz.push({ k: 'ln', st: 'yawn', y0: GY0, y1: GY1 + 1, x0: 0, x1: W, gy0, gy1, warn, w0: warn, go: () => { for (const dir of [-1, 1]) L.hz.push({ k: 'wave', st: 'y', x: x + dir * 20, vx: C.speed * dir, y0: GY0, y1: GY1 + 1, gy0, gy1, half: 10, dmg: C.dmg, hit: new Set() }); } });
        const sh = rnd(14, C.shift || 27) * (Math.random() < 0.5 ? -1 : 1); g0 = Math.round(Math.max(GY0, Math.min(GY1 - C.hole, g0 + sh))); }
      setAnim(b, 'n2', tele, tele + (waves - 1) * (C.every || 0) + 20); return gapOf(L, C.gap); },
    sp(L, b) { const C = cfgOf(L, 'sp'), al = alive(L), n = C.hits, spots = [], wind = T(L, C.windup), tele = T(L, C.tele), last = [];
      for (let i = 0; i < n; i++) { let best = null;
        for (let tries = 0; tries < 40; tries++) { const f = Math.random() < 0.6 ? pick(al) : null, x = Math.max(40, Math.min(W - 40, f ? f.x + rnd(-30, 30) : rnd(40, W - 40))), y = Math.max(GY0 + 4, Math.min(GY1 - 2, f ? f.y + rnd(-10, 10) : rnd(GY0 + 4, GY1 - 2)));
          if (spots.slice(-2).every(s => Math.hypot(s.x - x, s.y - y) >= 80)) { best = { x, y }; break; } if (!best) best = { x, y }; }
        spots.push(best); }
      spots.forEach((s, i) => L.hz.push({ k: 'ell', st: 'whip', x: r1(s.x), y: r1(s.y), rx: C.r, ry: Math.round(C.r * 0.45), dl: wind + i * C.step, warn: tele, w0: tele, t: 0, hold: 14, dmg: C.dmg, n: i + 1 }));
      const slams = wind + (n - 1) * C.step + tele + 14;
      b.act = { name: 'sp', t: 0, run(L, b, a) { if (a.t <= wind) b.anim = { c: ANIM.spw, t: a.t, w: wind, n: wind };
        else if (a.t <= slams) b.anim = { c: ANIM.spm, t: a.t - wind, w: slams - wind, n: slams - wind };
        else { if (a.t === slams + 1) b.tired = C.tired; b.anim = { c: ANIM.tired, t: a.t - slams, w: 1, n: 1, loop: 1 }; }
        return a.t >= slams + C.tired; } }; },
  };
  const AI = { budeul, cookie, meche, dogi };

  function special(L) { const b = L.boss, C = cfgOf(L, 'sp'); b.sp = Math.round(C.cd * L.D.gap); b.face = (nearest(L, b) || { x: b.x }).x >= b.x ? 1 : -1; AI[b.id].sp(L, b); }
  const nearest = (L, b) => alive(L).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0];
  function normal(L) { const b = L.boss, ai = AI[b.id]; let k = Math.random() < 0.5 ? 'n1' : 'n2'; if (k === b.last && Math.random() < 0.6) k = k === 'n1' ? 'n2' : 'n1';
    if (b.id === 'cookie') { if (b.gcd <= 0 && Math.random() < 0.55) k = 'n2'; else k = 'n1'; } // grab is on its own cooldown
    b.last = k; const t = nearest(L, b); if (t) b.face = t.x >= b.x ? 1 : -1; b.next = ai[k](L, b); }
  function init(L, B) { const b = L.boss; b.id = B.id; b.y = BOSS_Y; b.face = 1; b.sp = (BOSSES[B.id].sp ? BOSSES[B.id].sp.first : 0); b.gcd = 90; b.tired = 0; b.say = 0; b.anim = null; b.act = null; b.next = 75; b.last = null; b.wasEnr = false; b.enrPend = false; L.hz = []; }
  // one tick of the boss brain (called from RaidLobby.step for every boss but 몽꾸)
  function step(L) {
    const b = L.boss, D = L.D, B = BOSSES[b.id];
    if (b.flinch > 0) b.flinch--; if (b.tired > 0) b.tired--; if (b.say > 0) b.say--; if (b.sp > 0) b.sp--; if (b.gcd > 0) b.gcd--; if (b.next > 0) b.next--;
    if (b.enr && !b.wasEnr) { b.wasEnr = true; b.enrPend = true; }
    if (b.act) { b.act.t++; if (b.act.run(L, b, b.act)) { b.act = null; b.anim = null; b.next = Math.max(b.next, 30); } }
    else if (b.anim) { b.anim.t++; if (b.anim.t >= b.anim.n) b.anim = null; }
    if (b.enrPend && !b.act && !b.anim) { b.enrPend = false; setAnim(b, 'enr', 33, 33); b.next = Math.max(b.next, 45); }
    if (!b.act) { if (Math.abs(b.y - BOSS_Y) > 0.5) b.y += (BOSS_Y - b.y) * 0.18; else b.y = BOSS_Y; }
    if (!b.act && !b.anim) {
      if (B.drift) { b.x += b.dir * (b.enr ? 1.3 : 1) * B.drift * D.move; if (b.x > W - 100) b.dir = -1; if (b.x < 100) b.dir = 1; b.walk = 1; } else b.walk = 0;
      const t = nearest(L, b); if (t && Math.abs(t.x - b.x) > 24) b.face = t.x >= b.x ? 1 : -1;
      if (b.next <= 0 && alive(L).length) { if (b.sp <= 0) special(L); else normal(L); } }
    else b.walk = 0;
    stepHz(L);
  }
  const bossSnap = b => [r1(b.x), Math.ceil(b.hp), b.max, b.enr ? 1 : 0, b.flinch, r1(b.y), b.face > 0 ? 1 : 0, b.anim ? [b.anim.c, b.anim.t, b.anim.w, b.anim.n, b.anim.loop ? 1 : 0] : 0, b.say || 0, b.walk ? 1 : 0, b.tired > 0 ? 1 : 0];
  return { BOSSES, ORDER, RANK, LANES, laneOf, init, step, special, normal, bossSnap, hzSnap, ANIM, AI };
};
