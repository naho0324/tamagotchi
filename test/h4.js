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
