// Shared pixel D-pad for minigames and the boss raid.
// Hold-to-move, release-to-stop, slide between arms, multi-touch, mouse, no long-press menu.
(function (global) {
  const DIRS = ['up', 'down', 'left', 'right'];
  const ARROW = { up: '▲', down: '▼', left: '◀', right: '▶' };
  const LABEL = { up: '위', down: '아래', left: '왼쪽', right: '오른쪽' };

  function allowed(el) {
    return new Set((el.dataset.dirs || 'up,down,left,right').split(/[\s,]+/).filter(Boolean));
  }

  function mount(el) {
    if (!el || el._dpadMounted) return el;
    const allow = allowed(el);
    el.classList.add('dpad');
    el.setAttribute('role', 'group');
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', '방향키');
    el.innerHTML = '';
    const nub = document.createElement('div');
    nub.className = 'dpad-nub';
    nub.setAttribute('aria-hidden', 'true');
    el.appendChild(nub);
    for (const d of DIRS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dpad-btn dpad-' + d;
      b.dataset.dir = d;
      b.setAttribute('aria-label', LABEL[d]);
      b.textContent = ARROW[d];
      if (!allow.has(d)) { b.classList.add('off'); b.disabled = true; b.tabIndex = -1; b.setAttribute('aria-disabled', 'true'); }
      el.appendChild(b);
    }
    el._dpadMounted = true;
    return el;
  }

  function dirsAt(el, x, y, mode) {
    const r = el.getBoundingClientRect(), allow = allowed(el);
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return [];
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const dx = x - cx, dy = y - cy;
    const rad = Math.min(r.width, r.height);
    if (Math.hypot(dx, dy) < rad * 0.12) return []; // dead zone on the nub
    const ax = Math.abs(dx), ay = Math.abs(dy);
    const hit = [];
    const take = d => { if (allow.has(d)) hit.push(d); };
    if (mode === 'hold' && ax > ay * 0.5 && ay > ax * 0.5) {
      take(dx < 0 ? 'left' : 'right');
      take(dy < 0 ? 'up' : 'down');
    } else if (ax > ay) {
      take(dx < 0 ? 'left' : 'right');
    } else {
      const v = dy < 0 ? 'up' : 'down';
      if (allow.has(v)) take(v);
      else if (ax > 4) take(dx < 0 ? 'left' : 'right'); // LR-only pad: keep steering if the thumb drifts up/down
    }
    return hit;
  }

  function bind(el, opts) {
    mount(el);
    const mode = (opts && opts.mode) || 'hold';
    const onChange = (opts && opts.onChange) || function () {};
    const onTap = (opts && opts.onTap) || function () {};
    const pointers = new Map();

    function union() {
      const u = new Set();
      for (const s of pointers.values()) for (const d of s) u.add(d);
      return u;
    }
    function paint(active) {
      el.querySelectorAll('.dpad-btn').forEach(b => b.classList.toggle('on', active.has(b.dataset.dir)));
    }
    function emit(next) {
      paint(next);
      if (mode === 'hold') onChange({ up: next.has('up'), down: next.has('down'), left: next.has('left'), right: next.has('right') });
    }

    function down(e) {
      if (e.button) return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      const prevThis = new Set();
      const dirs = dirsAt(el, e.clientX, e.clientY, mode);
      pointers.set(e.pointerId, new Set(dirs));
      if (mode === 'tap') for (const d of dirs) if (!prevThis.has(d)) onTap(d);
      emit(union());
    }
    function move(e) {
      if (!pointers.has(e.pointerId)) return;
      e.preventDefault();
      const prevThis = pointers.get(e.pointerId);
      const dirs = dirsAt(el, e.clientX, e.clientY, mode);
      pointers.set(e.pointerId, new Set(dirs));
      if (mode === 'tap') for (const d of dirs) if (!prevThis.has(d)) onTap(d);
      emit(union());
    }
    function up(e) {
      if (!pointers.has(e.pointerId)) return;
      e.preventDefault();
      pointers.delete(e.pointerId);
      emit(union());
    }

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('dragstart', e => e.preventDefault());
    return el;
  }

  global.DPad = { mount, bind, mountAll: root => (root || document).querySelectorAll('.dpad').forEach(mount) };
})(typeof window !== 'undefined' ? window : globalThis);
