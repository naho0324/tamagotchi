// Boss-raid laser: telegraph is long enough to exit the band, and the hitbox matches LASER_HALF.
const { RaidLobby, DIFF, W, SPEED, LASER_HALF, LASER_PATH, LASER_SAFE, LASER_WARN, LASER_WARN_ENR, LASER_DUR, LASER_DUR_ENR } = require('../raid');

const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } console.log('ok -', m); };

function mockIo() { return { to: () => ({ emit() {} }) }; }

function startSolo(diff = 'normal') {
  const L = new RaidLobby(mockIo(), () => {}, 'laser-test');
  const sock = { id: 's1', user: { id: 'u1' }, join() {}, leave() {}, emit() {} };
  L.join(sock, { nickname: '테스터', stage: 'baby', char: 3 });
  L.diff = diff;
  L.nextBoss = 'mongu'; // bosses are random in live games; this test is about 몽꾸's laser
  L.start();
  clearInterval(L.timer);
  L.boss.next = 1e9; // no random attacks
  L.bombs = []; L.frogs = []; L.stars = []; L.laser = null;
  return L;
}

function timing(diff, enr) {
  const T = v => Math.round(v * DIFF[diff].tele);
  return { warn: T(enr ? LASER_WARN_ENR : LASER_WARN), dur: T(enr ? LASER_DUR_ENR : LASER_DUR) };
}

function tick(L, n = 1) { for (let i = 0; i < n; i++) L.step(); }

function runOut(L, f, towardRight) {
  const hp0 = f.hp;
  f.inp = towardRight ? { r: true } : { l: true };
  const Lzr = L.laser, total = Lzr.warn + Lzr.dur + 2;
  tick(L, total);
  return { hp0, hp: f.hp, x: f.x, hit: Lzr.hit.has(f.sid), laser: L.laser };
}

// band left edge of beam-center path
const ANCHOR = 16 + LASER_SAFE + LASER_HALF; // 108, leftmost legal band
// danger is [ANCHOR-HALF, ANCHOR+PATH+HALF] = [96, 320]; mid = 208

{
  const L = startSolo('normal');
  const f = L.fighters[0];
  L.armLaser(true, ANCHOR);
  const { warn, dur } = timing('normal', false);
  assert(L.laser.warn === warn && L.laser.dur === dur, `normal warn/dur ${warn}/${dur}`);
  f.x = ANCHOR + LASER_PATH / 2; // centre of the path
  f.y = 255; f.inp = {}; f.inv = 0;
  const r = runOut(L, f, true);
  assert(!r.hit && r.hp === r.hp0, `player who runs out of the laser path takes no damage (x=${r.x}, hp=${r.hp}/${r.hp0})`);
  const lo = ANCHOR - LASER_HALF, hi = ANCHOR + LASER_PATH + LASER_HALF;
  assert(r.x > hi, `dodging player ends past the band (x=${r.x} > ${hi})`);
  L.end(false);
}

{
  const L = startSolo('normal');
  const f = L.fighters[0];
  L.armLaser(true, ANCHOR);
  f.x = ANCHOR + LASER_PATH / 2; f.y = 255; f.inp = {}; f.inv = 0;
  const hp0 = f.hp;
  tick(L, L.laser.warn + L.laser.dur + 2);
  assert(L.laser === null, 'laser expires after its duration');
  assert(f.hp < hp0, `standing in the path takes damage (${hp0} -> ${f.hp})`);
  L.end(false);
}

{
  // hitbox matches the drawn column: |dx| < LASER_HALF hits, |dx| === LASER_HALF is safe
  const L = startSolo('normal');
  const f = L.fighters[0];
  L.armLaser(true, ANCHOR);
  tick(L, L.laser.warn); // finish telegraph
  const Lzr = L.laser;
  Lzr.k = 0; // next step will k++ to 1
  const sx1 = Lzr.x0 + (Lzr.x1 - Lzr.x0) * (1 / Lzr.dur);
  f.inv = 0; f.inp = {}; f.hp = f.mhp;
  f.x = sx1 + LASER_HALF; // exactly on the edge — not a hit (<, not <=)
  tick(L, 1);
  assert(!Lzr.hit.has(f.sid) && f.hp === f.mhp, `x at sx+HALF (${f.x} vs ${sx1}) is outside the hitbox`);
  // rewind one fire tick: put them just inside and check a hit
  L.laser = { x0: Lzr.x0, x1: Lzr.x1, warn: 0, dur: Lzr.dur, k: 0, hit: new Set() };
  f.inv = 0; f.hp = f.mhp; f.x = sx1 + LASER_HALF - 0.1;
  tick(L, 1);
  assert(L.laser.hit.has(f.sid) && f.hp < f.mhp, `x just inside sx+HALF takes damage`);
  L.end(false);
}

{
  // tightest timing: hard + enraged, run out from the centre
  const L = startSolo('hard');
  L.boss.enr = true;
  const f = L.fighters[0];
  const a = ANCHOR + 32; // still a legal band (anchor max 172)
  L.armLaser(true, a);
  const { warn, dur } = timing('hard', true);
  assert(L.laser.warn === warn && L.laser.dur === dur, `hard enrage warn/dur ${warn}/${dur}`);
  const depth = LASER_PATH / 2 + LASER_HALF;
  assert(warn * SPEED > depth, `hard enrage warning (${warn}*${SPEED}=${warn * SPEED}px) clears the band depth ${depth}`);
  f.x = a + LASER_PATH / 2; f.y = 255; f.inp = {}; f.inv = 0;
  const r = runOut(L, f, false);
  assert(!r.hit && r.hp === r.hp0, `hard-enrage player who runs out takes no damage (x=${r.x})`);
  L.end(false);
}

{
  // snapshot carries the hit radius so the client can draw the same column
  const L = startSolo('easy');
  L.armLaser(false, ANCHOR);
  const snap = L.snapshot(100);
  assert(Array.isArray(snap.l) && snap.l[5] === LASER_HALF, `snapshot includes LASER_HALF=${LASER_HALF}`);
  assert(snap.l[0] === ANCHOR + LASER_PATH && snap.l[1] === ANCHOR, 'rtl path recorded');
  L.end(false);
}

console.log('raid laser tests passed');
