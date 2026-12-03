// v2.0 H4 single base: colour migration, slot items, equip, gacha auto-wear, snapshots
const assert = require('assert'), G = require('../game.js');
const now = Date.now();
// old preset save (v1.6-style, no colour/wear): keeps stage, coins, items; colour from the preset
const old = { id: 'o', nickname: 'old', coins: 321, inventory: { snack: 3, medicine: 1 }, owned: ['acc_crown', 'hair_bob', 'outfit_hoodie'], hair: 'bob', outfit: 'hoodie', acc: 'crown', pet: G.newPet(now, 2), wins: 4 };
delete old.pet.color; old.pet.stage = 'adult'; old.pet.hatchedAt = now - 1;
G.migrate(old); assert.strictEqual(old.pet.color, 'pink'); assert.strictEqual(old.pet.stage, 'adult'); assert.strictEqual(old.coins, 321); assert.strictEqual(old.inventory.snack, 3);
assert.deepStrictEqual(old.owned, ['acc_crown', 'hair_bob', 'outfit_hoodie']); assert.strictEqual(old.acc, 'crown'); assert.strictEqual(old.hair, 'bob', 'owned hair kept (not drawn on H4)');
assert.deepStrictEqual(old.wear, { eyes: 'none', neck: 'none', back: 'none', face: 'none', hand: 'none' }); assert.strictEqual(old.pet.char, 2, 'trait kept');
// v1.7 custom colours map onto the 6 H4 colours; custom data itself is kept
for (const [c, h] of Object.entries({ mint: 'mint', peach: 'pink', sky: 'sky', lilac: 'lavender', lemon: 'butter', pink: 'pink', cocoa: 'butter', snow: 'white' })) {
  const p = G.newPlayer('c', 'n', now, 3, { eyes: 'x2', color: c }); delete p.pet.color; G.migrate(p); assert.strictEqual(p.pet.color, h, c); assert.strictEqual(p.pet.custom.color, c); }
for (let k = 1; k <= 7; k++) assert.ok(G.H4.colors.includes(G.h4Color({ char: k })), 'preset ' + k);
// new pets pick a colour; junk colour falls back
assert.strictEqual(G.newPlayer('n', 'n', now, 1, null, '', 'lavender').pet.color, 'lavender');
assert.ok(G.H4.colors.includes(G.newPlayer('n', 'n', now, 1, null, '', 'plaid').pet.color));
// slot items: gacha-only, equip needs ownership, wear survives migration only when owned
const p = G.newPlayer('w', 'w', now, 3); p.coins = 1000;
assert.strictEqual(G.act(p, 'buy', 'neck_scarf', now), '뽑기에서만 나와요'); assert.strictEqual(typeof G.act(p, 'equip', 'neck:scarf', now), 'string');
p.owned.push('neck_scarf', 'eyes_glasses', 'back_cape'); assert.ok(G.act(p, 'equip', 'neck:scarf', now).msg); G.act(p, 'equip', 'eyes:glasses', now); G.act(p, 'equip', 'back:cape', now);
assert.deepStrictEqual(p.wear, { eyes: 'glasses', neck: 'scarf', back: 'cape', face: 'none', hand: 'none' });
assert.strictEqual(typeof G.act(p, 'equip', 'neck:tiara', now), 'string'); G.act(p, 'equip', 'neck:none', now); assert.strictEqual(p.wear.neck, 'none');
const cheat = JSON.parse(JSON.stringify(p)); cheat.wear.hand = 'balloon'; G.migrate(cheat); assert.strictEqual(cheat.wear.hand, 'none'); assert.strictEqual(cheat.wear.eyes, 'glasses');
// gacha: new slot item goes to its slot (auto-wear), pity/dup unchanged
const gi = G.GACHA.rare.indexOf('hand_balloon'), seq = a => { let i = 0; return () => a[i++ % a.length]; };
const g = G.newPlayer('g', 'g', now, 3); g.coins = 500; const r = G.gacha(g, seq([0.1, (gi + 0.5) / G.GACHA.rare.length]));
assert.strictEqual(r.item, 'hand_balloon'); assert.ok(r.isNew); assert.strictEqual(g.wear.hand, 'balloon'); assert.strictEqual(g.acc, 'none');
// every pool item is something the H4 adult can draw
for (const k of G.GACHA.rare.concat(G.GACHA.legend)) { const it = G.SHOP[k]; assert.ok(it.type === 'acc' ? G.ACCS.includes(it.key) : G.WEAR[it.type].includes(it.key), k); assert.strictEqual(it.price, 0); }
// snapshots carry colour + wear; sanitize rejects junk
const sn = G.snapOf(p); assert.strictEqual(sn.color, p.pet.color); assert.strictEqual(sn.wear.eyes, 'glasses');
const z = G.sanitizeSnap({ ...sn, color: 'gold', wear: { eyes: 'laser', back: 'cape' } }, 'n'); assert.ok(G.H4.colors.includes(z.color)); assert.deepStrictEqual(z.wear, { eyes: 'none', neck: 'none', back: 'cape', face: 'none', hand: 'none' });
assert.strictEqual(G.sanitizeSnap({ char: 2 }, 'n').color, 'pink', 'old client snapshot -> colour from preset');
assert.strictEqual(G.publicPet(p).wear.back, 'cape');
// look edit: colour any time; restart keeps colour unless a new one is picked
G.act(p, 'look', { color: 'mint' }, now); assert.strictEqual(p.pet.color, 'mint'); G.act(p, 'look', { color: 'nope' }, now); assert.strictEqual(p.pet.color, 'mint');
p.pet.stage = 'dead'; G.act(p, 'restart', null, now); assert.strictEqual(p.pet.color, 'mint'); p.pet.stage = 'dead'; G.act(p, 'restart', { color: 'sky' }, now); assert.strictEqual(p.pet.color, 'sky');
console.log('h4 ok');

// ---------- v2.1 accessory combos: one item per slot, six slots worn at once ----------
const fs = require('fs'), path = require('path');
const H4D = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/assets/h4/h4data.json'), 'utf8'));
assert.deepStrictEqual(G.LAYERS, H4D.order, 'layer order matches the renderer data: back -> face -> neck -> eyes -> head -> hand');
assert.deepStrictEqual(G.LAYERS, ['back', 'face', 'neck', 'eyes', 'head', 'hand']);
for (const sl of G.LAYERS) { const game = sl === 'head' ? G.ACCS.filter(k => k !== 'none') : G.WEAR[sl].filter(k => k !== 'none'); assert.deepStrictEqual([...H4D.slots[sl]].sort(), [...game].sort(), 'renderer draws exactly the game items of slot ' + sl); }
const pickPl = () => { const q = G.newPlayer('c', 'c', now, 3); q.coins = 0; q.pet.stage = 'adult'; q.pet.hatchedAt = now - 1;
  for (const sl of G.LAYERS) for (const k of H4D.slots[sl]) q.owned.push((sl === 'head' ? 'acc' : sl) + '_' + k); return q; };
const c = pickPl();
// wear one item in every slot at the same time (head lives in acc)
G.act(c, 'toggle', 'back:cape', now); G.act(c, 'toggle', 'face:star', now); G.act(c, 'toggle', 'neck:scarf', now); G.act(c, 'toggle', 'eyes:sunglasses', now); G.act(c, 'toggle', 'acc:crown', now); G.act(c, 'toggle', 'hand:balloon', now);
assert.deepStrictEqual(G.wornOf(c), { back: 'cape', face: 'star', neck: 'scarf', eyes: 'sunglasses', head: 'crown', hand: 'balloon' }); assert.strictEqual(G.wornCount(c), 6);
assert.deepStrictEqual(c.wear, { eyes: 'sunglasses', neck: 'scarf', back: 'cape', face: 'star', hand: 'balloon' }); assert.strictEqual(c.acc, 'crown');
// swap inside a taken slot leaves every other slot alone
let rt = G.act(c, 'toggle', 'acc:halo', now); assert.ok(rt.swapped && /바꿨어요/.test(rt.msg)); assert.strictEqual(c.acc, 'halo'); assert.strictEqual(G.wornCount(c), 6);
G.act(c, 'toggle', 'eyes:glasses', now); G.act(c, 'toggle', 'back:wings', now); G.act(c, 'toggle', 'neck:bowtie', now); G.act(c, 'toggle', 'face:heart', now);
assert.deepStrictEqual(G.wornOf(c), { back: 'wings', face: 'heart', neck: 'bowtie', eyes: 'glasses', head: 'halo', hand: 'balloon' }, 'swaps replace only their own slot');
for (const k of H4D.slots.head) { G.act(c, 'toggle', 'acc:' + k, now); assert.strictEqual(c.acc, k, 'head swap ' + k); assert.strictEqual(G.wornCount(c), 6); } // hats, crown, halo, headphones: only one head item at a time
// tapping a worn item takes it off; the others stay
rt = G.act(c, 'toggle', 'acc:' + c.acc, now); assert.ok(rt.off && /벗었어요/.test(rt.msg)); assert.strictEqual(c.acc, 'none'); assert.strictEqual(G.wornCount(c), 5);
rt = G.act(c, 'toggle', 'neck:bowtie', now); assert.strictEqual(c.wear.neck, 'none'); assert.strictEqual(c.wear.eyes, 'glasses'); assert.strictEqual(c.wear.back, 'wings'); assert.strictEqual(G.wornCount(c), 4);
G.act(c, 'toggle', 'eyes:none', now); assert.strictEqual(c.wear.eyes, 'none'); assert.strictEqual(G.act(c, 'toggle', 'eyes:none', now).msg, '벗을 게 없어요');
// guard rails: unowned / unknown / junk args change nothing
const poor = G.newPlayer('p', 'p', now, 3); const before = JSON.stringify([poor.acc, poor.wear]);
for (const bad of ['acc:crown', 'eyes:glasses', 'eyes:laser', 'tail:long', 'acc', '', 'hand:none:x']) { const rr = G.act(poor, 'toggle', bad, now); if (bad === 'hand:none:x') continue; assert.strictEqual(typeof rr, 'string', 'rejects ' + bad); }
assert.strictEqual(JSON.stringify([poor.acc, poor.wear]), before, 'rejected toggles leave the outfit alone');
// 모두 벗기
const six = pickPl(); for (const [t, k] of [['back', 'cape'], ['face', 'heart'], ['neck', 'scarf'], ['eyes', 'glasses'], ['acc', 'beret'], ['hand', 'balloon']]) G.act(six, 'toggle', t + ':' + k, now);
assert.strictEqual(G.wornCount(six), 6); rt = G.act(six, 'undress', null, now); assert.strictEqual(rt.n, 6); assert.ok(/모두 벗었어요/.test(rt.msg));
assert.deepStrictEqual(G.wornOf(six), { back: 'none', face: 'none', neck: 'none', eyes: 'none', head: 'none', hand: 'none' }); assert.ok(six.owned.includes('acc_beret') && six.owned.includes('back_cape'), 'undress keeps ownership');
assert.strictEqual(G.act(six, 'undress', null, now).msg, '벗을 게 없어요'); G.act(six, 'toggle', 'acc:beret', now); assert.strictEqual(six.acc, 'beret', 'can wear again after 모두 벗기');
// buying / gacha auto-wear only touches the new item's slot, so a combo survives new pulls
const mix = pickPl(); mix.owned = mix.owned.filter(k => k !== 'hand_balloon'); G.act(mix, 'toggle', 'acc:crown', now); G.act(mix, 'toggle', 'eyes:glasses', now); G.act(mix, 'toggle', 'back:cape', now); mix.coins = 500;
const gi2 = G.GACHA.rare.indexOf('hand_balloon'), rr2 = G.gacha(mix, seq([0.1, (gi2 + 0.5) / G.GACHA.rare.length])); assert.ok(rr2.isNew);
assert.deepStrictEqual(G.wornOf(mix), { back: 'cape', face: 'none', neck: 'none', eyes: 'glasses', head: 'crown', hand: 'balloon' }, 'gacha adds balloon without removing the rest');
// saves: a six-slot combo survives JSON save/load + migrate, and migrate drops only what is not owned
const saved = JSON.parse(JSON.stringify(c)); G.act(saved, 'toggle', 'acc:beret', now); G.act(saved, 'toggle', 'neck:scarf', now); const want = G.wornOf(saved); const loaded = JSON.parse(JSON.stringify(saved)); G.migrate(loaded); assert.deepStrictEqual(G.wornOf(loaded), want, 'save/load keeps the combo');
const tamper = JSON.parse(JSON.stringify(saved)); tamper.owned = tamper.owned.filter(k => k !== 'neck_scarf' && k !== 'acc_beret'); G.migrate(tamper);
assert.strictEqual(tamper.wear.neck, 'none'); assert.strictEqual(tamper.acc, 'none'); assert.strictEqual(tamper.wear.back, want.back, 'unowned pieces fall off, the rest stay');
// old save formats: v1.x hat/clothes (refunded), v1.4-v1.8 acc-only, partial wear, junk wear
const v1 = { id: 'v', nickname: 'v', coins: 10, inventory: { snack: 0 }, owned: ['hat_crown', 'cloth_blue'], wearing: { hat: 'hat_crown', clothes: 'cloth_blue' }, pet: G.newPet(now, 1), wins: 0 }; G.migrate(v1);
assert.ok(!('wearing' in v1)); assert.deepStrictEqual(G.wornOf(v1), { back: 'none', face: 'none', neck: 'none', eyes: 'none', head: 'none', hand: 'none' }); assert.strictEqual(v1.coins, 10 + 80 + 50);
const v18 = { id: 'v', nickname: 'v', coins: 0, inventory: { snack: 0 }, owned: ['acc_beanie'], acc: 'beanie', pet: G.newPet(now, 2), wins: 0 }; G.migrate(v18); assert.strictEqual(G.wornOf(v18).head, 'beanie'); assert.strictEqual(v18.wear.eyes, 'none');
const partial = { id: 'v', nickname: 'v', coins: 0, inventory: { snack: 0 }, owned: ['eyes_glasses', 'hand_balloon'], acc: 'none', wear: { eyes: 'glasses', hand: 'balloon', neck: 'scarf' }, pet: G.newPet(now, 2), wins: 0 }; G.migrate(partial);
assert.deepStrictEqual(G.wornOf(partial), { back: 'none', face: 'none', neck: 'none', eyes: 'glasses', head: 'none', hand: 'balloon' }, 'partial wear: owned kept, unowned dropped, missing slots none');
for (const junk of ['glasses', 7, null, [], ['eyes_glasses'], { eyes: ['glasses'], neck: { x: 1 } }]) { const j = { id: 'j', nickname: 'j', coins: 0, inventory: { snack: 0 }, owned: ['eyes_glasses'], acc: 'none', wear: junk, pet: G.newPet(now, 2), wins: 0 }; G.migrate(j); assert.deepStrictEqual(j.wear, { eyes: 'none', neck: 'none', back: 'none', face: 'none', hand: 'none' }, 'junk wear ' + JSON.stringify(junk)); }
// snapshots / public pets (what other players, duels and minigames draw from) carry the whole combo
G.act(c, 'toggle', 'acc:headphones', now); const sn2 = G.snapOf(c), pub = G.publicPet(c);
for (const o of [sn2, pub, G.sanitizeSnap(JSON.parse(JSON.stringify(sn2)), 'c')]) { assert.strictEqual(o.acc, 'headphones'); assert.deepStrictEqual(o.wear, c.wear); }
const ssn = G.sanitizeSnap({ ...sn2, acc: 'tiara', wear: { ...sn2.wear, back: 'jetpack', neck: 'scarf' } }, 'c'); assert.strictEqual(ssn.acc, 'none'); assert.strictEqual(ssn.wear.back, 'none'); assert.strictEqual(ssn.wear.neck, 'scarf');


// ---------- animal ears: bearears / foxears / puppyears ----------
const EARS = ['bearears', 'foxears', 'puppyears'];
for (const k of EARS) {
  const sk = 'acc_' + k, it = G.SHOP[sk];
  assert.ok(it, sk + ' in SHOP'); assert.strictEqual(it.key, k); assert.strictEqual(it.price, 0);
  assert.ok(G.ACCS.includes(k), k + ' in ACCS'); assert.ok(H4D.slots.head.includes(k), k + ' in h4data');
  assert.ok(H4D.stages.adult.anims.idle.items[k], k + ' has idle diffs');
  assert.ok(H4D.stages.adult.anims.sleep.items[k], k + ' has sleep/bed diffs');
}
assert.strictEqual(G.SHOP.acc_bearears.name, '곰귀'); assert.strictEqual(G.SHOP.acc_foxears.name, '여우귀'); assert.strictEqual(G.SHOP.acc_puppyears.name, '강아지귀');
assert.strictEqual(G.SHOP.acc_bearears.gacha, 'rare'); assert.strictEqual(G.SHOP.acc_puppyears.gacha, 'rare'); assert.strictEqual(G.SHOP.acc_foxears.gacha, 'legend');
assert.ok(G.GACHA.rare.includes('acc_bearears') && G.GACHA.rare.includes('acc_puppyears'));
assert.ok(G.GACHA.legend.includes('acc_foxears'));
assert.ok(!G.GACHA.legend.includes('acc_bearears') && !G.GACHA.rare.includes('acc_foxears'));
// existing first-legend / early-rare picks stay the same (new items were appended)
assert.strictEqual(G.GACHA.legend[0], 'acc_catears');
// pull + auto-wear + ownership
const earPl = G.newPlayer('e', 'e', now, 3); earPl.coins = 500;
const bi = G.GACHA.rare.indexOf('acc_bearears');
const br = G.gacha(earPl, seq([0.1, (bi + 0.5) / G.GACHA.rare.length]));
assert.strictEqual(br.item, 'acc_bearears'); assert.ok(br.isNew); assert.strictEqual(earPl.acc, 'bearears'); assert.ok(earPl.owned.includes('acc_bearears'));
assert.strictEqual(typeof G.act(G.newPlayer('z', 'z', now, 3), 'equip', 'acc:bearears', now), 'string', 'unowned bear cannot be equipped');
G.act(earPl, 'toggle', 'acc:bearears', now); assert.strictEqual(earPl.acc, 'none');
earPl.owned.push('acc_foxears', 'acc_puppyears');
G.act(earPl, 'toggle', 'acc:foxears', now); assert.strictEqual(earPl.acc, 'foxears');
G.act(earPl, 'toggle', 'acc:puppyears', now); assert.strictEqual(earPl.acc, 'puppyears'); assert.ok(/바꿨어요/.test(G.act(earPl, 'toggle', 'acc:bearears', now).msg));
assert.strictEqual(earPl.acc, 'bearears');
// save/load keeps a new ear; unknown ear ids fall back
const earSave = JSON.parse(JSON.stringify(earPl)); G.migrate(earSave); assert.strictEqual(earSave.acc, 'bearears');
const junkEar = JSON.parse(JSON.stringify(earPl)); junkEar.acc = 'dragonears'; G.migrate(junkEar); assert.strictEqual(junkEar.acc, 'none');
const oldSave = { id: 'o', nickname: 'o', coins: 1, inventory: { snack: 0 }, owned: ['acc_bunny'], acc: 'bunny', pet: G.newPet(now, 2), wins: 0 };
G.migrate(oldSave); assert.strictEqual(oldSave.acc, 'bunny', 'old ear saves still load');

// ---------- back wings: wings (천사B art) + 5 new ones ----------
const WINGS = { devilwings: ['악마날개', 'legend'], butterflywings: ['나비날개', 'rare'], fairywings: ['요정날개', 'rare'], dragonwings: ['드래곤날개', 'legend'], chickwings: ['병아리날개', 'rare'] };
assert.strictEqual(G.SHOP.back_wings.key, 'wings'); assert.strictEqual(G.SHOP.back_wings.gacha, 'legend', 'wings keep their id and rarity');
for (const [k, [ko, rar]] of Object.entries(WINGS)) {
  const sk = 'back_' + k, it = G.SHOP[sk];
  assert.ok(it, sk + ' in SHOP'); assert.strictEqual(it.key, k); assert.strictEqual(it.type, 'back'); assert.strictEqual(it.price, 0); assert.strictEqual(it.name, ko); assert.strictEqual(it.gacha, rar);
  assert.ok(G.WEAR.back.includes(k), k + ' in WEAR.back'); assert.ok(H4D.slots.back.includes(k), k + ' in h4data');
  assert.ok(G.GACHA[rar].includes(sk) && !G.GACHA[rar === 'rare' ? 'legend' : 'rare'].includes(sk), k + ' in its own pool only');
  assert.ok(fs.existsSync(path.join(__dirname, '../public/assets/h4/items/' + k + '.png')), k + ' icon');
}
assert.deepStrictEqual(H4D.slots.back.slice(0, 2), ['wings', 'cape'], 'wings/cape keep their place');
assert.strictEqual(G.GACHA.legend[0], 'acc_catears'); assert.strictEqual(G.GACHA.rare[0], 'acc_ribbon');
assert.ok(G.GACHA.legend.indexOf('back_wings') < G.GACHA.legend.indexOf('back_devilwings'), 'new wings appended after the old legend picks');
// art: every wing is composited behind the body (diffs only land on empty cells), fixed colours, inside the bed rails
{
  const AL = H4D.alphabet, W = H4D.grid[0], dec = f => { const [y0, x0, w, s] = [...f.split(',').slice(0, 3), f.split(',').slice(3).join(',')]; const g = new Int16Array(W * H4D.grid[1]).fill(-1); let q = 0; for (const ch of s) { if (ch !== '.') g[(+y0 + Math.floor(q / +w)) * W + +x0 + q % +w] = AL.indexOf(ch); q++; } return g; };
  const cells = i => { const d = H4D.diffs[i], o = []; for (let j = 0; j < d.length; j += 3) o.push([AL.indexOf(d[j]), AL.indexOf(d[j + 1]), d[j + 2] === '.' ? -1 : AL.indexOf(d[j + 2])]); return o; };
  const skin = new Set([...H4D.body_idx, H4D.lens_idx]);
  for (const k of ['wings', ...Object.keys(WINGS)]) {
    for (const an of Object.keys(H4D.stages.adult.anims)) {
      const A = H4D.stages.adult.anims[an];
      A.frames.forEach((fi, n) => { const bare = dec(H4D.frames[fi]), cs = cells(A.items[k][n]); assert.ok(cs.length > 0, k + ' ' + an + ' has art');
        for (const [y, x, c] of cs) { const under = bare[y * W + x]; if (an === 'sleep') assert.ok(!skin.has(under), k + ' sleep: wings go over the pillow/blanket, never over the pet body (' + y + ',' + x + ')'); else assert.strictEqual(under, -1, k + ' ' + an + ' is behind the body and the props (only fills empty cells)'); assert.ok(c >= 0 && !skin.has(c), k + ' fixed colour, no palette swap');
          if (an === 'sleep') assert.ok(x >= 7 && x <= 32, k + ' stays inside the bed rails (x=' + x + ')'); assert.ok(x >= 0 && x < W); } });
    }
  }
}
// pull + wear + swap + undress
const wp = G.newPlayer('w', 'w', now, 3); wp.coins = 1000;
const di = G.GACHA.legend.indexOf('back_devilwings');
const wr = G.gacha(wp, seq([0.01, (di + 0.5) / G.GACHA.legend.length])); // roll<5% = legend
assert.strictEqual(wr.item, 'back_devilwings'); assert.ok(wr.isNew); assert.strictEqual(wp.wear.back, 'devilwings'); assert.ok(wp.owned.includes('back_devilwings'));
assert.strictEqual(typeof G.act(G.newPlayer('z', 'z', now, 3), 'equip', 'back:chickwings', now), 'string', 'unowned wings cannot be equipped');
wp.owned.push('back_wings', 'back_butterflywings', 'back_fairywings', 'back_dragonwings', 'back_chickwings', 'acc_crown', 'eyes_glasses');
for (const k of ['wings', 'butterflywings', 'fairywings', 'dragonwings', 'chickwings']) { G.act(wp, 'toggle', 'back:' + k, now); assert.strictEqual(wp.wear.back, k, 'swap to ' + k); }
G.act(wp, 'toggle', 'acc:crown', now); G.act(wp, 'toggle', 'eyes:glasses', now);
assert.deepStrictEqual(G.wornOf(wp), { back: 'chickwings', face: 'none', neck: 'none', eyes: 'glasses', head: 'crown', hand: 'none' }, 'wings combine with the other slots');
G.act(wp, 'toggle', 'back:chickwings', now); assert.strictEqual(wp.wear.back, 'none'); assert.strictEqual(wp.acc, 'crown');
G.act(wp, 'toggle', 'back:fairywings', now); G.act(wp, 'undress', null, now); assert.strictEqual(G.wornCount(wp), 0); assert.ok(wp.owned.includes('back_fairywings'));
// save/load keeps wings; old 'wings' saves still load; unknown wings fall back; unowned wings fall off
G.act(wp, 'toggle', 'back:dragonwings', now);
const wsv = JSON.parse(JSON.stringify(wp)); G.migrate(wsv); assert.strictEqual(wsv.wear.back, 'dragonwings');
const oldW = { id: 'o', nickname: 'o', coins: 1, inventory: { snack: 0 }, owned: ['back_wings'], acc: 'none', wear: { eyes: 'none', neck: 'none', back: 'wings', face: 'none', hand: 'none' }, pet: G.newPet(now, 2), wins: 0 };
G.migrate(oldW); assert.strictEqual(oldW.wear.back, 'wings', 'old wings saves still load');
const junkW = JSON.parse(JSON.stringify(wp)); junkW.wear.back = 'jetpack'; G.migrate(junkW); assert.strictEqual(junkW.wear.back, 'none');
const unW = JSON.parse(JSON.stringify(wp)); unW.owned = unW.owned.filter(k => k !== 'back_dragonwings'); G.migrate(unW); assert.strictEqual(unW.wear.back, 'none', 'unowned wings fall off');
const wsn = G.sanitizeSnap({ ...G.snapOf(wp), wear: { ...wp.wear, back: 'devilwings' } }, 'n'); assert.strictEqual(wsn.wear.back, 'devilwings', 'other players see new wings');
assert.strictEqual(G.sanitizeSnap({ ...G.snapOf(wp), wear: { ...wp.wear, back: 'jetpack' } }, 'n').wear.back, 'none');

// ---------- server sync: other players see the full combo, and every change ----------
const { mk, wait, once, create, join } = require('./lib');
(async () => {
  const A = mk('콤보', { stage: 'adult', stats: { energy: 100 } }), B = mk('구경', { stage: 'adult' });
  const room = await create(A); assert.ok(room.ok); const j = await join(B, room.code); assert.ok(j.ok);
  A.emit('plaza:join'); B.emit('plaza:join');
  const combo = pickPl(); for (const [t, k] of [['back', 'wings'], ['face', 'heart'], ['neck', 'bowtie'], ['eyes', 'glasses'], ['acc', 'beret'], ['hand', 'balloon']]) G.act(combo, 'toggle', t + ':' + k, now);
  const sendCombo = pl => { A.pl.acc = pl.acc; A.pl.wear = pl.wear; A.pl.owned = pl.owned; A.snap(); };
  const seen = async (check, ms = 3000) => { const end = Date.now() + ms; let last; while (Date.now() < end) { const st = await once(B, 'plaza:state', 1500); last = st.pets.find(e => e.nickname === '콤보'); if (last && check(last)) return last; } throw new Error('B never saw the expected look: ' + JSON.stringify(last && { acc: last.acc, wear: last.wear })); };
  sendCombo(combo); let e = await seen(o => o.acc === 'beret' && o.wear.back === 'wings');
  assert.deepStrictEqual(e.wear, combo.wear, 'B sees all five wear slots'); assert.strictEqual(e.acc, 'beret', 'B sees the head item');
  G.act(combo, 'toggle', 'acc:crown', now); G.act(combo, 'toggle', 'eyes:sunglasses', now); sendCombo(combo); e = await seen(o => o.acc === 'crown' && o.wear.eyes === 'sunglasses');
  assert.deepStrictEqual(e.wear, { ...combo.wear }, 'swap in two slots syncs, rest unchanged'); assert.strictEqual(e.wear.back, 'wings');
  G.act(combo, 'toggle', 'neck:bowtie', now); sendCombo(combo); e = await seen(o => o.wear.neck === 'none'); assert.strictEqual(e.wear.balloon, undefined); assert.strictEqual(e.wear.hand, 'balloon', 'taking one off keeps the others');
  combo.owned.push('back_dragonwings', 'back_fairywings'); G.act(combo, 'toggle', 'back:dragonwings', now); sendCombo(combo); e = await seen(o => o.wear.back === 'dragonwings'); assert.strictEqual(e.wear.hand, 'balloon', 'new wings sync to other players, rest unchanged');
  G.act(combo, 'toggle', 'back:fairywings', now); sendCombo(combo); e = await seen(o => o.wear.back === 'fairywings');
  G.act(combo, 'undress', null, now); sendCombo(combo); e = await seen(o => o.acc === 'none' && Object.values(o.wear).every(v => v === 'none'));
  A.emit('snap', { ...G.snapOf(combo), acc: 'tiara', wear: { eyes: 'laser', back: 'cape', hand: 'balloon' } }); e = await seen(o => o.wear.back === 'cape'); assert.strictEqual(e.acc, 'none'); assert.strictEqual(e.wear.eyes, 'none', 'server sanitizes junk before it reaches other players');
  A.close(); B.close(); console.log('h4 combos ok');
  process.exit(0);
})().catch(err => { console.error('FAIL', err.message); process.exit(1); });
