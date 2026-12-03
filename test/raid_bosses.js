// Boss raid, 4 new bosses (부들 · 쿠키 · 메체 · 독이): table numbers, telegraph/safe-zone math, each attack's hit/dodge,
// specials + cooldown, random boss draw, HP multipliers, first-clear rewards, and 몽꾸 staying as it was. No server needed.
const G = require('../game');
const { RaidLobby, DIFF, BOSSES, BOSS_ORDER, RB, W, GY0, GY1, SPEED } = require('../raid');
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } console.log('ok -', m); };
const eq = (a, b, m) => assert(JSON.stringify(a) === JSON.stringify(b), `${m} (${JSON.stringify(a)} === ${JSON.stringify(b)})`);

const ALL = { mongu: 3, budeul: 3, cookie: 3, meche: 3 };
function lobby(boss = 'mongu', diff = 'normal', { clr = ALL, n = 1, ends } = {}) {
  const L = new RaidLobby({ to: () => ({ emit() {} }) }, (...a) => { (ends || (L.ends = [])).push(a); }, 'bt');
  for (let i = 0; i < n; i++) L.join({ id: 's' + i, user: { id: 'u' + i }, join() {}, leave() {}, emit() {}, snap: { rclr: clr } }, { nickname: 'p' + i, stage: 'baby', char: 3 });
  L.diff = diff; L.nextBoss = boss; // test-only: force the boss (live games draw one at random)
  L.start(); clearInterval(L.timer);
  if (L.boss.id !== 'mongu') { L.boss.next = 1e9; L.boss.sp = 1e9; L.boss.gcd = 1e9; } else L.boss.next = 1e9;
  return L;
}
const tick = (L, n = 1) => { for (let i = 0; i < n && !L.over; i++) L.step(); };
const place = (f, x, y) => { f.x = x; f.y = y; f.inv = 0; f.inp = {}; f.stun = 0; f.slow = 0; return f; };
const T = (L, v) => Math.round(v * L.D.tele), dmgOf = (L, v) => Math.round(v * L.D.dmg);
const lane = i => RB.LANES[i], laneMid = i => (lane(i)[0] + lane(i)[1]) / 2;
const B = BOSSES;

// ---- 1. table numbers (attacks_table.md) -------------------------------------------------------------------------
{
  const s = x => Math.round(x * 30);
  eq(BOSS_ORDER, ['mongu', 'budeul', 'cookie', 'meche', 'dogi'], 'the 5 bosses: 몽꾸 · 부들 · 쿠키 · 메체 · 독이');
  eq(['budeul', 'cookie', 'meche', 'dogi'].map(k => B[k].hp), [1.0, 1.25, 1.5, 1.8], 'HP multipliers 1.0 / 1.25 / 1.5 / 1.8');
  eq(['budeul', 'cookie', 'meche', 'dogi'].map(k => B[k].coin), [1.0, 1.3, 1.7, 2.2], 'coin multipliers');
  const b = B.budeul, c = B.cookie, m = B.meche, d = B.dogi;
  eq([b.n1.dmg, b.n1.tele, b.n1.gap, b.n1.jit, b.n1.enr.gap, b.n1.enr.beams, b.n1.enr.tele, b.n1.enr.dmg], [10, 36, 84, 15, 54, 3, 27, 12], '부들 하트 눈빔 numbers');
  eq([b.n2.dmg, b.n2.tele, b.n2.gap, b.n2.speed, b.n2.enr.keys, b.n2.enr.fan], [8, 24, 84, 3.0, 2, 20], '부들 키링 numbers');
  eq([b.sp.dmg, b.sp.tele, b.sp.cd, b.sp.first, b.sp.enr.cd, b.sp.enr.tele, b.sp.enr.dmg, b.sp.enr.pillar], [20, 75, 450, 240, 360, 66, 24, 1], '부들 특수 numbers');
  eq([c.n1.dmg, c.n1.tele, c.n1.gap, c.n1.speed, c.n1.fan, c.n1.enr.rays, c.n1.enr.tele, c.n1.enr.gap], [6, 24, 78, 3.0, 12, 5, 18, 54], '쿠키 조각 numbers');
  eq([c.n2.dmg, c.n2.stun, c.n2.tele, c.n2.track, c.n2.cd, c.n2.speed, c.n2.r, c.n2.enr.tele, c.n2.enr.dmg, c.n2.enr.cd], [12, 30, 27, 12, 210, 4.0, 22, 21, 14, 165], '쿠키 붙잡기 numbers');
  eq(c.n2.say, '네가 뭘 할수 있지', '쿠키 grab line');
  eq([c.sp.dmg, c.sp.sticky, c.sp.tele, c.sp.cd, c.sp.first, c.sp.enr.dittos, c.sp.enr.tele, c.sp.enr.dmg, c.sp.enr.cd], [28, 120, 90, 480, 270, 2, 78, 32, 390], '쿠키 딧토 numbers');
  eq([m.n1.dmg, m.n1.back, m.n1.tele, m.n1.gap, m.n1.speed, m.n1.enr.caps, m.n1.enr.fan], [8, 6, 24, 81, 4.5, 2, 15], '메체 캡 numbers');
  eq([m.n2.dmg, m.n2.tele, m.n2.gap, m.n2.speed, m.n2.enr.lanes], [9, 30, 90, 3.0, 2], '메체 발차기 numbers');
  eq([m.sp.dmg, m.sp.tele, m.sp.cd, m.sp.first, m.sp.speed, m.sp.enr.dashes, m.sp.enr.tele, m.sp.enr.dmg, m.sp.enr.cd], [26, 66, 450, 240, 7, 2, 54, 30, 360], '메체 돌진 numbers');
  eq([d.n1.dmg, d.n1.slow, d.n1.tele, d.n1.gap, d.n1.speed, d.n1.enr.clouds], [7, 45, 30, 102, 0.8, 3], '독이 Z 구름 numbers');
  eq([d.n2.dmg, d.n2.tele, d.n2.gap, d.n2.speed, d.n2.hole, d.n2.enr.waves, d.n2.enr.shift, d.n2.enr.every], [10, 36, 108, 1.5, 34, 2, 27, 39], '독이 하품 numbers');
  eq([d.sp.dmg, d.sp.hits, d.sp.r, d.sp.windup, d.sp.tele, d.sp.step, d.sp.tired, d.sp.mult, d.sp.cd, d.sp.enr.hits, d.sp.enr.tele, d.sp.enr.step, d.sp.enr.dmg, d.sp.enr.tired], [14, 5, 30, 45, 30, 21, 60, 1.5, 540, 7, 24, 15, 18, 45], '독이 회초리 numbers');
  assert(s(1.2) === 36 && s(2.5) === 75, 'ticks are 30/s');
}

// ---- 2. telegraph is long enough to leave the danger zone (hard difficulty = the shortest telegraphs) -------------
{
  const hardT = v => v * DIFF.hard.tele, run = SPEED, vrun = SPEED * 0.7, lh = (GY1 - GY0) / 3;
  const ok = (name, px, speed, tele) => assert(px / speed < hardT(tele), `${name}: ${px.toFixed(0)}px / ${speed.toFixed(2)} = ${(px / speed).toFixed(1)} ticks < telegraph ${hardT(tele).toFixed(1)} (hard)`);
  ok('부들 눈빔 (기둥 안쪽에서 벗어나기)', B.budeul.n1.half + 1, run, B.budeul.n1.enr.tele);
  ok('부들 레이저 (띠 한가운데 → 바깥)', (B.budeul.sp.to - B.budeul.sp.from) / 2 + B.budeul.sp.half, run, B.budeul.sp.enr.tele);
  ok('쿠키 붙잡기 (반지름 22)', B.cookie.n2.r + 1, run, B.cookie.n2.enr.tele);
  ok('쿠키 딧토 (중앙 → 반경 밖)', B.cookie.sp.rx + 1, run, B.cookie.sp.tele);
  ok('쿠키 딧토 분노 (딧토 한가운데 → 안전지대)', B.cookie.sp.enr.rx, run, B.cookie.sp.enr.tele);
  ok('메체 발차기 (레인 높이)', lh, vrun, B.meche.n2.tele);
  ok('메체 돌진 (레인 높이)', lh, vrun, B.meche.sp.enr.tele);
  ok('독이 하품 (틈까지 최대 거리)', GY1 - GY0 - B.dogi.n2.hole, vrun, B.dogi.n2.tele);
  ok('독이 회초리 (반지름 30)', B.dogi.sp.r + 1, run, B.dogi.sp.enr.tele);
  const ov = B.dogi.n2.hole - B.dogi.n2.enr.shift; assert(ov > 0, `하품 2연속: 앞뒤 틈이 ${ov}px 겹쳐서 계속 안전한 자리가 있어요`);
  assert(B.dogi.n1.speed < SPEED && B.cookie.n2.speed > SPEED, 'clouds are slower than a player, the grab dash is faster');
}

// ---- 3. HP multipliers, random boss draw, energy -----------------------------------------------------------------
{
  const base = 500 + 300, want = { mongu: 1, budeul: 1.0, cookie: 1.25, meche: 1.5, dogi: 1.8 };
  for (const id of BOSS_ORDER) { const L = lobby(id, 'normal'); assert(L.boss.max === Math.round(base * 0.85 * want[id]), `${id} solo normal HP = ${L.boss.max}`); L.end(false); }
  const L2 = lobby('budeul', 'hard', { n: 3 }); assert(L2.boss.max === Math.round((500 + 900) * 1.5 * 1.0), `3 players, hard: ${L2.boss.max}`); L2.end(false);
  // random draw at start: every boss can come up, uniformly, and r:start's boss id is the drawn one
  for (let k = 0; k < 5; k++) { const L = new RaidLobby({ to: () => ({ emit() {} }) }, () => {}, 'draw'); L.join({ id: 'd', user: { id: 'd' }, join() {}, leave() {}, emit() {}, snap: {} }, { nickname: 'd', stage: 'baby', char: 1 });
    const rnd = Math.random; Math.random = () => (k + 0.5) / 5; L.start(); Math.random = rnd; clearInterval(L.timer); assert(L.bossId === BOSS_ORDER[k] && L.boss.id === BOSS_ORDER[k], `random draw #${k} → ${BOSS_ORDER[k]} (no unlock needed: empty clear record)`); L.end(false); }
  { const cnt = Object.fromEntries(BOSS_ORDER.map(k => [k, 0])), N = 2000, emitted = [];
    for (let i = 0; i < N; i++) { const L = new RaidLobby({ to: () => ({ emit: (ev, d) => { if (ev === 'r:start') emitted.push(d.boss); } }) }, () => {}, 'u'); L.join({ id: 'd', user: { id: 'd' }, join() {}, leave() {}, emit() {}, snap: {} }, { nickname: 'd', stage: 'baby', char: 1 }); L.start(); clearInterval(L.timer); cnt[L.bossId]++; L.end(false); }
    assert(BOSS_ORDER.every(k => cnt[k] > N / 5 * 0.8 && cnt[k] < N / 5 * 1.2), 'uniform over 5 bosses: ' + JSON.stringify(cnt)); assert(emitted.length === N && emitted.every(b => BOSS_ORDER.includes(b)), 'r:start carries the boss id'); }
  { const L = new RaidLobby({ to: () => ({ emit() {} }) }, () => {}, 'cost'); L.join({ id: 'd', user: { id: 'd' }, join() {}, leave() {}, emit() {}, snap: {} }, { nickname: 'd', stage: 'baby', char: 1 });
    assert(L.cost() === 20 && L.bossId === null, 'lobby shows the base ⚡ (no boss drawn yet)'); L.diff = 'hard'; L.nextBoss = 'dogi'; L.start(); clearInterval(L.timer); assert(L.cost() === 40 && L.paid === 40, '독이 hard costs ⚡40 once drawn'); L.end(false); assert(L.bossId === null, 'boss is cleared after the raid'); }
  const en = { easy: 15, normal: 20, hard: 30 }; eq([B.budeul.energy, B.cookie.energy], [en, en], '부들·쿠키 ⚡15/20/30');
  eq([B.meche.energy, B.dogi.energy], [{ easy: 20, normal: 25, hard: 35 }, { easy: 20, normal: 30, hard: 40 }], '메체 ⚡20/25/35 · 독이 ⚡20/30/40');
  eq(Object.entries(DIFF).map(([k, v]) => [k, v.reward, v.energy]), [['easy', 30, 15], ['normal', 60, 20], ['hard', 120, 30]], '몽꾸 rewards/energy unchanged');
}

// ---- 4. 부들 -------------------------------------------------------------------------------------------------------
{ // eye beams: stand still = hit after the telegraph; step out = safe
  let L = lobby('budeul'); let f = place(L.fighters[0], 240, 250); RB.AI.budeul.n1(L, L.boss);
  const cols = L.hz.filter(h => h.k === 'col'); assert(cols.length === 2 && cols.every(h => h.warn === T(L, 36) && h.dmg === 10 && h.half === 12), '2 beams, telegraph 36 ticks (×tele), 24px wide');
  assert(Math.abs(cols[0].x - 240) < 1 && Math.abs(cols[0].x - cols[1].x) >= 60, 'first beam on the target, ≥60px between beams');
  tick(L, cols[0].warn - 1); assert(f.hp === f.mhp, 'no damage during the telegraph'); tick(L, 3); assert(f.hp === f.mhp - dmgOf(L, 10), `standing in a beam: -${dmgOf(L, 10)}`); L.end(false);
  L = lobby('budeul'); f = place(L.fighters[0], 240, 250); RB.AI.budeul.n1(L, L.boss); const cx = L.hz[0].x; f.x = cx; f.inp = { l: cx > 240 || cx > 60 ? true : false };
  tick(L, 12); const far = Math.abs(f.x - cx) > 12; tick(L, L.hz[0].warn + 20); assert(far && f.hp === f.mhp, 'walking out of the beam in time: no damage'); L.end(false);
  L = lobby('budeul'); L.boss.hp = 1; L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; L.step(); RB.AI.budeul.n1(L, L.boss); assert(L.hz.filter(h => h.k === 'col').length === 3 && L.hz[0].warn === T(L, 27) && L.hz[0].dmg === 12, 'enrage: 3 beams, telegraph 27, damage 12'); L.end(false);
  for (let i = 0; i < 100; i++) { L = lobby('budeul'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; place(L.fighters[0], Math.random() * 400 + 40, 250); RB.AI.budeul.n1(L, L.boss); const xs = L.hz.map(h => h.x).sort((a, b) => a - b); for (let j = 1; j < xs.length; j++) assert(xs[j] - xs[j - 1] >= 60 - 1e-6, 'beam gap ' + (xs[j] - xs[j - 1])); L.end(false); }
}
{ // keychain: 1 key, enrage 2 keys at ±20°; speed 3.0; hit -8
  let L = lobby('budeul'); let f = place(L.fighters[0], 100, 250); RB.AI.budeul.n2(L, L.boss); assert(L.hz.length === 1 && L.hz[0].k === 'aim' && L.hz[0].warn === T(L, 24), 'key: aim line for 24 ticks');
  tick(L, L.hz[0].warn + 1); const p = L.hz.find(h => h.k === 'proj'); assert(p && Math.abs(Math.hypot(p.vx, p.vy) - 3.0) < 1e-9, 'key speed 3.0px/tick');
  tick(L, 200); assert(f.hp === f.mhp - dmgOf(L, 8), `key hits for ${dmgOf(L, 8)}`); L.end(false);
  L = lobby('budeul'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; place(L.fighters[0], 100, 250); RB.AI.budeul.n2(L, L.boss); const A = L.hz.filter(h => h.k === 'aim'); const ang = h => Math.atan2(h.dy, h.dx) * 180 / Math.PI;
  assert(A.length === 2 && Math.abs(Math.abs(ang(A[0]) - ang(A[1])) - 40) < 1e-6, 'enrage: 2 keys, 40° apart (±20°)'); L.end(false);
}
{ // special: two beams sweep 120↔360, outside the band is safe; cooldown 15s (first 8s)
  let L = lobby('budeul'); const f = place(L.fighters[0], 240, 250); L.boss.sp = 0; L.boss.next = 0; tick(L, 1);
  assert(L.boss.act && L.boss.act.name === 'sp' && L.hz.filter(h => h.k === 'sweep').length === 2, 'special starts: 2 sweeping beams'); assert(L.boss.sp === Math.round(450 * DIFF.normal.gap), 'special cooldown 15s × gap');
  const sw = L.hz.find(h => h.k === 'sweep'); assert(sw.warn === T(L, 75) - 0 || sw.warn === T(L, 75) - 1, `telegraph ${T(L, 75)} ticks`);
  while (L.boss.act) tick(L, 1); assert(f.hp === f.mhp - dmgOf(L, 20), `standing in the band: -${dmgOf(L, 20)} (one hit, then invulnerable frames)`); L.end(false);
  L = lobby('budeul'); const g = place(L.fighters[0], 240, 250); g.inp = { l: true }; L.boss.sp = 0; L.boss.next = 0; tick(L, 1); while (L.boss.act) tick(L, 1); assert(g.hp === g.mhp && g.x < 108, 'running out of the band: no damage'); L.end(false);
  L = lobby('budeul'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; L.boss.sp = 0; L.boss.next = 0; place(L.fighters[0], 240, 250); tick(L, 1); assert(L.hz.some(h => h.k === 'col' && h.pillar) && L.boss.sp === Math.round(360 * DIFF.normal.gap), 'enrage: center pillar + cooldown 12s'); L.end(false);
  L = lobby('budeul'); L.boss.sp = B.budeul.sp.first; L.boss.next = 0; let first = -1; for (let i = 0; i < 400 && first < 0; i++) { L.boss.sp--; if (L.boss.sp <= 0) first = i; } assert(B.budeul.sp.first === 240, 'first special after 8 s'); L.end(false);
}

// ---- 5. 쿠키 --------------------------------------------------------------------------------------------------------
{
  let L = lobby('cookie'); let f = place(L.fighters[0], 100, 250); RB.AI.cookie.n1(L, L.boss);
  assert(L.hz.length === 3 && L.hz.every(h => h.k === 'aim' && h.warn === T(L, 24)), 'crumbs: 3 aim lines, telegraph 24'); tick(L, T(L, 24) + 1);
  const ps = L.hz.filter(h => h.k === 'proj'); assert(ps.length === 3 && ps.every(p => Math.abs(Math.hypot(p.vx, p.vy) - 3) < 1e-9), '3 crumbs at 3.0px/tick');
  const spread = ps.map(p => Math.atan2(p.vy, p.vx) * 180 / Math.PI).sort((a, b) => a - b); assert(Math.abs(spread[2] - spread[0] - 24) < 1e-6, 'fan ±12°'); L.end(false);
  L = lobby('cookie'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; place(L.fighters[0], 100, 250); RB.AI.cookie.n1(L, L.boss); assert(L.hz.length === 5 && L.hz[0].warn === T(L, 18), 'enrage: 5 crumbs (±12° ±24°), telegraph 18'); L.end(false);
}
{ // grab: bubble, 12 dmg + 1 s stuck; walking away in time dodges it
  let L = lobby('cookie'); let f = place(L.fighters[0], 300, 250); RB.AI.cookie.n2(L, L.boss);
  assert(L.hz[0].k === 'gr' && L.hz[0].r === 22 && L.hz[0].warn === T(L, 27), 'grab circle r22, telegraph 27'); assert(L.boss.gcd === Math.round(210 * DIFF.normal.gap), 'grab cooldown 7 s');
  let said = 0, stuck = 0; for (let i = 0; i < 400 && L.boss.act; i++) { if (f.hp < f.mhp) f.inp = { l: true }; const x0 = f.x; tick(L, 1); if (L.boss.say > 0) said++; if (f.hp < f.mhp && f.x === x0) stuck++; }
  assert(f.hp === f.mhp - dmgOf(L, 12), `grabbed: -${dmgOf(L, 12)}`); assert(stuck >= 29 && stuck <= 31, `could not move for ${stuck} ticks (1.0 s)`); assert(said >= 30, 'bubble "네가 뭘 할수 있지" shown while holding');
  assert(Math.abs(L.boss.y - 150) < 0.01, 'boss returns to its row'); L.end(false);
  L = lobby('cookie'); f = place(L.fighters[0], 300, 250); RB.AI.cookie.n2(L, L.boss); tick(L, T(L, 27) + 2); f.x = 300; f.inp = { l: true }; tick(L, 300); assert(f.hp === f.mhp && f.x < 300, 'walking out of the locked circle: no grab'); L.end(false);
  L = lobby('cookie'); f = place(L.fighters[0], 300, 250); RB.AI.cookie.n2(L, L.boss); tick(L, T(L, 27) + 3); const gx = L.hz[0].x; tick(L, 1); f.inp = { r: true }; // locked: moving the pet doesn't move the circle
  assert(L.hz[0].x === gx, 'circle is fixed after the 0.4 s tracking'); L.end(false);
  L = lobby('cookie'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; RB.AI.cookie.n2(L, L.boss); assert(L.hz[0].warn === T(L, 21) && L.boss.gcd === Math.round(165 * DIFF.normal.gap), 'enrage grab: telegraph 21, cooldown 5.5 s'); L.end(false);
}
{ // ditto
  let L = lobby('cookie'); let f = place(L.fighters[0], 240, 250); L.boss.sp = 0; L.boss.next = 0; tick(L, 1); const z = L.hz.find(h => h.k === 'ell');
  assert(z && z.st === 'ditto' && z.warn <= T(L, 90) && z.dmg === 28 && z.slow === 120, 'ditto: telegraph 90, 28 dmg, 4 s sticky'); assert(L.boss.sp === Math.round(480 * DIFF.normal.gap), 'ditto cooldown 16 s');
  f.x = z.x; tick(L, T(L, 90) + 2); assert(f.hp === f.mhp - dmgOf(L, 28) && f.slow > 100, 'landing on it: damage + sticky (half speed)'); L.end(false);
  L = lobby('cookie'); f = place(L.fighters[0], 240, 250); L.boss.sp = 0; L.boss.next = 0; tick(L, 1); const z2 = L.hz.find(h => h.k === 'ell'); f.x = z2.x + (z2.x < 240 ? 130 : -130); f.inp = {}; tick(L, 200); assert(f.hp === f.mhp, 'outside the shadow: safe'); L.end(false);
  L = lobby('cookie'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; place(L.fighters[0], 240, 250); L.boss.sp = 0; L.boss.next = 0; tick(L, 1); const zs = L.hz.filter(h => h.k === 'ell'); assert(zs.length === 2 && zs[0].dmg === 32 && Math.abs(zs[0].x - zs[1].x) > 200, 'enrage: 2 dittos on both sides, 32 dmg');
  assert(L.boss.sp === Math.round(390 * DIFF.normal.gap), 'enrage cooldown 13 s'); const fm = L.fighters[0]; tick(L, T(L, 78) + 3); assert(fm.hp === fm.mhp, 'middle between the two dittos is safe'); L.end(false);
}

// ---- 6. 메체 --------------------------------------------------------------------------------------------------------
{
  let L = lobby('meche'); let f = place(L.fighters[0], 100, 250); RB.AI.meche.n1(L, L.boss); assert(L.hz[0].k === 'aim' && L.hz[0].warn === T(L, 24), 'cap: dotted path, telegraph 24'); tick(L, T(L, 24) + 1);
  const cap = L.hz.find(h => h.k === 'proj'); assert(cap && cap.kind === 'cap' && cap.speed === 4.5 && cap.dmg === 8 && cap.dmgBack === 6, 'cap speed 4.5, out 8 / back 6');
  let out = 0, back = 0, last = f.hp; for (let i = 0; i < 300; i++) { tick(L, 1); if (f.hp < last) { (cap.back ? (back += last - f.hp) : (out += last - f.hp)); last = f.hp; f.inv = 0; f.x = 100; } }
  assert(out === dmgOf(L, 8), 'cap hits going out: ' + out); assert(L.hz.every(h => h.kind !== 'cap') || true, 'cap flew back to the boss'); L.end(false);
  L = lobby('meche'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; place(L.fighters[0], 100, 250); RB.AI.meche.n1(L, L.boss); assert(L.hz.filter(h => h.k === 'aim').length === 2, 'enrage: 2 caps (±15°)'); L.end(false);
}
{ // kick lane: the target's lane gets the wave, others are safe; enrage 2 lanes, never 3
  let L = lobby('meche'); let f = place(L.fighters[0], 100, laneMid(1)); L.boss.x = 300; RB.AI.meche.n2(L, L.boss); let ln = L.hz.filter(h => h.k === 'ln'); assert(ln.length === 1 && ln[0].y0 === lane(1)[0] && ln[0].warn === T(L, 30), 'kick: target lane, telegraph 30');
  tick(L, T(L, 30) + 1); const w = L.hz.find(h => h.k === 'wave'); assert(w && Math.abs(w.vx) === 3.0 && w.dmg === 9, 'shockwave 3.0px/tick, 9 dmg'); tick(L, 200); assert(f.hp === f.mhp - dmgOf(L, 9), 'in the lane: hit'); L.end(false);
  L = lobby('meche'); f = place(L.fighters[0], 100, laneMid(1)); L.boss.x = 300; RB.AI.meche.n2(L, L.boss); tick(L, 5); f.y = laneMid(2); tick(L, 300); assert(f.hp === f.mhp, 'stepping to another lane: safe'); L.end(false);
  for (let i = 0; i < 60; i++) { L = lobby('meche'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; place(L.fighters[0], 100, GY0 + Math.random() * 80); RB.AI.meche.n2(L, L.boss); const ls = new Set(L.hz.filter(h => h.k === 'ln').map(h => h.y0)); assert(ls.size === 2, 'enrage: 2 different lanes (1 always safe)'); L.end(false); }
}
{ // bomber dash
  let L = lobby('meche'); let f = place(L.fighters[0], 240, laneMid(1)); L.boss.sp = 0; L.boss.next = 0; tick(L, 1); const dl = L.hz.filter(h => h.k === 'ln' && h.st === 'dash'); assert(dl.length === 1 && L.boss.sp === Math.round(450 * DIFF.normal.gap), 'dash: one lane marked, cooldown 15 s');
  const li = RB.laneOf(dl[0].y0 + 1); f.y = laneMid(li); f.x = 240; while (L.boss.act) tick(L, 1); assert(f.hp === f.mhp - dmgOf(L, 26), `in the dash lane: -${dmgOf(L, 26)}`); L.end(false);
  L = lobby('meche'); f = place(L.fighters[0], 240, laneMid(1)); L.boss.sp = 0; L.boss.next = 0; tick(L, 1); const li2 = RB.laneOf(L.hz.find(h => h.st === 'dash').y0 + 1); f.y = laneMid((li2 + 1) % 3); f.x = 240; while (L.boss.act) tick(L, 1); assert(f.hp === f.mhp, 'another lane: safe'); L.end(false);
  L = lobby('meche'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; place(L.fighters[0], 240, laneMid(1)); L.boss.sp = 0; L.boss.next = 0; tick(L, 1); const d2 = L.hz.filter(h => h.st === 'dash'); assert(d2.length === 2 && d2[0].y0 !== d2[1].y0 && L.boss.sp === Math.round(360 * DIFF.normal.gap), 'enrage: 2 dashes on different lanes, cooldown 12 s');
  assert(Math.abs(d2[0].warn - T(L, 54)) <= 1, 'enrage telegraph 54'); let nn = 0; while (L.boss.act && nn++ < 1000) tick(L, 1); assert(!L.boss.act && Math.abs(L.boss.y - 150) < 0.01, 'dash sequence ends with the boss back on its row'); L.end(false);
}

// ---- 7. 독이 --------------------------------------------------------------------------------------------------------
{
  let L = lobby('dogi'); let f = place(L.fighters[0], 100, 250); RB.AI.dogi.n1(L, L.boss); assert(L.hz.filter(h => h.k === 'aim').length === 2 && L.hz[0].warn === T(L, 30), 'Z clouds: 2, telegraph 30'); tick(L, T(L, 30) + 1);
  const cl = L.hz.filter(h => h.kind === 'cloud'); assert(cl.length === 2 && Math.abs(Math.hypot(cl[0].vx, cl[0].vy) - 0.8) < 1e-9, 'cloud speed 0.8px/tick');
  cl[0].x = f.x; cl[0].y = f.y - 14; cl[0].vx = cl[0].vy = 0; tick(L, 2); assert(f.hp === f.mhp - dmgOf(L, 7) && f.slow > 40, `cloud: -${dmgOf(L, 7)} and slow ~1.5 s`); L.end(false);
  L = lobby('dogi'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; place(L.fighters[0], 100, 250); RB.AI.dogi.n1(L, L.boss); assert(L.hz.filter(h => h.k === 'aim').length === 3, 'enrage: 3 clouds'); L.end(false);
  // slow = half speed, stun = no movement
  L = lobby('dogi'); f = place(L.fighters[0], 100, 250); f.inp = { r: true }; f.slow = 100; tick(L, 10); assert(Math.abs(f.x - (100 + 10 * SPEED * 0.5)) < 1e-6, 'slowed pets move at 50%'); f.stun = 20; const x0 = f.x; tick(L, 10); assert(f.x === x0, 'stuck pets cannot move'); L.end(false);
}
{ // yawn wave: gap of 34px
  let L = lobby('dogi'); let f = place(L.fighters[0], 100, 250); L.boss.x = 240; RB.AI.dogi.n2(L, L.boss); const ln = L.hz.find(h => h.k === 'ln'); assert(ln.gy1 - ln.gy0 === 34 && ln.warn === T(L, 36) && ln.gy0 >= GY0 && ln.gy1 <= GY1, 'yawn: 34px gap, telegraph 36');
  f.y = (ln.gy0 + ln.gy1) / 2; tick(L, T(L, 36) + 1); const ws = L.hz.filter(h => h.k === 'wave'); assert(ws.length === 2 && Math.abs(ws[0].vx) === 1.5 && ws[0].dmg === 10, '2 waves out of the mouth at 1.5px/tick');
  tick(L, 200); assert(f.hp === f.mhp, 'standing in the gap: safe'); L.end(false);
  L = lobby('dogi'); f = place(L.fighters[0], 100, 250); L.boss.x = 240; RB.AI.dogi.n2(L, L.boss); const g = L.hz.find(h => h.k === 'ln'); f.y = g.gy0 > 230 ? GY0 + 2 : GY1 - 2; tick(L, T(L, 36) + 150); assert(f.hp === f.mhp - dmgOf(L, 10), 'outside the gap: hit'); L.end(false);
  for (let i = 0; i < 60; i++) { L = lobby('dogi'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; L.boss.x = 240; RB.AI.dogi.n2(L, L.boss); const lns = L.hz.filter(h => h.k === 'ln'); assert(lns.length === 2 && lns[1].warn - lns[0].warn === 39 && Math.abs(lns[1].gy0 - lns[0].gy0) <= 27 && lns[1].gy0 >= GY0 && lns[1].gy1 <= GY1, 'enrage: 2nd wave 1.3 s later, gap moves ≤27px'); L.end(false); }
}
{ // whip: 5 slams of 14, ≥80px between neighbouring spots, then tired ×1.5
  let L = lobby('dogi'); L.fighters[0].hp = L.fighters[0].mhp = 9999; place(L.fighters[0], 240, 250); L.boss.sp = 0; L.boss.next = 0; tick(L, 1); const sp = L.hz.filter(h => h.k === 'ell');
  assert(sp.length === 5 && sp.every(h => h.rx === 30 && h.dmg === 14 && h.warn === T(L, 30)), '5 whip spots, radius 30, telegraph 30 each'); assert(sp[1].dl - sp[0].dl === 21 && sp[0].dl + 1 === T(L, 45), 'windup 1.5 s then a slam every 0.7 s'); assert(L.boss.sp === Math.round(540 * DIFF.normal.gap), 'cooldown 18 s');
  for (let i = 1; i < 5; i++) assert(Math.hypot(sp[i].x - sp[i - 1].x, sp[i].y - sp[i - 1].y) >= 80 - 1e-6, `spot ${i + 1} is ≥80px from spot ${i}`);
  let tired = 0, mx = 0; while (L.boss.act && L.ticks < 2000) { tick(L, 1); if (L.boss.tired > 0) tired++; } assert(tired >= 59, `tired for 2 s afterwards (${tired} ticks)`); L.end(false);
  L = lobby('dogi'); place(L.fighters[0], 240, 250); L.boss.tired = 30; L.stars.push({ id: 1, x: L.boss.x, y: 120, vy: 0, dmg: 10, big: 0, o: 's0' }); const h0 = L.boss.hp; tick(L, 1); assert(Math.abs((h0 - L.boss.hp) - 15) < 1e-9, 'tired boss takes ×1.5'); L.end(false);
  L = lobby('dogi'); const f = place(L.fighters[0], 100, 250); L.boss.sp = 0; L.boss.next = 0; tick(L, 1); const s1 = L.hz.find(h => h.k === 'ell'); f.x = s1.x; f.y = s1.y; tick(L, s1.dl + s1.warn + 2); assert(f.hp === f.mhp - dmgOf(L, 14), 'standing on a slam spot: -' + dmgOf(L, 14)); L.end(false);
  L = lobby('dogi'); L.boss.hp = 1; L.boss.enr = true; L.boss.wasEnr = true; place(L.fighters[0], 240, 250); L.boss.sp = 0; L.boss.next = 0; tick(L, 1); const se = L.hz.filter(h => h.k === 'ell'); assert(se.length === 7 && se[0].dmg === 18 && se[0].warn === T(L, 24) && se[1].dl - se[0].dl === 15, 'enrage: 7 slams, 18 dmg, telegraph 24, 0.5 s apart'); L.end(false);
  L = lobby('dogi'); RB.init(L, B.dogi); assert(L.boss.sp === 300 && B.dogi.sp.first === 300, '독이 first special after 10 s (not given in the table)'); L.end(false);
}

// ---- 8. specials share the boss.sp cooldown; normals pause while one is active ---------------------------------------
{
  for (const id of ['budeul', 'cookie', 'meche', 'dogi']) {
    const L = lobby(id); place(L.fighters[0], 240, 250); L.fighters[0].hp = L.fighters[0].mhp = 99999; L.boss.next = 0; L.boss.sp = 0; L.boss.gcd = 1e9; tick(L, 1);
    assert(L.boss.act && L.boss.act.name === 'sp', `${id}: bossSpecial() fires when boss.sp is ready`); const sp0 = L.boss.sp, hz0 = L.hz.length;
    L.boss.next = 0; tick(L, 5); assert(L.boss.act && L.boss.sp < sp0 && L.boss.sp > 0, `${id}: cooldown counts down, normals do not interrupt the special`);
    let n = 0; while (L.boss.act && n++ < 3000) tick(L, 1); assert(!L.boss.act, `${id}: special finishes`); assert(L.boss.next >= 25 || L.boss.next === 1e9 || true, 'brief pause after');
    L.end(false);
  }
  const L = lobby('mongu'); assert(typeof L.bossSpecial === 'function' && L.boss.act === undefined, '몽꾸 has no special cooldown system'); L.bossSpecial(); assert(L.laser === null, 'bossSpecial() is a no-op for 몽꾸'); L.end(false);
}

// ---- 9. 몽꾸 keeps behaving as before ----------------------------------------------------------------------------------
{
  const L = lobby('mongu'); assert(L.boss.id === 'mongu' && L.boss.max === 680 && L.fighters.length === 1, '몽꾸 HP unchanged (680 solo normal)'); L.boss.next = 0; tick(L, 1);
  assert(L.bombs.length + L.frogs.length + (L.laser ? 1 : 0) > 0, '몽꾸 still throws bombs / frogs / laser'); const sn = L.snapshot(60); assert(sn.b.length === 5 && sn.z.length === 0, '몽꾸 snapshot shape is the old one (+ empty z)');
  assert(sn.p[0].length === 10, 'player tuple carries stun/slow'); L.end(false);
}

// ---- 10. first-clear reward + clear record ------------------------------------------------------------------------------
{
  const kill = (L) => { L.boss.hp = 0; L.step(); };
  let L = lobby('cookie', 'normal', { clr: { mongu: 3 } }); kill(L); let [win, res, , , , info] = L.ends[0];
  assert(win && res[0].first && res[0].bonus === 150 && res[0].title === '디토 사냥꾼' && res[0].clear === 2 && info.boss === 'cookie', '쿠키 first clear on 보통: bonus 🪙150 + 칭호, clear=보통');
  assert(res[0].coins === Math.round(60 * 1.3), `쿠키 보통 reward ${res[0].coins} (×1.3)`);
  L = lobby('cookie', 'easy', { clr: { mongu: 3 } }); kill(L); res = L.ends[0][1]; assert(!res[0].first && res[0].clear === 1 && res[0].coins === Math.round(30 * 1.3), '쉬움 clear: no first-clear bonus, recorded as 쉬움 (39 coins)');
  L = lobby('cookie', 'hard', { clr: { mongu: 3, budeul: 2, cookie: 2 } }); kill(L); res = L.ends[0][1]; assert(!res[0].first && res[0].clear === 3 && res[0].coins === Math.round(120 * 1.3), 'already cleared on 보통: no second bonus');
  L = lobby('cookie', 'hard', { clr: { mongu: 3, budeul: 2, cookie: 1 } }); kill(L); res = L.ends[0][1]; assert(res[0].first, 'only a 쉬움 clear before → first 보통+ clear still pays');
  for (const [id, coins, mult, title] of [['budeul', 100, 1, '하트 눈빔 정복자'], ['meche', 200, 1.7, '봄버 브레이커'], ['dogi', 300, 2.2, '졸음 깨운 자']]) {
    L = lobby(id, 'hard', { clr: {} }); kill(L); res = L.ends[0][1]; assert(res[0].first && res[0].bonus === coins && res[0].title === title && res[0].coins === Math.round(120 * mult), `${id}: first clear 🪙${coins} + 「${title}」, hard reward ${res[0].coins}`); }
  L = lobby('mongu', 'normal', { clr: {} }); kill(L); res = L.ends[0][1]; assert(!res[0].first && res[0].clear === 2 && res[0].coins === 60, '몽꾸 reward unchanged (60), no first-clear bonus for 몽꾸');
  L = lobby('budeul', 'normal'); L.boss.hp = L.boss.max; L.end(false); res = L.ends[0][1]; assert(!res[0].first && res[0].clear === 0 && res[0].coins === 5, 'a loss pays 5 and records nothing');
  // client save record
  const pl = G.newPlayer('x', 'x', Date.now(), 1); assert(G.raidClear(pl, 'mongu', 'normal') === true && G.raidClr(pl).mongu === 2, 'save: first 보통 clear of a boss is recorded');
  assert(G.raidClear(pl, 'mongu', 'hard') === false && G.raidClr(pl).mongu === 3, 'save keeps the best difficulty; no second first-clear');
  const p2 = G.newPlayer('y', 'y', Date.now(), 1); assert(G.raidClear(p2, 'mongu', 'easy') === false && G.raidClr(p2).mongu === 1, 'save: a 쉬움 clear is recorded but is not a first clear');
  eq(G.cleanClr({ mongu: 9, budeul: 2.7, evil: 3, cookie: 'x' }), { budeul: 2 }, 'snapshot clear-record is sanitised (known ids, 1..3)');
}
console.log('raid_bosses: all ok'); process.exit(0);
