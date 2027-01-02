#!/usr/bin/env node
/**
 * Night Run Quest mode, played in IWER: Meta's emulator of a real Quest 2 session. It feeds real XR
 * frames, poses, sticks and triggers, so this walks, turns, points and presses the way a player does.
 *
 * QUEST_SHOTS=/some/folder saves a stereo screenshot at each step.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { build, createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const text = (path) => readFileSync(join(root, path), 'utf8')
const shots = process.env.QUEST_SHOTS

// ---- files the installable app needs

const manifest = JSON.parse(text('public/night-run/manifest.webmanifest'))
assert.equal(manifest.name, 'Night Run')
assert.equal(manifest.display, 'standalone')
assert.match(manifest.start_url, /quest=1/)
for (const [sizes, purpose] of [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]) {
  const icon = manifest.icons.find((entry) => entry.sizes === sizes && entry.purpose === purpose)
  assert.ok(icon, `manifest has a ${sizes} ${purpose} icon`)
  const png = readFileSync(join(root, 'public/night-run', icon.src))
  assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, `${icon.src} really is ${sizes}`)
}
for (const path of ['docs/quest-store/README.md', 'docs/quest-store/dashboard-guide.md', 'docs/quest-store/assetlinks.template.json', 'scripts/quest-pwa.mjs']) {
  assert.ok(existsSync(join(root, path)), path)
}

const night = text('public/night-run/index.html')
assert.match(night, /rel="manifest" href="manifest.webmanifest"/)
assert.equal(night.match(/<script/g).length, 1, 'the CSP hash covers the one inline script')

const quest = text('public/night-run/quest.js')
const privacy = text('public/night-run/privacy.html')
const sku = quest.match(/SUPPORTER_SKU = '([\w.-]+)'/)[1]
assert.ok(text('docs/quest-store/dashboard-guide.md').includes(`\`${sku}\``), 'the guide gives the same SKU as the game')
const stored = [...`${night}\n${quest}`.matchAll(/'(nightrun\.[a-z]+\.v\d+)'/g)].map((match) => match[1])
assert.ok(stored.length >= 3)
for (const key of new Set(stored)) assert.ok(privacy.includes(key), `the privacy page lists ${key}`)
assert.doesNotMatch(`${night}\n${quest}`, /XMLHttpRequest|sendBeacon|WebSocket|\bfetch\(/, 'the privacy page says nothing is sent')

// ---- the packaging script

{
  const folder = mkdtempSync(join(tmpdir(), 'night-run-quest-'))
  const run = (...args) => execFileSync(process.execPath, [join(root, 'scripts/quest-pwa.mjs'), ...args], { encoding: 'utf8', stdio: 'pipe' })
  run('project', folder, '--version', '3')
  const twa = JSON.parse(readFileSync(join(folder, 'twa-manifest.json'), 'utf8'))
  assert.equal(`https://${twa.host}${twa.startUrl}`, 'https://cphillippe.github.io/Silver-dollar-city/night-run/index.html?quest=1')
  assert.equal(twa.fullScopeUrl, 'https://cphillippe.github.io/Silver-dollar-city/night-run/')
  assert.equal(twa.horizonOSAppMode, 'immersive')
  assert.equal(twa.appVersionCode, 3)
  assert.ok(twa.alphaDependencies.enabled && twa.features.horizonBilling.enabled && twa.features.horizonPlatformSDK.enabled, 'the app can take the Supporter purchase and ask the age group')
  assert.throws(() => run('project', folder, '--app-id', 'night-run'), /--app-id is the number/)
  assert.throws(() => run('project', join(root, 'night-run-quest')), /outside this repo/)
  const print = Array(32).fill('AB').join(':')
  const [link] = JSON.parse(run('assetlinks', print))
  assert.deepEqual([link.target.package_name, link.target.sha256_cert_fingerprints], [twa.packageId, [print]])
  rmSync(folder, { recursive: true, force: true })
}

// ---- browser helpers

const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
await server.listen()
const base = `http://127.0.0.1:${server.httpServer.address().port}`
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })

async function openPage({ query = '?quest=1', headset = true, init, ...options } = {}) {
  const context = await browser.newContext({ viewport: shots ? { width: 1024, height: 576 } : { width: 640, height: 360 }, serviceWorkers: 'block', ...options })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error.stack || error)))
  page.on('console', (message) => {
    if (message.type() === 'error' || /WebGL|GL_INVALID/.test(message.text())) errors.push(message.text())
  })
  if (headset) {
    await page.addInitScript({ path: join(root, 'node_modules/iwer/build/iwer.min.js') })
    await page.addInitScript(() => {
      const device = new window.IWER.XRDevice(window.IWER.metaQuest2, { stereoEnabled: true })
      device.installRuntime({ forceInstall: true })
      device.ipd = 0.063
      device.position.set(0, 1.6, 0)
      device.controllers.left.position.set(-0.2, 1.2, -0.3)
      device.controllers.right.position.set(0.2, 1.2, -0.3)
      window.XRD = device
    })
  }
  if (init) await page.addInitScript(init)
  await page.goto(`${base}/night-run/index.html${query}`)
  await page.waitForFunction(() => window.NR && window.NR.S)
  return { context, page, errors }
}

let shot = 0
function driver(page) {
  const frames = async (n = 4) => {
    const from = await page.evaluate(() => window.QUEST.frames)
    await page.waitForFunction((to) => window.QUEST?.frames >= to, from + n, { polling: 15 })
  }
  const probe = () => page.evaluate(() => window.QUEST.probe())
  const engine = (fn, arg) => page.evaluate(fn, arg)
  const stick = (hand, x, y) => page.evaluate(([h, a, b]) => window.XRD.controllers[h].updateAxes('thumbstick', a, b), [hand, x, y])
  const snap = async (name) => {
    if (shots) await page.screenshot({ path: join(shots, `${String(++shot).padStart(2, '0')}-${name}.png`) })
  }
  // Points a controller at a spot in the maze, given in maze metres.
  const pointAt = async (hand, target) => {
    await frames(2) // the rig must have caught up with the last head move
    await page.evaluate(([h, t]) => {
      const { gaze, cam } = window.QUEST.probe(), d = window.XRD, q = d.quaternion, c = d.controllers[h]
      const fx = -2 * (q.x * q.z + q.w * q.y), fz = -(1 - 2 * (q.x * q.x + q.y * q.y))
      const r = Math.atan2(fz, fx) - gaze, dx = t.x - cam.x, dz = t.z - cam.z
      const x = Math.cos(r) * dx - Math.sin(r) * dz + d.position.x - c.position.x
      const z = Math.sin(r) * dx + Math.cos(r) * dz + d.position.z - c.position.z
      const y = t.y - (cam.y - d.position.y) - c.position.y
      const yaw = Math.atan2(-x, -z), pitch = Math.atan2(y, Math.hypot(x, z))
      const [sy, cy, sp, cp] = [Math.sin(yaw / 2), Math.cos(yaw / 2), Math.sin(pitch / 2), Math.cos(pitch / 2)]
      c.quaternion.set(cy * sp, sy * cp, -sy * sp, cy * cp)
    }, [hand, target])
  }
  const trigger = async (hand = 'right') => {
    await page.evaluate((h) => window.XRD.controllers[h].updateButtonValue('trigger', 1), hand)
    await frames(3)
    await page.evaluate((h) => window.XRD.controllers[h].updateButtonValue('trigger', 0), hand)
    await frames(3)
  }
  const card = async (id) => {
    await page.waitForFunction((want) => {
      const { panel } = window.QUEST.probe()
      return want ? panel && panel.id === want && panel.painted : !panel
    }, id, { polling: 30, timeout: 8000 }).catch(async () => assert.fail(`expected card ${id}, got ${JSON.stringify((await probe()).panel)?.slice(0, 300)}`))
    if (id) await page.waitForTimeout(420)
  }
  // Aims the ray at a button on the open card and pulls the trigger. `which` is an id or part of its label.
  const press = async (which, hand) => {
    const { panel } = await probe()
    const hit = panel.hits.find((h) => h.id === which) || panel.hits.find((h) => h.text.includes(which))
    assert.ok(hit, `card ${panel.id} has a button ${which}: ${panel.hits.map((h) => h.text || h.id).join(' / ')}`)
    const u = (hit.x - panel.left) * panel.k - panel.w / 2
    await pointAt(hand || 'right', { x: panel.x + panel.ux * u, y: panel.y + panel.h / 2 - (hit.y - panel.top) * panel.k, z: panel.z + panel.uz * u })
    await frames(2)
    await snap(`press-${which}`)
    await trigger(hand)
  }
  // Stands the player in the middle of a cell, facing a direction (0 north, 1 east, 2 south, 3 west).
  const stand = async (x, y, dir) => {
    await engine(([cx, cy, d]) => {
      Object.assign(S, { px: cx + 0.5, py: cy + 0.5, x: cx, y: cy, tw: null, lastArr: `${cx},${cy}` })
      const turns = Math.round(angDiff(window.QUEST.probe().gaze, angOf(d)) / (Math.PI / 4))
      window.XRD.turnBy = turns
    }, [x, y, dir])
    const turns = await engine(() => window.XRD.turnBy)
    for (let i = 0; i < Math.abs(turns); i++) await turn(Math.sign(turns))
  }
  const turn = async (way) => {
    await stick('right', way, 0)
    await frames(3)
    await stick('right', 0, 0)
    await frames(3)
  }
  const walk = async (ms, x = 0, y = -1) => {
    await stick('left', x, y)
    await page.waitForTimeout(ms)
    await stick('left', 0, 0)
    await frames(2)
  }
  // Tilts a controller so the teleport arc comes down on a spot, given in cells.
  const aimJump = async (hand, x, y) => {
    await frames(2)
    const { cam, hands } = await probe(), h = hands[hand === 'left' ? 0 : hands.length - 1]
    const dx = x * 1.8 - cam.x - h.x, dz = y * 1.8 - cam.z - h.z, d = Math.hypot(dx, dz), v2 = 7.5 * 7.5, up = cam.y + h.y
    const root = v2 * v2 - 9.8 * (9.8 * d * d - 2 * up * v2)
    const slope = root > 0 ? (v2 - Math.sqrt(root)) / (9.8 * d) : 1
    await pointAt(hand, { x: x * 1.8, y: up + d * slope, z: y * 1.8 })
    await frames(2)
  }
  // Holds the stick or trigger, reports where the arc landed, and lets go. A valid jump is followed to its end.
  const jump = async (x, y, { hand = 'left', by = 'stick', name } = {}) => {
    const hold = (on) => by === 'stick' ? stick(hand, 0, on ? -1 : 0) : page.evaluate(([h, v]) => window.XRD.controllers[h].updateButtonValue('trigger', v), [hand, on ? 1 : 0])
    const was = await page.evaluate(() => [S.px, S.py])
    await aimJump(hand, x, y)
    await hold(true)
    await page.waitForTimeout(300)
    await frames(3)
    const { arc } = await probe()
    assert.deepEqual(await page.evaluate(() => [S.px, S.py]), was, 'aiming does not move the player')
    if (name) await snap(name)
    await hold(false)
    await frames(2)
    await page.waitForFunction(() => !window.QUEST.probe().jumping, null, { polling: 15 })
    return arc
  }
  return { frames, probe, engine, stick, snap, pointAt, trigger, card, press, stand, turn, walk, jump }
}

// Stands in for Meta's billing, which only answers inside the app installed from the store.
function fakeStore() {
  const sku = 'night_run_supporter', up = () => { if (window.STORE.down) throw new Error('offline') }
  window.getDigitalGoodsService = async (url) => {
    if (url !== 'https://quest.meta.com/billing') throw new Error('unknown billing')
    return {
      getDetails: async () => { up(); return window.STORE.missing ? [] : [{ itemId: sku, title: 'Supporter', price: { currency: 'USD', value: '4.99' } }] },
      listPurchases: async () => { up(); return window.STORE.owned ? [{ itemId: sku, purchaseToken: 't' }] : [] },
      getUserAccountAgeCategory: async () => { if (window.STORE.age === null) throw new Error('no age'); return window.STORE.age },
    }
  }
  window.PaymentRequest = class {
    constructor([method]) { this.ask = { method: method.supportedMethods, sku: method.data.sku } }
    async show() {
      if (window.STORE.pay === 'close') throw new DOMException('closed', 'AbortError')
      if (window.STORE.pay === 'fail') return { details: {}, complete: async (how) => { window.STORE.completed = how } }
      window.STORE.asked = this.ask
      window.STORE.owned = true
      return { details: { purchaseToken: 't' }, complete: async (how) => { window.STORE.completed = how } }
    }
  }
}

// Takes the hurt man into the inn and pays, which is the last thing before the win card.
async function finishGame(vr) {
  const inn = await vr.engine(() => {
    S.phase = 2; S.tv++
    const i = [0, 1, 2, 3].find((d) => open(INN.x - DX[d], INN.y - DY[d]))
    return { x: INN.x - DX[i], y: INN.y - DY[i], dir: i }
  })
  await vr.stand(inn.x, inn.y, inn.dir)
  await vr.snap('inn')
  await vr.stick('left', 0, -1)
  await vr.card('cStory')
  await vr.stick('left', 0, 0)
  await vr.frames(8)
  await vr.snap('story')
  await vr.press('storyB')
  await vr.card('cInn')
  await vr.frames(8)
  await vr.snap('inn-card')
  await vr.press('payB')
  await vr.card('cStory')
  await vr.press('storyB')
}

// Noise from the test's own polling, and from the bare dev server, while the page leaves for Home.
const leaving = /Failed to load|404|UtilityScript/
const near = (a, b, tolerance, message) => assert.ok(Math.abs(a - b) <= tolerance, `${message}: ${a} vs ${b}`)

try {
  // ---- phones and plain desktops: no button, no extra files

  const asked = []
  for (const [name, options] of [
    ['desktop', { headset: false }],
    ['phone', { headset: false, viewport: { width: 375, height: 667 } }],
    // Chrome on Android reports immersive-vr for cardboard viewers.
    ['Android phone', { headset: false, init: () => Object.defineProperty(navigator, 'xr', { configurable: true, value: { isSessionSupported: async () => true } }), viewport: { width: 375, height: 667 }, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' }],
  ]) {
    const { context, page, errors } = await openPage({ ...options, query: '' })
    page.on('request', (request) => asked.push(request.url()))
    await page.waitForTimeout(500)
    assert.equal(await page.evaluate(() => typeof window.QUEST), 'undefined', `${name} never loads quest.js`)
    assert.equal(await page.locator('#questGo, #questSide').count(), 0, `${name} has no Quest button`)
    await page.locator('#go').click()
    await page.waitForTimeout(250)
    assert.ok(await page.locator('#view').evaluate((canvas) => canvas.toDataURL().length) > 8000, `${name} maze is drawn`)
    assert.deepEqual(errors, [], name)
    await context.close()
  }
  assert.ok(!asked.some((url) => /quest\.js|sw\.js/.test(url)))

  // ---- start a session

  const { context, page, errors } = await openPage({ query: '?quest=1&god=1' })
  const vr = driver(page)
  await page.locator('#questGo').waitFor()
  assert.match(await page.locator('#questGo').textContent(), /Play in Quest/)
  await page.locator('#questGo').click()
  await page.waitForFunction(() => window.QUEST.active && window.QUEST.frames > 5)
  let now = await vr.probe()
  near(now.gaze, Math.PI / 2, 0.01, 'the player starts facing the way the maze does')
  near(now.cam.y, 1.6, 0.01, 'eye height follows the headset')
  await vr.card('cIntro')
  await vr.frames(20)
  await vr.snap('intro')
  await vr.press('go')
  await vr.card(null)
  await vr.frames(20)
  await vr.snap('hub')

  const at = () => vr.engine(() => ({ x: S.px, y: S.py, ang: S.ang }))
  const beside = (letter) => vr.engine((c) => {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (MAP[y][x] === c) for (let i = 0; i < 4; i++) {
      const nx = x - DX[i], ny = y - DY[i]
      if (open(nx, ny) && trapAt(nx, ny) < 0) return { x: nx, y: ny, dir: i, gx: x, gy: y }
    }
    return null
  }, letter)
  const menuButton = async () => {
    await vr.engine(() => XRD.controllers.right.updateButtonValue('b-button', 1))
    await vr.frames(3)
    await vr.engine(() => XRD.controllers.right.updateButtonValue('b-button', 0))
    await vr.frames(3)
  }

  // ---- teleporting, the way to move until the player picks smooth walking

  const landed = async (x, y, message) => {
    const p = await at()
    near(p.x, x, 0.12, message)
    near(p.y, y, 0.12, message)
  }
  await vr.engine(() => { S.robbers.length = 0; S.sp.add('13,14'); window.blinks = []; const watch = () => { blinks.push(QUEST.probe().blink); requestAnimationFrame(watch) }; watch() })
  const gems = await vr.engine(() => S.gems), looking = (await vr.probe()).gaze
  let arc = await vr.jump(13.5, 15.4, { name: 'teleport-aim' })
  assert.ok(arc?.ok, 'the arc finds open floor two cells ahead')
  await landed(13.5, 15.4, 'letting the stick go jumps to the marker')
  near((await vr.probe()).gaze, looking, 0.001, 'a jump does not turn the view')
  assert.ok(await vr.engine(() => Math.max(...blinks) > 0.9), 'the jump is covered by a fade')
  assert.equal(await vr.engine(() => S.gems), gems + 1, 'a gem on the way is picked up, as when walking')
  assert.ok(await vr.engine(() => S.visited.has('13,14')), 'and the cell on the way counts as visited')

  await vr.stand(13, 13, 2)
  arc = await vr.jump(13.5, 14.5, { hand: 'right', by: 'trigger' })
  assert.ok(arc?.ok, 'holding the trigger aims too')
  await landed(13.5, 14.5, 'and letting it go jumps')
  await vr.trigger()
  await landed(13.5, 14.5, 'a quick trigger press does not jump')

  await vr.stand(13, 13, 2)
  arc = await vr.jump(11.5, 15.5, { name: 'teleport-wall' })
  assert.equal(arc?.ok, false, 'a wall gets the red marker')
  await landed(13.5, 13.5, 'and no jump')
  await vr.stand(13, 13, 1)
  arc = await vr.jump(17.2, 13.5)
  assert.equal(arc?.ok, false, 'open floor too far away gets the red marker')
  await landed(13.5, 13.5, 'and no jump')

  // A robber on the way stops the jump beside him, so he cannot be skipped.
  await vr.stand(13, 13, 2)
  await vr.engine(() => { S.robbers.push({ sx: 13, sy: 14, x: 13, y: 14, px: 13.5, py: 14.5, gone: 0, hold: 60, amb: 1 }) })
  arc = await vr.jump(13.5, 15.5)
  assert.ok(arc?.ok)
  assert.equal(await vr.engine(() => S.y), 14, 'a jump cannot pass a robber')
  await vr.engine(() => { S.robbers.length = 0 })

  const shut = await beside('R')
  const past = [shut.gx * 2 - shut.x + 0.5, shut.gy * 2 - shut.y + 0.5]
  await vr.stand(shut.x, shut.y, shut.dir)
  arc = await vr.jump(...past, { name: 'teleport-gate' })
  assert.equal(arc?.ok, false, 'the floor behind a shut gate gets the red marker')
  await landed(shut.x + 0.5, shut.y + 0.5, 'and no jump')
  await vr.pointAt('right', { x: (shut.gx + 0.5) * 1.8, y: 1.3, z: (shut.gy + 0.5) * 1.8 })
  await vr.trigger()
  await vr.card('cRG')
  await vr.press('rgX')
  await vr.card(null)
  assert.ok(!(await vr.engine(({ gx, gy }) => open(gx, gy), shut)), 'the trigger asks the gate question and the gate stays shut')
  await vr.engine(({ gx, gy }) => { S.gates.add(gx + ',' + gy); S.tv++ }, shut)
  await vr.stand(shut.x, shut.y, shut.dir)
  arc = await vr.jump(...past)
  assert.ok(arc?.ok, 'once the gate is open the same floor is fine')
  await landed(...past, 'and the jump goes through')
  await vr.engine(({ gx, gy }) => { S.gates.delete(gx + ',' + gy); S.tv++ }, shut)

  // A crusher is a wall until it shows green.
  const crusher = await vr.engine(() => {
    for (const t of TRAPS) for (let i = 0; i < 4; i++) if (open(t.x - DX[i], t.y - DY[i]) && open(t.x + DX[i], t.y + DY[i]) && !ARTK[(t.x + DX[i]) + ',' + (t.y + DY[i])]) return { i: TRAPS.indexOf(t), x: t.x - DX[i], y: t.y - DY[i], dir: i, bx: t.x + DX[i], by: t.y + DY[i] }
  })
  const clock = (c) => vr.engine(([i, want]) => { window.trapC = window.trapC0 || (window.trapC0 = trapC); if (want != null) window.trapC = (k, t) => k === i ? want : trapC0(k, t) }, [crusher.i, c])
  await vr.stand(crusher.x, crusher.y, crusher.dir)
  await clock(2)
  arc = await vr.jump(crusher.bx + 0.5, crusher.by + 0.5)
  assert.equal(arc?.ok, false, 'no jump past a crusher that is not green')
  await clock(0.5)
  arc = await vr.jump(crusher.bx + 0.5, crusher.by + 0.5)
  assert.ok(arc?.ok, 'a green crusher can be crossed')
  await landed(crusher.bx + 0.5, crusher.by + 0.5, 'and the jump lands past it')
  await clock(null)

  await vr.stand(13, 13, 2)
  await menuButton()
  await vr.card('questMenu')
  await vr.frames(8)
  await vr.snap('menu-teleport')
  assert.ok((await vr.probe()).panel.hits.some((h) => h.text === 'Move: Teleport'), 'teleport is the default')
  await vr.press('Move')
  assert.ok((await vr.probe()).panel.hits.some((h) => h.text === 'Move: Smooth walk'))
  assert.equal(await vr.engine(() => JSON.parse(localStorage.getItem('nightrun.quest.v1')).move), 'smooth', 'the choice is saved')
  await menuButton()
  await vr.card(null)

  // ---- walking, turning, walls

  let from = await at()
  await vr.walk(500)
  let to = await at()
  assert.ok(to.y - from.y > 0.25, 'stick forward walks the way the player looks')
  near(to.x, from.x, 0.05, 'and not sideways')
  from = to
  await vr.walk(500, 0, 1)
  assert.ok(from.y - (await at()).y > 0.25, 'stick back walks backwards')
  await vr.stand(13, 13, 2)
  from = await at()
  await vr.walk(400, 1, 0)
  assert.ok((await at()).x < from.x - 0.1, 'facing south, stick right steps west')

  await vr.stand(13, 13, 2)
  const before = (await vr.probe()).gaze
  await vr.turn(1)
  near((await vr.probe()).gaze - before, Math.PI / 4, 0.01, 'stick right turns right once per push')
  await vr.turn(-1)
  near((await vr.probe()).gaze, before, 0.01, 'stick left turns back')

  // A head turned left with the stick still walks where the player looks.
  await vr.engine(() => XRD.quaternion.set(0, Math.SQRT1_2, 0, Math.SQRT1_2))
  await vr.frames(3)
  near((await vr.probe()).gaze, before - Math.PI / 2, 0.01, 'turning the head left turns the view left')
  from = await at()
  await vr.walk(400)
  assert.ok((await at()).x > from.x + 0.2, 'facing east after the head turn, forward walks east')
  await vr.engine(() => XRD.quaternion.set(0, 0, 0, 1))
  await vr.frames(3)

  const wall = await vr.engine(() => {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (MAP[y][x] === '.' && MAP[y + 1][x] === '#' && open(x, y - 1) && !ARTK[x + ',' + y]) return { x, y }
    return null
  })
  await vr.stand(wall.x, wall.y, 2)
  await vr.walk(1200)
  to = await at()
  assert.ok(to.y < wall.y + 1 && to.y > wall.y + 0.5, `walls stop the player (${to.y} in row ${wall.y})`)
  now = await vr.probe()
  near(now.dark, 0, 0.05, 'pressing against a wall does not darken the view')
  await vr.snap('wall')
  await vr.stand(13, 13, 2)
  await vr.stick('left', 0, -1)
  await page.waitForTimeout(350)
  const still = (await vr.probe()).hands
  await vr.frames(3)
  const moving = (await vr.probe()).hands
  still.forEach((hand, i) => near(Math.hypot(hand.x - moving[i].x, hand.z - moving[i].z), 0, 0.001, 'the hands stay with the player while walking'))
  near(moving[1].z, 0.3, 0.06, 'and do not trail behind')
  await vr.snap('walking-vignette')
  await vr.stick('left', 0, 0)
  await vr.stand(wall.x, wall.y, 2)
  await vr.walk(1200)
  // Leaning the real head through the wall darkens the view and does not move the body.
  const lean = async (step) => {
    for (let i = 0; i < 4; i++) {
      await vr.engine((dz) => { XRD.position.z += dz }, step)
      await vr.frames(2)
    }
    await page.waitForTimeout(700)
  }
  from = await at()
  await lean(-0.2)
  now = await vr.probe()
  assert.ok(now.dark > 0.9, `a head inside a wall sees darkness, not the far side (${now.dark})`)
  assert.match(now.toast, /Lean back/)
  near((await at()).y, from.y, 0.12, 'leaning does not push the body through')
  await lean(0.2)
  near((await vr.probe()).dark, 0, 0.1, 'leaning back out brings the view back')


  // Left alone in the middle of a cell, with a real step taken in the room, the body follows.
  await vr.stand(13, 13, 2)
  from = await at()
  for (let i = 0; i < 3; i++) { await vr.engine(() => { XRD.position.x += 0.1 }); await vr.frames(2) }
  near(from.x - (await at()).x, 0.3 / 1.8, 0.03, 'a real step to the right moves the body too')

  // ---- dead ends and clues

  const clue = await vr.engine(() => {
    const a = ART.find((entry) => !entry.secret)
    const d = [0, 1, 2, 3].find((i) => open(a.x + DX[i], a.y + DY[i]) && trapAt(a.x + DX[i], a.y + DY[i]) < 0)
    return { ...a, fromX: a.x + DX[d], fromY: a.y + DY[d], dir: (d + 2) % 4 }
  })
  await vr.stand(clue.fromX, clue.fromY, clue.dir)
  await vr.frames(4)
  await vr.snap('clue-ahead')
  await vr.stick('left', 0, -1)
  await vr.card('cArt')
  await vr.stick('left', 0, 0)
  await vr.frames(8)
  await vr.snap('clue-card')
  const cardText = await page.locator('#cArt').innerText()
  for (const part of [clue.claim, clue.reason, clue.source]) assert.ok(cardText.includes(part), `the clue card shows: ${part}`)
  now = await vr.probe()
  assert.ok(await vr.engine((id) => JR.has(id), clue.id), 'the clue is saved to the journal')
  near(Math.hypot(now.panel.x - now.cam.x, now.panel.z - now.cam.z), 1.5, 0.1, 'the card stands at arm\'s length')
  // The card stays put in the maze: a glance to the side must not drag it along.
  await vr.engine(() => XRD.quaternion.set(0, Math.sin(0.25), 0, Math.cos(0.25)))
  await vr.frames(5)
  const glance = (await vr.probe()).panel
  near(glance.x, now.panel.x, 0.001, 'the card is not locked to the head')
  await vr.engine(() => XRD.quaternion.set(0, 0, 0, 1))
  await vr.press('artB')
  await vr.card(null)

  // ---- cracked wall, reason gate

  const crack = await beside('K')
  await vr.stand(crack.x, crack.y, crack.dir)
  await vr.snap('cracked-wall')
  await vr.pointAt('right', { x: (crack.gx + 0.5) * 1.8, y: 1.3, z: (crack.gy + 0.5) * 1.8 })
  await vr.frames(2)
  await vr.trigger()
  assert.ok(await vr.engine(({ gx, gy }) => open(gx, gy), crack), 'the trigger breaks a cracked wall')
  await vr.frames(4)
  await vr.snap('cracked-wall-open')

  const gate = await beside('R')
  await vr.engine(({ gx, gy }) => S.found.add(GATEK[`${gx},${gy}`].art), gate)
  await vr.stand(gate.x, gate.y, gate.dir)
  await vr.snap('gate')
  await vr.stick('left', 0, -1)
  await vr.card('cRG')
  await vr.stick('left', 0, 0)
  await vr.frames(8)
  await vr.snap('gate-card')
  const answer = (ok) => vr.engine((want) => [...document.querySelectorAll('#rgO .gopt')].find((b) => b.dataset.ok === want).textContent, ok)
  await vr.press(await answer('0'))
  await vr.card('cRG')
  assert.ok(!(await vr.engine(({ gx, gy }) => open(gx, gy), gate)), 'a wrong reason keeps the gate shut')
  await vr.frames(8)
  await vr.snap('gate-wrong')
  await vr.press(await answer('1'))
  await vr.card(null)
  assert.ok(await vr.engine(({ gx, gy }) => open(gx, gy), gate), 'the right reason opens it')
  await vr.frames(10)
  await vr.snap('gate-open')

  // ---- district goal and evidence chain

  await vr.engine((d) => {
    const q = GOALS.find((goal) => goal.d === d)
    S.found.add(CPREF[d][0])
    goalCard(q)
  }, 2)
  await vr.card('cGoal')
  await vr.frames(8)
  await vr.snap('goal')
  await vr.press('goalB')
  await vr.card('cCh')
  await vr.frames(8)
  await vr.snap('chain')
  for (let i = 0; i < 12 && !(await vr.engine(() => CH.win)); i++) {
    const tile = await vr.engine(() => { const t = CH.tiles.find((entry) => entry[1] === CH.f.indexOf(0) && !entry[2]); return t ? t[0] : null })
    if (!tile) break
    await vr.press(tile)
    await page.waitForTimeout(700)
  }
  await vr.frames(8)
  await vr.snap('chain-done')

  assert.equal(await vr.engine(() => PG.stars[2]), await vr.engine(() => CPREF[2][0]), 'the chain earns the district star')
  await vr.press('chX')
  await vr.card(null)

  // ---- Star Tower: place the parts, then turn a crank by dragging the ray around it

  await vr.engine(() => { PG.parts = [...PIDS]; PG.partsOn = 1; openFT() })
  await vr.card('cFT')
  await vr.frames(12)
  await vr.snap('star-tower')
  for (let i = 0; i < 6; i++) {
    await vr.press('Tap to place')
    await page.waitForTimeout(350)
  }
  assert.ok(await vr.engine(() => allPlaced()), 'every part can be placed')
  await page.waitForFunction(() => $('ftMsg').style.display === 'flex', null, { timeout: 8000 })
  await vr.frames(12)
  await vr.snap('star-tower-claim')
  await vr.press('ftMB')
  await page.waitForFunction(() => FT.st === 'try')
  await vr.frames(12)
  const crank = await vr.engine(() => ({ i: FT.tc, v: FT.c[FT.tc].v }))
  const { panel: tower } = await vr.probe()
  const wheel = await vr.engine((i) => { const r = $('ftc' + i).querySelector('canvas').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.5, r: r.width * 0.3 } }, crank.i)
  const onCard = (x, y) => {
    const u = (x - tower.left) * tower.k - tower.w / 2
    return { x: tower.x + tower.ux * u, y: tower.y + tower.h / 2 - (y - tower.top) * tower.k, z: tower.z + tower.uz * u }
  }
  await vr.pointAt('right', onCard(wheel.x + wheel.r, wheel.y))
  await vr.frames(2)
  await vr.engine(() => XRD.controllers.right.updateButtonValue('trigger', 1))
  await vr.frames(3)
  for (let a = 1; a <= 6; a++) await vr.pointAt('right', onCard(wheel.x + Math.cos(a * 0.35) * wheel.r, wheel.y + Math.sin(a * 0.35) * wheel.r))
  await vr.frames(3)
  const turned = await vr.engine((i) => FT.c[i].v, crank.i)
  await vr.snap('star-tower-crank')
  await vr.engine(() => XRD.controllers.right.updateButtonValue('trigger', 0))
  await vr.frames(3)
  assert.ok(Math.abs(turned - crank.v) > 0.03, `dragging the ray turns the crank (${crank.v} to ${turned})`)
  await vr.press('ftX')
  await vr.card(null)

  // ---- things to tap, and getting hit

  await vr.stand(13, 13, 2)
  await vr.engine(() => { S.robbers.length = 0; S.robbers.push({ sx: 13, sy: 15, x: 13, y: 15, px: 13.5, py: 15.5, gone: 0, hold: 60, amb: 1 }) })
  await vr.frames(4)
  await vr.snap('robber')
  now = await vr.probe()
  await vr.pointAt('right', now.sprites.find((entry) => entry.kind === 'robber'))
  await vr.frames(3)
  assert.equal((await vr.probe()).aim?.kind, 'robber', 'the ray finds the robber')
  await vr.trigger()
  assert.ok(await vr.engine(() => S.robbers.every((r) => r.gone)), 'the trigger sends the robber away')
  await vr.engine(() => { S.robbers.length = 0 })
  assert.ok(await vr.engine(() => { S.lit.delete(0); return !S.lit.has(0) }))
  await vr.frames(3)
  await vr.pointAt('right', (await vr.probe()).sprites.find((entry) => entry.kind === 'lamp' && entry.dist < 3))
  await vr.frames(3)
  await vr.trigger()
  assert.ok(await vr.engine(() => S.lit.has(0)), 'the trigger lights a lamp')

  // A hit bumps the player back. In a headset that must be a blink, never a slide or a spin.
  await vr.stand(13, 15, 2)
  await vr.engine(() => { Q.delete('god'); S.inv = 0; S.hist = [{ x: 13, y: 14 }]; window.seen = []; hit('Ouch!'); Q.set('god', '1') })
  const track = []
  for (let i = 0; i < 6; i++) { await vr.frames(1); const p = await vr.probe(); track.push([p.cam.z, p.gaze, p.blink]) }
  near(track.at(-1)[0], 14.5 * 1.8, 0.05, 'the bump lands one cell back')
  assert.ok(new Set(track.map((row) => row[0].toFixed(3))).size <= 2, 'the bump is a single jump, not a slide')
  assert.ok(track.every((row) => Math.abs(row[1] - track[0][1]) < 0.001), 'the bump does not turn the view')
  assert.ok(track.some((row) => row[2] > 0.4), 'the jump is covered by a blink')
  await vr.snap('hit')

  // ---- menu, map, journal, comfort settings

  await menuButton()
  await vr.card('questMenu')
  await vr.frames(8)
  await vr.snap('menu')
  from = await at()
  await vr.walk(300)
  assert.deepEqual(await at(), from, 'the menu pauses walking')
  await vr.press('Turn size')
  await vr.press('Darker edges')
  assert.deepEqual(await vr.engine(() => JSON.parse(localStorage.getItem('nightrun.quest.v1'))), { vignette: false, snap: 30, move: 'smooth' })
  await menuButton()
  await vr.card(null)
  const g0 = (await vr.probe()).gaze
  await vr.turn(1)
  near((await vr.probe()).gaze - g0, Math.PI / 6, 0.01, 'the smaller turn size applies')
  await vr.turn(-1)
  await menuButton()
  await vr.card('questMenu')
  await vr.press('Turn size')
  await vr.press('Darker edges')
  await vr.press('Map')
  await vr.card('mapBig')
  await vr.frames(10)
  await vr.snap('map')
  await vr.press('mx')
  await vr.card(null)
  await menuButton()
  await vr.card('questMenu')
  await vr.press('Journal')
  await vr.card('jr')
  await vr.frames(8)
  await vr.snap('journal')
  if ((await vr.probe()).panel.scrolls) {
    await vr.stick('right', 0, 1)
    await page.waitForTimeout(400)
    await vr.stick('right', 0, 0)
    await vr.frames(4)
    assert.ok(await vr.engine(() => [...document.querySelectorAll('#jr, #jr *')].some((el) => el.scrollTop > 20)), 'the right stick scrolls a long card')
    await vr.snap('journal-scrolled')
  }
  await vr.press('jx')
  await vr.card(null)

  // ---- the headset pausing the app, and putting the controllers down

  await vr.engine(() => XRD.updateVisibilityState('visible-blurred'))
  await vr.frames(3)
  const t0 = await vr.engine(() => S.t)
  await vr.stick('left', 0, -1)
  await vr.frames(8)
  assert.equal(await vr.engine(() => S.t), t0, 'the maze stops while a system menu is open')
  await vr.stick('left', 0, 0)
  await vr.engine(() => XRD.updateVisibilityState('visible'))
  await vr.frames(4)
  assert.ok((await vr.engine(() => S.t)) > t0, 'and carries on afterwards')
  await vr.engine(() => { XRD.controllers.left.connected = false; XRD.controllers.right.connected = false })
  await page.waitForTimeout(2200)
  await vr.frames(3)
  const t1 = await vr.engine(() => S.t)
  await vr.frames(8)
  assert.equal(await vr.engine(() => S.t), t1, 'robbers and traps wait while there are no controllers')
  assert.match((await vr.probe()).toast, /Pick up your controllers/)
  await vr.snap('no-controllers')
  await vr.engine(() => { XRD.controllers.left.connected = true; XRD.controllers.right.connected = true })
  await vr.frames(4)

  // ---- facing forward again

  await vr.engine(() => XRD.recenter())
  await vr.frames(4)
  now = await vr.probe()
  near(now.lean.x, 0, 0.02, 'the headset\'s own recentre keeps the player in the corridor')

  // ---- helping the man, the inn, and winning

  await finishGame(vr)
  await vr.card('cEnd')
  await vr.frames(12)
  await vr.snap('win')
  now = await vr.probe()
  assert.match(await page.locator('#cEnd').innerText(), /Good job!/)
  assert.ok(now.panel.hits.some((h) => h.text.includes('Home')))
  assert.doesNotMatch(await page.locator('#wrap').innerText(), /support|purchase/i, 'the browser version never mentions a purchase')
  assert.ok(await page.locator('.qbadge, .qthank, #questThanks button, #questMenu button:text("Restore")').evaluateAll((els) => els.length === 5 && els.every((el) => !el.offsetParent)))
  assert.deepEqual(errors, [])
  // The page leaves for Silver City Home part way through the press.
  await Promise.all([page.waitForURL(`${base}/`), vr.press('Home').catch(() => {})])
  assert.deepEqual(errors.filter((error) => !leaving.test(error)), [])
  await context.close()

  // ---- one controller with smooth walking saved from last time, then hands

  {
    const { context, page, errors } = await openPage({ query: '?quest=1&god=1', init: () => localStorage.setItem('nightrun.quest.v1', '{"move":"smooth"}') })
    const vr = driver(page)
    const at = () => vr.engine(() => ({ x: S.px, y: S.py }))
    await page.locator('#questSide').waitFor()
    await page.evaluate(() => { XRD.controllers.left.connected = false })
    // Started from the maze itself, with the side button.
    await page.locator('#go').click()
    await page.locator('#questSide').click()
    await page.waitForFunction(() => window.QUEST.active && window.QUEST.frames > 5)
    await vr.card(null)
    const from = await at()
    await vr.stick('right', 0, -1)
    await page.waitForTimeout(400)
    await vr.stick('right', 0, 0)
    assert.ok((await at()).y > from.y + 0.15, 'one controller can walk')
    const before = (await vr.probe()).gaze
    await vr.turn(1)
    near((await vr.probe()).gaze - before, Math.PI / 4, 0.01, 'one controller can turn')
    await vr.snap('one-controller')
    await page.evaluate(() => { XRD.primaryInputMode = 'hand' })
    await page.waitForTimeout(1900)
    assert.match((await vr.probe()).toast, /Pick up your controllers/, 'hands alone cannot walk, and the game says so')

    // Taking the headset to its home menu and closing the app ends the session: back to Silver City Home.
    await Promise.all([page.waitForURL(`${base}/`), page.evaluate(() => { XRD.activeSession?.end() }).catch(() => {})])
    assert.deepEqual(errors.filter((error) => !leaving.test(error)), [])
    await context.close()
  }

  // ---- a headset that refuses the session leaves a playable page

  {
    const { context, page, errors } = await openPage({ init: () => { navigator.xr.requestSession = async () => { throw new DOMException('no', 'NotAllowedError') } } })
    await page.locator('#questGo').click()
    await page.waitForFunction(() => /Could not start VR/.test($('toast').textContent))
    await page.locator('#go').click()
    await page.waitForTimeout(200)
    assert.equal(await page.evaluate(() => window.QUEST.active || S.paused), false)
    assert.deepEqual(errors, [])
    await context.close()
  }

  // ---- the installed app: straight into VR, and Home stays inside it

  {
    const { context, page, errors } = await openPage({ init: () => { window.getDigitalGoodsService = async () => { throw new Error('no billing') } } })
    const vr = driver(page)
    await page.waitForFunction(() => window.QUEST?.active, null, { timeout: 8000 })
    await vr.card('cIntro')
    await vr.press('go')
    await vr.card(null)
    await page.evaluate(() => { XRD.controllers.left.connected = false })
    await vr.frames(3)
    assert.ok((await vr.jump(13.5, 14.5, { hand: 'right' }))?.ok)
    near(await vr.engine(() => S.py), 14.5, 0.12, 'one controller can teleport')
    await vr.engine(() => { $('cEnd').style.display = 'block'; S.paused = true; S.done = true })
    await vr.card('cEnd')
    await vr.press('Home')
    await vr.card('cIntro')
    assert.ok(await vr.engine(() => window.QUEST.active && S.x === START.x && S.y === START.y), 'Home restarts at the hub without leaving the app')
    near((await vr.probe()).gaze, Math.PI / 2, 0.01, 'and faces the first road again')
    assert.deepEqual(errors, [])
    await context.close()
  }

  // ---- the app from the Meta Store: everything is free, with one optional thank-you at the finish

  {
    const openApp = async (store = {}, init = '') => {
      const opened = await openPage({ init: `window.STORE = ${JSON.stringify({ owned: false, age: 3, pay: 'ok', ...store })}; (${fakeStore})(); localStorage.setItem('nightrun.quest.v1', '{"move":"smooth"}'); ${init}` })
      const vr = driver(opened.page)
      await opened.page.waitForFunction(() => window.QUEST?.active, null, { timeout: 8000 })
      await vr.card('cIntro')
      await opened.page.waitForTimeout(100)
      return { ...opened, vr }
    }
    const menu = async (vr) => {
      await vr.engine(() => XRD.controllers.right.updateButtonValue('b-button', 1))
      await vr.frames(3)
      await vr.engine(() => XRD.controllers.right.updateButtonValue('b-button', 0))
      await vr.card('questMenu')
    }
    const win = async (vr) => {
      await vr.engine(() => { S.robbers.length = 0 })
      await finishGame(vr)
    }
    const offer = (page) => page.evaluate(() => document.getElementById('questThanks').style.display === 'block')
    const saved = (page) => page.evaluate(() => localStorage.getItem('nightrun.supporter.v1'))
    const shows = (page, selector) => page.locator(selector).evaluate((el) => !el.hidden)

    // Playing it all without buying.
    let app = await openApp()
    await app.vr.press('go')
    await app.vr.card(null)
    await app.page.evaluate(() => { window.offers = 0; new MutationObserver(() => { if (questThanks.style.display === 'block') offers++ }).observe(questThanks, { attributes: true }) })
    for (const [x, y] of await app.vr.engine(() => Object.keys(ARTK).map((key) => key.split(',').map(Number)))) {
      await app.vr.engine(([cx, cy]) => { Object.assign(S, { px: cx + 0.5, py: cy + 0.5, x: cx, y: cy, tw: null, lastArr: '' }) }, [x, y])
      await app.vr.frames(2)
      assert.equal(await app.page.evaluate(() => window.offers), 0, 'no clue, in any district, leads to a purchase')
      await app.vr.engine(() => { document.querySelectorAll('.card').forEach((el) => { el.style.display = 'none' }); S.paused = false })
    }
    await win(app.vr)
    await app.vr.card('questThanks')
    await app.vr.frames(8)
    await app.vr.snap('thanks')
    const words = await app.page.locator('#questThanks').innerText()
    for (const part of [/Thank you for playing/, /\$4\.99/, /one-time/, /Night Run is free/, /Ask a parent/]) assert.match(words, part)
    await app.vr.press('No thanks')
    await app.vr.card('cEnd')
    await app.vr.frames(20)
    assert.ok(!(await offer(app.page)), 'No thanks is the end of it')
    assert.equal(await app.page.evaluate(() => window.STORE.asked), undefined, 'and nothing was charged')
    assert.ok(!(await shows(app.page, '.qthank')))
    await app.vr.press('keepB')
    await app.vr.card(null)
    await app.vr.frames(10)
    assert.equal(await app.page.evaluate(() => window.offers), 1, 'one finish, one offer')
    await menu(app.vr)
    await app.vr.press('Restore')
    await app.vr.frames(4)
    assert.match((await app.vr.probe()).toast, /No Supporter purchase found/)
    await app.vr.snap('restore')
    await app.vr.press('Journal')
    await app.vr.card('jr')
    assert.ok(!(await shows(app.page, '.qbadge')))
    await app.vr.press('jx')
    await app.vr.card(null)

    // The next finish may ask again. Closing the store and a failed payment both leave the player free to go on.
    await menu(app.vr)
    await app.vr.press('Start over')
    await app.vr.card(null)
    await win(app.vr)
    await app.vr.card('questThanks')
    for (const pay of ['close', 'fail']) {
      await app.page.evaluate((how) => { window.STORE.pay = how }, pay)
      await app.vr.press('Support')
      await app.vr.frames(6)
      assert.match(await app.page.locator('#questThanks').innerText(), /did not go through/)
      assert.equal(await saved(app.page), null)
    }
    await app.page.evaluate(() => { window.STORE.pay = 'ok' })
    await app.vr.press('Support')
    await app.vr.card('cEnd')
    await app.vr.frames(8)
    await app.vr.snap('supporter-win')
    assert.deepEqual(await app.page.evaluate(() => window.STORE.asked), { method: 'https://quest.meta.com/billing', sku: 'night_run_supporter' })
    assert.equal(await app.page.evaluate(() => window.STORE.completed), 'success')
    assert.ok(await shows(app.page, '.qthank'), 'the finish screen says thank you')
    assert.equal(await saved(app.page), '1')
    await app.vr.press('keepB')
    await app.vr.card(null)
    await menu(app.vr)
    await app.vr.press('Journal')
    await app.vr.card('jr')
    await app.vr.frames(8)
    await app.vr.snap('supporter-journal')
    assert.ok(await shows(app.page, '.qbadge'), 'the Journal has the badge')
    assert.deepEqual(app.errors, [])
    await app.context.close()

    // A supporter keeps the badge with no connection, and is never asked again.
    const remembered = "if (!sessionStorage.seen) { sessionStorage.seen = 1; localStorage.setItem('nightrun.supporter.v1', '1') }"
    for (const [name, store, init, keeps] of [
      ['store out of reach', { down: true }, '', true],
      ['offline with an empty answer', {}, "Object.defineProperty(navigator, 'onLine', { value: false })", true],
      ['still owned', { owned: true }, '', true],
      ['refunded', {}, '', false],
    ]) {
      app = await openApp(store, remembered + ';' + init)
      assert.equal(await shows(app.page, '.qbadge'), keeps, name)
      assert.equal(await saved(app.page), keeps ? '1' : null, name)
      await app.vr.press('go')
      await app.vr.card(null)
      await win(app.vr)
      await app.vr.card(keeps ? 'cEnd' : 'questThanks')
      assert.deepEqual(app.errors, [], name)
      await app.context.close()
    }

    // Restoring a purchase that the launch check could not see.
    app = await openApp({ owned: true, down: true })
    assert.ok(!(await shows(app.page, '.qbadge')))
    await app.vr.press('go')
    await app.vr.card(null)
    await menu(app.vr)
    await app.vr.press('Restore')
    await app.vr.frames(4)
    assert.match((await app.vr.probe()).toast, /Could not reach the store/)
    await app.page.evaluate(() => { window.STORE.down = false })
    await app.vr.press('Restore')
    await app.vr.frames(4)
    assert.match((await app.vr.probe()).toast, /badge restored/)
    assert.ok(await shows(app.page, '.qbadge'))
    assert.equal(await saved(app.page), '1')
    await app.context.close()

    // Children of 10 to 12 are not asked. A failed age check, or a product the store does not know, never stops the game.
    for (const [name, store, asks] of [
      ['child', { age: 1 }, false], ['child, as a word', { age: 'CH' }, false], ['teen', { age: 2 }, true],
      ['age check failed', { age: null }, true], ['no such product', { missing: true }, false],
    ]) {
      app = await openApp(store)
      await app.vr.press('go')
      await app.vr.card(null)
      await win(app.vr)
      await app.vr.card(asks ? 'questThanks' : 'cEnd')
      assert.deepEqual(app.errors, [], name)
      await app.context.close()
    }
  }

  // ---- the built site: offline play, and nothing extra for Silver City Home

  {
    const built = mkdtempSync(join(tmpdir(), 'night-run-site-'))
    await build({ root, logLevel: 'error', build: { outDir: built, emptyOutDir: true } })
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' }
    const site = createHttpServer((request, response) => {
      const path = join(built, normalize(decodeURIComponent(request.url.split('?')[0])))
      if (!path.startsWith(built) || !existsSync(path)) { response.writeHead(404).end(); return }
      response.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' }).end(readFileSync(path))
    })
    await new Promise((resolve) => site.listen(0, '127.0.0.1', resolve))
    const origin = `http://127.0.0.1:${site.address().port}`
    const homeWorker = readFileSync(join(built, 'sw.js'), 'utf8')
    assert.match(homeWorker, /night-run\/index\.html/)
    assert.doesNotMatch(homeWorker, /night-run\/(quest\.js|sw\.js|privacy\.html)/, 'phones do not download Quest files')

    const { context, page, errors } = await openPage({ serviceWorkers: 'allow' })
    await page.goto(`${origin}/night-run/index.html?quest=1`)
    await page.evaluate(async () => { await caches.open('someone-elses-cache'); await navigator.serviceWorker.ready })
    await page.waitForFunction(() => navigator.serviceWorker.controller)
    const kept = await page.evaluate(async () => (await (await caches.open('night-run-quest-v1')).keys()).map((request) => new URL(request.url).pathname))
    for (const file of readdirSync(join(built, 'night-run/assets'))) assert.ok(kept.includes(`/night-run/assets/${file}`), `${file} is saved for offline play`)
    assert.ok(await page.evaluate(() => caches.has('someone-elses-cache')), 'other caches on this site are left alone')

    site.closeAllConnections()
    await new Promise((resolve) => site.close(resolve))
    errors.length = 0
    await page.goto(`${origin}/night-run/index.html?quest=1`)
    await page.locator('#questGo').click()
    const vr = driver(page)
    await vr.card('cIntro')
    await vr.frames(10)
    await vr.snap('offline')
    await vr.press('go')
    await vr.card(null)
    assert.ok(await page.evaluate(() => [...Object.values(SPR), ...Object.values(ICON)].every((im) => im.tagName === 'CANVAS' || im.naturalWidth > 0)), 'every picture loads offline')
    assert.deepEqual(errors.filter((error) => !/ERR_CONNECTION_REFUSED/.test(error)), [])
    await context.close()
    rmSync(built, { recursive: true, force: true })
  }
} finally {
  await browser.close()
  await server.close()
}
console.log('check-quest-vr: ok')
