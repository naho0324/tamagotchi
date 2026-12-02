# v2.0 H4 single base: fresh game -> hatch clip -> evolve baby>child>adult, adult accessories (and none before adult),
# care/state animations, wardrobe + gacha icons, old-save migration, plaza, no console errors.
# Usage: python3 test/browser_h4.py [URL] [SHOTS_DIR]
import asyncio, json, sys, time, os
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3456'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'test/h4_shots'
os.makedirs(OUT, exist_ok=True)
def shot(n): return os.path.join(OUT, n)
AGE = "S.pet.hatchedAt -= %d * 60000; S.pet.lastUpdate -= 61000; tickSim(); renderHud();"
async def new_page(br, pid, save=None):
    ctx = await br.new_context(viewport={'width': 520, 'height': 1000})
    init = f"if(!localStorage.tg_pid){{localStorage.tg_pid='{pid}';localStorage.tg_nick='찹쌀'}}"
    if save is not None: init += f";if(!sessionStorage.seeded){{localStorage.tg_save={json.dumps(json.dumps(save))};sessionStorage.seeded=1}}"
    await ctx.add_init_script(init)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.on('requestfailed', lambda r: errs.append('reqfail: ' + r.url))
    pg.on('response', lambda r: errs.append(f'http {r.status}: {r.url}') if r.status >= 400 else None)
    return ctx, pg, errs
async def room(pg, name): await pg.locator('#room').screenshot(path=shot(name))
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(); res = {}
        # ---------- 1. fresh game: creator (6 colours) -> egg -> hatch
        ctx, pg, errs = await new_page(br, f'h4-{int(time.time()*1000)}')
        await pg.goto(URL + '/?hatch=2500'); await pg.wait_for_timeout(1500)
        assert await pg.is_visible('#creator-modal'), 'creator on new game'
        opts = await pg.evaluate("[...document.querySelectorAll('#cr-colors [data-opt]')].map(b=>b.dataset.opt)")
        assert opts == ['color:white', 'color:pink', 'color:mint', 'color:butter', 'color:sky', 'color:lavender'], opts
        assert not await pg.is_visible('#cr-body') and not await pg.is_visible('#cr-eyes'), 'old body/eye pickers hidden'
        await pg.click('[data-opt="color:mint"]'); await pg.click('[data-opt="trait:3"]'); await pg.fill('#cr-name', '찹이'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=shot('01_creator.png'), full_page=True)
        await pg.click('#cr-ok'); await pg.wait_for_timeout(600)
        assert await pg.evaluate('[S.pet.stage, S.pet.color, S.pet.char, S.pet.name]') == ['egg', 'mint', 3, '찹이']
        await room(pg, '02_egg.png')
        await pg.wait_for_function("S.pet.stage==='baby'", timeout=8000)
        assert await pg.evaluate("h4Clip && h4Clip.clip") == 'hatch', 'hatch clip started'
        for i, ms in enumerate([300, 1400, 1100, 1300]): await pg.wait_for_timeout(ms); await room(pg, f'03_hatch_{i}.png')
        await pg.wait_for_function("!h4Clip || performance.now() > h4Clip.until", timeout=9000); await pg.wait_for_timeout(300); await room(pg, '04_baby.png')
        # baby owns + wears items -> stored, not drawn (accessories unlock at ADULT)
        bare = await pg.evaluate("drawRoom(1000), roomCv.toDataURL()")
        await pg.evaluate("S.owned.push('acc_crown','eyes_sunglasses','neck_bowtie','back_cape','face_heart','hand_balloon','acc_beanie','eyes_glasses','neck_scarf','back_wings'); S.acc='crown'; S.wear={eyes:'sunglasses',neck:'bowtie',back:'cape',face:'heart',hand:'balloon'}; save()")
        worn = await pg.evaluate("drawRoom(1000), roomCv.toDataURL()")
        assert bare == worn, 'baby must not render accessories'; res['baby_no_items'] = True
        # ---------- 2. evolve baby -> child -> adult
        await pg.evaluate(AGE % 11)
        assert await pg.evaluate('S.pet.stage') == 'child'; assert await pg.evaluate("h4Clip.clip") == 'evolve_child'
        for i, ms in enumerate([400, 900, 1200]): await pg.wait_for_timeout(ms); await room(pg, f'05_evolve_child_{i}.png')
        await pg.wait_for_function("!h4Clip", timeout=9000); await room(pg, '06_child.png')
        assert await pg.evaluate("drawRoom(1000), roomCv.toDataURL()") == await pg.evaluate("S.acc='none'; S.wear={}; drawRoom(1000), roomCv.toDataURL()"), 'child must not render accessories'
        await pg.evaluate("S.acc='crown'; S.wear={eyes:'sunglasses',neck:'bowtie',back:'cape',face:'heart',hand:'balloon'}; save()")
        await pg.evaluate("S.pet.careScore = 9;" + AGE % 25)
        assert await pg.evaluate('S.pet.stage') == 'adult'; assert await pg.evaluate("h4Clip.clip") == 'evolve_adult'
        for i, ms in enumerate([400, 900, 1300]): await pg.wait_for_timeout(ms); await room(pg, f'07_evolve_adult_{i}.png')
        await pg.wait_for_function("!h4Clip", timeout=9000); await pg.wait_for_timeout(200); await room(pg, '08_adult_items.png')
        a1 = await pg.evaluate("drawRoom(1000), roomCv.toDataURL()"); a0 = await pg.evaluate("const k=[S.acc,S.wear]; S.acc='none'; S.wear={}; const u=(drawRoom(1000), roomCv.toDataURL()); S.acc=k[0]; S.wear=k[1]; u")
        assert a1 != a0, 'adult renders accessories'; res['adult_items'] = True
        # ---------- 3. state / care animations on the adult (items stay on)
        await pg.evaluate("S.pet.stats={hunger:90,happy:90,energy:90,clean:90}; S.pet.sick=false; save()")
        for nm, js in [('09_adult_eat', "h4Play({action:'eat'})"), ('10_adult_happy', "h4Play({action:'happy'})")]:
            await pg.evaluate(js); await pg.wait_for_timeout(700); await room(pg, nm + '.png')
        await pg.wait_for_timeout(2500)
        await pg.evaluate("S.pet.sleeping=true"); await pg.wait_for_timeout(900); await room(pg, '11_adult_sleep.png')
        await pg.evaluate("S.pet.sleeping=false; S.pet.sick=true"); await pg.wait_for_timeout(900); await room(pg, '12_adult_sick.png')
        await pg.evaluate("S.pet.sick=false; S.pet.stats.happy=10"); await pg.wait_for_timeout(1500); await room(pg, '13_adult_sad.png')
        await pg.evaluate("S.pet.stats.happy=90; S.acc='beanie'; S.wear={eyes:'glasses',neck:'scarf',back:'wings',face:'none',hand:'none'}; save()")
        await pg.wait_for_timeout(8200); await room(pg, '14_adult_walk.png')  # home wander: idle 8s -> walk
        # ---------- 4. wardrobe (H4 slot tabs + icons) and gacha reveal
        await pg.click('[data-act=wardrobe]'); await pg.wait_for_timeout(400)
        tabs = await pg.evaluate("[...document.querySelectorAll('#w-tabs button')].map(b=>b.dataset.tab)"); assert tabs == ['char', 'acc', 'eyes', 'neck', 'back', 'face', 'hand', 'gacha'], tabs
        await pg.screenshot(path=shot('15_wardrobe_head.png'), full_page=True)
        await pg.click('#w-tabs [data-tab=eyes]'); await pg.click('[data-item="eyes:sunglasses"]'); await pg.wait_for_timeout(300)
        assert await pg.evaluate('S.wear.eyes') == 'sunglasses'
        await pg.click('#w-tabs [data-tab=hand]'); await pg.click('[data-item="hand:balloon"]'); await pg.wait_for_timeout(400)  # unowned? -> owned earlier
        await pg.screenshot(path=shot('16_wardrobe_hand.png'), full_page=True)
        await pg.evaluate("S.coins=600; save(); closeModal('wardrobe-modal'); pullGacha()"); await pg.wait_for_timeout(2300)
        await pg.screenshot(path=shot('17_gacha.png'), full_page=True); await pg.evaluate("closeModal('gacha-modal')")
        # ---------- 5. plaza (others see colour + items)
        await pg.evaluate("openPlazaOrRooms()"); await pg.wait_for_timeout(300); await pg.click('#room-create'); await pg.wait_for_timeout(1500)
        await pg.locator('#plazaCv').screenshot(path=shot('18_plaza.png'))
        res['errors_fresh'] = list(errs); await ctx.close()
        # ---------- 6. old saves migrate: v1.6 preset adult with crown, v1.7 custom lilac child
        now = int(time.time() * 1000)
        def pet(stage, char, **kw): return {'stage': stage, 'char': char, 'bornAt': now - 3600000, 'hatchedAt': now - 3500000, 'lastUpdate': now, 'style': 2,
            'stats': {'hunger': 80, 'happy': 80, 'energy': 80, 'clean': 80}, 'sick': False, 'sleeping': False, 'zeroMin': 0, 'careScore': 9, 'cooldowns': {}, **kw}
        olds = {'preset_v16': {'id': 'x', 'nickname': '옛날', 'coins': 777, 'inventory': {'snack': 4, 'medicine': 2}, 'owned': ['acc_crown', 'hair_bob', 'outfit_hanbok'], 'hair': 'bob', 'outfit': 'hanbok', 'acc': 'crown', 'gachaPity': 12, 'pet': pet('adult', 2), 'wins': 3},
                'custom_v17': {'id': 'y', 'nickname': '커스텀', 'coins': 55, 'inventory': {'snack': 0, 'medicine': 0}, 'owned': ['acc_catears'], 'hair': 'base', 'outfit': 'base', 'acc': 'catears', 'pet': pet('child', 5, custom={'eyes': 'x2', 'color': 'lilac'}, name='보라'), 'wins': 0}}
        for i, (nm, sv) in enumerate(olds.items()):
            ctx, pg, errs = await new_page(br, f'h4old-{nm}-{now}', sv); await pg.goto(URL); await pg.wait_for_timeout(1800)
            got = await pg.evaluate("({stage:S.pet.stage, color:S.pet.color, coins:S.coins, acc:S.acc, owned:S.owned, inv:S.inventory, pity:S.gachaPity, wear:S.wear, char:S.pet.char, custom:S.pet.custom||null})")
            res['migrate_' + nm] = got; await room(pg, f'{19 + i}_migrated_{nm}.png'); res['errors_' + nm] = list(errs); await ctx.close()
        m1, m2 = res['migrate_preset_v16'], res['migrate_custom_v17']
        assert m1['stage'] == 'adult' and m1['color'] == 'pink' and m1['coins'] == 777 and m1['acc'] == 'crown' and m1['owned'] == ['acc_crown', 'hair_bob', 'outfit_hanbok'] and m1['pity'] == 12 and m1['char'] == 2, m1
        assert m2['stage'] == 'child' and m2['color'] == 'lavender' and m2['coins'] == 55 and m2['acc'] == 'catears' and m2['custom'] == {'eyes': 'x2', 'color': 'lilac'}, m2
        await br.close()
        print(json.dumps(res, ensure_ascii=False, indent=1))
        bad = [e for k, v in res.items() if k.startswith('errors') for e in v]
        assert not bad, bad
        print('browser_h4 ok')
asyncio.run(main())
