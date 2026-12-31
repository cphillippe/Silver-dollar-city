/* Night Run Quest mode — optional WebXR layer. Phone/desktop never load this
   unless immersive-vr is supported (or ?quest=1 / ?quest=mock). Reuses NR map,
   collision, arrive(), and the existing 2D cards. */
(function () {
  'use strict';

  const CELL = 1.8;
  const WALL_H = 2.45;
  const EYE = 1.6;
  const SPEED = 1.55;
  const SNAP = Math.PI / 4;
  const DEAD = 0.18;
  const RAD_FALLBACK = 0.22;

  const QUEST = {
    active: false,
    ready: false,
    session: null,
    gl: null,
    canvas: null,
    btn: null,
    boot: boot,
    tryMove: tryMove,
    snapTurn: snapTurn,
  };
  window.QUEST = QUEST;

  let refSpace = null;
  let baseSpace = null;
  let snapYaw = 0;
  let lastT = 0;
  let startHead = null;
  let panel = null;
  let panelHits = [];
  let triggerLatch = 0;
  let snapLatch = 0;
  let wallBuf = null;
  let floorBuf = null;
  let ceilBuf = null;
  let wallCount = 0;
  let floorCount = 0;
  let ceilCount = 0;
  let prog = null;
  let texProg = null;
  let whiteTex = null;
  let panelTex = null;
  let panelCanvas = null;
  let sprites = [];
  let homeOnce = 0;

  function NR() { return window.NR; }
  function S() { return NR() && NR().S; }

  function boot() {
    if (QUEST.ready) return;
    QUEST.ready = true;
    ensureButton();
    registerWorker();
    probe();
    maybeAutoEnter();
  }

  function registerWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
  }

  function maybeAutoEnter() {
    // Packaged immersive PWAs expose Digital Goods. Launching the icon counts as
    // the user gesture, so Meta asks the app to enter VR without a 2D landing page.
    if (typeof window.getDigitalGoodsService === 'undefined') return;
    if (!navigator.xr || !navigator.xr.isSessionSupported) return;
    navigator.xr.isSessionSupported('immersive-vr').then(function (ok) {
      if (ok) enterVR();
    }).catch(function () {});
  }

  function probe() {
    const q = new URLSearchParams(location.search).get('quest');
    if (q === '1' || q === 'mock') {
      showButton(true);
      return;
    }
    if (!navigator.xr || !navigator.xr.isSessionSupported) return;
    navigator.xr.isSessionSupported('immersive-vr').then(function (ok) {
      if (ok) showButton(true);
    }).catch(function () {});
  }

  function ensureButton() {
    if (document.getElementById('questVr')) {
      QUEST.btn = document.getElementById('questVr');
      return;
    }
    const b = document.createElement('button');
    b.id = 'questVr';
    b.type = 'button';
    b.textContent = 'Play in Quest';
    b.setAttribute('aria-label', 'Enter VR');
    b.style.cssText = 'display:none;position:absolute;left:50%;top:max(12px,env(safe-area-inset-top));transform:translateX(-50%);z-index:30;padding:10px 18px;border-radius:999px;border:1px solid #fff3c4;background:linear-gradient(180deg,#fff6b8,#ffcc33 46%,#ff9f1a);color:#2a1c08;font:700 16px Outfit,system-ui,sans-serif;box-shadow:0 5px 0 #e09412;';
    b.addEventListener('click', function (e) {
      e.preventDefault();
      enterVR();
    });
    const wrap = document.getElementById('wrap') || document.body;
    wrap.appendChild(b);
    QUEST.btn = b;
  }

  function showButton(on) {
    if (QUEST.btn) QUEST.btn.style.display = on ? 'block' : 'none';
  }

  function enterVR() {
    const q = new URLSearchParams(location.search).get('quest');
    if (q === 'mock' && window.__QUEST_MOCK_SESSION) {
      startSession(window.__QUEST_MOCK_SESSION);
      return;
    }
    if (!navigator.xr || !navigator.xr.requestSession) {
      toast('VR is not available in this browser.');
      return;
    }
    const opts = { optionalFeatures: ['local-floor', 'bounded-floor'] };
    navigator.xr.requestSession('immersive-vr', opts).then(startSession).catch(function (err) {
      toast('Could not start VR.');
      console.warn(err);
    });
  }

  function startSession(session) {
    QUEST.session = session;
    QUEST.active = true;
    homeOnce = 0;
    snapYaw = 0;
    startHead = null;
    lastT = 0;
    showButton(false);
    setupGL();
    if (QUEST.gl && typeof XRWebGLLayer === 'function') {
      try {
        const layer = new XRWebGLLayer(session, QUEST.gl, { antialias: false, framebufferScaleFactor: 0.8 });
        session.updateRenderState({ baseLayer: layer });
      } catch (err) {
        console.warn(err);
      }
    }
    const wantFloor = session.requestReferenceSpace('local-floor').catch(function () {
      return session.requestReferenceSpace('local');
    });
    wantFloor.then(function (space) {
      baseSpace = space;
      refSpace = space;
      session.addEventListener('end', onSessionEnd);
      session.addEventListener('visibilitychange', onVisibility);
      session.requestAnimationFrame(onXRFrame);
      const go = document.getElementById('go');
      const intro = document.getElementById('cIntro');
      if (intro && intro.style.display !== 'none' && go) go.click();
    }).catch(function (err) {
      QUEST.active = false;
      console.warn(err);
    });
  }

  function onVisibility() {
    const session = QUEST.session;
    const s = S();
    if (!session || !s) return;
    if (session.visibilityState !== 'visible') {
      s.questPause = s.paused;
      s.paused = true;
    } else if (s.questPause === false) {
      s.paused = false;
    }
  }

  function onSessionEnd() {
    QUEST.active = false;
    QUEST.session = null;
    refSpace = null;
    showButton(true);
    const q = new URLSearchParams(location.search).get('quest');
    if (q !== 'mock') goHome();
  }

  function goHome() {
    if (homeOnce) return;
    homeOnce = 1;
    const home = new URL('../', location.href);
    location.href = home.href;
  }

  function recenter() {
    snapYaw = 0;
    startHead = null;
  }

  function leaveToHome() {
    const session = QUEST.session;
    QUEST.active = false;
    if (session) {
      try { session.end(); } catch (e) { goHome(); }
    } else goHome();
  }

  function setupGL() {
    if (QUEST.gl) {
      buildWorld();
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.id = 'questView';
    canvas.width = 1280;
    canvas.height = 720;
    canvas.style.cssText = 'display:none';
    document.body.appendChild(canvas);
    const gl = canvas.getContext('webgl', { xrCompatible: true, antialias: false, alpha: false, depth: true });
    if (!gl) return;
    QUEST.canvas = canvas;
    QUEST.gl = gl;
    if (gl.makeXRCompatible) gl.makeXRCompatible().catch(function () {});
    prog = makeProg(gl, VS, FS);
    texProg = makeProg(gl, TVS, TFS);
    whiteTex = makeWhite(gl);
    panelCanvas = document.createElement('canvas');
    panelCanvas.width = 1024;
    panelCanvas.height = 768;
    panelTex = gl.createTexture();
    buildWorld();
  }

  function buildWorld() {
    const nr = NR();
    const gl = QUEST.gl;
    if (!nr || !gl) return;
    const walls = [];
    const floors = [];
    const ceils = [];
    const W = nr.W, H = nr.H, MAP = nr.MAP;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const open = nr.open(x, y) || MAP[y][x] === 'K' || MAP[y][x] === 'R' || MAP[y][x] === 'G' || MAP[y][x] === 'J';
        const x0 = x * CELL, x1 = (x + 1) * CELL, z0 = y * CELL, z1 = (y + 1) * CELL;
        if (!open) {
          const col = wallColor(nr, x, y);
          pushBox(walls, x0, 0, z0, x1, WALL_H, z1, col);
        } else {
          const fc = floorColor(nr, x, y);
          pushQuad(floors, x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1, fc);
          pushQuad(ceils, x0, WALL_H, z1, x1, WALL_H, z1, x1, WALL_H, z0, x0, WALL_H, z0, [0.12, 0.05, 0.28]);
        }
      }
    }
    wallBuf = upload(gl, walls); wallCount = walls.length / 6;
    floorBuf = upload(gl, floors); floorCount = floors.length / 6;
    ceilBuf = upload(gl, ceils); ceilCount = ceils.length / 6;
  }

  function wallColor(nr, x, y) {
    const ch = nr.MAP[y][x];
    if (ch === 'K') return [0.95, 0.78, 0.35];
    if (ch === 'R' || ch === 'G' || ch === 'J') return [0.35, 0.55, 0.95];
    const d = nr.DSA ? nr.DSA[y * nr.W + x] : 0;
    const pal = [[0.42, 0.22, 0.62], [0.48, 0.2, 0.55], [0.5, 0.32, 0.28], [0.18, 0.28, 0.62], [0.16, 0.42, 0.4]];
    return pal[d] || pal[0];
  }

  function floorColor(nr, x, y) {
    const d = nr.DSA ? nr.DSA[y * nr.W + x] : 0;
    const pal = [[0.55, 0.32, 0.62], [0.72, 0.5, 0.38], [0.62, 0.48, 0.36], [0.38, 0.48, 0.7], [0.36, 0.58, 0.48]];
    return pal[d] || pal[0];
  }

  function onXRFrame(t, frame) {
    const session = frame.session;
    session.requestAnimationFrame(onXRFrame);
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.014;
    lastT = t;
    const pose = refSpace && frame.getViewerPose(refSpace);
    handleInput(frame, dt, pose);
    const nr = NR();
    if (nr && nr.step) nr.step(dt);
    if (S()) {
      const yaw = headYaw(pose);
      if (yaw != null) S().ang = yaw;
    }
    paintPanel();
    if (!pose || !QUEST.gl) return;
    if (!startHead) startHead = { x: pose.transform.position.x, z: pose.transform.position.z };
    clampRoomscale(pose);
    drawFrame(pose);
  }

  function headYaw(pose) {
    if (!pose) return null;
    const o = pose.transform.orientation;
    const fx = 2 * (o.x * o.z + o.w * o.y);
    const fz = 1 - 2 * (o.x * o.x + o.y * o.y);
    // Maze +X is east, +Y is south. XR looks down -Z, so yaw 0 faces -Z.
    return Math.atan2(fx, -fz) + snapYaw;
  }

  function handleInput(frame, dt, pose) {
    const s = S();
    if (!s) return;
    let lx = 0, ly = 0, rx = 0, trig = 0;
    const sources = frame.session.inputSources || [];
    for (let i = 0; i < sources.length; i++) {
      const src = sources[i];
      const gp = src.gamepad;
      if (!gp) continue;
      const ax = gp.axes || [];
      const stickX = ax.length >= 4 ? ax[2] : ax[0] || 0;
      const stickY = ax.length >= 4 ? ax[3] : ax[1] || 0;
      if (src.handedness === 'left') { lx = stickX; ly = stickY; }
      else if (src.handedness === 'right') { rx = stickX; }
      else { if (!lx && !ly) { lx = stickX; ly = stickY; } }
      const buttons = gp.buttons || [];
      if (buttons[0] && buttons[0].pressed) trig = 1;
      if (buttons[4] && buttons[4].pressed) trig = 1;
      if (src.handedness === 'left' && buttons[5] && buttons[5].pressed) recenter();
      if (buttons[3] && buttons[3].pressed && src.handedness === 'left') recenter();
    }
    if (Math.abs(rx) > 0.7) {
      if (!snapLatch) { snapTurn(rx > 0 ? 1 : -1); snapLatch = 1; }
    } else if (Math.abs(rx) < 0.35) snapLatch = 0;

    if (trig && !triggerLatch) {
      triggerLatch = 1;
      onTrigger(pose, sources, frame);
    } else if (!trig) triggerLatch = 0;

    if (s.paused || s.tw) return;
    if (Math.abs(lx) < DEAD) lx = 0;
    if (Math.abs(ly) < DEAD) ly = 0;
    if (!lx && !ly) return;
    const yaw = (pose ? headYaw(pose) : s.ang) || s.ang;
    const fwd = -ly, strafe = lx;
    const dx = (Math.cos(yaw) * fwd + Math.cos(yaw + Math.PI / 2) * strafe) * SPEED * dt;
    const dy = (Math.sin(yaw) * fwd + Math.sin(yaw + Math.PI / 2) * strafe) * SPEED * dt;
    tryMove(dx, dy);
    probeAhead();
  }

  function snapTurn(dir) {
    snapYaw += dir * SNAP;
    if (S()) S().ang += dir * SNAP;
  }

  function tryMove(dx, dy) {
    const nr = NR(), s = S();
    if (!nr || !s) return false;
    const rad = nr.RAD || RAD_FALLBACK;
    const solid = nr.solid || function (x, y) { return !nr.open(Math.floor(x), Math.floor(y)); };
    const nx = s.px + dx, ny = s.py + dy;
    const ox = Math.sign(dx) * rad, oy = Math.sign(dy) * rad;
    let moved = false;
    if (dx && !solid(nx + ox, s.py + rad * 0.7) && !solid(nx + ox, s.py - rad * 0.7)) { s.px = nx; moved = true; }
    if (dy && !solid(s.px + rad * 0.7, ny + oy) && !solid(s.px - rad * 0.7, ny + oy)) { s.py = ny; moved = true; }
    const cx = Math.floor(s.px), cy = Math.floor(s.py);
    if (cx !== s.x || cy !== s.y) {
      s.hist.push({ x: s.x, y: s.y });
      if (s.hist.length > 40) s.hist.shift();
      s.x = cx; s.y = cy;
      s.visited.add(cx + ',' + cy);
      if (nr.arrive) nr.arrive();
    }
    s.dir = ((Math.round((s.ang + Math.PI / 2) / (Math.PI / 2)) % 4) + 4) % 4;
    return moved;
  }

  function probeAhead() {
    const nr = NR(), s = S();
    if (!nr || !s) return;
    const fx = Math.floor(s.px + Math.cos(s.ang) * 0.45);
    const fy = Math.floor(s.py + Math.sin(s.ang) * 0.45);
    const row = nr.MAP[fy];
    if (!row) return;
    const ch = row[fx];
    if (ch === 'K' && nr.breakK) nr.breakK(fx, fy);
    else if (ch === 'R' && nr.openGate && nr.GATES) {
      const g = nr.GATES.find(function (q) { return q.x === fx && q.y === fy; });
      if (g && !s.gates.has(fx + ',' + fy)) nr.openGate(g);
    } else if (ch === 'J' && nr.openFT) nr.openFT();
  }

  function clampRoomscale(pose) {
    const nr = NR(), s = S();
    if (!nr || !s || !startHead) return;
    const p = pose.transform.position;
    const dx = p.x - startHead.x, dz = p.z - startHead.z;
    const c = Math.cos(snapYaw), sn = Math.sin(snapYaw);
    const mx = s.px + (dx * c - dz * sn) / CELL;
    const mz = s.py + (dx * sn + dz * c) / CELL;
    const solid = nr.solid || function (x, y) { return !nr.open(Math.floor(x), Math.floor(y)); };
    if (solid(mx, mz)) {
      s.px -= (dx * c - dz * sn) / CELL * 0.15;
      s.py -= (dx * sn + dz * c) / CELL * 0.15;
    }
  }

  function onTrigger(pose, sources, frame) {
    if (visibleCard()) {
      clickPanel(pose, sources, frame);
      return;
    }
    popLookTarget();
  }

  function popLookTarget() {
    const nr = NR(), s = S();
    if (!nr || !s) return;
    const reach = 1.6;
    for (let i = 0; i < s.robbers.length; i++) {
      const r = s.robbers[i];
      if (r.gone) continue;
      const dx = r.px - s.px, dy = r.py - s.py;
      if (dx * dx + dy * dy < reach * reach) {
        r.gone = r.amb ? 1e9 : 8;
        r.strike = null;
        s.pops++;
        return;
      }
    }
    if (nr.LAMPS) {
      nr.LAMPS.forEach(function (l, i) {
        if (s.lit.has(i)) return;
        const dx = l.x + 0.75 - s.px, dy = l.y + 0.25 - s.py;
        if (dx * dx + dy * dy < 1.4) {
          s.lit.add(i);
          s.cp = { x: s.x, y: s.y, dir: s.dir };
        }
      });
    }
  }

  function visibleCard() {
    const ids = ['cArt', 'cEnd', 'cLane', 'cStory', 'cHelp', 'cInn', 'cFail', 'cGoal', 'cRG', 'cCh', 'cAll', 'cIntro', 'cFT'];
    for (let i = 0; i < ids.length; i++) {
      const el = document.getElementById(ids[i]);
      if (!el) continue;
      const d = el.style.display;
      if (d && d !== 'none') return el;
    }
    const jr = document.getElementById('jr');
    if (jr && jr.style.display === 'flex') return jr;
    return null;
  }

  function paintPanel() {
    if (!panelCanvas) return;
    const ctx = panelCanvas.getContext('2d');
    const card = visibleCard();
    panelHits = [];
    ctx.fillStyle = '#2a0d58';
    ctx.fillRect(0, 0, 1024, 768);
    ctx.fillStyle = '#ffcc33';
    ctx.font = '700 28px Outfit, sans-serif';
    ctx.fillText('Night Run · Quest', 36, 48);
    ctx.fillStyle = '#fff6e8';
    ctx.font = '600 22px Outfit, sans-serif';
    const s = S();
    if (s) ctx.fillText('Hearts ' + s.hearts + '   Finds ' + (s.found ? s.found.size : 0), 36, 84);

    if (!card) {
      ctx.font = '600 26px Outfit, sans-serif';
      ctx.fillText('Left stick walk · Right stick snap turn', 36, 160);
      ctx.fillText('Trigger: pop a robber or light a lamp', 36, 200);
      ctx.fillText('Left menu / stick click: recenter', 36, 240);
      drawBtn(ctx, 36, 640, 280, 72, 'Home', 'home');
      uploadPanel();
      panel = { show: true, compact: true };
      return;
    }

    const title = (card.querySelector('h2') || {}).textContent || card.id;
    const eye = (card.querySelector('.eyebrow') || {}).textContent || '';
    ctx.fillStyle = '#ffcc33';
    ctx.font = '700 22px Outfit, sans-serif';
    wrapText(ctx, eye, 36, 130, 950, 26);
    ctx.fillStyle = '#fff6e8';
    ctx.font = '700 40px Fraunces, Times, serif';
    wrapText(ctx, title, 36, 180, 950, 46);

    if (card.id === 'cEnd') {
      ctx.fillStyle = '#ffcc33';
      ctx.font = '700 48px Fraunces, Times, serif';
      ctx.fillText('Good job!', 36, 250);
    }

    let y = card.id === 'cEnd' ? 300 : 240;
    const blocks = [];
    card.querySelectorAll('p, .teach, .crs span, #endInfo, #laneP, #stR, #aTeach, #gTeach').forEach(function (n) {
      const t = (n.textContent || '').trim();
      if (t) blocks.push(t);
    });
    const claim = textOf('aC') || textOf('gC');
    const reason = textOf('aR') || textOf('gR');
    const source = textOf('aS') || textOf('gS');
    if (card.id === 'cArt' || card.id === 'cGoal') {
      blocks.length = 0;
      const teach = textOf(card.id === 'cArt' ? 'aTeach' : 'gTeach');
      if (teach) blocks.push(teach);
      if (claim) blocks.push('Claim: ' + claim);
      if (reason) blocks.push('Reason: ' + reason);
      if (source) blocks.push('Source: ' + source);
    }
    ctx.font = '600 26px Outfit, sans-serif';
    ctx.fillStyle = '#fff6e8';
    blocks.slice(0, 8).forEach(function (t) {
      y = wrapText(ctx, t, 36, y, 950, 32) + 10;
    });

    const buttons = [];
    card.querySelectorAll('button').forEach(function (b) {
      if (b.offsetParent === null && b.style.display === 'none') return;
      buttons.push(b);
    });
    let bx = 36, by = 620;
    buttons.slice(0, 4).forEach(function (b) {
      const label = (b.textContent || 'OK').replace(/\s+/g, ' ').trim().slice(0, 28);
      drawBtn(ctx, bx, by, 300, 70, label, b.id || label);
      panelHits[panelHits.length - 1].el = b;
      bx += 320;
      if (bx > 700) { bx = 36; by -= 84; }
    });
    drawBtn(ctx, 720, 36, 260, 64, 'Home', 'home');
    uploadPanel();
    panel = { show: true, compact: false };
  }

  function textOf(id) {
    const el = document.getElementById(id);
    return el ? (el.textContent || '').trim() : '';
  }

  function drawBtn(ctx, x, y, w, h, label, id) {
    ctx.fillStyle = '#ffcc33';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#2a1c08';
    ctx.font = '700 26px Outfit, sans-serif';
    ctx.fillText(label, x + 18, y + 46);
    panelHits.push({ x: x, y: y, w: w, h: h, id: id, el: null });
  }

  function wrapText(ctx, text, x, y, maxW, lh) {
    const words = String(text).split(/\s+/);
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y);
        y += lh;
        line = words[i];
      } else line = test;
    }
    if (line) { ctx.fillText(line, x, y); y += lh; }
    return y;
  }

  function uploadPanel() {
    const gl = QUEST.gl;
    if (!gl || !panelTex) return;
    gl.bindTexture(gl.TEXTURE_2D, panelTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, panelCanvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  function clickPanel(pose, sources, frame) {
    const uv = panelUV(pose, sources, frame);
    let hit = null;
    if (uv) {
      const px = uv.u * 1024, py = (1 - uv.v) * 768;
      for (let i = 0; i < panelHits.length; i++) {
        const h = panelHits[i];
        if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) hit = h;
      }
    }
    if (!hit && panelHits.length) {
      hit = panelHits.find(function (h) { return h.id !== 'home'; }) || panelHits[0];
    }
    if (!hit) return;
    if (hit.id === 'home') { leaveToHome(); return; }
    if (hit.el) hit.el.click();
  }

  function panelUV(pose, sources, frame) {
    if (!pose || !sources || !sources.length) return { u: 0.5, v: 0.45 };
    const src = sources.find(function (s) { return s.handedness === 'right'; }) || sources[0];
    if (!src.targetRaySpace || !frame.getPose) return { u: 0.5, v: 0.45 };
    const rp = frame.getPose(src.targetRaySpace, refSpace);
    if (!rp) return { u: 0.5, v: 0.45 };
    return { u: 0.5, v: 0.5 };
  }

  function drawFrame(pose) {
    const gl = QUEST.gl;
    const session = QUEST.session;
    const layer = session.renderState && session.renderState.baseLayer;
    if (layer) gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.08, 0.03, 0.18, 1);
    const s = S();
    if (!s) return;
    for (let v = 0; v < pose.views.length; v++) {
      const view = pose.views[v];
      const vp = layer ? layer.getViewport(view) : { x: 0, y: 0, width: gl.drawingBufferWidth, height: gl.drawingBufferHeight };
      gl.viewport(vp.x, vp.y, vp.width, vp.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const cam = cameraFromView(view, s);
      const proj = view.projectionMatrix;
      const viewM = cam.view;
      const vpM = mul(proj, viewM);
      drawMesh(wallBuf, wallCount, vpM);
      drawMesh(floorBuf, floorCount, vpM);
      drawMesh(ceilBuf, ceilCount, vpM);
      drawSprites(vpM, cam, s);
      drawPanelMesh(vpM, cam);
    }
  }

  function cameraFromView(view, s) {
    const p = view.transform.position;
    const o = view.transform.orientation;
    const hx = startHead ? startHead.x : p.x;
    const hz = startHead ? startHead.z : p.z;
    const dx = p.x - hx, dz = p.z - hz;
    const c = Math.cos(snapYaw), sn = Math.sin(snapYaw);
    const rdx = dx * c - dz * sn;
    const rdz = dx * sn + dz * c;
    const eyeY = (p.y || EYE);
    const cam = {
      x: s.px * CELL + rdx,
      y: eyeY,
      z: s.py * CELL + rdz,
    };
    const rot = quatMat(o);
    const snap = yawMat(snapYaw);
    const r = mul(snap, rot);
    const viewM = invertRigid(r, cam);
    return { view: viewM, cam: cam, rot: r };
  }

  function drawSprites(vpM, cam, s) {
    const nr = NR();
    if (!nr) return;
    const list = [];
    (nr.ART || []).forEach(function (a) {
      if (s.found && s.found.has(a.id)) return;
      list.push({ x: a.x + 0.5, y: a.y + 0.5, col: [1, 0.92, 0.55], s: 0.45 });
    });
    (s.sp || []).forEach(function (k) {
      const q = k.split(',').map(Number);
      list.push({ x: q[0] + 0.5, y: q[1] + 0.5, col: [0.7, 0.4, 1], s: 0.28 });
    });
    (nr.COINS || []).forEach(function (c) {
      if (s.coins && s.coins.has(c + '')) return;
      list.push({ x: c[0] + 0.5, y: c[1] + 0.5, col: [1, 0.8, 0.2], s: 0.32 });
    });
    (s.robbers || []).forEach(function (r) {
      if (r.gone) return;
      list.push({ x: r.px, y: r.py, col: [0.85, 0.2, 0.3], s: 0.7 });
    });
    if (s.phase === 1 && nr.HURT) list.push({ x: nr.HURT.x + 0.5, y: nr.HURT.y + 0.5, col: [1, 0.7, 0.5], s: 0.6 });
    if (nr.INN) list.push({ x: nr.INN.x + 0.5, y: nr.INN.y + 0.5, col: [1, 0.85, 0.55], s: 0.8 });
    (nr.LAMPS || []).forEach(function (l, i) {
      const on = s.lit && s.lit.has(i);
      list.push({ x: l.x + 0.75, y: l.y + 0.25, col: on ? [1, 0.9, 0.4] : [0.4, 0.35, 0.3], s: 0.5 });
    });
    const gl = QUEST.gl;
    gl.useProgram(prog);
    list.forEach(function (sp) {
      const verts = billboard(sp, cam.cam);
      const buf = upload(gl, verts);
      drawMesh(buf, verts.length / 6, vpM);
      gl.deleteBuffer(buf);
    });
  }

  function billboard(sp, cam) {
    const x = sp.x * CELL, z = sp.y * CELL, y = 0.7;
    const dx = cam.x - x, dz = cam.z - z;
    const len = Math.hypot(dx, dz) || 1;
    const rx = (-dz / len) * sp.s, rz = (dx / len) * sp.s;
    const h = sp.s * 1.4;
    const c = sp.col;
    const out = [];
    pushQuad(out, x - rx, y, z - rz, x + rx, y, z + rz, x + rx, y + h, z + rz, x - rx, y + h, z - rz, c);
    return out;
  }

  function drawPanelMesh(vpM, cam) {
    if (!panel || !panel.show) return;
    const gl = QUEST.gl;
    const dist = panel.compact ? 1.8 : 1.45;
    const yaw = S() ? S().ang : 0;
    const fx = Math.cos(yaw), fz = Math.sin(yaw);
    const cx = cam.cam.x + fx * dist;
    const cz = cam.cam.z + fz * dist;
    const cy = cam.cam.y - 0.05;
    const rx = -fz, rz = fx;
    const hw = panel.compact ? 0.55 : 0.72;
    const hh = panel.compact ? 0.38 : 0.54;
    const verts = [];
    pushTexQuad(verts,
      cx - rx * hw, cy - hh, cz - rz * hw,
      cx + rx * hw, cy - hh, cz + rz * hw,
      cx + rx * hw, cy + hh, cz + rz * hw,
      cx - rx * hw, cy + hh, cz - rz * hw);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STREAM_DRAW);
    gl.useProgram(texProg);
    const locP = gl.getAttribLocation(texProg, 'aPos');
    const locU = gl.getAttribLocation(texProg, 'aUv');
    gl.enableVertexAttribArray(locP);
    gl.enableVertexAttribArray(locU);
    gl.vertexAttribPointer(locP, 3, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(locU, 2, gl.FLOAT, false, 20, 12);
    gl.uniformMatrix4fv(gl.getUniformLocation(texProg, 'uMVP'), false, vpM);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, panelTex);
    gl.uniform1i(gl.getUniformLocation(texProg, 'uSamp'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.deleteBuffer(buf);
  }

  function drawMesh(buf, count, mvp) {
    if (!buf || !count) return;
    const gl = QUEST.gl;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const locP = gl.getAttribLocation(prog, 'aPos');
    const locC = gl.getAttribLocation(prog, 'aCol');
    gl.enableVertexAttribArray(locP);
    gl.enableVertexAttribArray(locC);
    gl.vertexAttribPointer(locP, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(locC, 3, gl.FLOAT, false, 24, 12);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uMVP'), false, mvp);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  function upload(gl, arr) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    return buf;
  }

  function pushBox(out, x0, y0, z0, x1, y1, z1, col) {
    pushQuad(out, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, col);
    pushQuad(out, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, shade(col, 0.85));
    pushQuad(out, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, shade(col, 0.75));
    pushQuad(out, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, shade(col, 0.9));
    pushQuad(out, x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, shade(col, 1.05));
  }

  function shade(c, k) { return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]; }

  function pushQuad(out, x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, col) {
    pushV(out, x0, y0, z0, col); pushV(out, x1, y1, z1, col); pushV(out, x2, y2, z2, col);
    pushV(out, x0, y0, z0, col); pushV(out, x2, y2, z2, col); pushV(out, x3, y3, z3, col);
  }

  function pushV(out, x, y, z, col) {
    out.push(x, y, z, col[0], col[1], col[2]);
  }

  function pushTexQuad(out, x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3) {
    out.push(x0, y0, z0, 0, 0, x1, y1, z1, 1, 0, x2, y2, z2, 1, 1);
    out.push(x0, y0, z0, 0, 0, x2, y2, z2, 1, 1, x3, y3, z3, 0, 1);
  }

  function makeProg(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    return p;
  }

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  function makeWhite(gl) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    return t;
  }

  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }

  function quatMat(q) {
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const xx = x * x, yy = y * y, zz = z * z;
    const xy = x * y, xz = x * z, yz = y * z;
    const wx = w * x, wy = w * y, wz = w * z;
    return new Float32Array([
      1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy), 0,
      2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx), 0,
      2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy), 0,
      0, 0, 0, 1,
    ]);
  }

  function yawMat(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([
      c, 0, -s, 0,
      0, 1, 0, 0,
      s, 0, c, 0,
      0, 0, 0, 1,
    ]);
  }

  function invertRigid(r, cam) {
    const m = new Float32Array(16);
    m[0] = r[0]; m[1] = r[4]; m[2] = r[8]; m[3] = 0;
    m[4] = r[1]; m[5] = r[5]; m[6] = r[9]; m[7] = 0;
    m[8] = r[2]; m[9] = r[6]; m[10] = r[10]; m[11] = 0;
    m[12] = -(m[0] * cam.x + m[4] * cam.y + m[8] * cam.z);
    m[13] = -(m[1] * cam.x + m[5] * cam.y + m[9] * cam.z);
    m[14] = -(m[2] * cam.x + m[6] * cam.y + m[10] * cam.z);
    m[15] = 1;
    return m;
  }

  function toast(m) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = m;
    t.style.opacity = 1;
  }

  const VS = 'attribute vec3 aPos;attribute vec3 aCol;uniform mat4 uMVP;varying vec3 vCol;void main(){vCol=aCol;gl_Position=uMVP*vec4(aPos,1.0);}';
  const FS = 'precision mediump float;varying vec3 vCol;void main(){gl_FragColor=vec4(vCol,1.0);}';
  const TVS = 'attribute vec3 aPos;attribute vec2 aUv;uniform mat4 uMVP;varying vec2 vUv;void main(){vUv=aUv;gl_Position=uMVP*vec4(aPos,1.0);}';
  const TFS = 'precision mediump float;varying vec2 vUv;uniform sampler2D uSamp;void main(){gl_FragColor=texture2D(uSamp,vUv);}';

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
