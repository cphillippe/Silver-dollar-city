/* Night Run Quest mode: an optional WebXR view of the same maze.
 *
 * index.html loads this file only when the browser reports immersive-vr. The maze engine stays the
 * single source of truth: this file reads its top-level names (S, MAP, step, solid, ...) and calls
 * step(), so walking, walls, gates, robbers and cards run the same code as on the phone. Cards are
 * the real DOM cards, painted onto a panel in the maze and clicked through a controller ray.
 *
 * Angles: maze angle a points along (cos a, sin a) on (x, z). The rig is turned by R about +Y, which
 * makes a gaze at angle p in headset space point at p - R in the maze. A right turn lowers R. */
(function () {
  'use strict';

  const CELL = 1.8; // metres per maze cell
  const WALL = 2.45;
  const SPEED = 1.2; // cells per second, about 2.2 m/s. Slower than that and a trap can catch a steady walker.
  const JUMP = 3; // longest teleport, in cells
  const JUMP_STEP = 0.02; // game seconds per step() while a teleport is carried out
  const PANEL_DIST = 1.5;
  const JITTER = 40; // css px a press may wander before it counts as a drag
  const PREFS = 'nightrun.quest.v1';
  const SUPPORTER_SKU = 'night_run_supporter'; // must match the add-on's SKU in Meta's Developer Dashboard
  const SUPPORTER = 'nightrun.supporter.v1';
  const BILLING = 'https://quest.meta.com/billing';
  const STRIDE = 10; // floats per vertex: position 3, uv 2, layer 1, colour 4

  const packaged = 'getDigitalGoodsService' in window || document.referrer.startsWith('android-app://') ||
    ['standalone', 'fullscreen'].some((m) => matchMedia('(display-mode: ' + m + ')').matches);

  const prefs = { vignette: true, snap: 45, move: 'teleport' };
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) || '{}');
    if (typeof p.vignette === 'boolean') prefs.vignette = p.vignette;
    if (p.snap === 30 || p.snap === 45) prefs.snap = p.snap;
    if (p.move === 'smooth') prefs.move = p.move;
  } catch (e) { /* defaults */ }
  const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* private mode */ } };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const make = (tag, props, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };

  // ---------------------------------------------------------------- session

  let session = null, space = null, hasFloor = true, layer = null, starting = false, lastT = 0;

  async function enter(auto) {
    if (session || starting) return;
    starting = true;
    let ses;
    try {
      ses = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    } catch (e) {
      starting = false;
      if (!auto) toast('Could not start VR. Try again.');
      return;
    }
    let ended = false;
    ses.addEventListener('end', () => { ended = true; if (session === ses) finish(); });
    try {
      await initGL();
      layer = new XRWebGLLayer(ses, gl, { antialias: true, alpha: false, stencil: false });
      if (layer.fixedFoveation != null) layer.fixedFoveation = 0.5;
      ses.updateRenderState({ baseLayer: layer, depthNear: 0.05, depthFar: 120 });
      try { space = await ses.requestReferenceSpace('local-floor'); hasFloor = true; }
      catch (e) { space = await ses.requestReferenceSpace('local'); hasFloor = false; }
      if (ses.supportedFrameRates && ses.updateTargetFrameRate && ses.supportedFrameRates.includes(72)) {
        await ses.updateTargetFrameRate(72).catch(() => {});
      }
      if (ended) throw new Error('session ended while starting');
    } catch (e) {
      console.error('Quest mode', e);
      starting = false;
      if (!ended) await ses.end().catch(() => {});
      toast('Could not start VR. Try again.');
      return;
    }
    starting = false;
    session = ses;
    begin();
  }

  function begin() {
    QUEST.active = true;
    curS = null; prevHead = null; realign = true; lean.x = lean.z = 0; blink = 1; dark = 0; lastT = 0;
    downs.length = 0; press = null; panel.el = null; panel.placed = false; toastBox.text = ''; quietT = 0; parts.length = 0;
    hold = arc = jump = null;
    CTRL.fwd = CTRL.bf = CTRL.bt = CTRL.turn = 0;
    document.body.classList.add('quest-on');
    extras.forEach(([host, el, first]) => (first ? host.prepend(el) : host.append(el)));
    space.addEventListener('reset', () => { prevHead = null; realign = true; });
    session.addEventListener('visibilitychange', () => { prevHead = null; lastT = 0; downs.length = 0; hold = null; release(); });
    session.addEventListener('selectstart', (e) => {
      if (AC && AC.state === 'suspended') AC.resume();
      downs.push([1, e.inputSource]);
    });
    session.addEventListener('selectend', (e) => downs.push([0, e.inputSource]));
    session.requestAnimationFrame(onFrame);
  }

  function finish() {
    QUEST.active = false;
    session = space = layer = null;
    release();
    watcher.disconnect();
    if (menu.style.display !== 'none') closeMenu();
    thanks.style.display = 'none';
    document.body.classList.remove('quest-on');
    extras.forEach(([, el]) => el.remove());
    updBtns();
    // Silver City Home is outside the installed app's scope and would open in a browser window there.
    if (!packaged) location.href = new URL('../', location.href).href;
  }

  function goHome() {
    if (!packaged) { session.end(); return; }
    $('again').onclick();
    S.paused = true;
    $('cIntro').style.display = 'block';
  }

  function onFrame(t, frame) {
    if (!session) return;
    session.requestAnimationFrame(onFrame);
    const dt = lastT ? clamp((t - lastT) / 1000, 0, 0.05) : 0.014;
    lastT = t;
    QUEST.frames++;
    const pose = frame.getViewerPose(space);
    if (!pose) return;
    const focused = session.visibilityState === 'visible';
    trackHead(pose);
    readPads(frame, focused);
    if (focused) tick(dt);
    if (!session) return; // Home was pressed during this frame
    draw(pose, dt, focused);
  }

  // ---------------------------------------------------------------- body, head and movement

  let R = 0, lift = 0, prevHead = null, realign = true, curS = null, blink = 1, dark = 0, quietT = 0, hits = 0;
  const head = { x: 0, y: 0, z: 0, a: 0 };
  const lean = { x: 0, z: 0 }; // metres the head is away from the maze body, for example over a wall edge
  const cam = { x: 0, y: 0, z: 0 };
  const rig = new Float32Array(16);
  const pads = { mx: 0, my: 0, snap: 0, scroll: 0, any: false, src: null };
  const rays = new Map();
  const downs = [];
  let activeSrc = null, snapHeld = false, held = {};

  function headAngle(o) {
    const fx = -2 * (o.x * o.z + o.w * o.y), fy = -2 * (o.y * o.z - o.w * o.x), fz = -(1 - 2 * (o.x * o.x + o.y * o.y));
    if (Math.abs(fy) < 0.93) return Math.atan2(fz, fx);
    // Looking almost straight up or down: the top of the head points the way the player faces.
    const k = fy < 0 ? 1 : -1;
    return Math.atan2(k * 2 * (o.y * o.z + o.w * o.x), k * 2 * (o.x * o.y - o.w * o.z));
  }

  function setEyeLift() {
    if (!hasFloor) lift = 1.5 - head.y;
    else lift = head.y < 1.2 ? 1.45 - head.y : 0; // seated players still see the maze from standing height
  }

  function trackHead(pose) {
    const p = pose.transform.position;
    head.x = p.x; head.y = p.y; head.z = p.z; head.a = headAngle(pose.transform.orientation);
    if (realign) { realign = false; R = head.a - S.ang; lean.x = lean.z = 0; setEyeLift(); panel.placed = false; }
    if (prevHead) {
      const dx = p.x - prevHead.x, dz = p.z - prevHead.z;
      if (dx * dx + dz * dz < 0.25) {
        const c = Math.cos(R), s = Math.sin(R);
        lean.x += dx * c + dz * s; lean.z += -dx * s + dz * c;
      }
    } else prevHead = { x: 0, z: 0 };
    prevHead.x = p.x; prevHead.z = p.z;
    placeRig();
  }

  function placeRig() {
    const c = Math.cos(R), s = Math.sin(R);
    cam.x = S.px * CELL + lean.x; cam.y = head.y + lift; cam.z = S.py * CELL + lean.z;
    rig.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0,
      cam.x - (head.x * c + head.z * s), lift, cam.z - (-head.x * s + head.z * c), 1]);
  }

  const gaze = () => head.a - R;

  function recenter() {
    lean.x = lean.z = 0;
    R = head.a - angOf(dirOf(gaze()));
    setEyeLift();
    blink = 1;
    panel.placed = false;
  }

  function snapTurn(dir) {
    R -= dir * prefs.snap * Math.PI / 180;
  }

  const edge = (key, on) => { const was = held[key]; held[key] = on; return on && !was; };
  const stick = (v) => (Math.abs(v) < 0.15 ? 0 : Math.sign(v) * Math.min(1, (Math.abs(v) - 0.15) / 0.8));

  // Run again after the step, or the controllers trail behind the real hands while walking.
  function placeRays() {
    for (const r of rays.values()) {
      const m = mul(rig, r.ray, new Float32Array(16));
      r.o = [m[12], m[13], m[14]]; r.d = [-m[8], -m[9], -m[10]];
      r.grip = r.hold ? mul(rig, r.hold, new Float32Array(16)) : null;
    }
  }

  function readPads(frame, focused) {
    pads.mx = pads.my = pads.snap = pads.scroll = 0;
    pads.any = false; pads.src = null;
    rays.clear();
    if (!focused) return;
    const list = [...session.inputSources].filter((s) => s.targetRayMode === 'tracked-pointer');
    const sticks = list.filter((s) => s.gamepad && !s.hand);
    pads.any = sticks.length > 0;
    for (const src of list) {
      const rp = frame.getPose(src.targetRaySpace, space);
      if (!rp) continue;
      const gp = src.gripSpace && !src.hand && frame.getPose(src.gripSpace, space);
      rays.set(src, { ray: rp.transform.matrix, hold: gp && gp.transform.matrix, o: null, d: null, grip: null });
    }
    placeRays();
    for (const src of sticks) {
      const g = src.gamepad, ax = g.axes, b = g.buttons, id = src.handedness;
      const x = stick(ax.length > 3 ? ax[2] : ax[0] || 0), y = stick(ax.length > 3 ? ax[3] : ax[1] || 0);
      const solo = sticks.length === 1;
      if (solo) { pads.my = -y; pads.snap = x; pads.scroll = y; pads.src = src; }
      else if (id === 'left') { pads.mx = x; pads.my = -y; pads.src = src; }
      else { pads.snap = x; pads.scroll = y; }
      if (edge(id + 'stick', !!(b[3] && b[3].pressed))) recenter();
      if (edge(id + 'menu', !!(b[5] && b[5].pressed))) (menu.style.display === 'none' ? openMenu : closeMenu)();
    }
    if (!activeSrc || !rays.has(activeSrc)) activeSrc = list.find((s) => s.handedness === 'right' && rays.has(s)) || list.find((s) => rays.has(s)) || null;
  }

  const buzz = (k, ms) => {
    if (!session) return;
    for (const src of session.inputSources) {
      const h = src.gamepad && src.gamepad.hapticActuators && src.gamepad.hapticActuators[0];
      if (h && h.pulse) Promise.resolve(h.pulse(k, ms)).catch(() => {});
    }
  };

  // The phone eases these moves over a few frames. In a headset that is a forced turn or shove, so blink instead.
  function takeTween() {
    const w = S.tw;
    if (!w || w.vr) return;
    w.vr = 1; w.dur = 0.001;
    R -= w.a1 - w.a0;
    lean.x = lean.z = 0;
    blink = 1;
    panel.placed = false;
  }

  function tick(dt) {
    if (S !== curS) {
      if (curS) { R = head.a - S.ang; lean.x = lean.z = 0; blink = 1; panel.placed = false; }
      curS = S; world.key = ''; hits = S.hitsTaken; jump = null;
    }
    takeTween();
    tickThanks();
    const menuUp = menu.style.display !== 'none';
    const lost = !pads.any;
    quietT = lost ? quietT + dt : 0;

    if (!panel.el && Math.abs(pads.snap) > 0.7 && !snapHeld) { snapHeld = true; snapTurn(Math.sign(pads.snap)); }
    else if (Math.abs(pads.snap) < 0.35) snapHeld = false;

    tickAim(dt, lost);
    if (!menuUp && !(lost && !S.paused) && !travel(dt)) walk(dt);
    S.ang = gaze(); S.dir = dirOf(S.ang);
    const ti = fwdTrap();
    S.dashG = ti >= 0 && dashGreen(ti) ? ti : -1;

    if (FT.open && !menuUp) { ftAcc += dt; if (ftAcc > 0.04) { ftFrame(Math.min(0.05, ftAcc)); ftAcc = 0; } }
    if (BIG && (mapAcc += dt) > 0.12) { mapAcc = 0; drawMap($('bigC').getContext('2d'), 12, 0, 0, W, H); panel.dirty = true; }
    if (S.hitsTaken !== hits) { if (S.hitsTaken > hits) buzz(0.8, 160); hits = S.hitsTaken; }

    placeRig();
    tickPanel(dt);
    tickPointer();
    tickParts(dt);
  }

  let ftAcc = 0, mapAcc = 0;

  /* Stick travel and real-world steps go through the engine's own freeMove(): point S.ang along the travel
     direction, set CTRL.fwd to the distance wanted this frame, and let step() handle walls and gates. */
  function walk(dt) {
    const free = !S.paused && !S.tw, a = gaze();
    const mag = prefs.move === 'smooth' ? Math.min(1, Math.hypot(pads.mx, pads.my)) : 0;
    let sx = 0, sy = 0, wx = 0, wy = 0, scale = 0;
    if (free) {
      if (mag > 0) {
        const dir = Math.atan2(pads.my, pads.mx), k = mag * SPEED * dt;
        const f = Math.sin(dir) * k, r = Math.cos(dir) * k;
        sx = f * Math.cos(a) - r * Math.sin(a); sy = f * Math.sin(a) + r * Math.cos(a);
      }
      wx = sx + lean.x / CELL; wy = sy + lean.z / CELL;
      const dist = Math.hypot(wx, wy), max = 1.7 * (S.phase === 2 ? 0.78 : 1) * dt;
      if (dist > 1e-6) {
        scale = Math.min(1, dist / max);
        const travel = Math.atan2(wy, wx);
        // Only a deliberate push forward may open a gate. Stepping back or leaning may not.
        const ahead = mag > 0 && Math.abs(angDiff(a, travel)) < 1.2;
        S.ang = ahead ? travel : travel + Math.PI;
        CTRL.fwd = ahead ? scale : -scale;
        const cut = Math.min(1, max / dist);
        wx *= cut; wy *= cut;
      }
    }
    const x0 = S.px, y0 = S.py, s0 = S;
    step(dt);
    CTRL.fwd = 0;
    if (!scale || S !== s0) return;
    // A blocked axis keeps its lean, so the view never fights the real head.
    if (Math.abs(S.px - x0 - wx) < 1e-6) lean.x -= (wx - sx) * CELL;
    if (Math.abs(S.py - y0 - wy) < 1e-6) lean.z -= (wy - sy) * CELL;
  }

  // ---------------------------------------------------------------- teleport

  /* A teleport is a walk the player does not see. While the view is black, step() runs along the line to the marker,
     so every cell on the way still opens its clue, card, trap or ambush, and robbers get the time a walk would take. */
  let hold = null, arc = null, jump = null, stickOut = false;
  const pace = () => 1.7 * (S.phase === 2 ? 0.78 : 1) * JUMP_STEP; // cells per step, as in freeMove()

  function tickAim(dt, lost) {
    const out = Math.hypot(pads.mx, pads.my);
    if (prefs.move === 'smooth' || lost || jump || S.paused || S.tw || panel.el) hold = null;
    else if (!hold && pads.my > 0.6 && !stickOut) hold = { src: pads.src, stick: true, t: 1 };
    else if (hold && hold.stick && out < 0.3) letGo();
    stickOut = out >= 0.3;
    if (hold) hold.t += dt;
  }

  function letGo() {
    if (arc && arc.ok) jump = { x: arc.x, y: arc.y, k: 0, fx: S.x, fy: S.y };
    hold = arc = null;
  }

  // Would a walk straight to this spot get there? The engine's own solid() answers for each step, traps included.
  function canReach(tx, ty) {
    const { x, y, t } = S, sp = pace();
    let px = S.px, py = S.py, there = false;
    for (let i = 0; i < 400; i++) {
      const dx = tx - px, dy = ty - py, d = Math.hypot(dx, dy);
      if (d < 0.02) { there = true; break; }
      const k = Math.min(1, sp / d), nx = px + dx * k, ny = py + dy * k, x0 = px, y0 = py, q = RAD * 0.7;
      S.t += JUMP_STEP;
      if (!solid(nx + Math.sign(dx) * RAD, py + q) && !solid(nx + Math.sign(dx) * RAD, py - q)) px = nx;
      if (!solid(px + q, ny + Math.sign(dy) * RAD) && !solid(px - q, ny + Math.sign(dy) * RAD)) py = ny;
      if (Math.abs(px - x0) + Math.abs(py - y0) < 1e-4) break;
      S.x = Math.floor(px); S.y = Math.floor(py);
    }
    S.x = x; S.y = y; S.t = t;
    return there;
  }

  // Walls stop the arc at any height, so it can never drop into the next corridor.
  function traceArc(ray) {
    let [x, y, z] = ray.o, vy = ray.d[1] * 7.5, wall = wallAt(x, z);
    const pts = [], h = 0.02;
    while (!wall && y > 0) {
      const nx = x + ray.d[0] * 7.5 * h, nz = z + ray.d[2] * 7.5 * h;
      if ((wall = wallAt(nx, nz))) break;
      vy -= 9.8 * h; x = nx; z = nz; y += vy * h;
      pts.push([x, Math.max(0.03, y), z]);
    }
    const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL), m = RAD + 0.04;
    const tx = clamp(x / CELL, cx + (open(cx - 1, cy) ? 0 : m), cx + 1 - (open(cx + 1, cy) ? 0 : m));
    const ty = clamp(z / CELL, cy + (open(cx, cy - 1) ? 0 : m), cy + 1 - (open(cx, cy + 1) ? 0 : m));
    const ok = !wall && trapAt(cx, cy) < 0 && Math.hypot(tx - S.px, ty - S.py) <= JUMP && canReach(tx, ty);
    return { pts, ok, wall, x: tx, y: ty, side: [ray.d[0] || 1e-6, ray.d[2]] };
  }

  function travel(dt) {
    if (!jump) return false;
    if (S.paused || S.tw) { jump = null; return false; }
    if ((jump.k += dt / 0.1) < 1) { blink = Math.max(blink, jump.k); return false; }
    blink = 1;
    const s0 = S, crowd = S.robbers.length;
    let done = false;
    for (let i = 0; i < 20 && !done; i++) {
      const dx = jump.x - S.px, dy = jump.y - S.py, d = Math.hypot(dx, dy), x0 = S.px, y0 = S.py;
      if (d < 0.02) { done = true; break; }
      S.ang = Math.atan2(dy, dx);
      CTRL.fwd = Math.min(1, d / pace());
      step(JUMP_STEP);
      CTRL.fwd = 0;
      // Anything a walker would stop for ends the jump here: a card, a hit, a new robber, or stepping up to one.
      done = S !== s0 || S.paused || !!S.tw || S.robbers.length > crowd || Math.abs(S.px - x0) + Math.abs(S.py - y0) < 1e-4 ||
        ((S.x !== jump.fx || S.y !== jump.fy) && S.robbers.some((q) => q.strike != null));
    }
    if (done) { jump = null; lean.x = lean.z = 0; buzz(0.3, 30); }
    return true;
  }

  // The marker lies on the floor, or stands against the wall that stopped the arc.
  function emitArc() {
    const c = arc.ok ? [0.35, 1, 0.55] : [1, 0.2, 0.25], end = arc.wall && arc.pts[arc.pts.length - 2];
    const o = end || [arc.x * CELL, 0.04, arc.y * CELL], l = Math.hypot(...arc.side);
    const at = (p) => end ? [o[0] - arc.side[1] / l * p[0], Math.max(0.03, o[1] + p[1]), o[2] + arc.side[0] / l * p[0]] : [o[0] + p[0], o[1], o[2] + p[1]];
    const bar = (a, b, w) => {
      const n = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / n * w, ny = (b[0] - a[0]) / n * w;
      put(...at([a[0] - nx, a[1] - ny]), ...at([b[0] - nx, b[1] - ny]), ...at([b[0] + nx, b[1] + ny]), ...at([a[0] + nx, a[1] + ny]), white, ...c, 0.95);
    };
    const rim = (i, r) => [Math.cos(i * Math.PI / 8) * r, Math.sin(i * Math.PI / 8) * r], R1 = end ? 0.16 : 0.32;
    for (const p of arc.pts) emitDot(...p, 0.012, ...c, 0.9);
    for (let i = 0; i < 16; i++) bar(rim(i, R1), rim(i + 1, R1), 0.025);
    if (arc.ok) for (let i = 0; i < 8; i++) bar(rim(i * 2, 0.09), rim(i * 2 + 2, 0.09), 0.05);
    else { bar(rim(2, R1), rim(10, R1), 0.025); bar(rim(6, R1), rim(14, R1), 0.025); }
  }

  const wallAt = (x, z) => !open(Math.floor(x / CELL), Math.floor(z / CELL));
  function wallDistance(x, z, dx, dz, max) {
    let d = 0;
    while (d < max && !wallAt(x + dx * d, z + dz * d)) d += 0.06;
    return Math.min(d, max);
  }
  const headInWall = () => [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].some(([x, z]) => wallAt(cam.x + x, cam.z + z));

  // ---------------------------------------------------------------- VR-only DOM: menu, hints, styles

  const btn = (text, cls, fn) => { const b = make('button', { className: cls, textContent: text, type: 'button' }); b.onclick = fn; return b; };
  let menuPause = false, menuState = null;
  const vigBtn = btn('', 'cbtn2', () => { prefs.vignette = !prefs.vignette; savePrefs(); menuLabels(); });
  const snapBtn = btn('', 'cbtn2', () => { prefs.snap = prefs.snap === 45 ? 30 : 45; savePrefs(); menuLabels(); });
  const moveBtn = btn('', 'cbtn2', () => { prefs.move = prefs.move === 'smooth' ? 'teleport' : 'smooth'; savePrefs(); menuLabels(); });
  const restoreBtn = btn('Restore purchases', 'cbtn2', () => restore());
  restoreBtn.hidden = true;
  const help = make('p', { className: 'qhelp' });
  const menuLabels = () => {
    moveBtn.textContent = 'Move: ' + (prefs.move === 'smooth' ? 'Smooth walk' : 'Teleport');
    help.textContent = (prefs.move === 'smooth' ? 'Left stick: walk.' : 'Push the left stick forward, or hold the trigger, to aim. Let go to jump.') +
      ' Right stick: turn. Trigger: tap things. B or Y: menu. Press a stick in to face forward.';
    vigBtn.textContent = 'Darker edges while walking: ' + (prefs.vignette ? 'On' : 'Off');
    snapBtn.textContent = 'Turn size: ' + prefs.snap + '°';
  };
  const menu = make('div', { className: 'card', id: 'questMenu' },
    make('div', { className: 'eyebrow', textContent: 'Night Run' }), make('h2', { textContent: 'Paused' }),
    btn('Keep going ▶', 'cbtn', () => closeMenu()),
    make('div', { className: 'qrow' },
      btn('🗺️ Map', 'cbtn2', () => { closeMenu(); if (!topCard()) $('mini').onclick(); }),
      btn('📖 Journal', 'cbtn2', () => { closeMenu(); if (!topCard()) openJ(); })),
    moveBtn, vigBtn, snapBtn,
    btn('Face forward again', 'cbtn2', () => { closeMenu(); recenter(); }),
    restoreBtn,
    make('div', { className: 'qrow' },
      btn('↻ Start over', 'cbtn2', () => { closeMenu(); $('rs').onclick(); }),
      btn('🏠 Home', 'cbtn2', () => { closeMenu(); goHome(); })));
  menu.style.display = 'none';
  menuLabels();

  function openMenu() {
    menuPause = S.paused; menuState = S; S.paused = true;
    menuLabels();
    menu.style.display = 'block';
  }
  function closeMenu() {
    menu.style.display = 'none';
    if (S === menuState) S.paused = menuPause;
    updBtns();
  }

  // ---------------------------------------------------------------- supporter purchase

  /* Nothing in the game is locked. Only the app installed from the Meta Store can reach this billing service, so in a
     browser none of this ever shows. The purchase gives a Journal badge and a thank-you line, and the headset
     remembers it, so both still show offline. */
  let service = null, price = '', canAsk = false, buying = false, atEnd = false, supporter = false;
  const badge = make('div', { className: 'qbadge', textContent: '🏅 Gold Supporter' });
  const endLine = make('p', { className: 'qthank', textContent: '💛 Thank you for supporting Night Run!' });
  const setSupporter = (on) => {
    supporter = on;
    badge.hidden = endLine.hidden = !on;
    try { if (on) localStorage.setItem(SUPPORTER, '1'); else localStorage.removeItem(SUPPORTER); } catch (e) { /* private mode */ }
  };
  try { supporter = localStorage.getItem(SUPPORTER) === '1'; } catch (e) { /* private mode */ }
  badge.hidden = endLine.hidden = !supporter;

  const supportBtn = btn('', 'cbtn', () => support());
  const note = make('p', { className: 'qhelp' });
  const thanks = make('div', { className: 'card', id: 'questThanks' },
    make('div', { className: 'eyebrow', textContent: 'You made it!' }), make('h2', { textContent: 'Thank you for playing!' }),
    make('p', { textContent: 'Night Run is free, all of it. Love it? You can support the makers with a one-time thank-you.' }),
    make('p', { textContent: 'It adds a gold Supporter badge to your Journal and a thank-you line here.' }),
    supportBtn, btn('No thanks', 'cbtn2', () => { thanks.style.display = 'none'; }),
    note);
  thanks.style.display = 'none';

  const owned = async () => (await service.listPurchases()).some((p) => p.itemId === SUPPORTER_SKU);

  async function openStore() {
    if (!('getDigitalGoodsService' in window)) return;
    try { service = await window.getDigitalGoodsService(BILLING); } catch (e) { return; }
    restoreBtn.hidden = false;
    // Meta wants a Mixed Ages app to ask this at every launch. 1 or CH is a child of 10 to 12, who is never shown the purchase.
    const age = Promise.resolve().then(() => service.getUserAccountAgeCategory()).catch(() => null);
    const [group, item, has] = await Promise.all([age,
      service.getDetails([SUPPORTER_SKU]).then((list) => list.find((d) => d.itemId === SUPPORTER_SKU)).catch(() => null),
      owned().catch(() => null)]);
    if (has) setSupporter(true);
    else if (has === false && item && navigator.onLine) setSupporter(false); // the store is reachable and says no, as after a refund
    if (!item) return;
    price = new Intl.NumberFormat(undefined, { style: 'currency', currency: item.price.currency }).format(item.price.value);
    canAsk = group !== 1 && !/^ch/i.test(group);
  }

  // At most once per finish, and only over the win card, so closing it carries on exactly as before.
  function tickThanks() {
    const end = S.done && shown($('cEnd'));
    if (end && !atEnd && canAsk && !supporter) {
      supportBtn.textContent = 'Support · ' + price;
      note.textContent = 'One payment. Under 18? Ask a parent or guardian first.';
      thanks.style.display = 'block';
    }
    if (!end) thanks.style.display = 'none';
    atEnd = end;
  }

  async function support() {
    if (buying) return;
    buying = true;
    note.textContent = 'Opening the store…';
    let got = false;
    try {
      const request = new PaymentRequest([{ supportedMethods: BILLING, data: { sku: SUPPORTER_SKU } }],
        { total: { label: 'Night Run Supporter', amount: { currency: 'USD', value: '0' } } }); // the store shows the real price
      const response = await request.show();
      got = !!(response.details && response.details.purchaseToken);
      if (got) setSupporter(true);
      await response.complete(got ? 'success' : 'fail');
    } catch (e) { /* closed, refused, or already bought */ }
    got = got || await owned().catch(() => false);
    buying = false;
    if (!got) { note.textContent = 'The purchase did not go through. Try again, or just keep playing.'; return; }
    setSupporter(true);
    thanks.style.display = 'none';
    snd(880, 0.3, 'sine', 0.06);
  }

  async function restore() {
    try {
      const has = await owned();
      if (has) setSupporter(true);
      toast(has ? '⭐ Supporter badge restored!' : 'No Supporter purchase found.');
    } catch (e) { toast('Could not reach the store. Try again online.'); }
  }

  const extras = [
    [$('wrap'), menu], [$('wrap'), thanks],
    [$('jr'), badge, true], [$('cEnd'), endLine, true],
    [$('cEnd'), make('div', { className: 'qgood', textContent: '⭐ Good job! ⭐' }), true],
    [$('cEnd'), btn('🏠 Home', 'cbtn2', () => goHome())],
    [$('cIntro'), help],
  ];

  document.head.append(make('style', { textContent: `
#questGo{margin-top:12px;background:#5c3e8c;border-color:#c4aafa}
#questSide{position:absolute;top:218px;right:12px;width:66px;height:44px;border-radius:999px;border:1.5px solid var(--line);background:rgba(42,13,88,.85);color:var(--gold);font-size:17px;font-weight:700;font-family:var(--sans)}
.quest-on #questGo,.quest-on #questSide,.quest-on .card .guide{display:none}
.quest-on #wrap{position:fixed;left:0;top:0;width:640px;max-width:none;height:800px;margin:0}
.quest-on .card{left:0;right:0;top:0!important;max-height:800px!important;padding:26px 26px 28px!important}
.quest-on .card h2{font-size:32px!important}.quest-on .card p,.quest-on .card p.teach{font-size:21px!important}
.quest-on .card .eyebrow{font-size:16px;margin-top:0!important}.quest-on .card small{font-size:18px}
.quest-on .card img.art{max-width:300px;width:auto!important;max-height:230px}
.quest-on .crs>div,.quest-on .slot,.quest-on #chO .tile,.quest-on .arow,.quest-on #chF.re,.quest-on #rgF.re{font-size:20px!important}
.quest-on .crs b,.quest-on .slot b{font-size:16px}.quest-on .gopt{font-size:20px;padding:16px 18px}
.quest-on .card .cbtn{font-size:23px}.quest-on .card .cbtn2{font-size:20px;padding:15px}
.quest-on .ji b{font-size:20px}.quest-on .ji p{font-size:17px!important}.quest-on .jd{font-size:16px}
.quest-on #bigC{width:560px;height:560px}.quest-on .mleg{font-size:17px}.quest-on #mx{width:560px!important}
.quest-on #ftSc{width:351px}.quest-on .ftc canvas{max-width:120px}
.quest-on .ftn,.quest-on .ftcap,.quest-on .ftst,.quest-on .ftchip{font-size:17px}.quest-on .ftfrom,.quest-on #ftRes,.quest-on #ftPill{font-size:15px}
.quest-on #ftTxt{font-size:20px}.quest-on #ftTxt small{font-size:17px}.quest-on #ftMsg h2{font-size:30px}.quest-on #ftMsg p{font-size:22px}
.qrow{display:flex;gap:12px}.qgood{font-family:var(--serif);font-size:44px;font-weight:700;color:var(--gold);line-height:1.2}
.qbadge{align-self:flex-start;margin:0 0 10px;padding:8px 22px;border-radius:999px;background:var(--gold);color:#2a1c08;font-weight:700;font-size:22px}
.qbadge[hidden],.card [hidden]{display:none}.card p.qthank{color:var(--gold);font-weight:700}
.card p.qhelp{color:var(--gold);font-size:18px!important;margin:14px 0 0}` }));

  const goBtn = btn('🥽 Play in Quest', 'cbtn2', () => enter(false));
  goBtn.id = 'questGo';
  $('cIntro').append(goBtn);
  const sideBtn = btn('VR', '', () => enter(false));
  sideBtn.id = 'questSide';
  sideBtn.setAttribute('aria-label', 'Play in Quest');
  $('jb').after(sideBtn);

  // ---------------------------------------------------------------- cards on a panel

  const panel = { el: null, placed: false, dirty: false, since: 0, painted: 0, away: 0, x: 0, y: 0, z: 0, ux: 1, uz: 0, w: 1, h: 1, left: 0, top: 0, k: 0.002, hits: [], scroller: null, hover: null };
  const cardEls = [...document.querySelectorAll('.card')];
  const watcher = new MutationObserver(() => { panel.dirty = true; });
  const shown = (el) => el.style.display && el.style.display !== 'none';

  function topCard() {
    if (shown(menu)) return menu;
    if (shown(thanks)) return thanks;
    if (shown($('jr'))) return $('jr');
    if (shown($('mapBig'))) return $('mapBig');
    if (FT.open) return $('cFT');
    for (let i = cardEls.length - 1; i >= 0; i--) if (shown(cardEls[i])) return cardEls[i];
    return null;
  }

  function placePanel() {
    const a = gaze();
    panel.placed = true; panel.away = 0;
    panel.x = cam.x + Math.cos(a) * PANEL_DIST; panel.z = cam.z + Math.sin(a) * PANEL_DIST;
    panel.y = clamp(cam.y - 0.06, 0.95, 1.9);
    panel.ux = -Math.sin(a); panel.uz = Math.cos(a);
  }

  function tickPanel(dt) {
    const el = topCard(), now = performance.now();
    if (el !== panel.el) {
      release();
      watcher.disconnect();
      if (!panel.el) panel.since = now;
      panel.el = el; panel.hits = []; panel.hover = null; panel.painted = 0;
      if (!el) { panel.placed = false; return; }
      watcher.observe(el, { subtree: true, childList: true, characterData: true, attributes: true });
      panel.dirty = true;
    }
    if (!el) return;
    if (!panel.placed) placePanel();
    // Turned well away from an open card: bring it back round rather than leave the player facing a dark maze.
    const off = Math.abs(angDiff(gaze(), Math.atan2(panel.z - cam.z, panel.x - cam.x)));
    panel.away = off > 1.05 ? panel.away + dt : 0;
    if (panel.away > 0.7) placePanel();
    if (panel.scroller && Math.abs(pads.scroll) > 0) { panel.scroller.scrollTop += pads.scroll * 700 * dt; panel.dirty = true; }
    if (panel.dirty && now - panel.painted > (FT.open ? 80 : 50)) paintPanel(now);
  }

  const pc = document.createElement('canvas'), px = pc.getContext('2d');

  function paintPanel(now) {
    const r = panel.el.getBoundingClientRect(), k = 2;
    panel.dirty = false; panel.painted = now;
    panel.left = r.left; panel.top = r.top;
    panel.k = Math.min(1.35 / r.width, 1.4 / r.height);
    panel.w = r.width * panel.k; panel.h = r.height * panel.k;
    pc.width = Math.ceil(r.width * k); pc.height = Math.ceil(r.height * k);
    px.setTransform(k, 0, 0, k, -r.left * k, -r.top * k);
    panel.hits = []; panel.scroller = null;
    paintEl(panel.el, { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom });
    const sc = panel.scroller;
    if (sc) {
      const b = sc.getBoundingClientRect(), f = sc.clientHeight / sc.scrollHeight, h = b.height - 40;
      px.fillStyle = 'rgba(255,246,232,.2)'; px.beginPath(); px.roundRect(b.right - 12, b.top + 20, 7, h, 4); px.fill();
      px.fillStyle = '#ffcc33'; px.beginPath(); px.roundRect(b.right - 12, b.top + 20 + h * sc.scrollTop / sc.scrollHeight, 7, h * f, 4); px.fill();
    }
    uploadCanvas(tex.panel, pc);
  }

  function paintEl(el, clip) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return;
    const r = el.getBoundingClientRect();
    px.save();
    px.globalAlpha *= +cs.opacity;
    const rad = cs.borderTopLeftRadius.endsWith('%') ? r.width * parseFloat(cs.borderTopLeftRadius) / 100 : parseFloat(cs.borderTopLeftRadius) || 0;
    const path = (g) => { px.beginPath(); px.roundRect(r.left + g, r.top + g, Math.max(0, r.width - 2 * g), Math.max(0, r.height - 2 * g), clamp(rad - g, 0, Math.min(r.width, r.height) / 2)); };
    const lip = /^(rgba?\([^)]+\)) 0px (\d+)px 0px 0px/.exec(cs.boxShadow);
    if (lip) { px.save(); px.translate(0, +lip[2]); px.fillStyle = lip[1]; path(0); px.fill(); px.restore(); }
    if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') { px.fillStyle = cs.backgroundColor; path(0); px.fill(); }
    const at = cs.backgroundImage.lastIndexOf('linear-gradient(');
    if (at >= 0) {
      const stops = [...cs.backgroundImage.slice(at).matchAll(/(rgba?\([^)]+\))(?: ([\d.]+)%)?/g)];
      const g = px.createLinearGradient(0, r.top, 0, r.bottom);
      stops.forEach((m, i) => g.addColorStop(m[2] ? clamp(m[2] / 100, 0, 1) : i / Math.max(1, stops.length - 1), m[1]));
      px.fillStyle = g; path(0); px.fill();
    }
    const bw = parseFloat(cs.borderTopWidth);
    if (bw && cs.borderTopStyle !== 'none') {
      px.strokeStyle = cs.borderTopColor; px.lineWidth = bw;
      px.setLineDash(cs.borderTopStyle === 'dashed' ? [7, 5] : []);
      path(bw / 2); px.stroke(); px.setLineDash([]);
    }
    let box = clip;
    if (cs.overflowY !== 'visible') {
      path(bw); px.clip();
      box = { x0: Math.max(clip.x0, r.left), y0: Math.max(clip.y0, r.top), x1: Math.min(clip.x1, r.right), y1: Math.min(clip.y1, r.bottom) };
      if (!panel.scroller && /auto|scroll/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 4) panel.scroller = el;
    }
    if (el.tagName === 'IMG') {
      if (el.complete && el.naturalWidth) { if (rad) { path(0); px.clip(); } px.drawImage(el, r.left, r.top, r.width, r.height); }
      else if (!el.complete) el.addEventListener('load', () => { panel.dirty = true; }, { once: true });
    } else if (el.tagName === 'CANVAS') {
      if (el.width && el.height) px.drawImage(el, r.left, r.top, r.width, r.height);
    } else {
      for (const n of el.childNodes) {
        if (n.nodeType === 3) paintText(n, cs);
        else if (n.nodeType === 1) paintEl(n, box);
      }
    }
    if ((el.tagName === 'BUTTON' && !el.disabled) || (el.tagName === 'CANVAS' && el.closest('.ftc'))) {
      const h = { el, x0: Math.max(r.left, box.x0), y0: Math.max(r.top, box.y0), x1: Math.min(r.right, box.x1), y1: Math.min(r.bottom, box.y1) };
      if (h.x1 > h.x0 && h.y1 > h.y0) panel.hits.push(h);
    }
    px.restore();
  }

  const range = document.createRange();
  function paintText(node, cs) {
    const text = node.data;
    if (!text.trim()) return;
    px.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    px.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    px.fillStyle = cs.color; px.textAlign = 'left'; px.textBaseline = 'alphabetic';
    const up = cs.textTransform === 'uppercase', word = /\S+/g;
    let m;
    while ((m = word.exec(text))) {
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      const r = range.getClientRects()[0];
      if (!r) continue;
      const w = up ? m[0].toUpperCase() : m[0], f = px.measureText(w);
      const asc = f.fontBoundingBoxAscent, desc = f.fontBoundingBoxDescent;
      px.fillText(w, r.left, r.top + (r.height - asc - desc) / 2 + asc);
    }
  }

  // ---------------------------------------------------------------- controller rays

  let press = null, aim = null;

  function onPanel(ray) {
    const nx = -panel.uz, nz = panel.ux; // points away from the player
    const dn = ray.d[0] * -nx + ray.d[2] * -nz;
    const cn = (panel.x - ray.o[0]) * -nx + (panel.z - ray.o[2]) * -nz;
    if (Math.abs(dn) < 1e-4 || cn / dn <= 0) return null;
    const t = cn / dn, x = ray.o[0] + ray.d[0] * t, y = ray.o[1] + ray.d[1] * t, z = ray.o[2] + ray.d[2] * t;
    const u = (x - panel.x) * panel.ux + (z - panel.z) * panel.uz, v = panel.y - y;
    return { t, x, y, z, inside: Math.abs(u) <= panel.w / 2 && Math.abs(v) <= panel.h / 2,
      cx: panel.left + (u + panel.w / 2) / panel.k, cy: panel.top + (v + panel.h / 2) / panel.k };
  }

  function hitAt(p) {
    if (!p || !p.inside) return null;
    for (let i = panel.hits.length - 1; i >= 0; i--) {
      const h = panel.hits[i];
      if (p.cx >= h.x0 && p.cx <= h.x1 && p.cy >= h.y0 && p.cy <= h.y1) return h;
    }
    return null;
  }

  const send = (type, el, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));

  function release() {
    if (press) { send('pointercancel', press.el, press.x, press.y); press = null; }
  }

  function tickPointer() {
    const card = !!panel.el;
    while (downs.length) {
      const [down, src] = downs.shift(), ray = rays.get(src);
      if (!down && hold && !hold.stick && hold.src === src) { letGo(); continue; }
      if (!ray) { if (!down && press && press.src === src) release(); continue; }
      if (down) {
        activeSrc = src;
        if (!card) {
          if (!act(aimAt(ray), ray) && !hold) hold = { src, stick: false, t: 0 };
          continue;
        }
        if (performance.now() - panel.since < 350) continue; // a card that just popped up should not eat a stray tap
        const p = onPanel(ray), h = hitAt(p);
        if (h && !press) { press = { el: h.el, src, x: p.cx, y: p.cy, drag: h.el.tagName === 'CANVAS' }; send('pointerdown', h.el, p.cx, p.cy); }
      } else if (press && press.src === src) {
        const p = onPanel(ray), pr = press, h = hitAt(p);
        press = null;
        const end = pr.drag && p ? [p.cx, p.cy] : [pr.x, pr.y];
        send('pointerup', pr.el, end[0], end[1]);
        const near = p && Math.hypot(p.cx - pr.x, p.cy - pr.y) < JITTER;
        if (pr.el.tagName === 'BUTTON' && (near || (h && h.el === pr.el))) pr.el.click();
        panel.dirty = true;
      }
    }
    if (press) {
      const ray = rays.get(press.src), p = ray && onPanel(ray);
      if (p && !press.drag && Math.hypot(p.cx - press.x, p.cy - press.y) > JITTER) press.drag = true;
      if (p && press.drag) send('pointermove', press.el, p.cx, p.cy);
    }
    const ray = activeSrc && rays.get(activeSrc);
    const h = card && ray ? hitAt(onPanel(ray)) : null;
    if ((h && h.el) !== (panel.hover && panel.hover.el) && h) buzz(0.15, 12);
    panel.hover = h;
    aim = !card && ray ? aimAt(ray) : null;
  }

  const REACH = { robber: 4.5, lamp: 4.5, crank: 4.5, gem: 2.6, coin: 9, art: 9, part: 9 };
  const RANK = { robber: 0, lamp: 1, crank: 1, gem: 1, coin: 2, art: 2, part: 2 };

  function clearTo(x, y) {
    const dx = x - S.px, dy = y - S.py, n = Math.ceil(Math.hypot(dx, dy) / 0.15);
    for (let i = 1; i < n; i++) if (!open(Math.floor(S.px + dx * i / n), Math.floor(S.py + dy * i / n))) return false;
    return true;
  }

  function aimAt(ray) {
    let best = null, bs = 1e9;
    for (let i = 0; i < nSprites; i++) {
      const s = sprites[i];
      if (!s.kind || s.dist > REACH[s.kind] * CELL) continue;
      const vx = s.x - ray.o[0], vy = s.y + s.h / 2 - ray.o[1], vz = s.z - ray.o[2];
      const t = vx * ray.d[0] + vy * ray.d[1] + vz * ray.d[2];
      if (t < 0) continue;
      const ox = Math.hypot(vx - ray.d[0] * t, vz - ray.d[2] * t), oy = Math.abs(vy - ray.d[1] * t), pad = 0.1 + 0.03 * t;
      if (ox > Math.max(0.15, s.w / 2) + pad || oy > s.h / 2 + pad) continue;
      const score = RANK[s.kind] * 100 + s.dist;
      if (score < bs && clearTo(s.mx, s.my)) { bs = score; best = s; }
    }
    return best;
  }

  // True when the trigger did something. Otherwise, holding it aims a teleport.
  function act(s, ray) {
    if (S.paused || S.tw) return true;
    const smooth = prefs.move === 'smooth';
    S.taps++;
    if (s && (smooth || RANK[s.kind] < 2)) {
      // tapAt() picks from the sprites the flat renderer drew last. Hand it exactly the one the ray is on.
      const b = cv.getBoundingClientRect();
      S.rects = [{ kind: s.kind, ref: s.ref, x0: 0, y0: 0, x1: RW, y1: RH, d: 1 }];
      sparkAt = [s.x, s.y + s.h / 2, s.z];
      tapAt(b.left + b.width / 2, b.top + b.height / 2);
      S.rects = [];
      buzz(0.4, 40);
      return true;
    }
    const len = Math.hypot(ray.d[0], ray.d[2]), floor = !smooth && ray.d[1] < 0 ? -ray.o[1] / ray.d[1] * len / CELL : 9;
    if (len < 0.2) return false;
    for (let t = 0; t < 5; t += 0.05) {
      const x = Math.floor(ray.o[0] / CELL + ray.d[0] / len * t), y = Math.floor(ray.o[2] / CELL + ray.d[2] / len * t);
      if (open(x, y)) continue;
      const c = MAP[y] && MAP[y][x];
      if (!c || !'KRJ'.includes(c) || t > floor || (t > 2.3 && !smooth)) return false;
      if (t > 2.3) toast('Walk closer! 🧱');
      else if (c === 'K') breakK(x, y);
      else if (c === 'R') openGate(GATEK[x + ',' + y]);
      else openFT();
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- sparkles

  const parts = [];
  let sparkAt = null;
  function tickParts(dt) {
    if (S.sparks.length) {
      const a = gaze(), at = sparkAt || [cam.x + Math.cos(a) * 1.7, cam.y - 0.1, cam.z + Math.sin(a) * 1.7];
      for (const s of S.sparks.slice(0, 40)) {
        if (parts.length > 90) break;
        const q = Math.random() * 6.283, v = 0.4 + Math.random() * 1.1;
        parts.push({ x: at[0], y: at[1], z: at[2], vx: Math.cos(q) * v, vy: 0.3 + Math.random() * 1.4, vz: Math.sin(q) * v, l: 1, c: s.c.split(',').map((n) => n / 255) });
      }
      S.sparks.length = 0;
    }
    sparkAt = null;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if ((p.l -= dt * 1.1) <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 2.2 * dt;
    }
  }

  // ---------------------------------------------------------------- WebGL

  let gl = null, glCanvas = null;
  const tex = {}, progs = {};
  const world = { vao: null, vbo: null, ibo: null, key: '', cells: [], count: 0, at: -1 };
  const dyn = { vao: null, vbo: null, data: new Float32Array(1400 * 4 * STRIDE), n: 0 };
  const sky = { vao: null, count: 0 };

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, '#version 300 es\nprecision highp float;precision mediump sampler2DArray;\n' + src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    ['p', 'uv', 'layer', 'col'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }

  const VS_IN = 'layout(location=0) in vec3 p;layout(location=1) in vec2 uv;layout(location=2) in float layer;layout(location=3) in vec4 col;';

  async function initGL() {
    if (gl && !gl.isContextLost()) { await gl.makeXRCompatible(); return; }
    glCanvas = make('canvas', { width: 640, height: 360 });
    gl = glCanvas.getContext('webgl2', { xrCompatible: true, antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    await gl.makeXRCompatible();
    progs.world = program(VS_IN + 'uniform mat4 vp;uniform vec3 eye;out vec3 t;out vec3 c;out vec4 r;void main(){t=vec3(uv,layer);c=col.rgb;r=vec4((p-eye)/' + CELL + ',col.a);gl_Position=vp*vec4(p,1.);}',
      'uniform sampler2DArray tx;uniform vec3 fog;uniform float dim;uniform float clear;in vec3 t;in vec3 c;in vec4 r;out vec4 o;void main(){float d=length(r.xyz);float l=min(1.35,1.25/(1.+d*d*.09)+.12+r.w);float f=exp(-d*.16);o=vec4((texture(tx,t).rgb*c*l*f+fog*(1.-f))*dim*smoothstep(clear,clear+.4,d*' + CELL + '),1.);}');
    progs.dyn = program(VS_IN + 'uniform mat4 vp;uniform vec3 off;uniform vec3 eye;out vec3 t;out vec4 c;out vec3 r;void main(){t=vec3(uv,layer);c=col;r=p+off-eye;gl_Position=vp*vec4(p+off,1.);}',
      'uniform sampler2DArray tx;uniform float dim;uniform float clear;in vec3 t;in vec4 c;in vec3 r;out vec4 o;void main(){vec4 k=texture(tx,t);o=vec4(k.rgb*c.rgb*dim*smoothstep(clear,clear+.4,length(r)),k.a)*c.a;if(o.a<.004)discard;}');
    progs.quad = program('uniform mat4 vp;uniform vec3 at;uniform vec3 ux;uniform vec3 uy;out vec2 t;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);t=vec2(q.x,1.-q.y);gl_Position=vp*vec4(at+ux*(q.x-.5)+uy*(q.y-.5),1.);}',
      'uniform sampler2D tx;uniform float alpha;in vec2 t;out vec4 o;void main(){o=texture(tx,t)*alpha;}');
    progs.veil = program('uniform vec4 xf;uniform float ring;out float k;void main(){float a=float(gl_VertexID>>1)*0.19634954;float inner=float(gl_VertexID&1);k=ring>0.?1.-inner:1.;float r=inner>0.?(ring>0.?.55:0.):(ring>0.?1.05:6.);gl_Position=vec4(vec2(cos(a),sin(a))*r*xf.xy+xf.zw,0.,1.);}',
      'uniform vec4 c;in float k;out vec4 o;void main(){float a=c.a*k;o=vec4(c.rgb*a,a);}');
    progs.outer = program('uniform vec4 xf;void main(){float a=float(gl_VertexID>>1)*0.19634954;float r=(gl_VertexID&1)>0?1.05:6.;gl_Position=vec4(vec2(cos(a),sin(a))*r*xf.xy+xf.zw,0.,1.);}',
      'uniform vec4 c;out vec4 o;void main(){o=vec4(c.rgb*c.a,c.a);}');
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    buildWallTextures();
    buildSpriteTextures();
    for (const k of ['panel', 'toast', 'hud']) tex[k] = gl.createTexture();
    world.vbo = gl.createBuffer(); world.ibo = gl.createBuffer(); world.vao = vertexArray(world.vbo, world.ibo);
    dyn.vbo = gl.createBuffer(); dyn.vao = vertexArray(dyn.vbo, quadIndex(1400));
    gl.bindBuffer(gl.ARRAY_BUFFER, dyn.vbo); gl.bufferData(gl.ARRAY_BUFFER, dyn.data.byteLength, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);
    world.key = '';
    buildSky();
  }

  function quadIndex(n) {
    const a = new Uint16Array(n * 6);
    for (let i = 0; i < n; i++) a.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const b = gl.createBuffer();
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW);
    return b;
  }

  function vertexArray(vbo, ibo) {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    [[3, 0], [2, 12], [1, 20], [4, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bindVertexArray(null);
    return v;
  }

  function arrayTexture(size, layers) {
    const t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY;
    gl.bindTexture(T, t);
    gl.texStorage3D(T, Math.log2(size) + 1, gl.RGBA8, size, size, layers);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  }

  const SECS = SECC.length, L_G = SECS * 2, L_R = L_G + 1, L_J = L_G + 2, L_TILE = L_G + 3, L_FLAT = L_G + 4;

  // The same procedural bricks and gates the phone draws, one texture layer each.
  function buildWallTextures() {
    const T = gl.TEXTURE_2D_ARRAY, n = TEXS, img = new ImageData(n, n), buf = img.data;
    tex.walls = arrayTexture(n, L_FLAT + 1);
    const put = (l) => gl.texSubImage3D(T, 0, 0, 0, l, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, img);
    const wall = (l, src) => {
      for (let i = 0; i < n * n; i++) {
        const v = (Math.floor(i / n) + 0.5) / n, ao = v > 0.8 ? 1 - (v - 0.8) * 1.2 : 1;
        for (let k = 0; k < 3; k++) buf[i * 4 + k] = src[i * 3 + k] * ao;
        buf[i * 4 + 3] = 255;
      }
      put(l);
    };
    for (let s = 0; s < SECS; s++) { wall(s, getTex(s, false, false, false, false)); wall(SECS + s, getTex(s, true, false, false, false)); }
    wall(L_G, getTex(0, false, true, false, false)); wall(L_R, getTex(0, false, false, true, false)); wall(L_J, getTex(0, false, false, false, true));
    for (let i = 0; i < n * n; i++) buf.fill(((i % n) >> 4) + (Math.floor(i / n) >> 4) & 1 ? 255 : 236, i * 4, i * 4 + 4);
    put(L_TILE);
    put((buf.fill(255), L_FLAT));
    gl.generateMipmap(T);
  }

  const spriteLayer = new Map(), waiting = [];
  let spriteSlots = 0, white = 0;
  const sc = make('canvas', { width: 256, height: 256 }), sx2 = sc.getContext('2d');

  function buildSpriteTextures() {
    const all = [...Object.values(SPR), ...Object.values(ICON), COINSPR, ARROW, CAVE, ...SIGNSPR, WHEELSPR, HANDLESPR, CRANKSPR];
    spriteLayer.clear(); waiting.length = 0; spriteSlots = 0;
    tex.sprites = arrayTexture(256, all.length + 1);
    for (const im of all) { spriteLayer.set(im, spriteSlots++); waiting.push(im); }
    white = spriteSlots;
    sx2.fillStyle = '#fff'; sx2.fillRect(0, 0, 256, 256);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, white, 256, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, sc);
    uploadSprites(true);
  }

  const ready = (im) => im.tagName === 'CANVAS' || (im.complete && im.naturalWidth > 0);
  function uploadSprites(force) {
    let n = 0;
    for (let i = waiting.length - 1; i >= 0; i--) {
      const im = waiting[i];
      if (!ready(im)) continue;
      if (!n) gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.sprites);
      sx2.clearRect(0, 0, 256, 256); sx2.drawImage(im, 0, 0, 256, 256);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, spriteLayer.get(im), 256, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, sc);
      waiting.splice(i, 1); n++;
    }
    if (n || force) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.sprites); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
  }

  function uploadCanvas(t, c) {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  function buildSky() {
    const v = [], C = [[0, 255, 107, 154], [9, 200, 107, 255], [34, 58, 20, 128], [90, 18, 6, 46]], N = 20;
    const at = (el, az) => { const e = el * Math.PI / 180, q = az / N * 2 * Math.PI; return [Math.cos(e) * Math.cos(q) * 60, Math.sin(e) * 60, Math.cos(e) * Math.sin(q) * 60]; };
    const vert = (p, c, a) => v.push(p[0], p[1], p[2], 0.5, 0.5, white, c[0] / 255, c[1] / 255, c[2] / 255, a);
    for (let i = 0; i < C.length - 1; i++) for (let j = 0; j < N; j++) {
      const a = C[i], b = C[i + 1];
      [[a, j], [a, j + 1], [b, j + 1], [b, j]].forEach(([c, k]) => vert(at(c[0], k), c.slice(1), 1));
    }
    let seed = 11;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 140; i++) {
      const el = 14 + rnd() * 70, az = rnd() * N, s = 0.12 + rnd() * 0.16, k = s / 60 * 180 / Math.PI, w = k / 360 * N / Math.cos(el * Math.PI / 180), a = 0.4 + rnd() * 0.6;
      [[el - k, az - w], [el - k, az + w], [el + k, az + w], [el + k, az - w]].forEach(([e, z]) => vert(at(e, z), [255, 255, 255], a));
    }
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    sky.count = v.length / STRIDE / 4 * 6;
    sky.vao = vertexArray(b, quadIndex(v.length / STRIDE / 4));
  }

  // Walls only where the engine says a cell is shut, so an opened gate or a broken wall disappears here too.
  function buildWorld() {
    const v = [];
    world.cells = [];
    const lamps = [...S.lit].map((i) => LAMPS[i]);
    const glow = (x, z) => lamps.reduce((g, l) => g + 0.9 / (1 + ((l.x + 0.75 - x) ** 2 + (l.y + 0.25 - z) ** 2) * 1.2), 0);
    const quad = (ps, layer, r, g, b) => ps.forEach(([x, y, z], i) => v.push(x * CELL, y, z * CELL, i === 1 || i === 2 ? 1 : 0, i < 2 ? 1 : 0, layer, r, g, b, glow(x, z)));
    const gold = (k) => S.gold.has(k) || S.pgold.has(k);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!open(x, y)) continue;
      const first = v.length / STRIDE / 4, n = open(x, y - 1), e = open(x + 1, y), s = open(x, y + 1), w = open(x - 1, y);
      const side = [[x, y, x + 1, y, x, y - 1], [x + 1, y, x + 1, y + 1, x + 1, y], [x + 1, y + 1, x, y + 1, x, y + 1], [x, y + 1, x, y, x - 1, y]];
      [n, e, s, w].forEach((isOpen, d) => {
        if (isOpen) return;
        const [ax, az, bx, bz, cx, cy] = side[d], c = MAP[cy] && MAP[cy][cx], sec = SECA[y * W + x], k = d % 2 ? 1 : 0.88;
        const l = c === 'K' ? SECS + sec : c === 'G' ? L_G : c === 'R' ? L_R : c === 'J' ? L_J : sec;
        quad([[ax, 0, az], [bx, 0, bz], [bx, WALL, bz], [ax, WALL, az]], l, k, k, k);
      });
      const rc = gold(x + ',' + y) ? [255, 208, 40] : ROAD[DSA[y * W + x]], cut = [0, 0.2, 0.8, 1];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const road = (i === 1 && j === 1) || (j === 1 && (i ? e : w)) || (i === 1 && (j ? s : n)), c = road ? rc : [70, 34, 130];
        const x0 = x + cut[i], x1 = x + cut[i + 1], z0 = y + cut[j], z1 = y + cut[j + 1];
        quad([[x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]], road ? L_TILE : L_FLAT, c[0] / 255, c[1] / 255, c[2] / 255);
      }
      world.cells.push({ x, y, first, n: v.length / STRIDE / 4 - first, d: 0 });
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, world.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    world.at = -1;
  }

  // Near cells first, so hidden walls behind them cost no shading. Cells lost in the fog are skipped.
  const index = new Uint16Array(65536 / 4 * 6);
  function orderWorld() {
    let n = 0;
    for (const c of world.cells) c.d = (c.x + 0.5 - S.px) ** 2 + (c.y + 0.5 - S.py) ** 2;
    world.cells.sort((a, b) => a.d - b.d);
    for (const c of world.cells) {
      if (c.d > 400) break;
      for (let q = c.first; q < c.first + c.n; q++) { const i = q * 4; index[n++] = i; index[n++] = i + 1; index[n++] = i + 2; index[n++] = i; index[n++] = i + 2; index[n++] = i + 3; }
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, world.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index.subarray(0, n), gl.DYNAMIC_DRAW);
    world.count = n;
  }

  // ---------------------------------------------------------------- moving things

  const sprites = [], order = [];
  let nSprites = 0;

  // mode 0: stands up and faces the player. 1: lies on the floor, turned to rot. 2: fixed upright side, turned to rot.
  function sprite(im, mx, my, h, y, o) {
    const s = sprites[nSprites] || (sprites[nSprites] = {});
    order[nSprites++] = s;
    const iw = im ? im.naturalWidth || im.width : 1, ih = im ? im.naturalHeight || im.height : 1;
    s.x = mx * CELL; s.z = my * CELL; s.mx = mx; s.my = my; s.h = h; s.y = y; s.w = (o && o.w) || h * iw / ih * ((o && o.sx) || 1);
    s.layer = im ? spriteLayer.get(im) : white;
    s.mode = (o && o.mode) || 0; s.rot = (o && o.rot) || 0; s.kind = (o && o.kind) || null; s.ref = o ? o.ref : null;
    s.r = (o && o.r) || 1; s.g = (o && o.g) || 1; s.b = (o && o.b) || 1;
    s.dist = Math.hypot(s.x - cam.x, s.z - cam.z);
    const d = s.dist / CELL;
    s.a = ((o && o.a) || 1) * (o && o.bright ? 1 : Math.max(0.15, 1 - (1 - Math.exp(-d * 0.16)) * 0.9));
    if (s.mode === 0 && s.kind === 'robber' && s.dist < 0.95) {
      // A robber in your own cell stays an arm's length away instead of inside your head.
      const a = s.dist > 0.2 ? Math.atan2(s.z - cam.z, s.x - cam.x) : gaze();
      s.x = cam.x + Math.cos(a) * 0.95; s.z = cam.z + Math.sin(a) * 0.95; s.dist = 0.95;
    } else if (s.mode === 0) s.a *= clamp((s.dist - 0.3) / 0.6, 0, 1);
    if (d > 15 || s.a < 0.02) nSprites--;
    return s;
  }

  const spots = new Map();
  const spot = (k) => { let v = spots.get(k); if (!v) { v = k.split(',').map(Number); spots.set(k, v); } return v; };

  // Mirrors the sprite list in render(). Sizes there are fractions of the wall height.
  function buildSprites() {
    const t = S.t, V = WALL;
    nSprites = 0;
    S.robbers.forEach((r, i) => { if (!r.gone) sprite(SPR.robber, r.px, r.py, 0.72 * V, Math.abs(Math.sin(t * 6 + i)) * 0.06 * V, { kind: 'robber', ref: r }); });
    if (S.phase === 1) sprite(SPR.man, HURT.x + 0.5, HURT.y + 0.5, 0.55 * V, 0);
    GOALS.forEach((q) => sprite(q.d === 2 ? SPR.tomb : q.d === 3 ? SPR.obs : CAVE, q.x + 0.5, q.y + 0.5, (q.d === 3 ? 0.95 : 0.7) * V, 0, { bright: 1 }));
    SIGNS.forEach((q) => sprite(SIGNSPR[q.d], q.x + 0.5, q.y + 0.5, 0.2 * V, 0.72 * V, { bright: 1 }));
    ART.forEach((a) => { if (!S.found.has(a.id)) sprite(ICON[a.icon], a.x + 0.5, a.y + 0.5, 0.42 * V, (0.2 + Math.sin(t * 2.6 + a.x) * 0.03) * V, { kind: 'art', ref: a.id, bright: 1 }); });
    sprite(SPR.inn, INN.x + 0.85, INN.y + 0.5, 0.62 * V, 0, { bright: 1 });
    COINS.forEach((c) => { const k = c[0] + ',' + c[1]; if (!S.coins.has(k)) sprite(COINSPR, c[0] + 0.5, c[1] + 0.5, 0.3 * V, (0.28 + Math.sin(t * 3 + c[1]) * 0.03) * V, { kind: 'coin', ref: k, bright: 1, sx: Math.max(0.15, Math.abs(Math.cos(t * 2.2 + c[0]))) }); });
    S.sp.forEach((k) => { const q = spot(k); sprite(SPR.gem, q[0] + 0.5, q[1] + 0.5, 0.17 * V, (0.32 + Math.sin(t * 3 + q[0]) * 0.03) * V, { kind: 'gem', ref: k }); });
    PARTS.forEach((p) => { if (!havePart(p.id)) sprite(p.k === 'w' ? WHEELSPR : HANDLESPR, p.x + 0.5, p.y + 0.5, 0.36 * V, (0.22 + Math.sin(t * 2.8 + p.x) * 0.03) * V, { kind: 'part', ref: p.id, bright: 1 }); });
    if (PG.ftOpen) sprite(CRANKSPR, JFRONT.x + 0.5, JFRONT.y + 0.5, 0.32 * V, (0.4 + Math.sin(t * 2) * 0.02) * V, { kind: 'crank', ref: 0, bright: 1 });
    LAMPS.forEach((l, i) => { const on = S.lit.has(i); sprite(on ? SPR.lampOn : SPR.lampOff, l.x + 0.75, l.y + 0.25, 0.95 * V, 0, { kind: on ? null : 'lamp', ref: i }); });
    TRAPS.forEach((p, i) => {
      const go = dashGreen(i), y = trapH(i, t) * 0.92 * V, wob = trapState(i, t) === 'warn' ? Math.sin(t * 60) * 0.02 : 0;
      sprite(null, p.x + 0.5, p.y + 0.5, 1.5, 0.02, { mode: 1, w: 1.5, a: 0.55, bright: 1, r: go ? 0.24 : 1, g: go ? 0.8 : 0.35, b: go ? 0.48 : 0.45 });
      for (let k = 0; k < 4; k++) { const q = k * Math.PI / 2; sprite(SPR.block, p.x + 0.5 + Math.cos(q) * 0.36 + wob, p.y + 0.5 + Math.sin(q) * 0.36, 3 * V, y, { mode: 2, rot: q, w: 0.72 * CELL * 1.45 }); }
    });
    if (S.hint) {
      const hx = S.hint.x + 0.5, hy = S.hint.y + 0.5;
      if (Math.hypot(hx - S.px, hy - S.py) > 0.6) sprite(ARROW, hx, hy, 0.95, 0.05 + (Math.sin(t * 5) + 1) * 0.03, { mode: 1, w: 0.95, rot: Math.atan2(hy - S.py, hx - S.px), bright: 1 });
    }
    order.length = nSprites;
    order.sort((a, b) => (b.mode === 1) - (a.mode === 1) || b.dist - a.dist);
  }

  function put(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, layer, r, g, b, a) {
    if (dyn.n >= 1400) return;
    const o = dyn.n++ * 4 * STRIDE, d = dyn.data;
    const v = (i, x, y, z, u, w) => { const j = o + i * STRIDE; d[j] = x; d[j + 1] = y; d[j + 2] = z; d[j + 3] = u; d[j + 4] = w; d[j + 5] = layer; d[j + 6] = r; d[j + 7] = g; d[j + 8] = b; d[j + 9] = a; };
    v(0, x0, y0, z0, 0, 1); v(1, x1, y1, z1, 1, 1); v(2, x2, y2, z2, 1, 0); v(3, x3, y3, z3, 0, 0);
  }

  function emitSprite(s) {
    const lit = aim === s ? 1.35 : 1;
    if (s.mode === 1) {
      const fx = Math.cos(s.rot) * s.h / 2, fz = Math.sin(s.rot) * s.h / 2, rx = -Math.sin(s.rot) * s.w / 2, rz = Math.cos(s.rot) * s.w / 2;
      put(s.x - fx - rx, s.y, s.z - fz - rz, s.x - fx + rx, s.y, s.z - fz + rz, s.x + fx + rx, s.y, s.z + fz + rz, s.x + fx - rx, s.y, s.z + fz - rz, s.layer, s.r, s.g, s.b, s.a);
      return;
    }
    let nx = cam.x - s.x, nz = cam.z - s.z;
    if (s.mode === 2) { nx = Math.cos(s.rot); nz = Math.sin(s.rot); }
    const l = Math.hypot(nx, nz) || 1, rx = nz / l * s.w / 2, rz = -nx / l * s.w / 2;
    put(s.x - rx, s.y, s.z - rz, s.x + rx, s.y, s.z + rz, s.x + rx, s.y + s.h, s.z + rz, s.x - rx, s.y + s.h, s.z - rz, s.layer, s.r * lit, s.g * lit, s.b * lit, s.a);
  }

  function emitDot(x, y, z, s, r, g, b, a) {
    const l = Math.hypot(cam.x - x, cam.z - z) || 1, rx = (cam.z - z) / l * s, rz = -(cam.x - x) / l * s;
    put(x - rx, y - s, z - rz, x + rx, y - s, z + rz, x + rx, y + s, z + rz, x - rx, y + s, z - rz, white, r, g, b, a);
  }

  function emitRay(ray, len, a) {
    const [ox, oy, oz] = ray.o, [dx, dy, dz] = ray.d, vx = cam.x - ox, vy = cam.y - oy, vz = cam.z - oz;
    let x = dy * vz - dz * vy, y = dz * vx - dx * vz, z = dx * vy - dy * vx;
    const l = 0.003 / (Math.hypot(x, y, z) || 1);
    x *= l; y *= l; z *= l;
    const ex = ox + dx * len, ey = oy + dy * len, ez = oz + dz * len;
    put(ox - x, oy - y, oz - z, ox + x, oy + y, oz + z, ex + x, ey + y, ez + z, ex - x, ey - y, ez - z, white, 1, 0.9, 0.6, a);
  }

  function emitController(m) {
    const at = (x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
    const box = (hx, hy, z0, z1, c) => {
      const p = [[-1, -1, z0], [1, -1, z0], [1, 1, z0], [-1, 1, z0], [-1, -1, z1], [1, -1, z1], [1, 1, z1], [-1, 1, z1]].map(([x, y, z]) => at(x * hx, y * hy, z));
      [[0, 1, 2, 3, 1], [5, 4, 7, 6, 0.7], [4, 0, 3, 7, 0.8], [1, 5, 6, 2, 0.8], [3, 2, 6, 7, 1.1], [4, 5, 1, 0, 0.6]].forEach(([a, b, d, e, k]) => put(...p[a], ...p[b], ...p[d], ...p[e], white, c[0] * k, c[1] * k, c[2] * k, 1));
    };
    box(0.017, 0.017, -0.045, 0.06, [0.36, 0.24, 0.55]);
    box(0.022, 0.022, -0.06, -0.045, [1, 0.8, 0.2]);
  }

  // ---------------------------------------------------------------- wrist HUD and toasts

  const hud = make('canvas', { width: 384, height: 512 }), hx = hud.getContext('2d');
  const mini = make('canvas', { width: 252, height: 252 }), mx = mini.getContext('2d');
  let hudT = 0;
  function paintHud() {
    hx.clearRect(0, 0, 384, 512);
    hx.fillStyle = 'rgba(42,13,88,.92)'; hx.strokeStyle = '#ffcc33'; hx.lineWidth = 5;
    hx.beginPath(); hx.roundRect(4, 4, 376, 504, 34); hx.fill(); hx.stroke();
    hx.textAlign = 'center'; hx.textBaseline = 'middle'; hx.fillStyle = '#ffcc33'; hx.font = '700 34px Outfit, sans-serif';
    hx.fillText($('goalT').textContent, 192, 42, 340);
    hx.font = '34px Outfit, sans-serif'; hx.fillText($('hearts').textContent, 192, 88);
    hx.fillStyle = '#fff6e8'; hx.font = '700 28px Outfit, sans-serif';
    hx.fillText('💎' + $('gems').textContent + '  🪙' + $('coinsT').textContent, 192, 132, 350);
    hx.fillText('📜' + $('findsT').textContent + (S.phase === 2 ? '  🫏 He rides with you' : '') + (PG.partsOn && !PG.ftOpen ? '  ' + $('partsT').textContent : ''), 192, 172, 350);
    drawMap(mx, 28, S.px - 4.5, S.py - 4.5, 9, 9);
    hx.fillStyle = 'rgba(18,6,46,.9)'; hx.beginPath(); hx.roundRect(48, 200, 288, 288, 20); hx.fill();
    hx.drawImage(mini, 54, 206, 276, 276);
    uploadCanvas(tex.hud, hud);
  }

  const toastC = make('canvas', { width: 1024, height: 224 }), tx = toastC.getContext('2d');
  const toastBox = { text: '', left: 0, a: 0, d: 1.6, bad: false };
  function tickToast(dt, note) {
    let text = note, bad = !!note;
    if (!text) {
      const a = $('toast'), b = $('ptoast');
      const pick = +b.style.opacity > 0 ? b : +a.style.opacity > 0 ? a : null;
      if (pick) { text = pick.textContent; bad = pick.classList.contains('bad'); }
    }
    // The phone shows a toast for about a second. Give it longer here, where the player may be looking elsewhere.
    if (text) { if (text !== toastBox.text) { toastBox.text = text; toastBox.bad = bad; paintToast(); } toastBox.left = note ? 0.2 : 1.4; }
    else if ((toastBox.left -= dt) <= 0) toastBox.text = '';
    toastBox.a += angDiff(toastBox.a, gaze()) * Math.min(1, dt * 5);
    const room = Math.max(0.5, wallDistance(cam.x, cam.z, Math.cos(toastBox.a), Math.sin(toastBox.a), 1.7) - 0.1);
    toastBox.d = Math.min(room, toastBox.d + dt * 2);
  }
  function paintToast() {
    tx.clearRect(0, 0, 1024, 224);
    tx.font = '700 50px Outfit, sans-serif'; tx.textAlign = 'center'; tx.textBaseline = 'middle';
    const lines = [''];
    for (const w of toastBox.text.split(/\s+/)) {
      const next = (lines[lines.length - 1] + ' ' + w).trim();
      if (tx.measureText(next).width > 900 && lines.length < 3) lines.push(w); else lines[lines.length - 1] = next;
    }
    const w = Math.min(1010, Math.max(...lines.map((l) => tx.measureText(l).width)) + 90), h = lines.length * 60 + 34;
    tx.fillStyle = toastBox.bad ? '#b01c40' : 'rgba(42,13,88,.96)'; tx.strokeStyle = '#ffcc33'; tx.lineWidth = 5;
    tx.beginPath(); tx.roundRect(512 - w / 2, 112 - h / 2, w, h, 40); tx.fill(); tx.stroke();
    tx.fillStyle = toastBox.bad ? '#fff6e8' : '#ffcc33';
    lines.forEach((l, i) => tx.fillText(l, 512, 112 + (i - (lines.length - 1) / 2) * 60, 970));
    uploadCanvas(tex.toast, toastC);
  }

  // ---------------------------------------------------------------- draw

  function mul(a, b, o) {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
    return o;
  }
  function invert(m, o) {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[c * 4 + r] = m[r * 4 + c];
    for (let r = 0; r < 3; r++) o[12 + r] = -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]);
    o[3] = o[7] = o[11] = 0; o[15] = 1;
    return o;
  }
  const mA = new Float32Array(16), mV = new Float32Array(16), mVP = new Float32Array(16);

  function quadAt(t, x, y, z, ux, uz, w, h, alpha) {
    const { p, u } = progs.quad;
    gl.useProgram(p); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniformMatrix4fv(u.vp, false, mVP);
    gl.uniform3f(u.at, x, y, z); gl.uniform3f(u.ux, ux * w, 0, uz * w); gl.uniform3f(u.uy, 0, h, 0); gl.uniform1f(u.alpha, alpha);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function veil(P, r, g, b, a, ring) {
    const run = (q, isRing) => {
      gl.useProgram(q.p);
      gl.uniform4f(q.u.xf, P[0], P[5], -P[8], -P[9]); gl.uniform4f(q.u.c, r, g, b, a);
      if (q.u.ring) gl.uniform1f(q.u.ring, isRing);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66);
    };
    gl.bindVertexArray(null);
    run(progs.veil, ring ? 1 : 0);
    if (ring) run(progs.outer);
  }

  let vig = 0, danger = 0, poll = 0, flash = 0, lastHearts = 3;

  function draw(pose, dt, focused) {
    placeRig();
    placeRays();
    const card = panel.el, L = [...S.lit].join();
    const key = [S.broken.size, S.gates.size, S.phase >= 2, PG.ftOpen, L, S.goldV].join('|');
    if (key !== world.key) { world.key = key; buildWorld(); }
    const here = S.y * W + S.x;
    if (here !== world.at) { world.at = here; orderWorld(); }
    if (waiting.length && (poll += dt) > 0.3) { poll = 0; uploadSprites(false); }
    buildSprites();

    // Everything that moves goes into one buffer: maze sprites first, then things drawn over the panel.
    dyn.n = 0;
    for (const s of order) emitSprite(s);
    for (const p of parts) emitDot(p.x, p.y, p.z, 0.022, p.c[0], p.c[1], p.c[2], Math.min(1, p.l * 1.5));
    arc = hold && hold.t > 0.2 && rays.has(hold.src) ? traceArc(rays.get(hold.src)) : null;
    if (arc) emitArc();
    const split = dyn.n;
    let wrist = null;
    if (focused) {
      for (const [src, ray] of rays) {
        const p = card ? onPanel(ray) : null, on = src === activeSrc;
        if (ray.grip) { emitController(ray.grip); if (src.handedness === 'left' || rays.size === 1) wrist = ray.grip; }
        if (!arc || src !== hold.src) emitRay(ray, p && p.inside ? p.t : card ? 1.2 : aim && on ? aim.dist : wallDistance(ray.o[0], ray.o[2], ray.d[0], ray.d[2], 0.9), on ? (card || aim ? 0.85 : 0.35) : 0.2);
        if (p && p.inside && on) emitDot(p.x, p.y, p.z, 0.009, 1, 1, 1, 1);
      }
      const h = panel.hover;
      if (card && h) {
        const X = (cx) => (cx - panel.left) * panel.k - panel.w / 2, y0 = panel.y + panel.h / 2 - (h.y1 - panel.top) * panel.k, y1 = panel.y + panel.h / 2 - (h.y0 - panel.top) * panel.k;
        const a = X(h.x0), b = X(h.x1), g = 0.005;
        const bar = (u0, v0, u1, v1) => put(panel.x + panel.ux * u0, v0, panel.z + panel.uz * u0, panel.x + panel.ux * u1, v0, panel.z + panel.uz * u1, panel.x + panel.ux * u1, v1, panel.z + panel.uz * u1, panel.x + panel.ux * u0, v1, panel.z + panel.uz * u0, white, 1, 1, 1, 0.95);
        bar(a, y0 - g, b, y0); bar(a, y1, b, y1 + g); bar(a - g, y0 - g, a, y1 + g); bar(b, y0 - g, b + g, y1 + g);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, dyn.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dyn.data, 0, dyn.n * 4 * STRIDE);

    const moving = focused && !S.paused && prefs.move === 'smooth' && Math.hypot(pads.mx, pads.my) > 0;
    vig += ((prefs.vignette && moving ? 0.85 : 0) - vig) * Math.min(1, dt * 7);
    const near = S.paused ? 99 : nearest();
    danger += ((near <= 1 ? 0.55 : near <= 2 ? 0.35 : near <= 3 ? 0.18 : 0) - danger) * Math.min(1, dt * 5);
    if (S.hearts < lastHearts) flash = 1;
    lastHearts = S.hearts; flash = Math.max(0, flash - dt * 2.2);
    const stuck = headInWall();
    dark += ((stuck ? 1 : 0) - dark) * Math.min(1, dt * 9);
    const fade = Math.max(blink, dark);
    blink = Math.max(0, blink - dt * 4);
    tickToast(dt, stuck ? 'Lean back out of the wall, or press a stick in' : quietT > 1.5 ? 'Pick up your controllers to play' : null);
    if (wrist && !card && (hudT -= dt) <= 0) { hudT = 0.25; paintHud(); }

    gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
    gl.colorMask(true, true, true, true); gl.depthMask(true);
    gl.clearColor(0.07, 0.02, 0.18, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.colorMask(true, true, true, false);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0);
    const dim = card ? 0.3 : 1;
    // A card drawn over a wall that is nearer than it would make the two eyes disagree, so anything that near goes black.
    const clear = card ? PANEL_DIST : -1;

    for (const view of pose.views) {
      const vp = layer.getViewport(view);
      gl.viewport(vp.x, vp.y, vp.width, vp.height);
      mul(rig, view.transform.matrix, mA); invert(mA, mV); mul(view.projectionMatrix, mV, mVP);

      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.depthMask(false);
      gl.useProgram(progs.dyn.p);
      gl.uniformMatrix4fv(progs.dyn.u.vp, false, mVP); gl.uniform1f(progs.dyn.u.dim, dim);
      gl.uniform3f(progs.dyn.u.off, cam.x, cam.y - 2, cam.z); gl.uniform3f(progs.dyn.u.eye, cam.x, cam.y, cam.z); gl.uniform1f(progs.dyn.u.clear, -1);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.sprites);
      gl.bindVertexArray(sky.vao); gl.drawElements(gl.TRIANGLES, sky.count, gl.UNSIGNED_SHORT, 0);

      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      gl.useProgram(progs.world.p);
      gl.uniformMatrix4fv(progs.world.u.vp, false, mVP); gl.uniform3f(progs.world.u.eye, cam.x, cam.y, cam.z);
      gl.uniform3f(progs.world.u.fog, FOG[0] / 255, FOG[1] / 255, FOG[2] / 255); gl.uniform1f(progs.world.u.dim, dim); gl.uniform1f(progs.world.u.clear, clear);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.walls);
      gl.bindVertexArray(world.vao); gl.drawElements(gl.TRIANGLES, world.count, gl.UNSIGNED_SHORT, 0);

      gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.depthMask(false);
      gl.useProgram(progs.dyn.p); gl.uniform3f(progs.dyn.u.off, 0, 0, 0); gl.uniform1f(progs.dyn.u.clear, clear);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.sprites);
      gl.bindVertexArray(dyn.vao); gl.drawElements(gl.TRIANGLES, split * 6, gl.UNSIGNED_SHORT, 0);

      gl.disable(gl.DEPTH_TEST);
      if (vig > 0.02) veil(view.projectionMatrix, 0.05, 0.02, 0.12, vig, true);
      if (danger > 0.02) veil(view.projectionMatrix, 1, 0.35, 0.48, danger, true);
      if (flash > 0.02) veil(view.projectionMatrix, 0.9, 0.15, 0.25, flash * 0.4, false);
      if (card) quadAt(tex.panel, panel.x, panel.y, panel.z, panel.ux, panel.uz, panel.w, panel.h, panel.painted ? 1 : 0);
      else if (wrist) {
        const wx = wrist[12], wy = wrist[13] + 0.15, wz = wrist[14], l = Math.hypot(cam.x - wx, cam.z - wz) || 1;
        quadAt(tex.hud, wx, wy, wz, (cam.z - wz) / l, -(cam.x - wx) / l, 0.16, 0.2133, 1);
      }
      if (dyn.n > split) {
        gl.useProgram(progs.dyn.p); gl.uniform1f(progs.dyn.u.dim, 1); gl.uniform1f(progs.dyn.u.clear, -1);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.sprites);
        gl.bindVertexArray(dyn.vao); gl.drawElements(gl.TRIANGLES, (dyn.n - split) * 6, gl.UNSIGNED_SHORT, split * 12);
      }
      if (fade > 0.01) veil(view.projectionMatrix, 0, 0, 0, Math.min(1, fade), false);
      if (toastBox.text) {
        const a = card ? Math.atan2(panel.z - cam.z, panel.x - cam.x) : toastBox.a, d = card ? PANEL_DIST : toastBox.d, k = d / 1.6;
        const y = card ? panel.y + panel.h / 2 + 0.12 : cam.y - 0.32 * k;
        quadAt(tex.toast, cam.x + Math.cos(a) * d, y, cam.z + Math.sin(a) * d, -Math.sin(a), Math.cos(a), 1.05 * k, 0.23 * k, 1);
      }
    }
    gl.bindVertexArray(null);
    gl.colorMask(true, true, true, true); gl.depthMask(true);
  }

  // ---------------------------------------------------------------- start

  const QUEST = {
    active: false, frames: 0, enter,
    // Read-only view of the rig for scripts/check-quest-vr.mjs.
    probe: () => ({ gaze: gaze(), cam: { ...cam }, lean: { ...lean }, lift, dark, blink, toast: toastBox.text, arc: arc && { ok: arc.ok, x: arc.x, y: arc.y }, jumping: !!jump, hands: [...rays.values()].map((r) => ({ x: r.o[0] - cam.x, y: r.o[1] - cam.y, z: r.o[2] - cam.z })), aim: aim && { kind: aim.kind, ref: aim.kind === 'robber' ? null : aim.ref },
      sprites: order.map((s) => ({ kind: s.kind, x: s.x, y: s.y + s.h / 2, z: s.z, dist: s.dist })),
      panel: panel.el && { id: panel.el.id, x: panel.x, y: panel.y, z: panel.z, ux: panel.ux, uz: panel.uz, w: panel.w, h: panel.h, k: panel.k, left: panel.left, top: panel.top, painted: panel.painted > 0, scrolls: !!panel.scroller,
        hits: panel.hits.map((h) => ({ id: h.el.id, text: h.el.textContent.trim(), x: (h.x0 + h.x1) / 2, y: (h.y0 + h.y1) / 2 })) } }),
  };
  window.QUEST = QUEST;

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  openStore();
  window.addEventListener('online', openStore);
  if (packaged) enter(true);
})();
