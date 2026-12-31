/**
 * Phone Night Watch (1.4.478).
 * The map sheet, the clear-bar buttons, and a walker beside a lamp.
 */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { SAVE_KIND, emptyProgress, normalizeProgress } from '../src/lib/save.ts'
import { bestStars } from '../src/lib/stars.ts'
import { EASY_LINE_ORDER } from '../src/easyTrail/trail/loop.ts'
import { SAVE_SCHEMA_VERSION, STORAGE_KEY } from '../src/config/app.ts'
import { LAMP_GLYPH_COLOR } from '../src/nightWatch/lampGlyph.ts'
import { LAMP_ART_HALF_UNITS, LAMP_ART_UP_UNITS } from '../src/nightWatch/lampGlyphPlace.ts'
import { BRIGHT_LINE, LESSON_LOCK, PATH_LINE, TREE_LOCK } from '../src/nightWatch/upgradeTree.ts'
import { EASY } from '../src/lib/easyUi.ts'
import { EASY_WIN_PRAISE_KEY, WIN_PRAISE_EASY_LINES } from '../src/lib/easyWinPraise.ts'
import { shortestMazePath } from '../src/lib/roadMaze.ts'
import { withPlaytest1 } from './dev-ui-playtest.mjs'
import { lineTakeaway } from '../src/lib/successBeat.ts'
import { SOURCE_DIG_AGAIN } from '../src/lib/sourceDig.ts'
import { GEM_SIGHT_CUE } from '../src/lib/gemJar.ts'
import { buildGemPuzzle, matchBonusWord, matchGemWord } from '../src/lib/gemSearch.ts'

const SAVE = {
  kind: SAVE_KIND,
  schemaVersion: SAVE_SCHEMA_VERSION,
  appVersion: '1.4.478',
  savedAt: '2026-10-15T00:00:00.000Z',
  progress: {
    started: true,
    easyMode: true,
    theme: 'candy',
    completed: [],
    lastDailyDate: '2026-10-14',
    held: [],
  },
}

const WIDTHS = [
  [375, 667],
  [390, 844],
  [412, 915],
  [412, 732],
  [768, 1024],
]

const TYPES = ['love', 'logic', 'reason', 'science']
const SEATS = [
  { x: 430, y: 160 - 26 },
  { x: 250, y: 300 - 26 },
  { x: 230, y: 440 - 26 },
  { x: 310, y: 580 - 26 },
  { x: 420, y: 430 - 26 },
  { x: 450, y: 210 - 26 },
  { x: 210, y: 740 - 26 },
]

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true })
  } catch {
    return await chromium.launch({ headless: true, channel: 'chrome' })
  }
}

async function noScroll(page, label) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  assert.ok(overflow <= 1, `${label} horizontal scroll ${overflow}`)
}

const SHOTS = join(tmpdir(), 'cursor-phone-fixes-shots')
mkdirSync(SHOTS, { recursive: true })

async function assertHeavenClear(page, label, shot = '') {
  const read = () =>
    page.evaluate(() => {
      const sign = document.querySelector('g.defend-heaven')
      const a = sign?.getBoundingClientRect()
      const rail = document.querySelector('.nw-rail .defend-abilities')
      const b = rail?.getBoundingClientRect()
      if (!a || !b || a.width < 1 || b.width < 1) return { hit: 'missing' }
      const label = sign.querySelector('.defend-heaven-label')
      const text = label && getComputedStyle(label).display !== 'none' ? label.getBoundingClientRect() : null
      const markers = [...document.querySelectorAll('.nw-spawn-marker')]
        .map((el) => el.getBoundingClientRect())
        .filter((box) => box.width > 1 && box.height > 1)
      return {
        hit: a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top,
        labelGap: text ? b.left - text.right : null,
        marker: markers.some((m) => a.left < m.right && a.right > m.left && a.top < m.bottom && a.bottom > m.top),
      }
    })
  let seen = await read()
  for (let i = 0; i < 10 && seen.hit !== false; i += 1) {
    await page.waitForTimeout(100)
    seen = await read()
  }
  assert.equal(seen.hit, false, `#792 ${label} Heaven sign clear of the lamp rail`)
  if (seen.labelGap !== null) assert.ok(seen.labelGap >= 4, `#792 ${label} Heaven label ends 4px left of the rail (${seen.labelGap})`)
  assert.equal(seen.marker, false, `#792 ${label} Heaven sign stays off the spawn arches`)
  if (shot) await page.screenshot({ path: `${SHOTS}/${shot}.png` })
}

async function assertReadoutClear(page, label) {
  const hit = await page.evaluate(() => {
    const pill = document.querySelector('.nw-tap-readout')?.getBoundingClientRect()
    if (!pill || pill.width < 2 || pill.height < 2) return false
    return [...document.querySelectorAll('.defend-clear-lamp')].some((lamp) => {
      const box = lamp.getBoundingClientRect()
      return box.width > 1 && pill.left < box.right && pill.right > box.left && pill.top < box.bottom && pill.bottom > box.top
    })
  })
  assert.equal(hit, false, `#792 ${label} readout pill avoids the lamp pins`)
}

async function openNight(page) {
  await page.goto('/?playtest=1&nwCam=0')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.locator('summary', { hasText: 'Developer' }).click()
  await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
  await page.locator('[data-map-overlay]').waitFor()
}

async function clientSeat(page, seat) {
  return page.evaluate((spot) => {
    const svg = document.querySelector('.defend-board')
    if (!(svg instanceof SVGSVGElement)) return null
    const ctm = svg.getScreenCTM()
    if (!ctm) return null
    const point = svg.createSVGPoint()
    point.x = spot.x
    point.y = spot.y
    const client = point.matrixTransform(ctm)
    const hud = [...document.querySelectorAll('.nw-rail, .nw-docks, .nw-balloon-slot, .nw-wave-overlay')]
    const covered = hud.some((node) => {
      const box = node.getBoundingClientRect()
      return (
        box.width > 1 &&
        client.x >= box.left &&
        client.x <= box.right &&
        client.y >= box.top &&
        client.y <= box.bottom
      )
    })
    const hit = document.elementFromPoint(client.x, client.y)
    return { x: client.x, y: client.y, covered, onBoard: Boolean(hit && hit.closest('.defend-board')) }
  }, seat)
}

async function plantFour(page) {
  await page.locator('.defend-board').waitFor()
  let placed = 0
  for (const seat of SEATS) {
    if (placed >= 4) break
    const point = await clientSeat(page, seat)
    if (!point || point.covered || !point.onBoard) continue
    const type = TYPES[placed]
    await page.locator(`[data-type="${type}"]`).click()
    await page.locator(`[data-type="${type}"][aria-pressed="true"]`).waitFor()
    await page.mouse.click(point.x, point.y)
    const count = await page.locator('[data-tower-type]').count()
    if (count > placed) placed = count
  }
  assert.equal(placed, 4, '1.4.478 four lamps are planted after the map panel closes')
}

function findWalker(besideIcon) {
  const lamps = [...document.querySelectorAll('[data-lamp-icon]')]
  const rings = [...document.querySelectorAll('.defend-range')]
  const card = document.querySelector('.defend-tower-card')?.getBoundingClientRect()
  const walkers = [...document.querySelectorAll('[data-walker-id]')]
  for (const walker of walkers) {
    const face = walker.querySelector('.defend-raider-hit')
    if (!face) continue
    const box = face.getBoundingClientRect()
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    if (x < 0 || y < 0) continue
    const onIcon = lamps.some((lamp) => {
      const icon = lamp.getBoundingClientRect()
      return x >= icon.left && x <= icon.right && y >= icon.top && y <= icon.bottom
    })
    if (besideIcon && onIcon) continue
    if (!besideIcon && card) {
      const inside =
        x >= card.left && x <= card.right && y >= card.top && y <= card.bottom
      if (inside) continue
    }
    const inRing = rings.some((ring) => {
      const ringBox = ring.getBoundingClientRect()
      const cx = ringBox.x + ringBox.width / 2
      const cy = ringBox.y + ringBox.height / 2
      const radius = ringBox.width / 2
      return Math.hypot(x - cx, y - cy) <= radius * 0.92
    })
    if (besideIcon && !inRing) continue
    const node = document.elementFromPoint(x, y)
    const hit = node?.closest?.('[data-walker-id]')
    if (!hit) continue
    return { x, y, id: hit.getAttribute('data-walker-id') }
  }
  return null
}

async function tapTotals(page) {
  return page.evaluate(() => {
    const node = document.querySelector('[data-tap-hits]')
    return {
      hits: Number(node?.getAttribute('data-tap-hits') ?? '0'),
      misses: Number(node?.getAttribute('data-tap-misses') ?? '0'),
    }
  })
}

async function tapWalker(page, spot, label) {
  const before = await tapTotals(page)
  await page.mouse.click(spot.x, spot.y)
  await page.waitForTimeout(250)
  const after = await tapTotals(page)
  assert.ok(
    after.hits + after.misses > before.hits + before.misses,
    `${label} reaches the walker through the glow gate (${before.hits}+${before.misses} -> ${after.hits}+${after.misses})`,
  )
}

async function buttonRects(page) {
  return page.locator('.defend-clear-row button').evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect()
      return {
        name: node.getAttribute('aria-label') || node.textContent.trim(),
        x: rect.x,
        y: rect.y,
        w: rect.width,
        h: rect.height,
      }
    }),
  )
}


const NW_MAPS = ['a2', 'far-hills', 'map03', 'map04', 'map05', 'map06']
const NW_LIVE = { a2: 5, 'far-hills': 8, map03: 11, map04: 7, map05: 3, map06: 7 }
const NW_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
]
/** Dead seat paint on 1.4.510 main. B6 only changes when it shows. */
const DEAD_FILL = 'rgba(72, 76, 86, 0.5)'
const DEAD_STROKE = 'rgba(154, 158, 168, 0.78)'
/** Measured on 1.4.528 main: clear to an enabled Continue. */
/** Begin → first walker on a2 round 2 with motion (#756): mean ~2390 ms on 2026-10-28 main (NWUI-8 regression band only). */
const MAIN_FIRST_WALKER_MS = 2390
const MAIN_CONTINUE_MS = 0
const FIRST_WALKER_VISIBLE_CEILING_MS = 35_000
/** Measured .nw-hud strip height on live 1.4.551 Easy at 375×667 (border box). */
const EASY_HUD_STRIP_HEIGHT_MAIN_375 = 48

/** Hearts, wave pill, TAP line, and pace chip stay on one row without overlapping. */
async function assertHudCrowding(page, label) {
  const read = await page.evaluate(() => {
    const pick = (sel) => {
      const node = document.querySelector(sel)
      if (!node) return null
      const st = getComputedStyle(node)
      if (st.display === 'none' || st.visibility === 'hidden') return null
      const b = node.getBoundingClientRect()
      if (b.width < 2 || b.height < 2) return null
      return { sel, left: b.left, top: b.top, right: b.right, bottom: b.bottom }
    }
    const parts = [
      pick('.defend-hearts'),
      pick('.nw-wave-overlay .defend-wave'),
      pick('.defend-count'),
      pick('.nw-hud > .nw-pace'),
    ].filter(Boolean)
    const clashes = []
    for (let i = 0; i < parts.length; i += 1) {
      for (let j = i + 1; j < parts.length; j += 1) {
        const a = parts[i]
        const b = parts[j]
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (ox > 0.5 && oy > 0.5) clashes.push([a.sel, b.sel, ox, oy])
      }
    }
    const hud = document.querySelector('.nw-hud')?.getBoundingClientRect()
    return {
      parts: parts.map((p) => p.sel),
      clashes,
      hudHeight: hud ? hud.height : null,
      hudBottom: hud ? hud.bottom : null,
    }
  })
  assert.deepEqual(read.clashes, [], `#868 ${label} HUD row has no overlaps ${JSON.stringify(read)}`)
  assert.ok(read.parts.length >= 3, `#868 ${label} HUD row parts render ${JSON.stringify(read.parts)}`)
  return read
}

async function panBoard(page, dx, dy) {
  const pan = page.locator('.nw-pan').first()
  const box = (await pan.count()) ? await pan.boundingBox() : await page.locator('.defend-frame').boundingBox()
  assert.ok(box, 'nw-pan for camera drag')
  const x0 = box.x + box.width * 0.5
  const y0 = box.y + box.height * 0.35
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  await page.mouse.move(x0 + dx, y0 + dy, { steps: 12 })
  await page.mouse.up()
  await page.waitForTimeout(120)
}

/** After Begin, wait until a walker has a visible box (not a fixed run-in delay). */
async function waitForFirstWalkerVisible(page, ceilingMs = FIRST_WALKER_VISIBLE_CEILING_MS) {
  const t0 = Date.now()
  while (Date.now() - t0 < ceilingMs) {
    const seen = await page.evaluate(() => {
      for (const node of document.querySelectorAll('.easy-walker, [data-walker-id], [data-walker-tap]')) {
        const b = node.getBoundingClientRect()
        if (b.width > 1 && b.height > 1) return true
      }
      return false
    })
    if (seen) return Date.now() - t0
    await page.waitForTimeout(50)
  }
  assert.fail(`first walker visible within ${ceilingMs}ms`)
}

async function openMap(browser, port, width, height, map, { motion = false, search = '?playtest=1&nwSeed=2', baseURL, deviceScaleFactor = 1 } = {}) {
  const context = await browser.newContext({
    baseURL: baseURL || `http://127.0.0.1:${port}/`,
    viewport: { width, height },
    deviceScaleFactor,
    reducedMotion: motion ? 'no-preference' : 'reduce',
  })
  await context.addInitScript(
    (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
    { key: STORAGE_KEY, save: SAVE },
  )
  const page = await context.newPage()
  const query = search.includes('nwCam=') ? search : `${search}&nwCam=0`
  const withMap = map === 'a2' ? query : `${query}&nwMap=${map}`
  const live = baseURL && /github\.io\//.test(baseURL)
  const dest = live
    ? withMap.includes('cb=')
      ? withMap
      : `${withMap}&cb=${Date.now()}`
    : withMap.startsWith('?')
      ? withMap
      : `?${withMap}`
  await page.goto(dest, live ? { timeout: 45_000, waitUntil: 'domcontentloaded' } : undefined)
  if (live) {
    await page.waitForTimeout(1800)
    const start = page.getByRole('button', { name: 'Start Easy' })
    if (await start.count()) {
      await start.click()
      await page.waitForTimeout(1400)
    }
  }
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.locator('summary', { hasText: 'Developer' }).click()
  await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
  await page.locator('.defend-board').waitFor()
  if (await page.locator('[data-map-overlay]').count()) {
    await page.locator(`[data-map="${map}"]`).click()
    await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
  }
  return { context, page }
}

/** Client point of the first live seat that takes the tap (finger sits 26 units under the seat). */
async function firstLiveSeat(page) {
  const seat = await page.evaluate(() => {
    const svg = document.querySelector('.defend-board')
    const ctm = svg?.getScreenCTM()
    if (!svg || !ctm) return null
    for (const ring of document.querySelectorAll('.defend-plant-ground circle.is-live')) {
      const p = svg.createSVGPoint()
      p.x = Number(ring.getAttribute('cx'))
      p.y = Number(ring.getAttribute('cy')) - 26
      const q = p.matrixTransform(ctm)
      const hit = document.elementFromPoint(q.x, q.y)
      if (hit && hit.closest('.defend-board') && !hit.closest('button, .nw-rail, .nw-docks')) return { x: q.x, y: q.y }
    }
    return null
  })
  assert.ok(seat, '#792b a live seat takes the tap')
  return seat
}

/** Client point for the gold first-seat ring (#957). */
async function firstGoldSeat(page) {
  const seat = await page.evaluate(() => {
    const svg = document.querySelector('.defend-board')
    const ring = document.querySelector('.defend-plant-ground circle.is-first-seat')
    const ctm = svg?.getScreenCTM()
    if (!svg || !ring || !ctm) return null
    const p = svg.createSVGPoint()
    p.x = Number(ring.getAttribute('cx'))
    p.y = Number(ring.getAttribute('cy')) - 26
    const q = p.matrixTransform(ctm)
    return { x: q.x, y: q.y }
  })
  assert.ok(seat, 'first gold seat point')
  return seat
}

function plantIgniteSearch(_width) {
  return '?playtest=1&nwSeed=2&nwMap=a2&nwRound=18&nwLamps=0&nwCam=0'
}

function plantIgniteRound(n) {
  return Math.round(n * 10) / 10
}

const PLANT_IGNITE_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
  [768, 1024],
]

function inside(box, frame, slack = 1) {
  return box.left >= frame.left - slack && box.right <= frame.right + slack && box.top >= frame.top - slack && box.bottom <= frame.bottom + slack
}

async function frameBoxes(page, selector) {
  return page.evaluate(
    ([sel]) => {
      const frame = document.querySelector('.defend-frame').getBoundingClientRect()
      const f = { left: frame.left, right: frame.right, top: frame.top, bottom: frame.bottom }
      const boxes = [...document.querySelectorAll(sel)]
        .filter((node) => node.getClientRects().length > 0)
        .map((node) => {
          const b = node.getBoundingClientRect()
          return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height }
        })
        .filter((b) => b.width > 1 && b.height > 1)
      return { frame: f, boxes }
    },
    [selector],
  )
}

async function assertArchInside(page, label) {
  for (let i = 0; i < 4; i += 1) {
    const { frame, boxes } = await frameBoxes(page, '.nw-spawn-marker')
    for (const box of boxes) assert.ok(inside(box, frame), `#792b B8 ${label} spawn arch is inside the frame ${JSON.stringify({ box, frame })}`)
    await page.waitForTimeout(200)
  }
}

/** B6 + NW1 + NW2 + B8 on every map, plant step. */
async function check792bPlant(browser, port, errors) {
  for (const map of NW_MAPS) {
    for (const [width, height] of NW_SIZES) {
      const label = `${map} ${width}x${height}`
      const { context, page } = await openMap(browser, port, width, height, map)
      page.on('pageerror', (error) => errors.push(`${label} ${error}`))
      const root = page.locator('.defend-page')
      assert.equal(await root.getAttribute('data-lamp-picked'), null, `#792b B6 ${label} no lamp is picked yet`)
      const before = await page.evaluate(() =>
        [...document.querySelectorAll('.defend-plant-ground circle.is-dead')].map((c) => getComputedStyle(c).display),
      )
      assert.ok(before.every((d) => d === 'none'), `#792b B6 ${label} grey rings are hidden before a lamp is picked ${before}`)
      await assertArchInside(page, `${label} plant`)

      await page.locator('[data-type="love"]').click()
      await root.and(page.locator('[data-lamp-picked="yes"]')).waitFor()
      const seen = await page.evaluate(
        ([deadFill, deadStroke]) => {
          const svg = document.querySelector('.defend-board')
          const rings = [...document.querySelectorAll('.defend-plant-ground circle')].filter((c) => c.getClientRects().length > 0)
          const dead = rings.filter((c) => c.classList.contains('is-dead'))
          const paint = dead.map((c) => ({ fill: getComputedStyle(c).fill, stroke: getComputedStyle(c).stroke }))
          let through = null
          for (const ring of dead) {
            const b = ring.getBoundingClientRect()
            const x = b.left + b.width / 2
            const y = b.top + b.height / 2
            const hit = document.elementFromPoint(x, y)
            if (!hit || hit.closest('button, .nw-rail, .nw-docks, .nw-balloon-slot')) continue
            through = { inRing: Boolean(hit.closest('.defend-plant-ground')), onBoard: Boolean(hit.closest('.defend-board')) }
            break
          }
          return {
            live: document.querySelectorAll('.defend-plant-ground circle.is-live').length,
            deadCount: dead.length,
            paintOk: paint.every((p) => p.fill === deadFill && p.stroke === deadStroke),
            paint: paint[0],
            through,
            ptr: rings.every((c) => getComputedStyle(c).pointerEvents === 'none'),
            hasBoard: Boolean(svg),
          }
        },
        [DEAD_FILL, DEAD_STROKE],
      )
      assert.equal(seen.live, NW_LIVE[map], `#792b NW1 ${label} keeps every live seat (${seen.live})`)
      assert.equal(seen.paintOk, true, `#792b B6 ${label} dead rings paint as on main ${JSON.stringify(seen.paint)}`)
      assert.equal(seen.ptr, true, `#792b B6 ${label} rings take no pointer`)
      if (seen.through) {
        assert.equal(seen.through.inRing, false, `#792b B6 ${label} a tap at a dead seat centre reaches the board, not the ring`)
        assert.equal(seen.through.onBoard, true, `#792b B6 ${label} the node under a dead ring is the board`)
      }
      const rings = await frameBoxes(page, '.defend-plant-ground circle')
      for (const box of rings.boxes) assert.ok(inside(box, rings.frame), `#792b NW1 ${label} every rendered ring is inside the frame ${JSON.stringify(box)}`)

      const hud = await page.evaluate(() => {
        const box = (sel) => {
          const node = document.querySelector(sel)
          if (!node) return null
          const b = node.getBoundingClientRect()
          return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height }
        }
        const tray = [...document.querySelectorAll('.nw-skill-tray .btn')].map((n) => {
          const b = n.getBoundingClientRect()
          return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }
        })
        return { balloon: box('.nw-balloon'), candle: box('.defend-candle-lamp'), cross: box('.defend-cross-lamp'), tray }
      })
      if (map !== 'a2') {
        assert.ok(hud.candle && hud.balloon, `#792b NW2 ${label} has Candle and the Sparks balloon`)
        assert.ok(hud.candle.top >= hud.balloon.bottom + 4 - 0.5, `#792b NW2 ${label} Candle sits 4px below the Sparks balloon ${JSON.stringify(hud)}`)
      }
      if (hud.cross) {
        for (const btn of hud.tray) {
          const hit = hud.cross.left < btn.right && hud.cross.right > btn.left && hud.cross.top < btn.bottom && hud.cross.bottom > btn.top
          assert.equal(hit, false, `#792b NW2 ${label} Cross stays off the skill tray`)
        }
      }
      await context.close()
    }
  }
}

/** B7 on the plant step: the Sparks stack, its neighbours, and the minimum type size. */
async function assertSparksStack(page, label) {
  const read = await page.evaluate(() => {
    const box = (node) => {
      const b = node.getBoundingClientRect()
      return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height }
    }
    const one = (sel) => {
      const node = document.querySelector(sel)
      return node ? { ...box(node), font: Number.parseFloat(getComputedStyle(node).fontSize), shown: getComputedStyle(node).display !== 'none' && getComputedStyle(node).visibility !== 'hidden' } : null
    }
    const others = ['.nw-coin', '.defend-candle-lamp', '.nw-wave-count', '.nw-wave-survived', '.nw-tap-readout', '.match-toast', '[data-place-toast]']
      .map((sel) => [sel, [...document.querySelectorAll(sel)].map(box).filter((b) => b.width > 1 && b.height > 1)])
    return { orb: one('.nw-balloon-orb'), count: one('.nw-balloon-count'), label: one('.nw-balloon-label'), others }
  })
  assert.ok(read.orb && read.count && read.label, `#792b B7 ${label} the Sparks orb, count and label render`)
  for (const part of [read.orb, read.count, read.label]) assert.equal(part.shown, true, `#792b B7 ${label} the Sparks stack is visible`)
  assert.ok(read.count.font >= 11.2 - 0.1, `#792b B7 ${label} the count keeps its main font size (${read.count.font})`)
  assert.ok(read.label.font >= 9.28 - 0.1, `#792b B7 ${label} the label keeps its main font size (${read.label.font})`)
  const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  for (const [sel, boxes] of read.others) {
    for (const other of boxes) {
      for (const part of [read.orb, read.count, read.label]) assert.equal(hit(part, other), false, `#792b B7 ${label} the Sparks stack clears ${sel}`)
    }
  }
}

/** First plant: the card stays off Begin and short (NWUI-5). */
async function check792bPlantCard(browser, port, errors) {
  for (const [width, height] of [[375, 667], [390, 844]]) {
    for (const map of ['map06', 'a2']) {
      const label = `${map} ${width}x${height}`
      const { context, page } = await openMap(browser, port, width, height, map)
      page.on('pageerror', (error) => errors.push(`${label} ${error}`))
      await page.locator('[data-type="love"]').click()
      const seat = await firstLiveSeat(page)
      await page.mouse.click(seat.x, seat.y)
      await page.locator('[data-tower-type]').first().waitFor()
      await page.locator('.defend-clear-lamp').first().click()
      await page.locator('.defend-tower-card').waitFor()
      const read = await page.evaluate(() => {
        const card = document.querySelector('.defend-tower-card').getBoundingClientRect()
        const go = document.querySelector('.defend-go').getBoundingClientRect()
        const hit = document.elementFromPoint(go.left + go.width / 2, go.top + go.height / 2)
        const lines = [...document.querySelectorAll('.defend-tower-card .defend-path-line')].map((n) => ({
          display: getComputedStyle(n).display,
          width: n.getBoundingClientRect().width,
        }))
        const buys = [...document.querySelectorAll('.defend-tower-card .defend-path-buy')].map((n) => n.getBoundingClientRect().height)
        return { cardBottom: card.bottom, cardHeight: card.height, goTop: go.top, begin: Boolean(hit?.closest('.defend-go')), lines, buys }
      })
      assert.ok(read.cardBottom <= read.goTop - 8, `#792b NWUI-5 ${label} the card ends 8px above Begin ${JSON.stringify(read)}`)
      assert.equal(read.begin, true, `#792b NWUI-5 ${label} Begin takes the tap at its centre`)
      assert.ok(read.cardHeight < 260, `#792b NWUI-5 ${label} the card is short (${read.cardHeight})`)
      for (const line of read.lines) {
        assert.notEqual(line.display, 'none', `#792b NWUI-5 ${label} the reach lines stay in the page for scan readers`)
        assert.ok(line.width <= 1, `#792b NWUI-5 ${label} the reach lines are clipped, not shown`)
      }
      for (const h of read.buys) assert.ok(h >= 44, `#792b NWUI-5 ${label} buy buttons stay 44px (${h})`)
      await page.locator('.defend-go').click()
      await page.locator('.defend-page.is-easy-tap').waitFor()
      await context.close()
    }
  }
}

/** #768 / NWUI-2: the pace chip must never sit on top of a walker tap centre (cam on or off). */
async function check768WalkerTapProbe(browser, port, errors) {
  const rows = []
  for (const [width, height] of [
    [375, 667],
    [390, 844],
  ]) {
    for (const camOn of [true, false]) {
      for (const map of NW_MAPS) {
        const label = `${map} ${width}x${height} cam=${camOn ? 'on' : 'off'}`
        const { context, page } = await openMap(browser, port, width, height, map, {
          motion: true,
          search: `?playtest=1&nwSeed=2&nwRound=5&nwLamps=0&nwCam=${camOn ? '1' : '0'}`,
        })
        page.on('pageerror', (error) => errors.push(`${label} ${error}`))
        if (await page.locator('#defend-plant-first').count()) {
          await page.locator('[data-type="love"]').click()
          const seat = await firstLiveSeat(page)
          assert.ok(seat, `#768 ${label} has a live seat for the first plant`)
          await page.mouse.click(seat.x, seat.y)
          await page.locator('[data-tower-type]').first().waitFor({ timeout: 30_000 })
        }
        await page.locator('.defend-go').click()
        await page.locator('.defend-page.is-easy-tap').waitFor({ timeout: 120_000 })
        await waitForFirstWalkerVisible(page)
        await page.locator('.defend-walker-tap').first().waitFor({ timeout: 60_000 })
        let samples = 0
        let covers = 0
        for (let tick = 0; tick < 90; tick += 1) {
          if (tick > 0) await page.waitForTimeout(150)
          const read = await page.evaluate(() => {
            const taps = [...document.querySelectorAll('.defend-walker-tap')].filter((node) => {
              const b = node.getBoundingClientRect()
              return b.width > 1 && b.height > 1
            })
            let samples = 0
            let covers = 0
            for (const btn of taps) {
              const b = btn.getBoundingClientRect()
              const visLeft = Math.max(b.left, 0)
              const visRight = Math.min(b.right, window.innerWidth)
              const visTop = Math.max(b.top, 0)
              const visBottom = Math.min(b.bottom, window.innerHeight)
              if (visRight - visLeft < 8 || visBottom - visTop < 8) continue
              const x = (visLeft + visRight) / 2
              const y = (visTop + visBottom) / 2
              const top = document.elementFromPoint(x, y)
              samples += 1
              if (top?.closest('.nw-pace') || top?.closest('.nw-hud')) covers += 1
            }
            return { samples, covers }
          })
          samples += read.samples
          covers += read.covers
        }
        assert.ok(samples > 0, `#768 ${label} sampled walker tap centres during the wave (${samples})`)
        assert.equal(covers, 0, `#768 ${label} pace chip covers (${covers}) must be 0`)
        rows.push({ map, width, height, cam: camOn ? 'on' : 'off', samples, covers })
        if (camOn && map === 'a2') {
          await page.screenshot({
            path: join(SHOTS, `nw-pace-hud-${width}x${height}-cam-on.png`),
            fullPage: false,
          })
        }
        await context.close()
      }
    }
  }
  console.log('#768 walker tap probe (samples / pace covers):')
  for (const row of rows) {
    console.log(
      `  ${row.map} ${row.width}x${row.height} cam=${row.cam} samples=${row.samples} covers=${row.covers}`,
    )
  }
}

/** Read stage / HUD / chrome layout for #868 cam-on regression checks. */
async function measure868CamOnLayout(page) {
  return page.evaluate(() => {
    const box = (node) => {
      if (!node) return null
      const st = getComputedStyle(node)
      if (st.display === 'none' || st.visibility === 'hidden') return null
      const b = node.getBoundingClientRect()
      if (b.width < 1 || b.height < 1) return null
      return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }
    }
    const overlaps = (a, b) =>
      Boolean(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
    const hud = box(document.querySelector('.nw-hud'))
    const stage = box(document.querySelector('.nw-stage'))
    const balloon =
      box(document.querySelector('.nw-balloon-slot')) || box(document.querySelector('.nw-balloon'))
    const railNode =
      document.querySelector('.nw-rail .defend-abilities button') ||
      document.querySelector('.nw-rail .defend-abilities [data-type]')
    const rail = box(railNode)
    const pace = box(document.querySelector('.nw-hud > .nw-pace'))
    const wave = box(document.querySelector('.nw-wave-overlay .defend-wave'))
    const walkers = [...document.querySelectorAll('.defend-walker-tap')]
      .map((btn) => {
        const b = btn.getBoundingClientRect()
        if (b.width < 8 || b.height < 8) return null
        return { cx: (b.left + b.right) / 2, cy: (b.top + b.bottom) / 2 }
      })
      .filter(Boolean)
    return { hud, stage, balloon, rail, pace, wave, walkers, viewportH: window.innerHeight }
  })
}

function rectsOverlap(a, b) {
  return Boolean(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
}

function assert868CamOnLayout(
  read,
  label,
  { hudBottomLimit = 89.5, requirePace = true, requireWave = true, requireWalkers = true } = {},
) {
  assert.ok(read.hud && read.stage, `#868 ${label} HUD and stage render`)
  assert.ok(
    read.stage.top >= read.hud.bottom - 0.5,
    `#868 ${label} stage top ${read.stage.top} sits at or below HUD bottom ${read.hud.bottom}`,
  )
  assert.ok(
    read.hud.bottom <= hudBottomLimit + 0.5,
    `#868 ${label} HUD bottom ${read.hud.bottom} <= ${hudBottomLimit}`,
  )
  if (read.balloon) {
    assert.ok(read.balloon.top >= -0.5, `#868 ${label} Sparks balloon top on screen (${read.balloon.top})`)
    assert.ok(
      read.balloon.bottom <= read.viewportH + 0.5,
      `#868 ${label} Sparks balloon bottom on screen (${read.balloon.bottom})`,
    )
    assert.ok(!rectsOverlap(read.balloon, read.hud), `#868 ${label} Sparks balloon clear of HUD`)
    if (read.pace) {
      assert.ok(!rectsOverlap(read.balloon, read.pace), `#868 ${label} Sparks balloon clear of pace chip`)
    }
  }
  assert.ok(read.rail, `#868 ${label} first rail card renders`)
  assert.ok(!rectsOverlap(read.rail, read.hud), `#868 ${label} first rail card clear of HUD`)
  if (read.pace) {
    assert.ok(!rectsOverlap(read.rail, read.pace), `#868 ${label} first rail card clear of pace chip`)
  } else if (requirePace) {
    assert.fail(`#868 ${label} pace chip renders in the HUD`)
  }
  if (read.wave) {
    assert.ok(
      !rectsOverlap(read.wave, read.hud),
      `#868 ${label} wave pill clear of HUD (${JSON.stringify(read.wave)} / hud ${read.hud.bottom})`,
    )
  } else if (requireWave) {
    assert.fail(`#868 ${label} wave pill renders`)
  }
  if (requireWalkers) {
    const underHud = read.walkers.filter((w) => w.cy < read.hud.bottom - 0.5)
    assert.deepEqual(
      underHud,
      [],
      `#868 ${label} no walker tap centre above HUD bottom ${read.hud.bottom} (${JSON.stringify(underHud)})`,
    )
  }
}

/** #868 cam on at 375/390: stage stays put at Begin; chrome stays visible under the pass-through HUD. */
async function check868Map04HudWalkerTap(browser, port, errors) {
  const stageTopLog = []
  for (const [width, height] of [
    [375, 667],
    [390, 844],
  ]) {
    const label = `a2 ${width}x${height} cam=on`
    const { context, page } = await openMap(browser, port, width, height, 'a2', {
      motion: true,
      search: '?playtest=1&nwSeed=2&nwRound=3&nwCam=1',
    })
    page.on('pageerror', (error) => errors.push(`${label} ${error}`))
    if (await page.locator('#defend-plant-first').count()) {
      await page.locator('[data-type="love"]').click()
      const seat = await firstLiveSeat(page)
      assert.ok(seat, `#868 ${label} has a live seat for the first plant`)
      await page.mouse.click(seat.x, seat.y)
      await page.locator('[data-tower-type]').first().waitFor({ timeout: 30_000 })
    }
    await page.waitForTimeout(400)
    const before = await measure868CamOnLayout(page)
    assert868CamOnLayout(before, `${label} pre-Begin`, { requirePace: false, requireWave: false, requireWalkers: false })

    await page.locator('.defend-go').click({ force: true, timeout: 120_000 })
    await page.locator('.defend-page.is-easy-tap').waitFor({ timeout: 120_000 })
    await page.locator('.nw-pace').waitFor({ timeout: 60_000 })
    await waitForFirstWalkerVisible(page)
    await page.locator('.defend-walker-tap').first().waitFor({ timeout: 60_000 })
    await page.waitForTimeout(400)
    const after = await measure868CamOnLayout(page)
    assert868CamOnLayout(after, `${label} mid-wave`)

    assert.ok(
      Math.abs(before.stage.top - after.stage.top) <= 1,
      `#868 ${label} stage top stable pre-Begin ${before.stage.top} -> mid-wave ${after.stage.top}`,
    )
    stageTopLog.push({
      size: `${width}x${height}`,
      preBegin: before.stage.top,
      midWave: after.stage.top,
      hudBottom: after.hud.bottom,
    })
    await page.screenshot({ path: `${SHOTS}/nw-hud-crowd-${width}x${height}-cam-on.png` })
    await context.close()
  }
  console.log('#868 cam-on stage tops (pre-Begin -> mid-wave, HUD bottom):')
  for (const row of stageTopLog) {
    console.log(`  ${row.size} stage ${row.preBegin} -> ${row.midWave} hudBottom=${row.hudBottom}`)
  }
}

/** #768 Easy cam-off: board drags must not tap or plant; jittery slow taps still hit walkers. */
async function check768CamOffEasyDragGuard(browser, port, errors) {
  const width = 768
  const height = 1024
  const label = `a2 ${width}x${height} cam=off`
  const { context, page } = await openMap(browser, port, width, height, 'a2', {
    motion: true,
    search: '?playtest=1&nwSeed=2&nwRound=3&nwCam=0',
  })
  page.on('pageerror', (error) => errors.push(`${label} ${error}`))
  if (await page.locator('#defend-plant-first').count()) {
    await page.locator('[data-type="love"]').click()
    const seat = await firstLiveSeat(page)
    assert.ok(seat, `#768 ${label} has a live seat for the first plant`)
    await page.mouse.click(seat.x, seat.y)
    await page.locator('[data-tower-type]').first().waitFor({ timeout: 30_000 })
  }
  await page.locator('.defend-go').waitFor({ state: 'visible', timeout: 60_000 })
  await page.waitForTimeout(400)
  await page.locator('.defend-go').click({ force: true, timeout: 120_000 })
  await page.locator('.defend-page.is-easy-tap').waitFor({ timeout: 120_000 })
  await waitForFirstWalkerVisible(page)

  const stats = async () => {
    const taps = await tapTotals(page)
    const lamps = await page.locator('[data-tower-type]').count()
    return { ...taps, lamps }
  }

  const start = await stats()
  const frame = await page.locator('.defend-frame').boundingBox()
  assert.ok(frame, `#768 ${label} defend-frame drag surface renders`)
  const dragPaths = [
    [120, 0],
    [-140, 40],
    [0, 160],
    [90, -120],
    [-100, -80],
  ]
  for (const [dx, dy] of dragPaths) {
    const x0 = frame.x + frame.width * 0.52
    const y0 = frame.y + frame.height * 0.42
    await page.mouse.move(x0, y0)
    await page.mouse.down()
    await page.mouse.move(x0 + dx, y0 + dy, { steps: 14 })
    await page.mouse.up()
    await page.waitForTimeout(120)
  }
  const afterDrags = await stats()
  assert.equal(afterDrags.hits, start.hits, `#768 ${label} drags keep hits at ${start.hits}`)
  assert.equal(afterDrags.misses, start.misses, `#768 ${label} drags keep misses at ${start.misses}`)
  assert.equal(afterDrags.lamps, start.lamps, `#768 ${label} drags keep lamp count at ${start.lamps}`)

  let spot = null
  const huntStart = Date.now()
  while (Date.now() - huntStart < 45_000 && !spot) {
    spot = await page.evaluate(() => {
      for (const btn of document.querySelectorAll('.defend-walker-tap')) {
        const b = btn.getBoundingClientRect()
        if (b.width < 8 || b.height < 8) continue
        const x = (b.left + b.right) / 2
        const y = (b.top + b.bottom) / 2
        const stack = document.elementsFromPoint(x, y)
        if (stack.some((node) => node.closest?.('.defend-walker-tap'))) return { x, y }
      }
      return null
    })
    if (!spot) await page.waitForTimeout(200)
  }
  assert.ok(spot, `#768 ${label} finds a walker for the jitter tap`)
  await page.waitForTimeout(450)
  const beforeTap = await stats()
  await page.mouse.move(spot.x, spot.y)
  await page.mouse.click(spot.x + 3, spot.y + 2, { delay: 250 })
  await page.waitForFunction(
    (b) => {
      const node = document.querySelector('[data-tap-hits]')
      const hits = Number(node?.getAttribute('data-tap-hits') ?? '0')
      const misses = Number(node?.getAttribute('data-tap-misses') ?? '0')
      return hits + misses > b.hits + b.misses
    },
    beforeTap,
    { timeout: 5000 },
  )
  await context.close()
}

/** #868 HUD strip height + crowding shots at 375/390, cam on/off. */
async function check868HudStrip(browser, port, errors) {
  for (const [width, height] of [
    [375, 667],
    [390, 844],
  ]) {
    for (const camOn of [true, false]) {
      const label = `a2 ${width}x${height} cam=${camOn ? 'on' : 'off'}`
      const { context, page } = await openMap(browser, port, width, height, 'a2', {
        motion: true,
        search: `?playtest=1&nwRound=3&nwCam=${camOn ? '1' : '0'}`,
      })
      page.on('pageerror', (error) => errors.push(`${label} ${error}`))
      await page.locator('.defend-go').click()
      await page.locator('.defend-page.is-easy-tap').waitFor()
      await page.locator('.nw-pace').waitFor()
      await page.waitForTimeout(400)
      const hud = await page.evaluate(() => {
        const box = document.querySelector('.nw-hud')?.getBoundingClientRect()
        return box ? { height: box.height, bottom: box.bottom, top: box.top } : null
      })
      assert.ok(hud, `#868 ${label} HUD strip renders`)
      if (width === 375 && height === 667) {
        assert.ok(
          hud.height <= EASY_HUD_STRIP_HEIGHT_MAIN_375 + 0.5,
          `#868 ${label} HUD strip height ${hud.height} <= main ${EASY_HUD_STRIP_HEIGHT_MAIN_375}`,
        )
        assert.ok(hud.bottom <= 89.5, `#868 ${label} HUD bottom ${hud.bottom} <= 89.5`)
      }
      await assertHudCrowding(page, label)
      await page.screenshot({
        path: join(SHOTS, `nw-hud-crowd-${width}x${height}-cam-${camOn ? 'on' : 'off'}.png`),
        fullPage: false,
      })
      await context.close()
    }
  }
}

/** Mid-wave at round 3: pace chip (NWUI-2), strip buttons (NWUI-6), spawn arch (B8). */
async function check792bWave(browser, port, errors) {
  for (const [width, height] of [[375, 667], [390, 844]]) {
    const label = `a2 ${width}x${height}`
    const { context, page } = await openMap(browser, port, width, height, 'a2', { motion: true, search: '?playtest=1&nwRound=3' })
    page.on('pageerror', (error) => errors.push(`${label} ${error}`))
    await page.locator('.defend-go').click()
    await page.locator('.defend-page.is-easy-tap').waitFor()
    await page.locator('.nw-pace').waitFor()
    const pacePlacement = await page.evaluate(() => {
      const pace = document.querySelector('.nw-pace')
      const parent = pace?.parentElement
      return {
        inHud: Boolean(parent?.classList.contains('nw-hud')),
        directChild: Boolean(pace?.matches('.nw-hud > .nw-pace')),
      }
    })
    assert.equal(pacePlacement.directChild, true, `#792b NWUI-2 ${label} pace is .nw-hud > .nw-pace (${JSON.stringify(pacePlacement)})`)
    const openPaceGold = await page.evaluate(() => {
      const pace = document.querySelector('.nw-pace.is-open, .nw-pace[data-state="open"]')
      if (!pace) return null
      const st = getComputedStyle(pace)
      const border = st.borderTopColor
      const goldish = (c) => /rgb\(\s*255,\s*20[04],\s*5/.test(c) || /rgb\(\s*255,\s*204,\s*51/.test(c)
      return { border, gold: goldish(border) }
    })
    if (openPaceGold) {
      assert.equal(openPaceGold.gold, false, `#792b NWUI-2 ${label} open pace border is not gold (${JSON.stringify(openPaceGold)})`)
    }
    await assertArchInside(page, `${label} wave`)
    await page.waitForTimeout(800)
    let ownHits = 0
    for (let frame = 0; frame < 10; frame += 1) {
      const read = await page.evaluate(() => {
        const pace = document.querySelector('.nw-pace').getBoundingClientRect()
        const hit = (b) => pace.left < b.right && pace.right > b.left && pace.top < b.bottom && pace.bottom > b.top
        const clash = []
        for (const sel of [
          '.nw-skill-tray',
          '.defend-tower-card',
          '.nw-cam-recenter',
          '.easy-walker',
          '[data-walker-tap]',
          '.nw-rail',
        ]) {
          for (const node of document.querySelectorAll(sel)) {
            const b = node.getBoundingClientRect()
            if (b.width > 1 && b.height > 1 && hit(b)) clash.push(sel)
          }
        }
        const clusterParts = ['.nw-balloon-orb', '.nw-balloon-count', '.nw-balloon-label', '.nw-balloon']
          .flatMap((sel) => [...document.querySelectorAll(sel)])
          .map((node) => node.getBoundingClientRect())
          .filter((b) => b.width > 1 && b.height > 1)
        const cluster = clusterParts.reduce(
          (acc, b) => ({
            left: Math.min(acc.left, b.left),
            top: Math.min(acc.top, b.top),
            right: Math.max(acc.right, b.right),
            bottom: Math.max(acc.bottom, b.bottom),
          }),
          { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity },
        )
        const bboxGap = (a, b) => {
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left)
          const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
          if (ox > 0 && oy > 0) return -1
          const dx = ox > 0 ? 0 : a.right <= b.left ? b.left - a.right : a.left - b.right
          const dy = oy > 0 ? 0 : a.bottom <= b.top ? b.top - a.bottom : a.top - b.bottom
          return Math.hypot(dx, dy)
        }
        const sparksGap = clusterParts.length ? bboxGap(pace, cluster) : null
        const tray = document.querySelector('.nw-skill-tray')?.getBoundingClientRect()
        const trayGap = tray && tray.width > 1 ? bboxGap(pace, tray) : null
        const top = document.elementFromPoint(pace.left + pace.width / 2, pace.top + pace.height / 2)
        return { w: pace.width, h: pace.height, clash, sparksGap, trayGap, own: Boolean(top?.closest('.nw-pace')) }
      })
      assert.ok(read.w >= 44 && read.h >= 44, `#792b NWUI-2 ${label} the pace chip is 44px (${read.w}x${read.h})`)
      assert.deepEqual(read.clash, [], `#792b NWUI-2 ${label} the pace chip clears the tray and card chrome (frame ${frame})`)
      assert.ok(read.sparksGap === null || read.sparksGap >= 8 - 0.5, `#792b NWUI-2 ${label} the pace chip clears the Sparks cluster (${read.sparksGap}px)`)
      assert.ok(read.trayGap === null || read.trayGap >= 8 - 0.5, `#792b NWUI-2 ${label} the pace chip stays 8px clear of the skill tray (${read.trayGap}px)`)
      if (read.own) ownHits += 1
      await page.waitForTimeout(250)
    }
    assert.equal(ownHits, 10, `#792b NWUI-2 ${label} a tap at the chip centre reaches the chip (${ownHits}/10 frames)`)
    await page.locator('.defend-clear-lamp').first().click()
    await page.locator('.defend-tower-card').waitFor()
    const strip = await page.evaluate(() => {
      const card = document.querySelector('.defend-tower-card').getBoundingClientRect()
      return {
        w: card.width,
        h: card.height,
        buys: [...document.querySelectorAll('.defend-tower-card .defend-path-buy')].map((n) => n.getBoundingClientRect().height),
      }
    })
    assert.equal(strip.buys.length, 2, `#792b NWUI-6 ${label} both buy buttons render`)
    for (const h of strip.buys) assert.ok(h >= 44 - 0.5, `#792b NWUI-6 ${label} strip buttons are 44px (${h})`)
    assert.ok(Math.abs(strip.w - 112) <= 1 && Math.abs(strip.h - 96) <= 1, `#792b NWUI-6 ${label} the strip stays 112x96 ${JSON.stringify(strip)}`)
    await context.close()
  }
}

async function enabledWithin(locator, ms) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await locator.isEnabled()) return Date.now() - t0
    await locator.page().waitForTimeout(15)
  }
  return null
}

/** NWUI-8: the banner holds, takes no tap, and delays nothing. Round 2 on a2, motion on. */
export async function check792bSurvived(browser, port, errors, width, height) {
  const label = `a2 ${width}x${height}`
  const { context, page } = await openMap(browser, port, width, height, 'a2', { motion: true, search: '?playtest=1&nwRound=2' })
  page.on('pageerror', (error) => errors.push(`${label} ${error}`))
  const begun = Date.now()
  await page.locator('.defend-go').click()
  await page.waitForSelector('.easy-walker, [data-walker-id]', { state: 'attached', timeout: 20_000 })
  const firstWalker = Date.now() - begun
  assert.ok(Math.abs(firstWalker - MAIN_FIRST_WALKER_MS) <= 150, `#792b NWUI-8 ${label} Begin to first walker matches main (${firstWalker}ms)`)
  const started = Date.now()
  while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
    const cue = await page.evaluate(() => {
      const face = document.querySelector('.defend-raider.is-easy-cue')
      if (!face) return null
      const id = face.getAttribute('data-walker-id')
      const tap = document.querySelector(`[data-walker-tap="${id}"]`)
      if (!tap) return null
      const box = tap.getBoundingClientRect()
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      const node = document.elementFromPoint(x, y)
      if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
      return { x, y }
    })
    if (cue) await page.mouse.click(cue.x, cue.y)
    await page.waitForTimeout(80)
  }
  await page.locator('.defend-page.is-boost').waitFor()
  const clearAt = Date.now()
  const cont = page.locator('.defend-continue')
  await cont.waitFor()
  const enabled = await enabledWithin(cont, 2000)
  assert.ok(enabled !== null && enabled - MAIN_CONTINUE_MS <= 150, `#792b NWUI-8 ${label} Continue is enabled at the clear as on main (${enabled}ms)`)

  const banner = page.locator('.nw-wave-survived')
  await page.waitForTimeout(Math.max(0, clearAt + 2000 - Date.now()))
  assert.equal(await banner.count(), 1, `#792b NWUI-8 ${label} the burst is still up at 2.0s`)
  assert.ok(Number(await banner.evaluate((n) => getComputedStyle(n).opacity)) > 0.5, `#792b NWUI-8 ${label} the burst is readable at 2.0s`)
  const ptr = await banner.evaluate((n) => {
    const all = [n, ...n.querySelectorAll('*')]
    return {
      nodes: all.map((el) => getComputedStyle(el).pointerEvents),
      before: getComputedStyle(n, '::before').pointerEvents,
      after: getComputedStyle(n, '::after').pointerEvents,
    }
  })
  for (const value of [...ptr.nodes, ptr.before, ptr.after]) assert.equal(value, 'none', `#792b NWUI-8 ${label} the burst takes no pointer`)
  const spots = await page.evaluate(() => {
    const centre = (n) => {
      const b = n.getBoundingClientRect()
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    }
    const nodes = [
      ...document.querySelectorAll('.defend-pad, .defend-clear-lamp, .defend-continue, .defend-go, .easy-walker, [data-walker-tap], .defend-plant-ground circle'),
    ].filter((n) => n.getClientRects().length > 0)
    return nodes.map((n) => ({ ...centre(n), name: n.getAttribute('class') }))
  })
  const underWith = await page.evaluate((pts) => pts.map((p) => {
    const el = document.elementFromPoint(p.x, p.y)
    return el ? `${el.tagName}.${el.getAttribute('class') || ''}` : 'none'
  }), spots)
  await page.addStyleTag({ content: '.nw-wave-survived{display:none !important}' })
  const underWithout = await page.evaluate((pts) => pts.map((p) => {
    const el = document.elementFromPoint(p.x, p.y)
    return el ? `${el.tagName}.${el.getAttribute('class') || ''}` : 'none'
  }), spots)
  assert.deepEqual(underWith, underWithout, `#792b NWUI-8 ${label} the burst covers no seat, lamp, Continue or Begin`)
  const logic = await page.locator('[data-type="logic"]').boundingBox()
  await page.mouse.click(logic.x + logic.width / 2, logic.y + logic.height / 2)
  const armed = await page.evaluate(() => ({
    selected: document.querySelector('[data-type="logic"]')?.getAttribute('data-lamp-selected'),
    note: document.querySelector('.defend-clear-note')?.textContent || '',
    pressed: document.querySelector('[data-type="logic"]')?.getAttribute('aria-pressed'),
  }))
  assert.ok(armed.selected === 'yes' || armed.pressed === 'true' || /Need \d+ sparks/.test(armed.note), `#792b NWUI-8 ${label} placing a lamp works while the burst shows ${JSON.stringify(armed)}`)
  await page.waitForTimeout(2600)
  assert.equal(await banner.count(), 0, `#792b NWUI-8 ${label} the burst is gone by 2.6s`)
  await context.close()

  // A tap at ~300ms advances while the banner is still up.
  const early = await openMap(browser, port, width, height, 'a2', { motion: true, search: '?playtest=1&nwRound=2' })
  early.page.on('pageerror', (error) => errors.push(`${label} early ${error}`))
  await early.page.locator('.defend-go').click()
  const t1 = Date.now()
  while (Date.now() - t1 < 90_000 && (await early.page.locator('.defend-page.is-boost').count()) < 1) {
    const cue = await early.page.evaluate(() => {
      const face = document.querySelector('.defend-raider.is-easy-cue')
      if (!face) return null
      const id = face.getAttribute('data-walker-id')
      const tap = document.querySelector(`[data-walker-tap="${id}"]`)
      if (!tap) return null
      const box = tap.getBoundingClientRect()
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      const node = document.elementFromPoint(x, y)
      if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
      return { x, y }
    })
    if (cue) await early.page.mouse.click(cue.x, cue.y)
    await early.page.waitForTimeout(80)
  }
  await early.page.locator('.defend-page.is-boost').waitFor()
  await early.page.waitForTimeout(300)
  assert.equal(await early.page.locator('.nw-wave-survived').count(), 1, `#792b NWUI-8 ${label} the banner is up at 300ms`)
  await early.page.locator('.defend-continue').click()
  await early.page.locator('.defend-page:not(.is-boost)').waitFor({ timeout: 3000 })
  await early.context.close()
}

const MAP_NOTE_WIDTHS = [
  [375, 667],
  [390, 844],
  [412, 915],
  [768, 1024],
]
const MAP_NOTE_SHOTS = join(tmpdir(), 'nw-map-note-562')

function mapNoteWidths() {
  const raw = process.env.NW_MAP_WIDTHS
  if (!raw) return MAP_NOTE_WIDTHS
  return raw.split(',').map((pair) => pair.split('x').map((part) => Number(part)))
}

function mapNoteRounds() {
  const raw = process.env.NW_MAP_ROUNDS
  if (!raw) return [1, 2, 3, 4, 5, 6, 7, 8]
  return raw.split(',').map((part) => Number(part))
}

async function mapGoldCues(page) {
  return page.evaluate(() => {
    const root = document.querySelector('.defend-page')
    if (!root) return []
    const gold = (value) => {
      const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
      let match
      while ((match = re.exec(value || ''))) {
        const r = Number(match[1])
        const g = Number(match[2])
        const b = Number(match[3])
        const a = match[4] === undefined ? 1 : Number(match[4])
        if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
      }
      return false
    }
    const chrome = 'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
    return [...root.querySelectorAll(chrome)]
      .filter((node) => !node.closest('.defend-nw-debug'))
      .filter((node) => {
        const box = node.getBoundingClientRect()
        const style = getComputedStyle(node)
        return box.width > 1 && box.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
      })
      .filter((node) => {
        const style = getComputedStyle(node)
        const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
        const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
        return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow) || (text && gold(style.color))
      })
      .map((node) => `${node.tagName}.${node.getAttribute('class') || ''}`.slice(0, 80))
  })
}

async function visibleHardText(page) {
  return page.evaluate(() => {
    const hits = []
    const walk = (node) => {
      if (node.nodeType === 3) {
        const text = node.textContent || ''
        if (!/\bHard\b/.test(text)) return
        const parent = node.parentElement
        if (!parent || parent.closest('.defend-nw-debug')) return
        const style = getComputedStyle(parent)
        const box = parent.getBoundingClientRect()
        const clip = style.clipPath || ''
        const clipped = clip !== 'none' && clip.includes('inset')
        const seen =
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          Number(style.opacity) > 0 &&
          box.width > 2 &&
          box.height > 2 &&
          !clipped
        if (seen) hits.push(text.replace(/\s+/g, ' ').trim().slice(0, 80))
        return
      }
      if (node.nodeType === 1) {
        for (const child of node.childNodes) walk(child)
      }
    }
    walk(document.body)
    return hits
  })
}

async function openMapRound(browser, port, width, height, round, errors) {
  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
  await context.addInitScript(
    (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
    { key: STORAGE_KEY, save: SAVE },
  )
  const page = await context.newPage()
  const label = `${width}x${height} r${round}`
  page.on('pageerror', (error) => errors.push(`${label} ${error}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (text.includes('Encountered two children with the same key')) return
    errors.push(`${label} ${text}`)
  })
  await page.goto(`/?playtest=1&nwCam=0&nwRound=${round}`)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.locator('summary', { hasText: 'Developer' }).click()
  await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
  await page.locator('.defend-board').waitFor()
  if (await page.locator('[data-map-overlay]').count()) {
    await page.locator('[data-map="a2"]').click()
    await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
  }
  return { context, page, label }
}

async function cuePoint(page) {
  return page.evaluate(() => {
    const face = document.querySelector('.defend-raider.is-easy-cue')
    if (!face) return null
    const id = face.getAttribute('data-walker-id')
    const tap = document.querySelector(`[data-walker-tap="${id}"]`)
    if (!tap) return null
    const box = tap.getBoundingClientRect()
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    const node = document.elementFromPoint(x, y)
    if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
    return { x, y }
  })
}

async function clearToBoost(page, label) {
  const go = page.locator('.defend-go')
  if (await go.isVisible().catch(() => false)) {
    try {
      await go.click({ timeout: 4000 })
    } catch {
      await go.click({ force: true })
    }
  }
  const started = Date.now()
  while (Date.now() - started < 120_000) {
    if (await page.locator('.defend-page.is-boost').count()) return
    if (await page.locator('.defend-page.is-lost').count()) assert.fail(`${label} the round was lost`)
    const cue = await cuePoint(page)
    if (cue) await page.mouse.click(cue.x, cue.y)
    await page.waitForTimeout(60)
  }
  assert.fail(`${label} the round did not clear`)
}

/** Drag on open map, not on the card or the rail, so the camera follows the finger. */
async function panOnBoard(page, dx, dy) {
  const at = await page.evaluate(() => {
    const cam = document.querySelector('.nw-cam')?.getBoundingClientRect()
    if (!cam) return null
    for (let y = cam.bottom - 80; y > cam.top + 70; y -= 28) {
      for (let x = cam.left + 78; x < cam.right - 78; x += 36) {
        const node = document.elementFromPoint(x, y)
        if (node && node.closest('.nw-cam') && !node.closest('button, .defend-tower-card, .nw-rail, .nw-docks, .nw-hud, .defend-go, .defend-continue')) {
          return { x, y }
        }
      }
    }
    return null
  })
  assert.ok(at, 'a map point takes the camera drag')
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + dx, at.y + dy, { steps: 14 })
  await page.mouse.up()
  await page.waitForTimeout(250)
}

/** Begin, then pause each cue so a boss round can be tapped out without a leak. */
async function clearTypeLabelRound(page, label) {
  const go = page.locator('.defend-go')
  if (await go.isVisible().catch(() => false)) {
    try {
      await go.click({ timeout: 4000 })
    } catch {
      await go.click({ force: true })
    }
  }
  await page.locator('.defend-page.is-easy-tap, .defend-page.is-boost').waitFor({ timeout: 10_000 })
  const started = Date.now()
  while (Date.now() - started < 90_000) {
    if (await page.locator('.defend-page.is-boost').count()) return
    if (await page.locator('.defend-page.is-lost').count()) assert.fail(`${label} the round was lost`)
    const mode = await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((node) => /^(Pause|Resume) walkers$/.test((node.textContent || '').trim()))
      return {
        pause: button ? (button.textContent || '').trim() : '',
        cue: document.querySelectorAll('.defend-raider.is-easy-cue').length,
        alive: document.querySelectorAll('.defend-raider:not(.is-turned)').length,
      }
    })
    if (mode.cue > 0 && mode.pause === 'Pause walkers') await page.getByRole('button', { name: 'Pause walkers' }).click()
    else if (mode.alive === 0 && mode.pause === 'Resume walkers') await page.getByRole('button', { name: 'Resume walkers' }).click()
    const tap = page.locator('.defend-walker-tap.is-cue')
    if (await tap.count()) await tap.first().click({ force: true, timeout: 1000 }).catch(() => {})
    await page.waitForTimeout(30)
  }
  assert.fail(`${label} the round did not clear`)
}

async function readMapNote(page) {
  return page.evaluate(() => {
    const node = document.querySelector('.nw-map-toast')
    if (!node) return null
    const style = getComputedStyle(node)
    const box = node.getBoundingClientRect()
    const chip = document.querySelector('.nw-pace')
    const chipBox = chip ? chip.getBoundingClientRect() : null
    return {
      text: (node.textContent || '').replace(/\s+/g, ' ').trim(),
      w: box.width,
      h: box.height,
      x: box.x,
      y: box.y,
      right: box.right,
      bottom: box.bottom,
      font: parseFloat(style.fontSize),
      top: style.top,
      opacity: Number(style.opacity),
      display: style.display,
      visibility: style.visibility,
      events: style.pointerEvents,
      chip: chipBox
        ? { x: chipBox.x, y: chipBox.y, w: chipBox.width, h: chipBox.height, right: chipBox.right, bottom: chipBox.bottom }
        : null,
    }
  })
}

function boxesOverlap(a, b) {
  return a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y
}

async function checkHomeBadge(browser, port, errors) {
  const cases = [
    { name: 'round 8', defense: { cleared: 1, nights: ['2026-10-14'], mazeBeat: ['a2'], mapBest: { a2: 8 } }, badge: true },
    { name: 'old flag', defense: { cleared: 1, nights: ['2026-10-14'], farHills: true }, badge: true },
    { name: 'round 7', defense: { cleared: 1, nights: ['2026-10-14'], mapBest: { a2: 7 } }, badge: false },
  ]
  for (const item of cases) {
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 375, height: 667 },
      deviceScaleFactor: 1,
    })
    await context.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      {
        key: STORAGE_KEY,
        save: {
          ...SAVE,
          progress: { ...SAVE.progress, easyHeld: ['ph-road'], defense: item.defense },
        },
      },
    )
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`home ${item.name} ${error}`))
    await page.goto('/?playtest=1', { waitUntil: 'domcontentloaded' })
    const badge = page.locator('.easy-night-watch .nw-area-badge')
    if (item.badge) {
      await badge.waitFor({ timeout: 60_000 })
      assert.equal((await badge.textContent()).trim(), 'Far Hills', `1.4.562 Home shows Far Hills for ${item.name}`)
      const box = await badge.boundingBox()
      assert.ok(box && box.width > 10 && box.height > 8, `1.4.562 the Far Hills badge is visible for ${item.name}`)
    } else {
      await page.locator('.easy-night-watch').waitFor()
      assert.equal(await badge.count(), 0, `1.4.562 Home hides Far Hills for ${item.name}`)
    }
    await context.close()
  }
}

/** 1.4.562: the Easy round-8 map note is visible, and earlier clears do not show it. */
async function checkMapNote(browser, port, errors) {
  mkdirSync(MAP_NOTE_SHOTS, { recursive: true })
  await checkHomeBadge(browser, port, errors)
  const rounds = mapNoteRounds()
  for (const [width, height] of mapNoteWidths()) {
    for (const round of rounds) {
      const { context, page, label } = await openMapRound(browser, port, width, height, round, errors)
      if (round === 1) {
        const skill = await page.locator('.nw-skill-toast:not(.nw-map-toast)').first().evaluate((node) => {
          const box = node.getBoundingClientRect()
          return { w: box.width, h: box.height, text: (node.textContent || '').trim() }
        })
        assert.ok(skill.w <= 2 && skill.h <= 2, `${label} skill notes stay hidden (${skill.w}x${skill.h} ${skill.text})`)
      }
      assert.equal(await page.locator('.nw-map-toast').count(), 0, `${label} the map note is absent before the clear`)
      const hardBefore = await visibleHardText(page)
      assert.deepEqual(hardBefore, [], `${label} no Hard text before the clear ${hardBefore}`)
      await clearToBoost(page, label)
      if (round < 8) {
        assert.equal(await page.locator('.nw-map-toast').count(), 0, `${label} no map note after round ${round}`)
        await page.waitForTimeout(400)
        assert.equal(await page.locator('.nw-map-toast').count(), 0, `${label} the map note stays absent after round ${round}`)
        await context.close()
        continue
      }
      const seenAt = Date.now()
      await page.locator('.nw-map-toast').waitFor()
      const first = await readMapNote(page)
      assert.ok(first, `${label} the map note is mounted`)
      assert.equal(first.text, 'New map unlocked: The Far Hills!', `${label} the note names The Far Hills`)
      assert.ok(first.w >= 100, `${label} the note is at least 100px wide (${first.w})`)
      assert.ok(first.h > 8, `${label} the note has a visible height (${first.h})`)
      assert.ok(first.font >= 14, `${label} the note text is at least 14px (${first.font})`)
      const bannerBox = await page
        .locator('.nw-wave-survived')
        .boundingBox()
        .catch(() => null)
      if (bannerBox && bannerBox.height > 4) {
        console.log(`checkMapNote ${label} mapNoteTop=${first.top} waveBanner=yes`)
        assert.ok(
          first.y >= bannerBox.y + bannerBox.height - 2,
          `${label} the note sits below the wave banner ${JSON.stringify({ note: first, banner: bannerBox })}`,
        )
      } else {
        // Stacked wave banner present on round 8 clears; pin 108px only without banner (CI map-note top log pending run id).
        console.log(`checkMapNote ${label} mapNoteTop=${first.top} waveBanner=no`)
        assert.equal(first.top, '108px', `${label} the note sits at 108px`)
      }
      assert.equal(first.events, 'none', `${label} the note does not take taps`)
      assert.ok(first.opacity > 0.9 && first.visibility !== 'hidden' && first.display !== 'none', `${label} the note is visible`)
      const center = width / 2
      assert.ok(Math.abs(first.x + first.w / 2 - center) <= 12, `${label} the note is centered ${JSON.stringify(first)}`)
      assert.ok(first.chip, `${label} the pace chip is on screen`)
      if (width === 375) {
        assert.ok(Math.abs(first.chip.w - 44) <= 4 && Math.abs(first.chip.h - 44) <= 4, `${label} pace chip is ~44px ${JSON.stringify(first.chip)}`)
        assert.ok(Math.abs(first.chip.right - width) <= 16, `${label} pace chip sits at the right edge ${JSON.stringify(first.chip)}`)
        assert.ok(Math.abs(first.chip.y - 49) <= 16, `${label} pace chip y ~49 (${first.chip.y})`)
      }
      assert.equal(boxesOverlap(first, first.chip), false, `${label} the note does not cover the pace chip ${JSON.stringify({ note: first, chip: first.chip })}`)
      const gold = await mapGoldCues(page)
      assert.equal(gold.length, 1, `${label} exactly one gold cue ${JSON.stringify(gold)}`)
      const hit = await page.evaluate(() => {
        const chip = document.querySelector('.nw-pace')
        const box = chip.getBoundingClientRect()
        const x = box.x + box.width / 2
        const y = box.y + box.height / 2
        const node = document.elementFromPoint(x, y)
        return Boolean(node?.closest?.('.nw-pace'))
      })
      assert.equal(hit, true, `${label} a tap at the pace chip center hits the chip`)
      const paceBefore = await page.locator('.nw-pace').getAttribute('data-state')
      const chipBox = await page.locator('.nw-pace').boundingBox()
      await page.mouse.click(chipBox.x + chipBox.width / 2, chipBox.y + chipBox.height / 2)
      const paceAfter = await page.locator('.nw-pace').getAttribute('data-state')
      assert.notEqual(paceAfter, paceBefore, `${label} the pace chip takes the tap (${paceBefore} -> ${paceAfter})`)
      const hard = await visibleHardText(page)
      assert.deepEqual(hard, [], `${label} no Hard text a player can see ${hard}`)
      if (width === 375 || width === 390) {
        await page.screenshot({ path: join(MAP_NOTE_SHOTS, `note-${width}x${height}.png`) })
      }
      let lastWide = Date.now()
      while (Date.now() - seenAt < 7000) {
        const note = await readMapNote(page)
        if (!note || note.w < 100) break
        assert.equal(boxesOverlap(note, note.chip), false, `${label} the note stays off the pace chip`)
        lastWide = Date.now()
        await page.waitForTimeout(150)
      }
      const held = lastWide - seenAt
      assert.ok(held >= 3600 && held <= 5200, `${label} the note stays wide for about 4.2s (${held}ms)`)
      assert.equal(await page.locator('.nw-map-toast').count(), 0, `${label} the note leaves after the hold`)
      console.log(`${label} map note ${Math.round(first.w)}x${Math.round(first.h)} at ${Math.round(first.x)},${Math.round(first.y)} held ${held}ms chip ${JSON.stringify(first.chip)}`)
      await context.close()
    }
  }
}

function overlapArea(a, b) {
  if (!a || !b) return 0
  const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x))
  const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y))
  return w * h
}

/** 1.4.565: sample the leak banner against the map note on every frame. */
async function checkLeakBanner(browser, port, errors) {
  const shots = join(tmpdir(), 'nw-leak-banner-565')
  mkdirSync(shots, { recursive: true })
  const sizes = [
    [375, 667],
    [375, 812],
    [390, 844],
    [393, 852],
  ]
  for (const [width, height] of sizes) {
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
    })
    await context.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: SAVE },
    )
    const page = await context.newPage()
    const label = `${width}x${height}`
    page.on('pageerror', (error) => errors.push(`${label} leak ${error}`))
    await page.goto(`/?playtest=1&nwCam=0&nwRound=8`)
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.locator('summary', { hasText: 'Developer' }).click()
    await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
    await page.locator('.defend-board').waitFor()
    if (await page.locator('[data-map-overlay]').count()) {
      await page.locator('[data-map="a2"]').click()
      await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
    }
    await page.evaluate(() => {
      const box = (node) => {
        if (!node) return null
        const r = node.getBoundingClientRect()
        if (r.width < 2 || r.height < 2) return null
        return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, w: r.width, h: r.height }
      }
      window.__leakFrames = []
      const tick = () => {
        const banner = document.querySelector('.nw-power-banner.is-still')
        if (banner) {
          const style = getComputedStyle(banner)
          const bannerBox = box(banner)
          if (bannerBox) {
            window.__leakFrames.push({
              t: performance.now(),
              banner: bannerBox,
              note: box(document.querySelector('.nw-map-toast')),
              round: box(document.querySelector('.nw-wave-survived-round')),
              title: box(document.querySelector('.nw-wave-survived-title')),
              chip: box(document.querySelector('.nw-pace')),
              hearts: box(document.querySelector('.defend-hearts')),
              cont: box(document.querySelector('.defend-continue')),
              font: parseFloat(style.fontSize),
              space: style.whiteSpace,
              opacity: Number(style.opacity),
            })
          }
        }
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    const go = page.locator('.defend-go')
    if (await go.count()) await go.click()
    const started = Date.now()
    let shot = false
    let tapped = false
    while (Date.now() - started < 90_000) {
      const frame = await page.evaluate(() => {
        const lost = Boolean(document.querySelector('.defend-page.is-lost'))
        const count = (document.querySelector('.defend-count')?.textContent || '').replace(/\s+/g, ' ').trim()
        const face = document.querySelector('.defend-raider.is-easy-cue')
        let cue = null
        if (face) {
          const id = face.getAttribute('data-walker-id')
          const tap = document.querySelector(`[data-walker-tap="${id}"]`)
          if (tap) {
            const box = tap.getBoundingClientRect()
            const x = box.x + box.width / 2
            const y = box.y + box.height / 2
            const node = document.elementFromPoint(x, y)
            if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') === id) cue = { x, y }
          }
        }
        const both = Boolean(document.querySelector('.nw-map-toast') && document.querySelector('.nw-power-banner.is-still'))
        return { lost, count, cue, both }
      })
      if (frame.lost) assert.fail(`${label} the round was lost before the leak banner`)
      if (frame.both && !tapped) {
        const before = await page.locator('.nw-pace').getAttribute('data-state')
        const chip = await page.locator('.nw-pace').boundingBox()
        assert.ok(chip, `${label} the pace chip is on screen with the note`)
        await page.mouse.click(chip.x + chip.width / 2, chip.y + chip.height / 2)
        const after = await page.locator('.nw-pace').getAttribute('data-state')
        assert.notEqual(after, before, `${label} the pace chip takes the tap during the note`)
        tapped = true
      }
      if (!shot) {
        const opaque = await page.evaluate(() => (window.__leakFrames || []).some((frame) => frame.opacity > 0.9 && frame.note))
        if (opaque) {
          await page.screenshot({ path: join(shots, `leak-${width}x${height}.png`) })
          shot = true
        }
      }
      const left = Number((frame.count.match(/\b(\d+) left\b/) || [])[1] || 99)
      if (left > 2 && frame.cue) await page.mouse.click(frame.cue.x, frame.cue.y)
      const done = await page.evaluate(() => {
        const frames = window.__leakFrames || []
        if (!frames.length) return false
        const last = frames[frames.length - 1]
        return performance.now() - last.t > 400 && !document.querySelector('.nw-power-banner.is-still')
      })
      if (done && shot) break
      await page.waitForTimeout(16)
    }
    const frames = await page.evaluate(() => window.__leakFrames || [])
    assert.ok(frames.length >= 15, `${label} sampled the banner (${frames.length} frames)`)
    const span = frames[frames.length - 1].t - frames[0].t
    assert.ok(span >= 1000, `${label} the sample covers the banner lifetime (${Math.round(span)}ms)`)
    let maxNote = 0
    let maxRound = 0
    let maxTitle = 0
    let maxChip = 0
    let maxHearts = 0
    let maxCont = 0
    let minY = Infinity
    for (const [index, frame] of frames.entries()) {
      assert.ok(frame.note, `${label} frame ${index} the note is up with the banner`)
      const note = overlapArea(frame.banner, frame.note)
      const round = overlapArea(frame.banner, frame.round)
      const title = overlapArea(frame.banner, frame.title)
      const chip = overlapArea(frame.banner, frame.chip)
      const hearts = overlapArea(frame.banner, frame.hearts)
      const cont = overlapArea(frame.banner, frame.cont)
      maxNote = Math.max(maxNote, note)
      maxRound = Math.max(maxRound, round)
      maxTitle = Math.max(maxTitle, title)
      maxChip = Math.max(maxChip, chip)
      maxHearts = Math.max(maxHearts, hearts)
      maxCont = Math.max(maxCont, cont)
      minY = Math.min(minY, frame.banner.y)
      assert.equal(note, 0, `${label} frame ${index} banner/note overlap ${note}`)
      assert.equal(round, 0, `${label} frame ${index} banner/round overlap ${round}`)
      assert.equal(title, 0, `${label} frame ${index} banner/title overlap ${title}`)
      assert.equal(chip, 0, `${label} frame ${index} banner/chip overlap ${chip}`)
      assert.equal(hearts, 0, `${label} frame ${index} banner/hearts overlap ${hearts}`)
      assert.equal(cont, 0, `${label} frame ${index} banner/continue overlap ${cont}`)
      assert.ok(frame.banner.y >= 268, `${label} frame ${index} banner top ${frame.banner.y} is under 268`)
      assert.ok(frame.font >= 13, `${label} frame ${index} banner font ${frame.font}`)
      assert.equal(frame.space, 'nowrap', `${label} frame ${index} banner stays one line`)
      assert.ok(frame.banner.h <= 52, `${label} frame ${index} banner is one line tall (${frame.banner.h})`)
    }
    assert.equal(tapped, true, `${label} the pace chip was tapped`)
    const rows = frames.map((frame, index) => ({
      i: index,
      y: Math.round(frame.banner.y * 10) / 10,
      h: Math.round(frame.banner.h * 10) / 10,
      note: overlapArea(frame.banner, frame.note),
      op: Math.round(frame.opacity * 100) / 100,
    }))
    console.log(`${label} leak frames ${frames.length} span ${Math.round(span)}ms minY ${minY.toFixed(1)} maxNote ${maxNote} maxRound ${maxRound} maxTitle ${maxTitle} maxChip ${maxChip} maxHearts ${maxHearts} maxCont ${maxCont}`)
    console.log(`${label} leak per-frame ${JSON.stringify(rows)}`)
    await context.close()
  }
}

const GLYPH_SIZES = [
  [375, 667],
  [375, 812],
  [390, 844],
  [412, 915],
  [768, 1024],
]

/** Round 24 on the playtest jump: enough sparks for two full ladders, the late steps open, no lamps yet. */
const GLYPH_SEARCH = '?playtest=1&nwSeed=2&nwRound=24&nwLamps=0'
const GLYPH_TOOLS = ['love', 'logic', 'reason', 'science']
const GLYPH_NAME = { love: 'Love', logic: 'Logic', reason: 'Reason', science: 'Science' }

/**
 * Eight real buys on one lamp, one click each on the open card.
 * Stage n is the count of buys, so the mark must read 1 through 8 in this order.
 */
const GLYPH_LADDER = [
  { path: 'strong' },
  { path: 'strong' },
  { path: 'strong' },
  { path: 'far' },
  { bright: true },
  { path: 'strong' },
  { path: 'strong' },
  { path: 'far' },
]

function glyphArea(a, b) {
  if (!a || !b) return 0
  const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
  const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  return w * h
}

/** Clear space between two boxes along the nearer axis. 0 when they touch or overlap. */
function glyphGap(a, b) {
  if (!a || !b) return Infinity
  const dx = Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right))
  const dy = Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom))
  return Math.max(dx, dy)
}

const GLYPH_MIN_GAP = 4

function glyphInside(box, frame, slack = 0.5) {
  return box.left >= frame.left - slack && box.right <= frame.right + slack && box.top >= frame.top - slack && box.bottom <= frame.bottom + slack
}

function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}

/**
 * One new piece, sampled on every frame. It has to draw: the drawn share starts low,
 * is not done in the first two frames, only goes up, and takes at least 150ms.
 */
function assertDrawOn(frames, piece, label) {
  const seen = frames
    .map((frame) => ({ t: frame.t, item: frame.draw.find((item) => item.stage === piece) }))
    .filter((row) => row.item)
  assert.ok(seen.length >= 3, `${label} the new piece shows ${seen.length} drawing frames`)
  for (const row of seen) {
    assert.equal(row.item.dash, 1, `${label} piece dash is ${row.item.dash}`)
    assert.equal(row.item.len, '1', `${label} piece pathLength is ${row.item.len}`)
  }
  const shares = seen.map((row) => row.item.share)
  assert.ok(shares[0] < 0.97 && shares[1] < 0.97, `${label} the piece is not complete in the first 2 frames (${shares.slice(0, 2).map((v) => v.toFixed(2))})`)
  for (let i = 1; i < shares.length; i += 1) {
    assert.ok(shares[i] >= shares[i - 1] - 0.001, `${label} drawn share only goes up (${shares.map((v) => v.toFixed(2))})`)
  }
  assert.ok(new Set(shares.map((v) => v.toFixed(2))).size >= 3, `${label} the share takes several values (${shares.map((v) => v.toFixed(2))})`)
  const start = seen[0].t
  const done = frames.find((frame) => frame.t > start && (!frame.draw.some((item) => item.stage === piece) || frame.draw.find((item) => item.stage === piece).share >= 0.99))
  assert.ok(done, `${label} the piece finishes drawing`)
  const span = done.t - start
  assert.ok(span >= 150, `${label} the piece draws over ${Math.round(span)}ms, not a pop`)
  return { span, first: Math.max(shares[0], shares[1]), count: seen.length }
}

async function glyphSetup(page) {
  await page.evaluate(() => {
    const box = (el) => {
      if (!el) return null
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return null
      const rect = el.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) return null
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, w: rect.width, h: rect.height }
    }
    const many = (sel, root = document) => [...root.querySelectorAll(sel)].map(box).filter(Boolean)
    window.__glyphSample = (tool) => {
      const pad = document.querySelector(`.defend-pad[data-tower-type="${tool}"]`)
      const glyph = pad?.querySelector('.lamp-upgrade-glyph[data-glyph-variant="map"]') ?? null
      const draw = glyph
        ? [...glyph.querySelectorAll('[data-glyph-draw="yes"]')].map((el) => {
            const style = getComputedStyle(el)
            const offset = parseFloat(style.strokeDashoffset)
            return {
              stage: Number(el.getAttribute('data-glyph-piece')),
              dash: parseFloat(style.strokeDasharray),
              len: el.getAttribute('pathLength'),
              share: 1 - Math.min(1, Math.max(0, offset)),
            }
          })
        : []
      return {
        t: performance.now(),
        glyph: box(glyph),
        stage: glyph?.getAttribute('data-glyph-stage') ?? null,
        draw,
        card: box(document.querySelector('.defend-tower-card')),
        stem: (() => {
          const el = document.querySelector('.defend-tower-card')
          if (!el) return null
          const content = getComputedStyle(el, '::after').content
          if (content === 'none' || content === 'normal') return null
          const rect = el.getBoundingClientRect()
          const x = rect.left + parseFloat(el.style.getPropertyValue('--stem'))
          if (!Number.isFinite(x)) return null
          const above = el.classList.contains('is-above')
          return { left: x - 8, right: x + 8, top: above ? rect.bottom : rect.top - 8, bottom: above ? rect.bottom + 8 : rect.top, w: 16, h: 8 }
        })(),
        header: (() => {
          const mark = document.querySelector('.defend-tower-card [data-glyph-header="yes"]')
          const svg = mark?.querySelector('.lamp-upgrade-glyph')
          if (!mark || !svg) return null
          return {
            stage: svg.getAttribute('data-glyph-stage'),
            pieces: svg.querySelectorAll('.is-stroke, .is-gap').length,
            box: box(svg),
          }
        })(),
        board: box(document.querySelector('.defend-board')),
        frame: box(document.querySelector('.defend-frame')),
        plate: box(document.querySelector('.defend-tower-card')?.offsetParent ?? null),
        hearts: many('.defend-hearts'),
        lamp: pad ? many('.defend-tower-lamp, .defend-type-mark', pad) : [],
        buttons: many('.nw-rail .defend-ability'),
        notes: many('.defend-clear-note, #defend-plant-first, .nw-miss-toast, .defend-plant-first'),
        banners: many('.nw-power-banner, .defend-boost-status, .nw-wave-count'),
        pace: many('.nw-pace'),
        begin: many('.defend-go'),
        beginHit: (() => {
          const go = document.querySelector('.defend-go')
          const at = box(go)
          if (!go || !at) return null
          const hit = document.elementFromPoint(at.left + at.w / 2, at.top + at.h / 2)
          return Boolean(hit && go.contains(hit))
        })(),
        rail: box(document.querySelector('.nw-rail')),
        clearButtons: many('.defend-clear-row button'),
        place: (() => {
          const raw = document.querySelector('.defend-tower-card')?.getAttribute('data-place')
          if (!raw) return null
          const [x, y, h, reserve] = raw.split(',').map(Number)
          return { x, y, h, reserve: reserve || 0 }
        })(),
        cont: many('.defend-continue'),
        kit: many('.defend-kits button'),
        newLamp: many('.defend-new-lamp'),
        recenter: many('.nw-cam-recenter'),
        wave: Boolean(document.querySelector('.defend-page.is-easy-tap')),
        open: Boolean(document.querySelector('.defend-pad.is-upgrade-open')),
        strip: document.querySelector('.defend-tower-card')?.getAttribute('data-strip') === 'yes',
        // What the card paints: boxes that are really on screen, not the 1px clipped words.
        body: (() => {
          const el = document.querySelector('.defend-tower-card')
          if (!el) return null
          // Ink only: a button, an image, or an element with its own words. Empty wrappers paint nothing.
          const inks = [...el.querySelectorAll('*')].filter((node) => {
            if (node.closest('svg') && node.tagName.toLowerCase() !== 'svg') return false
            const style = getComputedStyle(node)
            if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false
            if (['BUTTON', 'IMG'].includes(node.tagName) || node.tagName.toLowerCase() === 'svg') return true
            return [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim().length > 0)
          })
          // An ancestor that clips (the 1px clipped words, the card's own edge) cuts what is really painted.
          const seen = (node) => {
            const own = node.getBoundingClientRect()
            let left = own.left
            let top = own.top
            let right = own.right
            let bottom = own.bottom
            for (let up = node.parentElement; up; up = up.parentElement) {
              const style = getComputedStyle(up)
              if (style.clipPath !== 'none' && style.clipPath.includes('inset(50%')) return null
              if (style.overflow !== 'visible' || style.clipPath !== 'none') {
                const box = up.getBoundingClientRect()
                left = Math.max(left, box.left)
                top = Math.max(top, box.top)
                right = Math.min(right, box.right)
                bottom = Math.min(bottom, box.bottom)
              }
              if (up === el) break
            }
            return right - left >= 8 && bottom - top >= 8 ? { left, top, right, bottom, w: right - left, h: bottom - top } : null
          }
          const parts = inks.map((node) => seen(node)).filter(Boolean)
          if (parts.length === 0) return { count: 0, h: 0 }
          return { count: parts.length, h: Math.max(...parts.map((r) => r.bottom)) - Math.min(...parts.map((r) => r.top)) }
        })(),
        rowTop: (() => {
          const rows = [...many('.defend-go'), ...many('.defend-kits button'), ...many('.defend-continue')]
          return rows.length ? Math.min(...rows.map((r) => r.top)) : null
        })(),
        own: [
          ...(pad ? many('text.defend-type-label', pad) : []),
          ...many(`.defend-type-chip.is-${tool}`),
        ],
        nbBodies: [...document.querySelectorAll('.defend-pad.is-planted')]
          .filter((node) => node !== pad)
          .map((node) => {
            const parts = [...node.querySelectorAll('.defend-lamp-sprite, image.defend-type-mark')].map(box).filter(Boolean)
            if (!parts.length) return null
            return {
              left: Math.min(...parts.map((r) => r.left)),
              top: Math.min(...parts.map((r) => r.top)),
              right: Math.max(...parts.map((r) => r.right)),
              bottom: Math.max(...parts.map((r) => r.bottom)),
            }
          })
          .filter(Boolean),
        nbLabels: [
          ...[...document.querySelectorAll('.defend-pad.is-planted')].filter((node) => node !== pad).flatMap((node) => many('text.defend-type-label', node)),
          ...many(`.defend-type-chip:not(.is-${tool})`),
        ],
        typeLabels: [...document.querySelectorAll('text.defend-type-label')].map(box).filter(Boolean),
        nbMarks: [...document.querySelectorAll('.defend-pad.is-planted')].filter((node) => node !== pad).flatMap((node) => many('image.defend-type-mark', node)),
        // The mark is painted above the names when a second copy of it sits in a layer over every chip.
        above: (() => {
          if (!glyph?.id) return false
          const top = document.querySelector(`svg.defend-glyph-top use[href="#${CSS.escape(glyph.id)}"]`)
          const layer = top?.ownerSVGElement
          const at = box(top)
          const own = box(glyph)
          if (!top || !layer || !at || !own) return false
          if (Math.abs(at.left - own.left) > 1 || Math.abs(at.top - own.top) > 1) return false
          const chips = [...document.querySelectorAll('.defend-type-chip')]
          const z = Number(getComputedStyle(layer).zIndex)
          if (!(z > Math.max(0, ...chips.map((chip) => Number(getComputedStyle(chip).zIndex) || 0)))) return false
          return chips.every((chip) => Boolean(chip.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING))
        })(),
        aboveWhy: (() => {
          if (!glyph?.id) return 'no glyph id'
          const top = document.querySelector(`svg.defend-glyph-top use[href="#${CSS.escape(glyph.id)}"]`)
          const at = box(top)
          const own = box(glyph)
          if (!top || !at || !own) return `overlay ${Boolean(top)} at ${JSON.stringify(at)} own ${JSON.stringify(own)}`
          return `overlay offset ${(at.left - own.left).toFixed(2)},${(at.top - own.top).toFixed(2)} z ${getComputedStyle(top.ownerSVGElement).zIndex}`
        })(),
        others: [...document.querySelectorAll('.defend-pad .lamp-upgrade-glyph[data-glyph-variant="map"]')]
          .filter((node) => node !== glyph)
          // A lamp panned off the top of the frame has no art on screen to sit over; only lamps in view count.
          .filter((node) => {
            const art = node.closest('.defend-pad')?.querySelector('.defend-tower-lamp')?.getBoundingClientRect()
            const frameBox = document.querySelector('.defend-frame')?.getBoundingClientRect()
            return Boolean(art && frameBox && art.top >= frameBox.top && art.bottom <= frameBox.bottom)
          })
          .map(box)
          .filter(Boolean),
        // 1.4.576: every painted text line. Hidden lines use visibility:hidden and are skipped here.
        lines: window.__compactLines ? (() => {
          const card = document.querySelector('.defend-tower-card')
          if (!card) return []
          const out = []
          for (const node of card.querySelectorAll('*')) {
            const direct = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim().length > 0)
            if (!direct) continue
            const style = getComputedStyle(node)
            if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
            const rect = node.getBoundingClientRect()
            if (rect.width < 1 || rect.height < 1) continue
            const text = (node.textContent || '').replace(/\s+/g, ' ').trim()
            if (!text) continue
            let kind = 'text'
            if (node.matches('.defend-path-lock')) kind = 'lock'
            else if (node.matches('.defend-bright-line')) kind = 'bright'
            else if (node.matches('.defend-path-line')) kind = 'path'
            else if (node.matches('.defend-tower-road')) kind = 'road'
            out.push({
              kind,
              path: node.closest('[data-path]')?.getAttribute('data-path') || '',
              text,
              overflow: style.textOverflow,
              scroll: node.scrollWidth,
              client: node.clientWidth,
              scrollH: node.scrollHeight,
              clientH: node.clientHeight,
            })
          }
          return out
        })() : [],
      }
    }
    window.__glyphRun = null
    window.__glyphStart = (tool) => {
      const run = { frames: [], stop: false }
      window.__glyphRun = run
      const tick = () => {
        run.frames.push(window.__glyphSample(tool))
        if (!run.stop) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }
    window.__glyphEnd = () => {
      const run = window.__glyphRun
      run.stop = true
      return run.frames
    }
  })
}

/** Gold painted anywhere on the board page, and on the one mark under test. Same rule as before 1.4.568. */
function readGold(page) {
  return page.evaluate(() => {
    const goldish = (value) => {
      const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
      let match
      while ((match = re.exec(value || ''))) {
        const r = +match[1]
        const g = +match[2]
        const b = +match[3]
        const a = match[4] === undefined ? 1 : +match[4]
        if (a > 0.05 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
      }
      return false
    }
    const pieceGold = []
    for (const el of document.querySelectorAll('.lamp-upgrade-glyph .is-stroke, .lamp-upgrade-glyph .is-gap, .lamp-upgrade-glyph .is-dot')) {
      const style = getComputedStyle(el)
      if (goldish(style.stroke) || goldish(style.fill)) pieceGold.push(el.getAttribute('class'))
    }
    const gold = []
    for (const el of document.querySelectorAll('.defend-page *')) {
      if (el.closest('path.defend-road, path.defend-heaven-wall, [hidden]')) continue
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0 || rect.right <= 0 || rect.bottom <= 0 || rect.left >= innerWidth || rect.top >= innerHeight) continue
      let why = false
      if (el instanceof SVGElement) {
        if (style.stroke !== 'none' && parseFloat(style.strokeWidth) > 0 && goldish(style.stroke)) why = true
        if (style.fill !== 'none' && goldish(style.fill)) why = true
      } else if (goldish(style.backgroundImage) || goldish(style.backgroundColor)) why = true
      else if (['Top', 'Right', 'Bottom', 'Left'].some((side) => parseFloat(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== 'none' && goldish(style[`border${side}Color`]))) why = true
      else if (goldish(style.boxShadow)) why = true
      if (why) gold.push(`${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').split(/\s+/).slice(0, 2).join('.')}`)
    }
    return { gold, pieceGold }
  })
}

/** What one lamp shows right now: its mark, the card, and how they sit. */
function readGlyphStage(page, tool) {
  return page.evaluate((toolId) => {
    const frame = window.__glyphSample(toolId)
    const glyph = document.querySelector(`.defend-pad[data-tower-type="${toolId}"] .lamp-upgrade-glyph[data-glyph-variant="map"]`)
    const strokes = glyph ? [...glyph.querySelectorAll('.is-stroke, .is-gap')] : []
    return {
      ...frame,
      pieces: strokes.length,
      tone: glyph?.getAttribute('data-glyph-tone') ?? null,
      colors: [...new Set(strokes.map((el) => getComputedStyle(el).stroke))],
      rails: [...document.querySelectorAll('.defend-ability-tier.is-glyph .lamp-upgrade-glyph')].map((node) => {
        const rect = node.getBoundingClientRect()
        return { stage: node.getAttribute('data-glyph-stage'), w: rect.width, h: rect.height }
      }),
    }
  }, tool)
}

async function checkRingArcDraw(browser, port, errors) {
  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  })
  await context.addInitScript(
    (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
    { key: STORAGE_KEY, save: SAVE },
  )
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(`glyph arcs ${error}`))
  await page.goto('/?playtest=1')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.locator('summary', { hasText: 'Developer' }).click()
  const top = await page.locator('.lamp-glyph-preview figure').count()
  const arcs = page.locator(`.lamp-glyph-preview figure[data-preview-stage="${top - 1}"] path.is-stroke[d*="A"]`)
  assert.equal(await arcs.count(), 4, 'ring arcs: the top stage has four arc pieces')
  const lengths = await arcs.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('pathLength')))
  assert.deepEqual(lengths, ['1', '1', '1', '1'], 'ring arcs: every arc has pathLength 1')
  const frames = await page.evaluate(async () => {
    const arc = document.querySelector('.lamp-glyph-preview figure:last-child path.is-stroke[d*="A"]')
    const rows = []
    arc.setAttribute('data-glyph-piece', '10')
    arc.setAttribute('data-glyph-draw', 'yes')
    arc.classList.add('is-draw')
    await new Promise((resolve) => {
      const start = performance.now()
      const tick = (now) => {
        const style = getComputedStyle(arc)
        rows.push({
          t: now,
          draw: [
            {
              stage: 10,
              dash: parseFloat(style.strokeDasharray),
              len: arc.getAttribute('pathLength'),
              share: 1 - Math.min(1, Math.max(0, parseFloat(style.strokeDashoffset))),
            },
          ],
        })
        if (now - start < 500) requestAnimationFrame(tick)
        else resolve()
      }
      requestAnimationFrame(tick)
    })
    return rows
  })
  const arc = assertDrawOn(frames, 10, 'ring arc')
  console.log(`checkLampGlyph ok ring arcs pathLength 1 on 4/4 arcs draw-on ${Math.round(arc.span)}ms over ${arc.count} frames first share ${arc.first.toFixed(2)}`)
  await context.close()
}

/**
 * One gold cue per screen. A bank of sparks lights the New lamp buttons (#924, out of scope),
 * so this runs on the plain night with no sparks: pick a lamp, plant it, open its card.
 * Zero gold and two or more gold both fail. The selected-lamp state is a second lamp picked while one is planted.
 */
async function checkGlyphOneGold(browser, port, errors, width, height) {
  const label = `${width}x${height}`
  const { context, page } = await openMap(browser, port, width, height, 'a2', { motion: true, search: '?playtest=1&nwSeed=2&nwCam=1' })
  page.on('pageerror', (error) => errors.push(`glyph gold ${label} ${error}`))
  await assertGlyphCamera(page, `${label} one gold`)
  const selected = () =>
    page.evaluate(() => [...document.querySelectorAll('.nw-rail .defend-ability.is-on')].map((node) => (node.textContent || '').trim()))
  const plant = async (tool) => {
    const seat = await glyphNextSeat(page, `${label} one gold`)
    await page.mouse.click(seat.x, seat.y)
    await page.locator(`.defend-pad[data-tower-type="${tool}"] .lamp-upgrade-glyph[data-glyph-variant="map"]`).waitFor()
    await page.waitForTimeout(150)
  }
  const first = await selected()
  assert.ok(first.length === 1 && first[0].startsWith('Love'), `${label} Love starts selected ${JSON.stringify(first)}`)
  await plant('love')
  const plantedGold = await readGold(page, 'love')
  assert.deepEqual(plantedGold.pieceGold, [], `${label} planted glyph paint is gold`)
  assert.equal(plantedGold.gold.length, 1, `${label} planted lamp has exactly one gold cue ${JSON.stringify(plantedGold.gold)}`)
  // The selected-lamp state: a second lamp is picked on the rail, nothing planted for it yet.
  await page.locator('.nw-rail .defend-ability').nth(1).click()
  const picked = await selected()
  assert.equal(picked.length, 1, `${label} one lamp is selected ${JSON.stringify(picked)}`)
  assert.ok(picked[0].startsWith('Logic'), `${label} Logic is the selected lamp ${JSON.stringify(picked)}`)
  const selectedGold = await readGold(page)
  assert.equal(selectedGold.gold.length, 1, `${label} selected lamp has exactly one gold cue ${JSON.stringify(selectedGold.gold)}`)
  await plant('logic')
  await glyphPanToPad(page, 'logic')
  await page.locator('.defend-pad[data-tower-type="logic"]').click({ force: true })
  await page.locator('.defend-tower-card').waitFor()
  const openGold = await readGold(page, 'logic')
  assert.deepEqual(openGold.pieceGold, [], `${label} open-card glyph paint is gold`)
  assert.equal(openGold.gold.length, 1, `${label} open upgrade card has exactly one gold cue ${JSON.stringify(openGold.gold)}`)
  await context.close()
  return { selected: selectedGold.gold.length, planted: plantedGold.gold.length, open: openGold.gold.length }
}

/** The card is 176 wide, its pointer 16x8, the glyph keeps 6px, Begin 8px, the plate edge 2px. Same rules the placer follows. */
const CARD_W = 176
const SOLVER_GLYPH_ZONE = 6
const SOLVER_BEGIN_GAP = 8
/** Begin bobs up 2px on a wide screen (defend-go keyframes); the solver keeps that bob past the asserted gap, as the placer does. */
const SOLVER_BREATH = 2
const SOLVER_EDGE = 2
const SOLVER_FLOOR_MARGIN = 8
const glyphSpotCache = new Map()

/** Every measured box grows by half a pixel before the search, as the placer does, so a rounded box cannot touch a card. */
const SOLVER_EPS = 0.5
const growBox = (box) => ({ left: box.left - SOLVER_EPS, top: box.top - SOLVER_EPS, right: box.right + SOLVER_EPS, bottom: box.bottom + SOLVER_EPS })

/**
 * Every 1px card spot on the plate that clears the glyph plus 6 (body and pointer), Begin minus 8, the whole rail,
 * every rail, clear-row, skill kit and New lamp button, the open lamp's own name, every other lamp (art and type
 * mark) and every other lamp's name, and stays 8px above the bottom row. Counts them. Other lamps' art counts since
 * 1.4.571: a spot that covers a neighbour is not a clear spot.
 * Independent of the placer: it reads only measured boxes.
 */
function glyphClearSpots(frame) {
  const { card, glyph, place, plate } = frame
  if (!card || !glyph || !place || !plate) return null
  const round = (box) => (box ? [box.left, box.top, box.right, box.bottom].map((n) => Math.round(n * 10) / 10) : null)
  const key = JSON.stringify([
    round(plate), round(glyph), Math.round(card.h * 10) / 10, place, round(frame.begin[0]), round(frame.rail), frame.buttons.map(round), frame.clearButtons.map(round),
    frame.kit.map(round), frame.newLamp.map(round), frame.recenter.map(round), frame.rowTop, frame.own.map(round), frame.nbBodies.map(round), frame.nbLabels.map(round),
  ])
  if (glyphSpotCache.has(key)) return glyphSpotCache.get(key)
  const H = card.h
  const zone = { left: glyph.left - SOLVER_GLYPH_ZONE, right: glyph.right + SOLVER_GLYPH_ZONE, top: glyph.top - SOLVER_GLYPH_ZONE, bottom: glyph.bottom + SOLVER_GLYPH_ZONE }
  const blocks = []
  const begin = frame.begin[0]
  if (begin) blocks.push({ left: begin.left, right: begin.right, top: begin.top - SOLVER_BEGIN_GAP - SOLVER_BREATH, bottom: begin.bottom })
  if (frame.rail) blocks.push(growBox(frame.rail))
  blocks.push(...[...frame.buttons, ...frame.clearButtons, ...frame.kit, ...frame.newLamp, ...frame.recenter, ...frame.own].map(growBox))
  if (frame.rowTop != null) blocks.push({ left: -1e6, right: 1e6, top: frame.rowTop - SOLVER_BEGIN_GAP - SOLVER_BREATH, bottom: 1e6 })
  blocks.push(...[...frame.nbBodies, ...frame.nbLabels].map(growBox))
  const pointLeft = plate.left + place.x
  const pointTop = plate.top + place.y
  const hits = (l, t, r, b, box) => l < box.right && r > box.left && t < box.bottom && b > box.top
  let count = 0
  const minLeft = Math.ceil(plate.left + SOLVER_EDGE)
  const maxLeft = Math.floor(plate.right - CARD_W - SOLVER_EDGE)
  const minTop = Math.ceil(plate.top + SOLVER_EDGE)
  // The card never enters the bottom reserve: its bottom stays the reserve and the 8px margin above the plate floor.
  const maxTop = Math.floor(plate.bottom - place.reserve - SOLVER_FLOOR_MARGIN - H)
  for (let top = minTop; top <= maxTop; top += 1) {
    for (let left = minLeft; left <= maxLeft; left += 1) {
      const right = left + CARD_W
      const bottom = top + H
      if (hits(left, top, right, bottom, zone)) continue
      if (blocks.some((box) => hits(left, top, right, bottom, box))) continue
      if (pointLeft >= left + 8 && pointLeft <= right - 8) {
        const above = top + place.h <= pointTop
        const stemTop = above ? bottom : top - 8
        if (hits(pointLeft - 8, stemTop, pointLeft + 8, stemTop + 8, zone)) continue
      }
      count += 1
    }
  }
  glyphSpotCache.set(key, count)
  if (count === 0 && process.env.NW_DEBUG_SPOTS) {
    console.log('NO SPOT', JSON.stringify({ plate: round(plate), glyph: round(glyph), H, place, begin: round(begin), rail: round(frame.rail), buttons: frame.buttons.map(round), newLamp: frame.newLamp.map(round), kit: frame.kit.map(round), rowTop: frame.rowTop, own: frame.own.map(round), nbBodies: frame.nbBodies.map(round), nbLabels: frame.nbLabels.map(round) }))
  }
  return count
}

/**
 * The 1.4.571 rules. They assert, unless NW_GLYPH_COLLECT=1: then a miss is counted by rule so a run against an
 * older build lists every rule it breaks instead of stopping at the first.
 */
const glyphMisses = new Map()
function glyphRule(rule, ok, message) {
  if (ok) return
  if (process.env.NW_GLYPH_COLLECT !== '1') assert.fail(message)
  const row = glyphMisses.get(rule) ?? { count: 0, first: message }
  row.count += 1
  glyphMisses.set(rule, row)
}

function newGlyphStats() {
  return {
    minTip: Infinity, buys: 0, frames: 0, minSpan: Infinity, maxSpan: 0, maxFirst: 0, maxCard: 0, maxHearts: 0, maxEdge: 0, bothSeen: 0,
    minGap: Infinity, headerFrames: 0, headerSettled: 0, brightGold: 0, brightBuys: 0,
    solved: 0, spotsMin: Infinity, noSpot: new Set(), headerBy: new Map(), headerSpotsMax: 0, reserveFrames: 0, reserveMinSlack: Infinity,
    beginFrames: 0, beginMaxOverlap: 0, beginMinSlack: Infinity, beginHitBad: 0, railFrames: 0, railMaxOverlap: 0, clearFrames: 0, clearMaxOverlap: 0,
    nbFrames: 0, nbMaxOverlap: 0, nbHeaderOverlap: 0, nbOverFrames: 0, aboveFrames: 0, underFrames: 0,
    newLampFrames: 0, newLampMaxOverlap: 0, kitFrames: 0, kitMaxOverlap: 0, ownMaxOverlap: 0, ownHeaderOverlap: 0,
    rowFrames: 0, rowMinSlack: Infinity, stripFrames: 0, stripMinSlack: Infinity, bodyFrames: 0, bodyMinH: Infinity, suppressed: 0,
  }
}

function mergeGlyphStats(total, part) {
  for (const key of ['buys', 'frames', 'bothSeen', 'headerFrames', 'headerSettled', 'brightGold', 'brightBuys', 'solved', 'reserveFrames', 'beginFrames', 'beginHitBad', 'railFrames', 'clearFrames', 'nbFrames', 'nbOverFrames', 'aboveFrames', 'underFrames', 'newLampFrames', 'kitFrames', 'rowFrames', 'stripFrames', 'bodyFrames', 'suppressed']) total[key] += part[key]
  for (const key of ['maxFirst', 'maxCard', 'maxHearts', 'maxEdge', 'maxSpan', 'beginMaxOverlap', 'railMaxOverlap', 'clearMaxOverlap', 'nbMaxOverlap', 'nbHeaderOverlap', 'newLampMaxOverlap', 'kitMaxOverlap', 'ownMaxOverlap', 'ownHeaderOverlap']) total[key] = Math.max(total[key], part[key])
  for (const key of ['minSpan', 'minGap', 'minTip', 'spotsMin', 'beginMinSlack', 'reserveMinSlack', 'rowMinSlack', 'stripMinSlack', 'bodyMinH']) total[key] = Math.min(total[key], part[key])
  for (const entry of part.noSpot) total.noSpot.add(entry)
  for (const [key, count] of part.headerBy) total.headerBy.set(key, (total.headerBy.get(key) ?? 0) + count)
  total.headerSpotsMax = Math.max(total.headerSpotsMax, part.headerSpotsMax)
}

/**
 * The rules every frame with the card open must pass.
 * The header copy shows only when the solver finds 0 clear spots for this card; when a spot exists the card
 * clears the glyph (0px2, gap >= 4 with the pointer). Always: the card never covers Begin, a rail lamp button
 * or a clear-row button, and Begin's centre still takes the tap.
 */
function glyphCardRules(frame, where, stats, stageKey, { settled = false } = {}) {
  const card = frame.card
  if (!card) return
  // The card stays out of the bottom reserve: its bottom is at or above the plate floor minus the reserve.
  if (frame.plate && frame.place) {
    const slack = frame.plate.bottom - frame.place.reserve - card.bottom
    stats.reserveFrames += 1
    stats.reserveMinSlack = Math.min(stats.reserveMinSlack, slack)
    assert.ok(slack >= -0.01, `${where}: card bottom ${card.bottom.toFixed(1)} is ${(-slack).toFixed(2)}px inside the bottom reserve (plate floor ${frame.plate.bottom.toFixed(1)} minus reserve ${frame.place.reserve})`)
  }
  // A wave hides the map mark, so a frame without one has only the tap rules to pass.
  if (frame.glyph) {
    const spots = glyphClearSpots(frame)
    assert.ok(spots !== null, `${where}: the solver has no boxes to read (place ${JSON.stringify(frame.place)}, plate ${JSON.stringify(frame.plate)})`)
    stats.solved += 1
    if (spots > 0) stats.spotsMin = Math.min(stats.spotsMin, spots)
    else stats.noSpot.add(stageKey)
    // A neighbour's name, badge or type mark that sits on the mark and is painted over it hides the mark.
    const labelBoxes = [...frame.nbLabels, ...frame.nbMarks]
    const overLabel = labelBoxes.filter((box) => glyphArea(frame.glyph, box) > 0).length
    const under = overLabel > 0 && !frame.above
    if (overLabel > 0) {
      stats.nbOverFrames += 1
      if (frame.above) stats.aboveFrames += 1
    }
    if (under) stats.underFrames += 1
    const typeOver = (frame.typeLabels ?? []).reduce((max, box) => Math.max(max, glyphArea(frame.glyph, box)), 0)
    assert.ok(
      typeOver === 0 || frame.header,
      `${where}: a .defend-type-label overlaps the glyph by ${typeOver}px2 and the card shows no header copy, glyph ${JSON.stringify(frame.glyph)} labels ${JSON.stringify((frame.typeLabels ?? []).filter((box) => glyphArea(frame.glyph, box) > 0))}`,
    )
    if (frame.header) {
      const labelOnMark = frame.nbLabels.some((box) => glyphArea(frame.glyph, box) > 0)
      glyphRule('header copy while a clear spot exists', spots === 0 || labelOnMark, `${where}: the header copy shows while ${spots} card spots clear the glyph+6, Begin-8, the rail, its buttons, the New lamp buttons, the neighbour lamps and their names, glyph ${JSON.stringify(frame.glyph)} card ${JSON.stringify(card)}`)
      if (!labelOnMark) stats.headerSpotsMax = Math.max(stats.headerSpotsMax, spots)
      stats.headerBy.set(stageKey, (stats.headerBy.get(stageKey) ?? 0) + 1)
      if (settled) stats.headerSettled += 1
      else stats.headerFrames += 1
    } else {
      glyphRule('mark under a neighbour name', !under, `${where}: the mark sits under a neighbour name or type mark that paints over it and the card shows no header copy (${frame.aboveWhy}), glyph ${JSON.stringify(frame.glyph)} over ${JSON.stringify(labelBoxes.filter((box) => glyphArea(frame.glyph, box) > 0))}`)
      const covered = glyphArea(frame.glyph, card)
      const gap = glyphGap(frame.glyph, card)
      stats.maxCard = Math.max(stats.maxCard, covered)
      assert.equal(covered, 0, `${where}: card covers the glyph by ${covered}px2 and shows no header copy, glyph ${JSON.stringify(frame.glyph)} card ${JSON.stringify(card)} (${spots} clear spots)`)
      assert.ok(gap >= GLYPH_MIN_GAP, `${where}: card is ${gap.toFixed(2)}px from the glyph and shows no header copy, glyph ${JSON.stringify(frame.glyph)} card ${JSON.stringify(card)}`)
      stats.minGap = Math.min(stats.minGap, gap)
      if (frame.stem) {
        const tip = glyphGap(frame.glyph, frame.stem)
        assert.ok(tip >= GLYPH_MIN_GAP, `${where}: the card pointer is ${tip.toFixed(2)}px from the glyph, glyph ${JSON.stringify(frame.glyph)} pointer ${JSON.stringify(frame.stem)}`)
        stats.minTip = Math.min(stats.minTip, tip)
      }
    }
  }
  const begin = frame.begin[0]
  if (begin) {
    stats.beginFrames += 1
    const over = glyphArea(card, begin)
    stats.beginMaxOverlap = Math.max(stats.beginMaxOverlap, over)
    assert.equal(over, 0, `${where}: card covers Begin by ${over}px2, card ${JSON.stringify(card)} Begin ${JSON.stringify(begin)}`)
    const slack = begin.top - card.bottom
    stats.beginMinSlack = Math.min(stats.beginMinSlack, slack)
    assert.ok(slack >= SOLVER_BEGIN_GAP - 0.01, `${where}: card bottom ${card.bottom.toFixed(1)} is ${slack.toFixed(2)}px above Begin (${begin.top.toFixed(1)}), needs ${SOLVER_BEGIN_GAP}, place ${JSON.stringify(frame.place)} card ${JSON.stringify(card)}`)
    if (frame.beginHit !== true) stats.beginHitBad += 1
    assert.equal(frame.beginHit, true, `${where}: Begin's centre does not land inside .defend-go`)
  }
  if (frame.buttons.length > 0) stats.railFrames += 1
  for (const button of frame.buttons) {
    const over = glyphArea(card, button)
    stats.railMaxOverlap = Math.max(stats.railMaxOverlap, over)
    assert.equal(over, 0, `${where}: card covers a rail lamp button by ${over}px2, card ${JSON.stringify(card)} button ${JSON.stringify(button)}`)
  }
  if (frame.clearButtons.length > 0) stats.clearFrames += 1
  for (const button of frame.clearButtons) {
    const over = glyphArea(card, button)
    stats.clearMaxOverlap = Math.max(stats.clearMaxOverlap, over)
    assert.equal(over, 0, `${where}: card covers a clear-row button by ${over}px2, card ${JSON.stringify(card)} button ${JSON.stringify(button)}`)
  }
  // 1.4.571: New lamp and skill kit buttons are tap targets, the open lamp's own name is never covered, and the card
  // never paints an empty body.
  if (frame.newLamp.length > 0) stats.newLampFrames += 1
  for (const button of frame.newLamp) {
    const over = glyphArea(card, button)
    stats.newLampMaxOverlap = Math.max(stats.newLampMaxOverlap, over)
    glyphRule('card over a New lamp button', over === 0, `${where}: card covers a New lamp button by ${over}px2, card ${JSON.stringify(card)} button ${JSON.stringify(button)}`)
  }
  if (frame.kit.length > 0) stats.kitFrames += 1
  for (const button of frame.kit) {
    const over = glyphArea(card, button)
    stats.kitMaxOverlap = Math.max(stats.kitMaxOverlap, over)
    glyphRule('card over a skill kit button', over === 0, `${where}: card covers a skill kit button by ${over}px2, card ${JSON.stringify(card)} button ${JSON.stringify(button)}`)
  }
  // The open lamp's own name is never covered, unless the frame has no spot that clears it and every tap target:
  // then the card says so with the header copy (the solver counts the name as an obstacle).
  for (const label of frame.own) {
    const over = glyphArea(card, label)
    if (frame.header) {
      stats.ownHeaderOverlap = Math.max(stats.ownHeaderOverlap, over)
      continue
    }
    stats.ownMaxOverlap = Math.max(stats.ownMaxOverlap, over)
    glyphRule('card over the open lamp own name', over === 0, `${where}: card covers the open lamp's own name by ${over}px2 and shows no header copy, card ${JSON.stringify(card)} name ${JSON.stringify(label)}`)
  }
  if (frame.nbBodies.length + frame.nbLabels.length > 0) stats.nbFrames += 1
  for (const [name, list] of [['lamp', frame.nbBodies], ['name', frame.nbLabels]]) {
    for (const box of list) {
      const over = glyphArea(card, box)
      if (frame.header) {
        stats.nbHeaderOverlap = Math.max(stats.nbHeaderOverlap, over)
        continue
      }
      stats.nbMaxOverlap = Math.max(stats.nbMaxOverlap, over)
      glyphRule(`card over a neighbour ${name}`, over === 0, `${where}: card covers a neighbour ${name} by ${over}px2 and shows no header copy, card ${JSON.stringify(card)} ${name} ${JSON.stringify(box)}`)
    }
  }
  if (frame.rowTop != null) {
    const slack = frame.rowTop - card.bottom
    stats.rowFrames += 1
    stats.rowMinSlack = Math.min(stats.rowMinSlack, slack)
    glyphRule('card bottom above the bottom row', slack >= SOLVER_BEGIN_GAP - 0.01, `${where}: card bottom ${card.bottom.toFixed(1)} is ${slack.toFixed(2)}px above the bottom row (${frame.rowTop.toFixed(1)}: Begin, skill kit or Continue), needs ${SOLVER_BEGIN_GAP}`)
  }
  if (frame.strip) {
    stats.stripFrames += 1
    stats.stripMinSlack = Math.min(stats.stripMinSlack, frame.rowTop == null ? -Infinity : frame.rowTop - card.bottom)
    assert.ok(frame.rowTop != null, `${where}: the mid-wave strip has a bottom row to sit above`)
    assert.equal(frame.header, null, `${where}: the mid-wave strip shows a header copy`)
  }
  stats.bodyFrames += 1
  stats.bodyMinH = Math.min(stats.bodyMinH, frame.body?.h ?? 0)
  glyphRule('empty card body', Boolean(frame.body && frame.body.count > 0 && frame.body.h > 0), `${where}: the card paints an empty body (content ${JSON.stringify(frame.body)}, card ${JSON.stringify(card)})`)
}

/**
 * Plants and upgrades through real taps and keeps score. One driver per page so the same
 * per-frame rules run on the shared night and on every single seat.
 */
function glyphDriver(page, label, errors) {
  const stats = newGlyphStats()

  const selected = () =>
    page.evaluate(() => [...document.querySelectorAll('.nw-rail .defend-ability.is-on')].map((node) => (node.textContent || '').trim()))
  const closeCard = async () => {
    if (await page.locator('.defend-tower-card').count()) {
      await page.keyboard.press('Escape')
      await page.locator('.defend-tower-card').waitFor({ state: 'detached' })
    }
  }
  const openCard = async (tool) => {
    await closeCard()
    await glyphPanToPad(page, tool)
    await page.locator(`.defend-pad[data-tower-type="${tool}"]`).click({ force: true })
    await page.locator('.defend-tower-card').waitFor()
    await page.waitForTimeout(450)
  }

  /**
   * The card may sit on the map mark only when it shows its own copy of the mark in the header:
   * same stage, same pieces, a full 28px, inside the card, no gold. Otherwise the card keeps 4px clear.
   */
  const assertHeaderCopy = (view, tool, stage, what) => {
    const header = view.header
    const where = `${label} ${tool} stage ${stage} ${what}`
    assert.ok(header, `${where}: no card slot clears the glyph and no header copy is shown`)
    assert.equal(header.stage, String(stage), `${where}: header copy shows stage ${header.stage}`)
    assert.equal(header.pieces, view.pieces, `${where}: header copy has ${header.pieces} pieces, the map mark has ${view.pieces}`)
    assert.ok(header.box && Math.abs(header.box.w - 28) <= 1 && Math.abs(header.box.h - 28) <= 1, `${where}: header copy is ${JSON.stringify(header.box)}`)
    assert.ok(glyphInside(header.box, view.card), `${where}: header copy ${JSON.stringify(header.box)} is outside the card ${JSON.stringify(view.card)}`)
  }

  /** Mark and card are both on screen, the mark is on the board, and nothing sits on it. */
  const assertSettled = async (tool, stage, what) => {
    const view = await readGlyphStage(page, tool)
    const where = `${label} ${tool} stage ${stage} ${what}`
    assert.ok(view.glyph, `${where}: map glyph is present`)
    assert.ok(view.card, `${where}: upgrade card is present`)
    assert.ok(view.glyph.w >= 18 && view.glyph.h >= 18, `${where}: map glyph is ${view.glyph.w}x${view.glyph.h}`)
    if (view.header) assertHeaderCopy(view, tool, stage, what)
    glyphCardRules(view, where, stats, `${tool}@${stage}`, { settled: true })
    assert.ok(glyphInside(view.glyph, view.board), `${where}: glyph ${JSON.stringify(view.glyph)} is outside the board ${JSON.stringify(view.board)}`)
    assert.ok(glyphInside(view.glyph, view.frame), `${where}: glyph is outside the frame`)
    for (const hearts of view.hearts) {
      assert.equal(glyphArea(view.glyph, hearts), 0, `${where}: glyph overlaps hearts`)
    }
    stats.bothSeen += 1
    return view
  }

  const ladder = async (tool, steps) => {
    let rail = 0
    for (let at = 0; at < steps.length; at += 1) {
      const stage = at + 1
      const step = steps[at]
      await openCard(tool)
      const before = await assertSettled(tool, stage - 1, 'card open before the buy')
      assert.equal(before.stage, String(stage - 1), `${label} ${tool} stage before buy ${stage}`)
      const openPaint = await readGold(page)
      assert.deepEqual(openPaint.pieceGold, [], `${label} ${tool} stage ${stage} card open: glyph paint is gold`)
      const brightGold = openPaint.gold.filter((entry) => entry.includes('defend-bright-buy'))
      stats.brightGold += brightGold.length
      assert.deepEqual(brightGold, [], `${label} ${tool} stage ${stage} card open: the Bright buy is gold`)
      await page.evaluate((id) => window.__glyphStart(id), tool)
      const buy = step.bright
        ? page.locator('.defend-tower-card .defend-bright-buy')
        : page.locator(`.defend-tower-card button.defend-path-buy[data-path-buy="${step.path}"]`)
      assert.equal(await buy.count(), 1, `${label} ${tool} stage ${stage} the card offers the real buy ${JSON.stringify(step)}`)
      if (step.bright) stats.brightBuys += 1
      await buy.click()
      await page.waitForTimeout(520)
      const frames = await page.evaluate(() => window.__glyphEnd())
      stats.buys += 1
      stats.frames += frames.length
      assert.ok(frames.length >= 10, `${label} ${tool} stage ${stage} sampled ${frames.length} frames`)

      let cardFrames = 0
      for (const [index, frame] of frames.entries()) {
        const where = `${label} ${tool} stage ${stage} frame ${index}`
        assert.ok(frame.glyph, `${where}: glyph missing`)
        assert.ok(frame.board, `${where}: board missing`)
        assert.ok(glyphInside(frame.glyph, frame.board), `${where}: glyph ${JSON.stringify(frame.glyph)} left the board ${JSON.stringify(frame.board)}`)
        stats.maxEdge = Math.max(stats.maxEdge, Math.max(frame.board.left - frame.glyph.left, frame.board.top - frame.glyph.top, frame.glyph.right - frame.board.right, frame.glyph.bottom - frame.board.bottom, 0))
        if (frame.card) {
          cardFrames += 1
          if (frame.header) {
            const shown = Number(frame.header.stage)
            assert.ok(shown === stage || shown === stage - 1, `${where}: header copy shows stage ${frame.header.stage}`)
          }
          glyphCardRules(frame, where, stats, `${tool}@${stage}`)
        }
        for (const hearts of frame.hearts) {
          const area = glyphArea(frame.glyph, hearts)
          stats.maxHearts = Math.max(stats.maxHearts, area)
          assert.equal(area, 0, `${where}: glyph overlaps hearts by ${area}px2`)
        }
        const neighbors = [
          ...frame.lamp.map((rect) => ['lamp', rect]),
          ...frame.buttons.map((rect) => ['ability', rect]),
          ...frame.notes.map((rect) => ['note', rect]),
          ...frame.banners.map((rect) => ['banner', rect]),
          ...frame.pace.map((rect) => ['chip', rect]),
          ...frame.begin.map((rect) => ['begin', rect]),
          ...frame.cont.map((rect) => ['continue', rect]),
          ...frame.others.map((rect) => ['glyph', rect]),
        ]
        for (const [name, rect] of neighbors) {
          assert.equal(glyphArea(frame.glyph, rect), 0, `${where}: glyph overlaps ${name} ${JSON.stringify(frame.glyph)} vs ${JSON.stringify(rect)}`)
        }
      }
      assert.ok(cardFrames > 0, `${label} ${tool} stage ${stage} the card was on screen during the buy`)
      const drew = assertDrawOn(frames, stage, `${label} ${tool} stage ${stage}`)
      stats.minSpan = Math.min(stats.minSpan, drew.span)
      stats.maxSpan = Math.max(stats.maxSpan, drew.span)
      stats.maxFirst = Math.max(stats.maxFirst, drew.first)

      await page.waitForFunction(
        ([id, want]) => document.querySelector(`.defend-pad[data-tower-type="${id}"] .lamp-upgrade-glyph[data-glyph-variant="map"]`)?.getAttribute('data-glyph-stage') === want,
        [tool, String(stage)],
      )
      // The card may stay open or close after a buy. Either way, open it and check both again.
      await page.waitForTimeout(300)
      await openCard(tool)
      const after = await assertSettled(tool, stage, 'card open after the real buy')
      assert.equal(after.stage, String(stage), `${label} ${tool} stage attr after buy ${stage}`)
      assert.equal(after.pieces, stage, `${label} ${tool} stage ${stage} drawn pieces`)
      assert.ok(after.rails.some((row) => row.stage === String(stage) && Math.abs(row.w - 28) <= 1 && Math.abs(row.h - 28) <= 1), `${label} ${tool} stage ${stage} rail glyph ${JSON.stringify(after.rails)}`)
      const paint = await readGold(page)
      assert.deepEqual(paint.pieceGold, [], `${label} ${tool} stage ${stage} glyph paint is gold ${paint.pieceGold}`)
      assert.deepEqual(paint.gold.filter((entry) => entry.includes('defend-bright-buy')), [], `${label} ${tool} stage ${stage} the Bright buy is gold`)
      if (after.tone === 'strong') {
        assert.deepEqual(after.colors, [hexToRgb(LAMP_GLYPH_COLOR.strong)], `${label} ${tool} stage ${stage} strong arms paint ${after.colors}`)
      }
      rail = stage
    }
    await closeCard()
    return rail
  }

  return { stats, selected, closeCard, openCard, ladder }
}

function glyphStatsLine(label, what, stats, gold) {
  const spots = stats.spotsMin === Infinity ? 'n/a' : stats.spotsMin
  const noSpot = [...stats.noSpot]
  return (
    `checkLampGlyph ok ${label} ${what} real buys ${stats.buys} frames ${stats.frames} ` +
    `draw-span ${Math.round(stats.minSpan)}-${Math.round(stats.maxSpan)}ms max first-2-frames share ${stats.maxFirst.toFixed(2)} ` +
    `card/glyph overlap max ${stats.maxCard}px2 min gap ${stats.minGap === Infinity ? 'n/a' : `${stats.minGap.toFixed(2)}px`} pointer tip min gap ${stats.minTip === Infinity ? 'n/a' : `${stats.minTip.toFixed(2)}px`} ` +
    `(card+glyph both present ${stats.bothSeen}x) header copy ${stats.headerFrames} frames ${stats.headerSettled} settled, solver spots on header frames max ${stats.headerSpotsMax} (must be 0), by seat/stage [${[...stats.headerBy].map(([key, count]) => `${key}x${count}`).join(' ') || 'none'}] ` +
    `solver ${stats.solved} card frames, clear spots min ${spots}, ${noSpot.length} stages with no clear spot${noSpot.length ? ` [${noSpot.join(' ')}]` : ''} ` +
    `reserve ${stats.reserveFrames} frames min card-bottom-to-reserve ${stats.reserveMinSlack === Infinity ? 'n/a' : `${stats.reserveMinSlack.toFixed(2)}px`} (>=0) ` +
    `Begin ${stats.beginFrames} frames overlap max ${stats.beginMaxOverlap}px2 min card-bottom-to-Begin ${stats.beginMinSlack === Infinity ? 'n/a' : `${stats.beginMinSlack.toFixed(2)}px`} (>=8) centre tap miss ${stats.beginHitBad} ` +
    `rail buttons ${stats.railFrames} frames overlap max ${stats.railMaxOverlap}px2 clear-row buttons ${stats.clearFrames} frames overlap max ${stats.clearMaxOverlap}px2 ` +
    `neighbours ${stats.nbFrames} frames card overlap max ${stats.nbMaxOverlap}px2 (header-copy frames max ${stats.nbHeaderOverlap}px2) ` +
    `mark under a name ${stats.underFrames} frames, painted above the names on ${stats.aboveFrames} of ${stats.nbOverFrames} frames where a name sits on it ` +
    `New lamp buttons ${stats.newLampFrames} frames overlap max ${stats.newLampMaxOverlap}px2 skill kit ${stats.kitFrames} frames overlap max ${stats.kitMaxOverlap}px2 own name overlap max ${stats.ownMaxOverlap}px2 (header-copy frames max ${stats.ownHeaderOverlap}px2) ` +
    `bottom row ${stats.rowFrames} frames min card-bottom-to-row ${stats.rowMinSlack === Infinity ? 'n/a' : `${stats.rowMinSlack.toFixed(2)}px`} (>=8) empty-body frames 0 of ${stats.bodyFrames} min content ${stats.bodyMinH === Infinity ? 'n/a' : `${stats.bodyMinH.toFixed(0)}px`} ` +
    `glyph outside board max ${stats.maxEdge.toFixed(1)}px hearts overlap max ${stats.maxHearts}px2 ` +
    `bright buys ${stats.brightBuys} bright gold===${stats.brightGold}` +
    (gold ? ` selected-lamp gold===${gold.selected} planted gold===${gold.planted} open-card gold===${gold.open}` : '')
  )
}

/** Every glyph and card session runs with the camera on, as it is for a player. A camera-off pass proves nothing here. */
async function assertGlyphCamera(page, where) {
  const camera = await page.evaluate(() => /[?&]nwCam=1\b/.test(location.search) && (Boolean(document.querySelector('.nw-zoom')) || document.querySelector('.defend-board')?.getBoundingClientRect().left < 0))
  assert.ok(camera, `${where} the camera is on (nwCam=1), as it is for a player`)
}

const SEAT_SWEEP_SIZES = ['375x667', '390x844', '412x915', '320x568', '300x540']
/** The live state: camera on (the default on a phone), banked sparks from the jump, lamps already planted around the seat. */
const GLYPH_LIVE_SEARCH = `${GLYPH_SEARCH}&nwCam=1`
const GLYPH_NEIGHBOR_TYPES = ['logic', 'reason', 'science', 'candle']
/** The seat the 1.4.569 live prove caught: 375x667, board units. Its tall stages have no spot clear of the glyph, Begin and the rail. */
const FAILING_SEAT = { size: '375x667', cx: 464, cy: 768 }

function glyphSeatPoint(page, ring) {
  return page.evaluate((seat) => {
    const svg = document.querySelector('.defend-board')
    const ctm = svg?.getScreenCTM()
    if (!svg || !ctm) return null
    const p = svg.createSVGPoint()
    p.x = seat.cx
    p.y = seat.cy - 26
    const q = p.matrixTransform(ctm)
    const hit = document.elementFromPoint(q.x, q.y)
    if (!hit || !hit.closest('.defend-board') || hit.closest('button, .nw-rail, .nw-docks')) return null
    return { x: q.x, y: q.y }
  }, ring)
}

/** Drag the map, as a player does, until the seat takes a tap. */
async function glyphReachSeat(page, ring, label) {
  let point = await glyphSeatPoint(page, ring)
  for (let attempt = 0; attempt < 8 && !point; attempt += 1) {
    const at = await page.evaluate((seat) => {
      const svg = document.querySelector('.defend-board')
      const p = svg.createSVGPoint()
      p.x = seat.cx
      p.y = seat.cy - 26
      const q = p.matrixTransform(svg.getScreenCTM())
      return { x: q.x, y: q.y, w: innerWidth, h: innerHeight }
    }, ring)
    const cx = at.w / 2
    const cy = at.h / 2
    const dx = Math.max(-150, Math.min(150, cx - at.x))
    const dy = Math.max(-250, Math.min(250, cy - at.y))
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 5 })
    await page.mouse.move(cx + dx, cy + dy, { steps: 5 })
    await page.mouse.up()
    await page.waitForTimeout(1300)
    point = await glyphSeatPoint(page, ring)
  }
  assert.ok(point, `${label} seat ${ring.cx},${ring.cy} takes a real tap after dragging the map`)
  return point
}

/** The next free seat, panned into reach with real drags. Camera on, so a seat may start off screen. */
async function glyphNextSeat(page, label) {
  const ring = await page.evaluate(() => {
    const node = document.querySelector('.defend-plant-ground circle.is-live')
    return node ? { cx: Number(node.getAttribute('cx')), cy: Number(node.getAttribute('cy')) } : null
  })
  assert.ok(ring, `${label} a live seat is left to plant`)
  return glyphReachSeat(page, ring, label)
}

/** Drag the map until a planted lamp sits well inside the frame, so a real tap on it lands. */
async function glyphPanToPad(page, tool) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const at = await page.evaluate((id) => {
      const pad = document.querySelector(`.defend-pad[data-tower-type="${id}"]`)
      const frame = document.querySelector('.defend-frame')?.getBoundingClientRect()
      if (!pad || !frame) return null
      const box = pad.getBoundingClientRect()
      const x = box.left + box.width / 2
      const y = box.top + box.height / 2
      const inside = x > frame.left + 50 && x < frame.right - 90 && y > frame.top + 60 && y < frame.bottom - 120
      return { x, y, inside, w: innerWidth, h: innerHeight }
    }, tool)
    if (!at || at.inside) return
    const cx = at.w / 2
    const cy = at.h / 2
    const dx = Math.max(-150, Math.min(150, cx - at.x))
    const dy = Math.max(-250, Math.min(250, cy - at.y))
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 5 })
    await page.mouse.move(cx + dx, cy + dy, { steps: 5 })
    await page.mouse.up()
    await page.waitForTimeout(1300)
  }
}

async function glyphPlantAt(page, tool, ring, label) {
  if (await page.locator('.defend-tower-card').count()) {
    await page.keyboard.press('Escape')
    await page.locator('.defend-tower-card').waitFor({ state: 'detached' })
  }
  if (tool === 'candle') {
    await page.locator('[data-candle-lamp="yes"]').click()
  } else {
    const index = GLYPH_TOOLS.indexOf(tool)
    const on = await page.evaluate(() => [...document.querySelectorAll('.nw-rail .defend-ability.is-on')].map((node) => (node.textContent || '').trim()))
    if (!(on.length === 1 && on[0].startsWith(GLYPH_NAME[tool]))) await page.locator('.nw-rail .defend-ability').nth(index).click()
  }
  const point = await glyphReachSeat(page, ring, label)
  await page.mouse.click(point.x, point.y)
  await page.waitForFunction(
    (seat) => ![...document.querySelectorAll('.defend-plant-ground circle.is-live')].some((node) => Number(node.getAttribute('cx')) === seat.cx && Number(node.getAttribute('cy')) === seat.cy),
    ring,
  )
  await page.waitForTimeout(250)
  if (await page.locator('.defend-tower-card').count()) {
    await page.keyboard.press('Escape')
    await page.locator('.defend-tower-card').waitFor({ state: 'detached' })
  }
}

/**
 * The live state, once per seat: camera on, banked sparks, a lamp planted on every other seat, then the tested
 * lamp on this seat and the full eight real buys. The card never covers the map mark (body or pointer) at
 * 375, 390 and 412. Only the narrowest phone may fall back to the header copy.
 */
async function checkGlyphSeatSweep(browser, port, errors, width, height) {
  const label = `${width}x${height}`
  const probe = await openMap(browser, port, width, height, 'a2', { motion: true, search: GLYPH_LIVE_SEARCH })
  const rings = await probe.page.evaluate(() =>
    [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((ring) => ({ cx: Number(ring.getAttribute('cx')), cy: Number(ring.getAttribute('cy')) })),
  )
  await probe.context.close()
  assert.ok(rings.length >= 3, `${label} seat sweep finds ${rings.length} live seats`)
  if (label === FAILING_SEAT.size) {
    assert.ok(rings.some((ring) => ring.cx === FAILING_SEAT.cx && ring.cy === FAILING_SEAT.cy), `${label} the 1.4.569 failing seat ${FAILING_SEAT.cx},${FAILING_SEAT.cy} is a live seat ${JSON.stringify(rings)}`)
  }
  const total = newGlyphStats()
  const seen = []
  let neighbors = 0
  for (const ring of rings) {
    if (process.env.NW_GLYPH_SEAT && process.env.NW_GLYPH_SEAT !== `${ring.cx},${ring.cy}`) continue
    const where = `${label} seat ${ring.cx},${ring.cy}`
    const { context, page } = await openMap(browser, port, width, height, 'a2', { motion: true, search: GLYPH_LIVE_SEARCH })
    page.on('pageerror', (error) => errors.push(`glyph seat ${where} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`glyph seat ${where} ${msg.text()}`)
    })
    await glyphSetup(page)
    await assertGlyphCamera(page, where)
    const sparks = await page.evaluate(() => Number((document.body.innerText.match(/(\d+)\s*\n?\s*Sparks/) || [])[1] || 0))
    assert.ok(sparks >= 95, `${where} starts with banked sparks (${sparks})`)
    const others = rings.filter((other) => other !== ring)
    for (const [index, other] of others.entries()) {
      await glyphPlantAt(page, GLYPH_NEIGHBOR_TYPES[index % GLYPH_NEIGHBOR_TYPES.length], other, where)
      neighbors += 1
    }
    const planted = await page.locator('.defend-pad').count()
    assert.equal(planted, others.length, `${where} ${others.length} other lamps are planted around the seat (${planted})`)
    await glyphPlantAt(page, 'love', ring, where)
    const driver = glyphDriver(page, where, errors)
    assert.equal(await page.locator('.defend-pad[data-tower-type="love"]').count(), 1, `${where} one tested lamp`)
    assert.equal(await page.locator('.defend-new-lamp').count() > 0, true, `${where} the New lamp buttons show with banked sparks`)
    assert.equal(await driver.ladder('love', GLYPH_LADDER), 8, `${where} reached stage 8 by real buys`)
    driver.stats.noSpot = new Set([...driver.stats.noSpot].map((entry) => `${ring.cx},${ring.cy}:${entry}`))
    mergeGlyphStats(total, driver.stats)
    const headerHere = driver.stats.headerFrames + driver.stats.headerSettled
    seen.push(`${ring.cx},${ring.cy}${headerHere > 0 ? ' header' : ''}`)
    // 1.4.571: with four neighbour lamps around the seat (they are soft obstacles) a plate may have no spot that clears
    // the mark, the taps and every neighbour. Then the header copy is allowed, and only then: glyphCardRules makes the
    // solver find 0 spots on every header frame. The counts are reported per size, not capped.
    if (label === FAILING_SEAT.size && ring.cx === FAILING_SEAT.cx && ring.cy === FAILING_SEAT.cy) {
      assert.equal(headerHere, 0, `${where} the compact card keeps a clear spot, so the header copy stays off (${headerHere} header frames, ${driver.stats.noSpot.size} stages with no spot)`)
      assert.equal(driver.stats.noSpot.size, 0, `${where} every stage has a clear spot`)
    }
    await context.close()
  }
  assert.ok(total.solved > 0, `${label} seat sweep ran the clear-spot solver`)
  assert.ok(total.beginFrames > 0 && total.railFrames > 0, `${label} seat sweep saw Begin on ${total.beginFrames} frames and the rail on ${total.railFrames}`)
  assert.ok(Number.isFinite(total.minGap) || total.headerSettled > 0, `${label} seat sweep measured a card gap`)
  if (Number.isFinite(total.minGap)) assert.ok(total.minGap >= GLYPH_MIN_GAP, `${label} seat sweep min gap ${total.minGap.toFixed(2)}px`)
  if (Number.isFinite(total.minTip)) assert.ok(total.minTip >= GLYPH_MIN_GAP, `${label} seat sweep pointer tip gap ${total.minTip.toFixed(2)}px`)
  console.log(glyphStatsLine(label, `live state seat sweep camera on, banked sparks, ${rings.length} seats with ${neighbors / rings.length} neighbour lamps each [${seen.join(' | ')}]`, total))
}

/**
 * The wave and its clear row. A lamp planted on the hardest seat, Begin pressed, the card open mid-wave, then the
 * wave cleared by real taps on the walkers and the card open over the clear row (Continue, New lamp).
 * Every frame passes the same card rules: glyph clear or header copy with no spot, never over a tap target.
 */
async function checkGlyphClearRow(browser, port, errors, width, height) {
  const label = `${width}x${height}`
  const { context, page } = await openMap(browser, port, width, height, 'a2', { motion: true, search: '?playtest=1&nwSeed=2&nwRound=2&nwLamps=0&nwCam=1' })
  const where = `${label} clear row`
  page.on('pageerror', (error) => errors.push(`glyph ${where} ${error}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`glyph ${where} ${msg.text()}`)
  })
  await glyphSetup(page)
  await assertGlyphCamera(page, where)
  const rings = await page.evaluate(() =>
    [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((ring) => ({ cx: Number(ring.getAttribute('cx')), cy: Number(ring.getAttribute('cy')) })),
  )
  assert.ok(rings.length >= 3, `${where} finds ${rings.length} live seats`)
  const ring = rings.find((entry) => entry.cx === FAILING_SEAT.cx && entry.cy === FAILING_SEAT.cy) ?? rings[rings.length - 1]
  await glyphPlantAt(page, 'love', ring, where)
  const stats = newGlyphStats()
  const sample = async (stageKey, wait) => {
    for (let attempt = 0; attempt < 6 && (await page.locator('.defend-tower-card').count()) < 1; attempt += 1) {
      await page.locator('.defend-pad[data-tower-type="love"]').click({ force: true })
      await page.waitForTimeout(350)
    }
    await page.locator('.defend-tower-card').waitFor({ timeout: 5000 })
    await page.waitForTimeout(400)
    await page.evaluate(() => window.__glyphStart('love'))
    await page.waitForTimeout(wait)
    const frames = await page.evaluate(() => window.__glyphEnd())
    assert.ok(frames.length >= 10, `${where} ${stageKey} sampled ${frames.length} frames`)
    let n = 0
    for (const [index, frame] of frames.entries()) {
      if (!frame.card) continue
      n += 1
      glyphCardRules(frame, `${where} ${stageKey} frame ${index}`, stats, `${stageKey}`)
    }
    assert.ok(n > 0, `${where} ${stageKey} the card was open (${frames.length} frames, card ${frames.filter((f) => f.card).length}, glyph ${frames.filter((f) => f.glyph).length}, place ${frames.filter((f) => f.place).length})`)
    await page.keyboard.press('Escape')
    await page.locator('.defend-tower-card').waitFor({ state: 'detached' })
    return n
  }
  await page.locator('.defend-go').click()
  await page.waitForSelector('.easy-walker, [data-walker-id]', { state: 'attached', timeout: 20_000 })
  const wave = await sample('mid-wave', 700)
  glyphRule('mid-wave buy strip placed above the bottom row', stats.stripFrames > 0, `${where} mid-wave the card is the placed buy strip (${stats.stripFrames} strip frames)`)
  const strip = { frames: stats.stripFrames, slack: stats.stripMinSlack }
  const railDuringWave = stats.railFrames
  assert.ok(railDuringWave > 0 && stats.clearFrames === 0, `${where} mid-wave the rail shows and the clear row does not (${railDuringWave} rail frames, ${stats.clearFrames} clear-row frames)`)
  const started = Date.now()
  while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
    const cue = await page.evaluate(() => {
      const face = document.querySelector('.defend-raider.is-easy-cue')
      if (!face) return null
      const id = face.getAttribute('data-walker-id')
      const tap = document.querySelector(`[data-walker-tap="${id}"]`)
      if (!tap) return null
      const box = tap.getBoundingClientRect()
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      const node = document.elementFromPoint(x, y)
      if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
      return { x, y }
    })
    if (cue) await page.mouse.click(cue.x, cue.y)
    await page.waitForTimeout(80)
  }
  await page.locator('.defend-page.is-boost').waitFor()
  await page.locator('.defend-continue').waitFor()
  await page.waitForTimeout(600)
  const clear = await sample('clear-row', 900)
  assert.ok(stats.clearFrames > 0, `${where} the clear row buttons were on screen with the card open`)
  assert.equal(stats.beginHitBad, 0, `${where} Begin centre tap`)
  console.log(
    `checkLampGlyph ok ${label} clear-row session seat ${ring.cx},${ring.cy} mid-wave card frames ${wave} clear-row card frames ${clear} ` +
      `nwCam=1 reserve ${stats.reserveFrames} frames min card-bottom-to-reserve ${stats.reserveMinSlack === Infinity ? 'n/a' : `${stats.reserveMinSlack.toFixed(2)}px`} (>=0) ` +
      `rail buttons ${stats.railFrames} frames overlap max ${stats.railMaxOverlap}px2 clear-row buttons ${stats.clearFrames} frames overlap max ${stats.clearMaxOverlap}px2 ` +
      `mid-wave strip ${strip.frames} frames min card-bottom-to-row ${strip.slack.toFixed(2)}px (>=8) New lamp ${stats.newLampFrames} frames overlap max ${stats.newLampMaxOverlap}px2 ` +
      `neighbours ${stats.nbFrames} frames overlap max ${stats.nbMaxOverlap}px2 bottom row ${stats.rowFrames} frames min slack ${stats.rowMinSlack.toFixed(2)}px empty-body frames 0 of ${stats.bodyFrames} min content ${stats.bodyMinH.toFixed(0)}px ` +
      `Begin frames ${stats.beginFrames} overlap max ${stats.beginMaxOverlap}px2 header copy ${stats.headerFrames} frames solver spots on header frames max ${stats.headerSpotsMax} (must be 0) by stage [${[...stats.headerBy].map(([key, count]) => `${key}x${count}`).join(' ') || 'none'}] ` +
      `clear spots min ${stats.spotsMin === Infinity ? 'n/a' : stats.spotsMin} stages with no clear spot ${stats.noSpot.size} ` +
      `card/glyph overlap max ${stats.maxCard}px2 min gap ${stats.minGap === Infinity ? 'n/a' : `${stats.minGap.toFixed(2)}px`}`,
  )
  await context.close()
}

/**
 * A lamp bought to its last step, then a wave with its card tapped open. Nothing is left to buy, so no card
 * frame is painted: every frame either has no card or a card with content. Never an empty purple box.
 */
const MAXWAVE_TOOL = process.env.NW_MAXWAVE_TOOL || 'science'

async function checkGlyphMaxWave(browser, port, errors, width, height) {
  const label = `${width}x${height}`
  const where = `${label} max lamp wave`
  const { context, page } = await openMap(browser, port, width, height, 'a2', { motion: true, search: GLYPH_LIVE_SEARCH })
  page.on('pageerror', (error) => errors.push(`glyph ${where} ${error}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`glyph ${where} ${msg.text()}`)
  })
  await glyphSetup(page)
  await assertGlyphCamera(page, where)
  const rings = await page.evaluate(() =>
    [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((ring) => ({ cx: Number(ring.getAttribute('cx')), cy: Number(ring.getAttribute('cy')) })),
  )
  assert.ok(rings.length >= 3, `${where} finds ${rings.length} live seats`)
  const ring = rings.find((entry) => entry.cx === FAILING_SEAT.cx && entry.cy === FAILING_SEAT.cy) ?? rings[rings.length - 1]
  await glyphPlantAt(page, MAXWAVE_TOOL, ring, where)
  const driver = glyphDriver(page, where, errors)
  assert.equal(await driver.ladder(MAXWAVE_TOOL, GLYPH_LADDER), 8, `${where} reached stage 8 by real buys`)
  await driver.closeCard()
  await page.locator('.defend-go').click()
  await page.waitForSelector('.easy-walker, [data-walker-id]', { state: 'attached', timeout: 20_000 })
  const stats = newGlyphStats()
  let openFrames = 0
  let noCard = 0
  let cardFrames = 0
  for (let attempt = 0; attempt < 4 && openFrames < 5; attempt += 1) {
    await page.locator('.defend-clear-lamp').first().click({ force: true })
    await page.waitForTimeout(350)
    await page.evaluate((id) => window.__glyphStart(id), MAXWAVE_TOOL)
    await page.waitForTimeout(900)
    const frames = await page.evaluate(() => window.__glyphEnd())
    if (process.env.NW_DEBUG_CARD) console.log('CARD', await page.evaluate(() => document.querySelector('.defend-tower-card')?.outerHTML.slice(0, 3000)))
    assert.ok(frames.length >= 10, `${where} sampled ${frames.length} frames`)
    for (const [index, frame] of frames.entries()) {
      if (!frame.wave || !frame.open) continue
      openFrames += 1
      if (!frame.card) {
        noCard += 1
        continue
      }
      cardFrames += 1
      glyphCardRules(frame, `${where} frame ${index}`, stats, 'max-wave')
    }
  }
  assert.ok(openFrames >= 5, `${where} the lamp was open for ${openFrames} wave frames`)
  stats.suppressed = noCard
  console.log(
    `checkLampGlyph ok ${label} max-lamp wave seat ${ring.cx},${ring.cy} nwCam=1 lamp open ${openFrames} wave frames, card painted on ${cardFrames}, card not shown on ${noCard} (nothing left to buy) ` +
      `empty-body frames 0 of ${stats.bodyFrames} min content ${stats.bodyMinH === Infinity ? 'n/a' : `${stats.bodyMinH.toFixed(0)}px`} ` +
      `bottom row ${stats.rowFrames} frames min card-bottom-to-row ${stats.rowMinSlack === Infinity ? 'n/a' : `${stats.rowMinSlack.toFixed(2)}px`} (>=8) reserve ${stats.reserveFrames} frames`,
  )
  await context.close()
}

/** Love at 464,360 with Reason on the seat above. The 1.4.571 live fail: Reason's name sits on the Love mark. */
const LABEL_OVER_SEATS = { love: { cx: 464, cy: 360 }, reason: { cx: 464, cy: 224 } }
const LABEL_OVER_SEARCH = '?playtest=1&nwSeed=2&nwMap=a2&nwRound=18&nwLamps=0&nwCam=1'
const LABEL_OVER_SIZES = (process.env.NW_LABEL_SIZE || '375x667,390x844,412x915').split(',').map((size) => size.split('x').map(Number))

async function checkLabelOverGlyph(browser, port, errors) {
  for (const [width, height] of LABEL_OVER_SIZES) {
    const label = `${width}x${height}`
    const where = `${label} label over glyph`
    const { context, page } = await openMap(browser, port, width, height, 'a2', { motion: true, search: LABEL_OVER_SEARCH })
    page.on('pageerror', (error) => errors.push(`label over glyph ${where} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`label over glyph ${where} ${msg.text()}`)
    })
    await glyphSetup(page)
    await assertGlyphCamera(page, where)
    const rings = await page.evaluate(() =>
      [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((ring) => ({ cx: Number(ring.getAttribute('cx')), cy: Number(ring.getAttribute('cy')) })),
    )
    for (const seat of [LABEL_OVER_SEATS.reason, LABEL_OVER_SEATS.love]) {
      assert.ok(rings.some((ring) => ring.cx === seat.cx && ring.cy === seat.cy), `${where} seat ${seat.cx},${seat.cy} is live ${JSON.stringify(rings)}`)
    }
    await glyphPlantAt(page, 'reason', LABEL_OVER_SEATS.reason, where)
    await glyphPlantAt(page, 'love', LABEL_OVER_SEATS.love, where)
    assert.equal(await page.locator('.defend-pad[data-tower-type="reason"]').count(), 1, `${where} Reason is planted`)
    assert.equal(await page.locator('.defend-pad[data-tower-type="love"]').count(), 1, `${where} Love is planted`)
    const driver = glyphDriver(page, where, errors)
    assert.equal(await driver.ladder('love', GLYPH_LADDER), 8, `${where} reached stage 8 by real buys`)
    await driver.closeCard()
    await glyphPanToPad(page, 'love')
    // 923e framed Love's mark near x=140. Centered, the card has no clear spot, so the header hides the label overlap.
    for (let nudge = 0; nudge < 4; nudge += 1) {
      const at = await page.evaluate(() => {
        const box = document.querySelector('.defend-pad[data-tower-type="love"] .lamp-upgrade-glyph[data-glyph-variant="map"]')?.getBoundingClientRect()
        return box ? { left: box.left, w: innerWidth, h: innerHeight } : null
      })
      if (!at || Math.abs(at.left - 140) < 8) break
      const dx = Math.max(-140, Math.min(140, 140 - at.left))
      const cx = at.w / 2
      const cy = at.h / 2
      await page.mouse.move(cx, cy)
      await page.mouse.down()
      await page.mouse.move(cx + dx, cy, { steps: 6 })
      await page.mouse.up()
      await page.waitForTimeout(500)
    }
    await page.evaluate(() => window.__glyphStart('love'))
    await page.locator('.defend-pad[data-tower-type="love"]').click({ force: true })
    await page.locator('.defend-tower-card').waitFor()
    await page.waitForTimeout(520)
    const frames = await page.evaluate(() => window.__glyphEnd())
    const stats = newGlyphStats()
    let n = 0
    let maxOver = 0
    for (const [index, frame] of frames.entries()) {
      if (!frame.card || !frame.glyph) continue
      n += 1
      const over = (frame.typeLabels ?? []).reduce((max, box) => Math.max(max, glyphArea(frame.glyph, box)), 0)
      maxOver = Math.max(maxOver, over)
      assert.ok(
        over === 0 || frame.header,
        `${where} pop frame ${index}: a .defend-type-label overlaps the glyph by ${over}px2 and the card shows no header copy, glyph ${JSON.stringify(frame.glyph)} labels ${JSON.stringify(frame.typeLabels)} header ${JSON.stringify(frame.header)}`,
      )
      glyphCardRules(frame, `${where} pop frame ${index}`, stats, 'pop')
    }
    assert.ok(n >= 8, `${where} sampled ${n} card-open frames (need every pop-in frame, not one)`)
    assert.equal(stats.beginHitBad, 0, `${where} Begin centre tap`)
    assert.ok(stats.beginFrames > 0 && stats.railFrames > 0, `${where} saw Begin and the rail with the card open`)
    const shotDir = process.env.NW_LABEL_SHOT_DIR
    if (shotDir && width === 375) {
      mkdirSync(shotDir, { recursive: true })
      await page.screenshot({ path: join(shotDir, '375-card-open.png') })
      const clip = await page.evaluate(() => {
        const glyph = document.querySelector('.defend-pad[data-tower-type="love"] .lamp-upgrade-glyph[data-glyph-variant="map"]')?.getBoundingClientRect()
        const label = [...document.querySelectorAll('text.defend-type-label')].find((node) => (node.textContent || '').includes('Reason'))?.getBoundingClientRect()
        if (!glyph) return null
        const left = Math.max(0, Math.min(glyph.left, label?.left ?? glyph.left) - 40)
        const top = Math.max(0, Math.min(glyph.top, label?.top ?? glyph.top) - 40)
        const right = Math.min(innerWidth, Math.max(glyph.right, label?.right ?? glyph.right) + 40)
        const bottom = Math.min(innerHeight, Math.max(glyph.bottom, label?.bottom ?? glyph.bottom) + 56)
        return { x: left, y: top, width: Math.max(8, right - left), height: Math.max(8, bottom - top) }
      })
      if (clip) await page.screenshot({ path: join(shotDir, '375-glyph-crop.png'), clip })
    }
    console.log(`checkLabelOverGlyph ok ${label} frames=${n}`)
    if (maxOver > 0) console.log(`checkLabelOverGlyph ${label} header covered label overlap max ${maxOver.toFixed(2)}px2`)
    await context.close()
  }
}

const OFFTOP_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
]

/** Drag the camera. Content follows the finger: up (negative dy) sends lamps toward the top of the clip. */
async function offTopDrag(page, dy) {
  const box = await page.locator('.nw-cam').boundingBox()
  assert.ok(box, 'off-top pan needs the camera')
  const x0 = box.x + Math.min(box.width * 0.42, box.width - 90)
  const y0 = box.y + box.height * 0.5
  const y1 = Math.max(box.y + 24, Math.min(box.y + box.height - 24, y0 + dy))
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  await page.mouse.move(x0, y1, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(40)
}

/**
 * #932: a lamp whose art is fully above the clip paints no map mark, and two marks never overlap.
 * Pan one lamp off the top, then both, then bring one back. Sample every frame.
 */
async function checkOffTopGlyph(browser, port, errors) {
  for (const [width, height] of OFFTOP_SIZES) {
    const label = `${width}x${height}`
    const { context, page } = await openMap(browser, port, width, height, 'a2', {
      motion: true,
      search: '?playtest=1&nwSeed=2&nwRound=24&nwLamps=0&nwCam=1',
    })
    page.on('pageerror', (error) => errors.push(`off top ${label} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`off top ${label} ${msg.text()}`)
    })
    await assertGlyphCamera(page, `${label} off top`)
    const plan = await page.evaluate(() => {
      const cam = document.querySelector('.nw-cam')
      const zoom = document.querySelector('.nw-zoom')
      const seats = [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((node) => ({
        cx: Number(node.getAttribute('cx')),
        cy: Number(node.getAttribute('cy')),
      }))
      if (!cam || !zoom) return { seats, yMax: null }
      const camW = cam.clientWidth
      const camH = cam.clientHeight
      const s0 = Number.parseFloat(zoom.style.width) / 798
      const z = Number.parseFloat((String(zoom.style.transform).match(/scale\(([^)]+)\)/) || [])[1] || '1')
      const k = s0 * z
      const tyMin = camH - 1134 * k
      return { seats, yMax: k > 0 ? -tyMin / k : null, camW, camH, k }
    })
    assert.ok(plan.yMax != null, `${label} camera pan limit`)
    const able = plan.seats.filter((seat) => seat.cy <= plan.yMax - 4).sort((a, b) => a.cy - b.cy || a.cx - b.cx)
    const high = able[0]
    const low = able.find((seat) => high && seat.cy >= high.cy + 40)
    assert.ok(
      high && low,
      `${label} needs two live seats that can pan fully above the clip (yMax ${plan.yMax == null ? 'n/a' : plan.yMax.toFixed(1)}, seats ${JSON.stringify(plan.seats)})`,
    )
    await glyphPlantAt(page, 'love', high, `${label} off top`)
    await glyphPlantAt(page, 'logic', low, `${label} off top`)
    assert.equal(await page.locator('.defend-pad[data-tower-type="love"]').count(), 1, `${label} Love is planted`)
    assert.equal(await page.locator('.defend-pad[data-tower-type="logic"]').count(), 1, `${label} Logic is planted`)
    for (const tool of ['love', 'logic']) {
      await glyphPanToPad(page, tool)
      for (let step = 0; step < 3; step += 1) {
        if ((await page.locator('.defend-tower-card').count()) < 1) {
          await page.locator(`.defend-pad[data-tower-type="${tool}"]`).click({ force: true })
          await page.locator('.defend-tower-card').waitFor()
        }
        await page.locator('.defend-tower-card button.defend-path-buy[data-path-buy="strong"]').click()
        // A path buy ignores a second tap for 350ms. Wait that out before Escape.
        await page.waitForTimeout(420)
      }
      const card = page.locator('.defend-tower-card')
      await page.keyboard.press('Escape')
      for (let attempt = 0; attempt < 3 && (await card.count()); attempt += 1) {
        await page.waitForTimeout(120)
        await page.keyboard.press('Escape')
      }
      await card.waitFor({ state: 'detached' })
    }
    await page.evaluate(
      ({ half, up }) => {
        const boxOf = (el) => {
          if (!el) return null
          const rect = el.getBoundingClientRect()
          if (rect.width < 1 || rect.height < 1) return null
          return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
        }
        const overlap = (a, b) => {
          const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
          const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
          return w * h
        }
        window.__offTopSample = () => {
          const board = document.querySelector('.defend-board')
          const frame = board?.closest('.defend-frame')?.getBoundingClientRect()
          const edge = board?.getBoundingClientRect()
          const ctm = board?.getScreenCTM()
          if (!board || !edge || !ctm) return null
          const clip = {
            left: Math.max(edge.left, frame?.left ?? edge.left),
            top: Math.max(edge.top, frame?.top ?? edge.top),
            right: Math.min(edge.right, frame?.right ?? edge.right),
            bottom: Math.min(edge.bottom, frame?.bottom ?? edge.bottom),
          }
          const scale = Math.hypot(ctm.a, ctm.b)
          const lamps = [...document.querySelectorAll('.defend-pad.is-planted')].map((pad) => {
            const feet = pad.getScreenCTM()
            if (!feet) return null
            const art = {
              left: feet.e - half * scale,
              right: feet.e + half * scale,
              top: feet.f - up * scale,
              bottom: feet.f,
            }
            const glyphEl = pad.querySelector('.lamp-upgrade-glyph[data-glyph-variant="map"]')
            const glyph = boxOf(glyphEl)
            const above = art.bottom <= clip.top
            return {
              id: pad.getAttribute('data-tower-type'),
              above,
              glyph: Boolean(glyphEl),
              box: glyph,
            }
          }).filter(Boolean)
          const visible = lamps.map((lamp) => lamp.box).filter(Boolean)
          let glyphOverlap = 0
          for (let i = 0; i < visible.length; i += 1) {
            for (let j = i + 1; j < visible.length; j += 1) glyphOverlap += overlap(visible[i], visible[j])
          }
          return {
            t: performance.now(),
            aboveCount: lamps.filter((lamp) => lamp.above).length,
            offTopGlyphs: lamps.filter((lamp) => lamp.above && lamp.glyph).length,
            glyphOverlap,
            back: lamps.filter((lamp) => !lamp.above && lamp.glyph).map((lamp) => lamp.id),
          }
        }
        const run = { frames: [], stop: false }
        window.__offTopRun = run
        const tick = () => {
          const frame = window.__offTopSample()
          if (frame) run.frames.push(frame)
          if (!run.stop) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      },
      { half: LAMP_ART_HALF_UNITS, up: LAMP_ART_UP_UNITS },
    )
    let sawOne = false
    let sawBoth = false
    for (let step = 0; step < 24 && !sawBoth; step += 1) {
      await offTopDrag(page, -48)
      const now = await page.evaluate(() => window.__offTopSample())
      if (now?.aboveCount === 1) sawOne = true
      if (now?.aboveCount >= 2) sawBoth = true
    }
    assert.ok(sawOne, `${label} panning sends one lamp fully above the clip before the other`)
    assert.ok(sawBoth, `${label} panning sends both lamps fully above the clip`)
    const shotDir = process.env.NW_OFFTOP_SHOT_DIR
    if (shotDir && width === 375) {
      mkdirSync(shotDir, { recursive: true })
      const tag = process.env.NW_OFFTOP_SHOT_TAG || 'shot'
      const clip = await page.evaluate(() => {
        const frame = document.querySelector('.defend-frame')?.getBoundingClientRect()
        const top = Math.max(0, (frame?.top ?? 0) - 6)
        return {
          x: 0,
          y: top,
          width: Math.min(375, window.innerWidth),
          height: Math.min(132, Math.max(88, window.innerHeight - top)),
        }
      })
      await page.screenshot({
        path: join(shotDir, `375-off-top-${tag}.png`),
        clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height },
      })
    }
    let broughtBack = false
    for (let step = 0; step < 24 && !broughtBack; step += 1) {
      await offTopDrag(page, 48)
      const now = await page.evaluate(() => window.__offTopSample())
      if (now && now.aboveCount < 2 && now.back.length > 0) broughtBack = true
    }
    assert.ok(broughtBack, `${label} a lamp panned back into the clip gets its map mark again`)
    const frames = await page.evaluate(() => {
      window.__offTopRun.stop = true
      return window.__offTopRun.frames
    })
    assert.ok(frames.length >= 8, `${label} sampled ${frames.length} frames`)
    const offTopGlyphs = frames.reduce((sum, frame) => sum + frame.offTopGlyphs, 0)
    const glyphOverlap = frames.reduce((max, frame) => Math.max(max, frame.glyphOverlap), 0)
    const detail = `${label} frames=${frames.length} offTopGlyphs=${offTopGlyphs} glyphOverlap=${glyphOverlap}`
    assert.equal(offTopGlyphs, 0, `checkOffTopGlyph ${detail}`)
    assert.equal(glyphOverlap, 0, `checkOffTopGlyph ${detail}`)
    console.log(`checkOffTopGlyph ok ${label} frames=${frames.length} offTopGlyphs=0 glyphOverlap=0`)
    await context.close()
  }
}

async function checkLampGlyph(browser, port, errors) {
  if (process.env.NW_OFFTOP_ONLY === '1') {
    await checkOffTopGlyph(browser, port, errors)
    return
  }
  if (process.env.NW_LABEL_ONLY === '1') {
    await checkLabelOverGlyph(browser, port, errors)
    return
  }
  await checkLabelOverGlyph(browser, port, errors)
  await checkOffTopGlyph(browser, port, errors)
  const only = process.env.NW_GLYPH_SIZE
  for (const [width, height] of GLYPH_SIZES.filter(([w, h]) => process.env.NW_GLYPH_SWEEP_ONLY !== '1' && (!only || only === `${w}x${h}`))) {
    const label = `${width}x${height}`
    const gold = await checkGlyphOneGold(browser, port, errors, width, height)
    const { context, page } = await openMap(browser, port, width, height, 'a2', {
      motion: true,
      search: GLYPH_LIVE_SEARCH,
    })
    page.on('pageerror', (error) => errors.push(`glyph ${label} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`glyph ${label} ${msg.text()}`)
    })
    await glyphSetup(page)
    await assertGlyphCamera(page, `${label} shared night`)
    const { stats, selected, ladder } = glyphDriver(page, label, errors)

    // Plant one lamp of each type. Every pick is a real tap on the rail, then a real tap on a seat.
    for (const [index, tool] of GLYPH_TOOLS.entries()) {
      let now = await selected()
      if (!(now.length === 1 && now[0].startsWith(GLYPH_NAME[tool]))) {
        await page.locator('.nw-rail .defend-ability').nth(index).click()
        now = await selected()
      }
      assert.equal(now.length, 1, `${label} ${tool} exactly one lamp is selected ${JSON.stringify(now)}`)
      assert.ok(now[0].startsWith(GLYPH_NAME[tool]), `${label} ${tool} is the selected lamp ${JSON.stringify(now)}`)
      const seat = await glyphNextSeat(page, `${label} shared night`)
      await page.mouse.click(seat.x, seat.y)
      await page.locator(`.defend-pad[data-tower-type="${tool}"] .lamp-upgrade-glyph[data-glyph-variant="map"]`).waitFor()
      await page.waitForTimeout(250)
      if (await page.locator('.defend-tower-card').count()) {
        await page.keyboard.press('Escape')
        await page.locator('.defend-tower-card').waitFor({ state: 'detached' })
      }
    }

    assert.equal(await ladder(GLYPH_TOOLS[0], GLYPH_LADDER), 8, `${label} top lamp reached stage 8 by real buys`)
    for (const tool of GLYPH_TOOLS.slice(1, -1)) {
      assert.equal(await ladder(tool, GLYPH_LADDER.slice(0, 1)), 1, `${label} ${tool} reached stage 1 by a real buy`)
    }
    assert.equal(await ladder(GLYPH_TOOLS[GLYPH_TOOLS.length - 1], GLYPH_LADDER), 8, `${label} lowest lamp reached stage 8 by real buys`)

    console.log(glyphStatsLine(label, 'shared night', stats, gold))
    await context.close()
  }
  for (const size of SEAT_SWEEP_SIZES.filter((entry) => !only || only === entry)) {
    const [width, height] = size.split('x').map(Number)
    if (process.env.NW_GLYPH_CLEARROW_ONLY !== '1' && process.env.NW_GLYPH_MAXWAVE_ONLY !== '1') await checkGlyphSeatSweep(browser, port, errors, width, height)
    if (process.env.NW_GLYPH_MAXWAVE_ONLY !== '1') await checkGlyphClearRow(browser, port, errors, width, height)
    await checkGlyphMaxWave(browser, port, errors, width, height)
  }

  if (process.env.NW_GLYPH_COLLECT === '1') {
    console.log(`checkLampGlyph collected ${glyphMisses.size} broken 1.4.571 rules`)
    for (const [rule, row] of glyphMisses) console.log(`  BROKEN ${rule}: ${row.count} frames, first: ${row.first.slice(0, 420)}`)
    return
  }
  await checkRingArcDraw(browser, port, errors)

  const hardSave = { ...SAVE, progress: { ...SAVE.progress, easyMode: false } }
  const hard = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 1,
  })
  await hard.addInitScript(
    (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
    { key: STORAGE_KEY, save: hardSave },
  )
  const hardPage = await hard.newPage()
  hardPage.on('pageerror', (error) => errors.push(`glyph hard ${error}`))
  await hardPage.goto('/?playtest=1')
  await hardPage.getByRole('button', { name: 'Hold the night' }).click()
  await hardPage.locator('.defend-board').waitFor()
  const hardMarks = await hardPage.evaluate(() => ({
    glyphs: document.querySelectorAll('.lamp-upgrade-glyph').length,
    romans: [...document.querySelectorAll('text.defend-level-pip')].map((node) => (node.textContent || '').trim()),
  }))
  assert.equal(hardMarks.glyphs, 0, `Hard renders ${hardMarks.glyphs} glyph elements`)
  assert.ok(hardMarks.romans.length > 0, 'Hard still renders the roman level pip')
  console.log(`checkLampGlyph ok hard glyphs ${hardMarks.glyphs} romans ${hardMarks.romans.join(',')}`)
  await hard.close()
}

// #905: Night Run maze fixes, live. Real touch (CDP touch events) and mouse clicks drive every action;
// page.evaluate only sets up a scene (place the walker, add a robber) and reads numbers back.
async function nr905Open(browser, port, width, height, errors, tag) {
  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', (error) => {
    pageErrors.push(String(error))
    errors.push(`nightRun905 ${tag} ${error}`)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') pageErrors.push(msg.text())
  })
  const cdp = await context.newCDPSession(page)
  await page.goto('/night-run/index.html')
  await page.waitForFunction(() => window.NR && window.NR.S)
  await page.locator('#go').tap()
  await page.waitForTimeout(400)
  // Close any story card the same way a kid would get past it: the scene setup below needs a free board.
  await page.evaluate(() => {
    document.querySelectorAll('.card').forEach((c) => (c.style.display = 'none'))
    window.NR.S.paused = false
  })
  return { context, page, cdp, pageErrors }
}

const nr905Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function nr905Touch(cdp, x, y, ms) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await nr905Sleep(ms)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

async function nr905Frames(page, n = 2) {
  await page.evaluate((n) => new Promise((r) => {
    const step = () => { n -= 1; if (n <= 0) r(); else requestAnimationFrame(step) }
    requestAnimationFrame(step)
  }), n)
}

// Wait until any snap tween has finished. Two rAF first so pointerup can start S.tw
// before we look; a short poll then waitForFunction so a hold (no tween) still proceeds.
async function nr905AfterTurn(page) {
  await nr905Frames(page, 2)
  const deadline = Date.now() + 400
  while (Date.now() < deadline) {
    if (await page.evaluate(() => Boolean(window.NR.S.tw))) break
    await nr905Frames(page, 1)
  }
  await page.waitForFunction(() => !window.NR.S.tw, null, { timeout: 5000 })
  await nr905Frames(page, 1)
}

// Press a Night Run button with CDP touch, but only start the hold-ms clock after the
// page has seen pointerdown (class "down"). That keeps a 60ms tap under the 250ms snap cutoff.
async function nr905Press(page, cdp, id, ms) {
  const p = await nr905Center(page, id)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] })
  await page.waitForFunction((id) => document.getElementById(id)?.classList.contains('down'), id, { timeout: 2000 })
  if (ms > 0) await page.waitForTimeout(ms)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForFunction((id) => !document.getElementById(id)?.classList.contains('down'), id, { timeout: 2000 })
  await nr905AfterTurn(page)
}

async function nr905Center(page, id) {
  const b = await page.locator('#' + id).boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

async function nr905Corridor(page, needTrap) {
  return page.evaluate((needTrap) => {
    const NR = window.NR, S = NR.S, M = NR.MAP, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]
    const ok = (x, y) => NR.open(x, y) && !'PLHJK'.includes(M[y][x])
    for (let y = 1; y < NR.H - 1; y++) for (let x = 1; x < NR.W - 1; x++) for (let d = 0; d < 4; d++) {
      if (!ok(x, y) || NR.trapAt(x, y) >= 0) continue
      const a = [x + DX[d], y + DY[d]], b = [x + 2 * DX[d], y + 2 * DY[d]]
      if (!ok(...a) || !ok(...b)) continue
      const ta = NR.trapAt(...a) >= 0
      if (needTrap ? !ta : ta || NR.trapAt(...b) >= 0) continue
      if (needTrap && NR.trapAt(...b) >= 0) continue
      if (!S.robbers.every((r) => Math.abs(r.x - x) + Math.abs(r.y - y) > 6)) continue
      return { x, y, d, a, b }
    }
    return null
  }, needTrap)
}

async function nr905Place(page, c) {
  await page.evaluate((c) => {
    const NR = window.NR, S = NR.S
    S.tw = null; S.x = c.x; S.y = c.y; S.px = c.x + 0.5; S.py = c.y + 0.5; S.dir = c.d
    S.ang = (c.d * Math.PI) / 2 - Math.PI / 2; S.hist = []; S.inv = 0; S.hearts = 3
    NR.CTRL.fwd = 0; NR.CTRL.bt = 0
  }, c)
  await nr905Sleep(150)
}

async function nr905Clean(page) {
  await page.evaluate(() => {
    const S = window.NR.S
    S.robbers.forEach((r) => { r.gone = 1e9; r.strike = null })
    S.inv = 0; S.hearts = 3; S.paused = false
  })
}

async function nr905AddRobber(page, cell, extra) {
  return page.evaluate(([c, o]) => {
    const S = window.NR.S
    S.robbers.push(Object.assign({ sx: c[0], sy: c[1], x: c[0], y: c[1], px: c[0] + 0.5, py: c[1] + 0.5, gone: 0, hold: 99, amb: 1 }, o || {}))
    return S.robbers.length - 1
  }, [cell, extra])
}

async function nr905RobberAt(page, i) {
  return page.evaluate((i) => {
    const NR = window.NR, S = NR.S, r = S.robbers[i]
    const q = S.rects.find((q) => q.ref === r && q.kind === 'robber')
    if (!q) return null
    const b = document.getElementById('view').getBoundingClientRect()
    return { x: b.left + ((q.x0 + q.x1) / 2 / NR.RW) * b.width, y: b.top + ((q.y0 + q.y1) / 2 / NR.RH) * b.height }
  }, i)
}

const nr905State = (page) => page.evaluate(() => { const S = window.NR.S; return { hearts: S.hearts, pops: S.pops, x: S.x, y: S.y } })

async function nr905Restart(page) {
  await page.reload()
  await page.waitForFunction(() => window.NR && window.NR.S)
  await page.locator('#go').tap()
  await page.waitForTimeout(400)
  await page.evaluate(() => {
    document.querySelectorAll('.card').forEach((c) => (c.style.display = 'none'))
    window.NR.S.paused = false
  })
}

async function nr905Fix1(page, cdp) {
  const c = await nr905Corridor(page, false)
  const R = {}
  for (const kind of ['lunge', 'slow', 'quick', 'mouse', 'noTap']) {
    await nr905Clean(page)
    await nr905Place(page, c)
    const i = await nr905AddRobber(page, c.a)
    await nr905Sleep(400)
    const p = await nr905RobberAt(page, i)
    const s0 = await nr905State(page)
    if (kind === 'lunge' || kind === 'noTap') await page.evaluate((i) => { const S = window.NR.S, r = S.robbers[i]; r.x = S.x; r.y = S.y }, i)
    if (p && kind === 'mouse') await page.mouse.click(p.x, p.y)
    else if (p && kind !== 'noTap') await nr905Touch(cdp, p.x, p.y, kind === 'slow' ? 450 : 60)
    await nr905Sleep(1500)
    const s1 = await nr905State(page)
    R[kind] = { lost: s0.hearts - s1.hearts, popped: s1.pops - s0.pops }
  }
  const fails = []
  for (const k of ['lunge', 'slow', 'quick', 'mouse']) {
    if (R[k].lost !== 0) fails.push(`fix1 ${k} tap on a robber lost ${R[k].lost} hearts (want 0)`)
    if (R[k].popped !== 1) fails.push(`fix1 ${k} tap popped ${R[k].popped} robbers (want 1)`)
  }
  if (R.noTap.lost !== 1) fails.push(`fix1 no tap lost ${R.noTap.lost} hearts (want exactly 1)`)
  return { fails, line: `fix1 lunge ${R.lunge.lost}/${R.lunge.popped} slow ${R.slow.lost}/${R.slow.popped} quick ${R.quick.lost}/${R.quick.popped} mouse ${R.mouse.lost}/${R.mouse.popped} noTap lost ${R.noTap.lost}` }
}

async function nr905Fix2(page, cdp) {
  const fails = []
  // Trap: wait on it. A popped robber far away must stay popped through the hit.
  const t = await nr905Corridor(page, true)
  await nr905Clean(page)
  await nr905Place(page, { x: t.a[0], y: t.a[1], d: t.d })
  const far = await nr905AddRobber(page, [t.a[0], t.a[1]], { gone: 8, hold: 99 })
  const s0 = await nr905State(page)
  await nr905Sleep(4000)
  const trap = await page.evaluate(([s0, far]) => {
    const NR = window.NR, S = NR.S
    return { lost: s0.hearts - S.hearts, moved: Math.abs(S.x - s0.x) + Math.abs(S.y - s0.y), onTrap: NR.trapAt(S.x, S.y) >= 0, farGone: +(S.robbers[far].gone || 0).toFixed(2) }
  }, [s0, far])
  if (trap.lost !== 1) fails.push(`fix2 trap wait lost ${trap.lost} hearts (want 1)`)
  if (trap.moved !== 1 || trap.onTrap) fails.push(`fix2 trap hit moved ${trap.moved} squares, on trap ${trap.onTrap} (want 1, off)`)
  if (!(trap.farGone > 0)) fails.push(`fix2 a popped robber woke on the hit (gone ${trap.farGone}, want > 0)`)
  // Chase: a robber in your square.
  await nr905Restart(page)
  const c = await nr905Corridor(page, false)
  await nr905Clean(page)
  await nr905Place(page, c)
  await nr905AddRobber(page, c.a, { hold: 0, x: c.x, y: c.y, px: c.x + 0.5, py: c.y + 0.5 })
  await nr905Sleep(5000)
  const a5 = await nr905State(page)
  const chase = { hearts5s: a5.hearts }
  if (chase.hearts5s < 2) fails.push(`fix2 5s chase left ${chase.hearts5s} hearts (want >= 2)`)
  // Hideout: a popped robber stays hidden while you stand next to its home.
  await nr905Clean(page)
  const h = await page.evaluate(() => {
    const NR = window.NR, M = NR.MAP, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]
    const ok = (x, y) => NR.open(x, y) && NR.trapAt(x, y) < 0 && !'PLHJK'.includes(M[y][x])
    for (let y = 1; y < NR.H - 1; y++) for (let x = 1; x < NR.W - 1; x++) for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], ny = y + DY[d]
      if (ok(x, y) && ok(nx, ny) && window.NR.S.robbers.every((r) => r.gone > 1e6 || Math.abs(r.x - x) + Math.abs(r.y - y) > 6)) return { home: [x, y], x: nx, y: ny, d: (d + 2) % 4 }
    }
    return null
  })
  await nr905Place(page, h)
  await nr905AddRobber(page, h.home, { gone: 0.3, hold: 0 })
  await nr905Sleep(2500)
  const hide = { lost: 3 - (await nr905State(page)).hearts }
  if (hide.lost !== 0) fails.push(`fix2 standing by a hideout lost ${hide.lost} hearts (want 0)`)
  // Retry at a lamp: real tap on Try again.
  await nr905Restart(page)
  await nr905Clean(page)
  const cp = await page.evaluate(() => {
    const NR = window.NR, S = NR.S, M = NR.MAP, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], r = S.robbers[0]
    for (let d = 0; d < 4; d++) { const x = r.sx + DX[d], y = r.sy + DY[d]; if (NR.open(x, y) && NR.trapAt(x, y) < 0 && !'PLHJK'.includes(M[y][x])) return { x, y, dir: d } }
    return null
  })
  await page.evaluate((cp) => {
    const S = window.NR.S
    S.cp = cp; S.hearts = 1; S.inv = 0; S.x = cp.x; S.y = cp.y; S.px = cp.x + 0.5; S.py = cp.y + 0.5; S.tw = null
    S.robbers.push({ sx: cp.x, sy: cp.y, x: cp.x, y: cp.y, px: cp.x + 0.5, py: cp.y + 0.5, gone: 0, hold: 0, amb: 1 })
  }, cp)
  await nr905Sleep(1200)
  const failShown = await page.evaluate(() => getComputedStyle(document.getElementById('cFail')).display)
  let retryHearts = -1
  if (failShown === 'block') {
    const p = await nr905Center(page, 'retry')
    await page.mouse.click(p.x, p.y)
    await nr905Sleep(3000)
    retryHearts = (await nr905State(page)).hearts
  }
  if (failShown !== 'block') fails.push(`fix2 the lamp fail card did not show (${failShown})`)
  else if (retryHearts !== 3) fails.push(`fix2 Try again at a lamp has ${retryHearts} hearts after 3s (want 3)`)
  return { fails, line: `fix2 trap lost ${trap.lost} moved ${trap.moved} poppedStays ${trap.farGone > 0} chase5s hearts ${chase.hearts5s} hideout lost ${hide.lost} retry3s hearts ${retryHearts}` }
}

async function nr905Fix3(page) {
  await nr905Restart(page)
  await nr905Clean(page)
  const r = await page.evaluate(() => {
    const NR = window.NR, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], M = NR.MAP, S = NR.S
    const walk = (x, y) => NR.open(x, y) || (M[y] && M[y][x] === 'K')
    const reach = (sx, sy, t) => {
      const seen = new Set([sx + ',' + sy]), q = [[sx, sy]]
      while (q.length) {
        const [x, y] = q.shift()
        if (x === t.x && y === t.y) return true
        for (let d = 0; d < 4; d++) {
          const nx = x + DX[d], ny = y + DY[d], k = nx + ',' + ny
          if (seen.has(k) || !(walk(nx, ny) || (nx === t.x && ny === t.y))) continue
          seen.add(k); q.push([nx, ny])
        }
      }
      return false
    }
    const set = (x, y) => { S.x = x; S.y = y; S.px = x + 0.5; S.py = y + 0.5 }
    let seed = 7
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    let x = S.x, y = S.y, prev = null, flips = 0, steps = 0
    for (let k = 0; k < 4000; k++) {
      const nb = []
      for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (NR.open(nx, ny) && !'PLHJ'.includes(M[ny][nx])) nb.push([nx, ny]) }
      if (!nb.length) break
      ;[x, y] = nb[(rnd() * nb.length) | 0]; set(x, y); steps++
      const hi = NR.hintInfo()
      const lab = hi && hi.t ? hi.t.n + '@' + hi.t.x + ',' + hi.t.y : 'Explore'
      if (prev !== null && lab !== prev) flips++
      prev = lab
    }
    const seen = new Set([x + ',' + y]), q = [[x, y]]
    let unreach = 0, badStep = 0, cells = 0
    while (q.length) {
      const [cx, cy] = q.shift(); cells++; S.gk = null; set(cx, cy)
      const hi = NR.hintInfo()
      if (hi && hi.t) {
        if (!reach(cx, cy, hi.t)) unreach++
        if (!(walk(hi.n.x, hi.n.y) || (hi.n.x === hi.t.x && hi.n.y === hi.t.y))) badStep++
      }
      for (let d = 0; d < 4; d++) {
        const nx = cx + DX[d], ny = cy + DY[d], kk = nx + ',' + ny
        if (seen.has(kk) || !walk(nx, ny) || 'PL'.includes(M[ny][nx])) continue
        seen.add(kk); q.push([nx, ny])
      }
    }
    return { flips, steps, cells, unreach, badStep }
  })
  const fails = []
  if (r.flips !== 0) fails.push(`fix3 FIND label flipped ${r.flips} times over ${r.steps} steps (want 0)`)
  if (r.unreach !== 0 || r.badStep !== 0) fails.push(`fix3 ${r.unreach} unreachable goals and ${r.badStep} bad next steps over ${r.cells} squares (want 0, 0)`)
  if (r.cells !== 295) fails.push(`fix3 walked ${r.cells} squares (want 295)`)
  return { fails, line: `fix3 flips ${r.flips}/${r.steps} steps cells ${r.cells} unreach ${r.unreach} badStep ${r.badStep}` }
}

async function nr905Fix4(page, cdp) {
  await nr905Clean(page)
  await nr905Place(page, await nr905Corridor(page, false))
  const R = {}
  for (const [k, id, ms] of [['tapRight', 'br', 60], ['tapLeft', 'bl', 60], ['hold', 'br', 700]]) {
    const a0 = await page.evaluate(() => window.NR.S.ang)
    await nr905Press(page, cdp, id, ms)
    R[k] = +((await page.evaluate(() => window.NR.S.ang)) - a0).toFixed(2)
  }
  const fails = []
  if (Math.abs(R.tapRight - Math.PI / 2) > 0.05) fails.push(`fix4 a tap on Turn right turned ${R.tapRight} rad (want 1.57)`)
  if (Math.abs(R.tapLeft + Math.PI / 2) > 0.05) fails.push(`fix4 a tap on Turn left turned ${R.tapLeft} rad (want -1.57)`)
  if (!(R.hold > 0.3)) fails.push(`fix4 holding Turn turned ${R.hold} rad (want > 0.3)`)
  return { fails, line: `fix4 tapRight ${R.tapRight} tapLeft ${R.tapLeft} hold ${R.hold}` }
}

async function nr905Fix5(page, cdp) {
  await nr905Clean(page)
  const t = await nr905Corridor(page, true)
  await nr905Place(page, t)
  const ti = await page.evaluate((t) => window.NR.trapAt(t.a[0], t.a[1]), t)
  await page.waitForFunction((ti) => { const c = (window.NR.S.t + ti * 1.6) % 3.2; return c > 2.45 && c < 2.6 }, ti, { timeout: 10_000 })
  const p = await nr905Center(page, 'bf')
  await nr905Touch(cdp, p.x, p.y, 40)
  let mism = 0
  for (let k = 0; k < 26; k++) {
    await nr905Sleep(45)
    const s = await page.evaluate(() => {
      const tt = document.getElementById('toast')
      return { b: document.getElementById('bf').textContent, w: tt.textContent === 'Wait for green…' && tt.style.opacity !== '0' }
    })
    if (s.b.startsWith('GO!') && s.w) mism++
  }
  await page.waitForFunction(() => document.getElementById('bf').textContent.startsWith('GO!'), null, { timeout: 5000 })
  const x0 = await nr905State(page)
  await nr905Touch(cdp, p.x, p.y, 40)
  await nr905Sleep(800)
  const x1 = await nr905State(page)
  const moved = Math.abs(x1.x - x0.x) + Math.abs(x1.y - x0.y)
  const fails = []
  if (mism !== 0) fails.push(`fix5 ${mism} frames showed GO! with Wait for green (want 0)`)
  if (moved !== 2) fails.push(`fix5 a GO press dashed ${moved} squares (want 2)`)
  return { fails, line: `fix5 goWaitFrames ${mism} dash ${moved}` }
}

// Night Run has one play tier (no Hard switch in public/night-run/index.html); this smoke plays it
// untouched with real input only: Start, Go forward, turns, and checks that a hit costs one heart.
async function nr905Hard(browser, port, errors) {
  const { context, page, cdp, pageErrors } = await nr905Open(browser, port, 375, 667, errors, 'hard')
  const fails = []
  const s0 = await nr905State(page)
  await nr905Clean(page)
  await nr905Place(page, await nr905Corridor(page, false))
  const fwd = await nr905Center(page, 'bf')
  const right = await nr905Center(page, 'br')
  let moves = 0
  for (let k = 0; k < 8; k++) {
    const a = await nr905State(page)
    await nr905Touch(cdp, fwd.x, fwd.y, 600)
    await nr905Sleep(400)
    const b = await nr905State(page)
    if (a.x !== b.x || a.y !== b.y) moves++
    else { await nr905Touch(cdp, right.x, right.y, 60); await nr905Sleep(400) }
  }
  const painted = (await page.locator('#view').screenshot()).length
  // A robber walks into you (scene setup), you do nothing: exactly one heart goes.
  await nr905Clean(page)
  const c = await nr905Corridor(page, false)
  await nr905Place(page, c)
  const i = await nr905AddRobber(page, c.a)
  await page.evaluate((i) => { const S = window.NR.S, r = S.robbers[i]; r.x = S.x; r.y = S.y }, i)
  await nr905Sleep(1500)
  const lost = 3 - (await nr905State(page)).hearts
  if (moves < 2) fails.push(`hard real Go presses moved ${moves} times (want >= 2)`)
  if (painted < 8000) fails.push(`hard the maze canvas shot is ${painted} bytes (want a drawn maze, >= 8000)`)
  if (lost !== 1) fails.push(`hard a robber hit cost ${lost} hearts (want 1)`)
  if (pageErrors.length) fails.push(`hard console errors: ${pageErrors.join(' | ').slice(0, 300)}`)
  await context.close()
  return { fails, line: `nightRun905 ok hard 375x667 moves ${moves} canvasPng ${painted}B hitLost ${lost} consoleErrors ${pageErrors.length} startHearts ${s0.hearts}` }
}

export async function checkNightRun905(browser, port, errors = []) {
  const all = []
  for (const [width, height] of [[375, 667], [390, 844]]) {
    const { context, page, cdp, pageErrors } = await nr905Open(browser, port, width, height, errors, `${width}`)
    const lines = []
    for (const fix of [nr905Fix1, nr905Fix2, nr905Fix3, nr905Fix4, nr905Fix5]) {
      let r
      try { r = await fix(page, cdp) } catch (error) { r = { fails: [`${fix.name} threw ${String(error).slice(0, 200)}`], line: `${fix.name} threw` } }
      lines.push(r.line)
      for (const f of r.fails) { all.push(`${width}x${height} ${f}`); console.log(`nightRun905 FAIL ${width}x${height} ${f}`) }
    }
    if (pageErrors.length) all.push(`${width}x${height} console errors ${pageErrors.join(' | ').slice(0, 300)}`)
    await context.close()
    if (!all.some((f) => f.startsWith(`${width}x${height}`))) console.log(`nightRun905 ok ${width}x${height} ${lines.join(' | ')}`)
  }
  let hard
  try { hard = await nr905Hard(browser, port, errors) } catch (error) { hard = { fails: [`hard threw ${String(error).slice(0, 200)}`], line: '' } }
  for (const f of hard.fails) { all.push(f); console.log(`nightRun905 FAIL ${f}`) }
  if (!hard.fails.length) console.log(hard.line)
  assert.equal(all.length, 0, `#905 Night Run checks failed:\n${all.join('\n')}`)
}

const COMPACT_SIZES = [[375, 667], [390, 844], [412, 915]]
const COMPACT_SEATS = [
  { cx: 600, cy: 88 },
  { cx: 464, cy: 224 },
  { cx: 464, cy: 360 },
  { cx: 464, cy: 768 },
  { cx: 600, cy: 904 },
]
const COMPACT_NEIGHBORS = ['logic', 'reason', 'science', 'candle']

function blankCompact() {
  return {
    frames: 0,
    cardH: 0,
    header: 0,
    overlap: 0,
    minGap: Infinity,
    minTip: Infinity,
    beginFrames: 0,
    beginSlack: Infinity,
    beginHitBad: 0,
    railFrames: 0,
    railOver: 0,
    clearFrames: 0,
    clearOver: 0,
    waveFrames: 0,
    goldBad: 0,
    goldSample: '',
    goldCounts: new Set(),
    clipped: 0,
    clipSample: [],
    clipSeen: new Set(),
    lineFrames: 0,
    lineNotes: [],
    lineSeen: new Set(),
    reasons: new Map(),
  }
}

/** Reason lines the compact card paints. Same strings the tree and the road note use. */
const COMPACT_LOCKS = new Set([
  TREE_LOCK,
  LESSON_LOCK,
  'This path is full.',
  'Finish this lamp first.',
  'Bright is on.',
  'One path goes to two. This one stops at one.',
])
const COMPACT_ROADS = new Set([
  'Reaches on Far step 1',
  'Reaches on Far step 2',
  'Reaches on Far step 3',
  'Too far from the road',
])

function compactReasonSource(line) {
  if (line.kind === 'bright') return BRIGHT_LINE
  if (line.kind === 'path') return PATH_LINE[line.path] || ''
  if (line.kind === 'lock') return COMPACT_LOCKS.has(line.text) ? line.text : ''
  if (line.kind === 'road') return COMPACT_ROADS.has(line.text) ? line.text : ''
  return null
}

/** Count card-open frames. Header copy, glyph gap (pointer included), Begin, rail and clear-row. */
function eatCompact(stats, frames) {
  let n = 0
  for (const frame of frames) {
    if (!frame.card) continue
    n += 1
    stats.frames += 1
    stats.cardH = Math.max(stats.cardH, frame.card.h)
    if (frame.header) stats.header += 1
    if (frame.glyph) {
      stats.overlap = Math.max(stats.overlap, glyphArea(frame.glyph, frame.card))
      stats.minGap = Math.min(stats.minGap, glyphGap(frame.glyph, frame.card))
      if (frame.stem) stats.minTip = Math.min(stats.minTip, glyphGap(frame.glyph, frame.stem))
    }
    const begin = frame.begin[0]
    if (begin) {
      stats.beginFrames += 1
      stats.beginSlack = Math.min(stats.beginSlack, begin.top - frame.card.bottom)
      if (frame.beginHit !== true) stats.beginHitBad += 1
    }
    if (frame.buttons.length) stats.railFrames += 1
    for (const button of frame.buttons) stats.railOver = Math.max(stats.railOver, glyphArea(frame.card, button))
    if (frame.clearButtons.length) stats.clearFrames += 1
    for (const button of frame.clearButtons) stats.clearOver = Math.max(stats.clearOver, glyphArea(frame.card, button))
    if (frame.wave) stats.waveFrames += 1
    if (frame.lines?.length) {
      stats.lineFrames += 1
      for (const line of frame.lines) {
        const source = compactReasonSource(line)
        const cut = line.scroll > line.client + 1 || line.scrollH > line.clientH + 1
        const ellipsis = line.overflow === 'ellipsis'
        const marker = line.text.includes('…') || line.text.endsWith('...')
        const mismatch = source !== null && source !== line.text
        const note = `${line.kind}|${line.overflow}|${line.scroll}|${line.client}|${line.scrollH}|${line.clientH}|${line.text}`
        if (line.kind !== 'text' && !stats.lineSeen.has(note) && stats.lineNotes.length < 24) {
          stats.lineSeen.add(note)
          stats.lineNotes.push(
            `${line.kind} overflow=${line.overflow} scroll=${line.scroll} client=${line.client} scrollH=${line.scrollH} clientH=${line.clientH} text=${JSON.stringify(line.text)}`,
          )
        }
        if (cut || ellipsis || marker || mismatch) {
          stats.clipped += 1
          if (!stats.clipSeen.has(line.text) && stats.clipSample.length < 8) {
            stats.clipSeen.add(line.text)
            stats.clipSample.push(
              `${line.kind} ${JSON.stringify(line.text)} overflow=${line.overflow} scroll=${line.scroll} client=${line.client} scrollH=${line.scrollH} clientH=${line.clientH} source=${JSON.stringify(source)}`,
            )
          }
        }
        if (source !== null) stats.reasons.set(line.text, source)
      }
    }
  }
  return n
}

function compactDetail(label, stats) {
  const gap = stats.minGap === Infinity ? 'n/a' : stats.minGap.toFixed(2)
  const tip = stats.minTip === Infinity ? 'n/a' : stats.minTip.toFixed(2)
  const slack = stats.beginSlack === Infinity ? 'n/a' : stats.beginSlack.toFixed(2)
  return (
    `${label} frames=${stats.frames} cardH=${Math.round(stats.cardH)} header=${stats.header} ` +
    `overlap=${stats.overlap}px2 gap=${gap}px tip=${tip}px beginSlack=${slack}px beginHitBad=${stats.beginHitBad} ` +
    `railOver=${stats.railOver}px2 clearOver=${stats.clearOver}px2 waveFrames=${stats.waveFrames} goldBad=${stats.goldBad} ${stats.goldSample}`
  )
}

async function compactBuy(page, where, index) {
  if ((await page.locator('.defend-tower-card').count()) < 1) {
    await glyphPanToPad(page, 'love')
    await page.locator('.defend-pad[data-tower-type="love"]').click({ force: true })
    await page.locator('.defend-tower-card').waitFor()
  }
  const step = GLYPH_LADDER[index]
  const buy = step.bright
    ? page.locator('.defend-tower-card .defend-bright-buy')
    : page.locator(`.defend-tower-card button.defend-path-buy[data-path-buy="${step.path}"]`)
  assert.equal(await buy.count(), 1, `${where} stage ${index} offers ${JSON.stringify(step)}`)
  const before = await page.evaluate(() => ({
    stage: document.querySelector('.defend-pad[data-tower-type="love"] .lamp-upgrade-glyph[data-glyph-variant="map"]')?.getAttribute('data-glyph-stage'),
    buys: [...document.querySelectorAll('.defend-tower-card .defend-path-buy, .defend-tower-card .defend-bright-buy')].map((node) => ({
      path: node.getAttribute('data-path-buy') || node.getAttribute('data-bright-buy'),
      disabled: node.disabled,
      text: (node.textContent || '').trim().slice(0, 40),
    })),
  }))
  await buy.click()
  try {
    await page.waitForFunction(
      (want) => document.querySelector('.defend-pad[data-tower-type="love"] .lamp-upgrade-glyph[data-glyph-variant="map"]')?.getAttribute('data-glyph-stage') === want,
      String(index + 1),
      { timeout: 8_000 },
    )
  } catch (error) {
    const after = await page.evaluate(() => document.querySelector('.defend-pad[data-tower-type="love"] .lamp-upgrade-glyph[data-glyph-variant="map"]')?.getAttribute('data-glyph-stage'))
    throw new Error(`${where} buy ${index} stayed at stage ${after} (before ${JSON.stringify(before)}) ${error.message}`)
  }
  // A path buy ignores a second tap for 350ms. Wait that out before the next one.
  await page.waitForTimeout(420)
}

/** Card pop-in frames, from the tap that opens it. */
async function compactPop(page) {
  if (await page.locator('.defend-tower-card').count()) {
    await page.keyboard.press('Escape')
    await page.locator('.defend-tower-card').waitFor({ state: 'detached' })
  }
  await glyphPanToPad(page, 'love')
  await page.evaluate(() => window.__glyphStart('love'))
  const lamp = page.locator('.defend-clear-lamp[data-tower-type="love"]')
  for (let attempt = 0; attempt < 6 && (await page.locator('.defend-tower-card').count()) < 1; attempt += 1) {
    if (await lamp.count()) await lamp.click({ force: true })
    else await page.locator('.defend-pad[data-tower-type="love"]').click({ force: true })
    await page.waitForTimeout(280)
  }
  await page.locator('.defend-tower-card').waitFor({ timeout: 8000 })
  await page.waitForTimeout(520)
  return page.evaluate(() => window.__glyphEnd())
}

async function compactFonts(page, where) {
  if (process.env.NW_LAMP_CARD_573 === '1') return
  const small = await page.evaluate(() => {
    const sels = ['.defend-tower-tool', '.defend-path-name', '.defend-path-line', '.defend-path-lock', '.defend-path-pip', '.defend-path-buy', '.defend-bright-buy', '.defend-bright-line', '.defend-bright-on', '.defend-tower-road']
    const out = []
    for (const sel of sels) {
      for (const node of document.querySelectorAll(`.defend-tower-card ${sel}`)) {
        const px = parseFloat(getComputedStyle(node).fontSize)
        if (px < 13 - 0.05) out.push(`${sel} ${px.toFixed(2)}px`)
      }
    }
    return out
  })
  assert.deepEqual(small, [], `${where} font floor stays >= 13px ${JSON.stringify(small)}`)
}

/**
 * The one filled gold cue. Begin while it is up, the walker ring mid-wave, Continue on the clear.
 * The card, its buys and the lamp mark must not add a second one. Neighbour paint and the New lamp
 * buttons stay out of this count: a spark bank lights those (#924) and this sweep banks sparks.
 * Zero and two-or-more both fail.
 */
async function compactGold(page, stats, where) {
  const paint = await page.evaluate(() => {
    const goldish = (value) => {
      const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
      let match
      while ((match = re.exec(value || ''))) {
        const r = +match[1]
        const g = +match[2]
        const b = +match[3]
        const a = match[4] === undefined ? 1 : +match[4]
        if (a > 0.05 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
      }
      return false
    }
    const names = []
    const sels = '.defend-go, .defend-continue, .defend-raider.is-easy-cue .defend-raider-face, .defend-path-buy, .defend-bright-buy, .defend-tower-card, .lamp-upgrade-glyph .is-stroke, .lamp-upgrade-glyph .is-gap, .lamp-upgrade-glyph .is-dot'
    for (const el of document.querySelectorAll(sels)) {
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) continue
      let why = false
      if (el instanceof SVGElement) {
        if (style.stroke !== 'none' && parseFloat(style.strokeWidth) > 0 && goldish(style.stroke)) why = true
        if (style.fill !== 'none' && goldish(style.fill)) why = true
        if (goldish(style.filter)) why = true
      } else if (goldish(style.backgroundImage) || goldish(style.backgroundColor) || goldish(style.boxShadow) || goldish(style.borderTopColor) || goldish(style.filter)) why = true
      if (why) names.push(String(el.getAttribute('class') || el.tagName).split(/\s+/).slice(0, 3).join('.'))
    }
    return names
  })
  stats.goldCounts.add(paint.length)
  if (paint.length !== 1) {
    stats.goldBad += 1
    stats.goldSample = `${where} gold ${paint.length} ${JSON.stringify(paint)}`
    const cue = await page.evaluate(() => {
      const face = document.querySelector('.defend-raider.is-easy-cue .defend-raider-face')
      const go = document.querySelector('.defend-go')
      return {
        cues: document.querySelectorAll('.defend-raider.is-easy-cue').length,
        face: face ? getComputedStyle(face).filter.slice(0, 180) : null,
        go: go ? getComputedStyle(go).display : null,
      }
    })
    console.log(`checkCompactLampCard gold ${stats.goldSample} cue ${JSON.stringify(cue)}`)
  }
}

const HINT_SIZES = [[375, 667], [390, 844], [412, 915]]
const HINT_SAMPLE_MS = 1500
const HINT_GAP_MIN = 4
const HINT_SHOTS = process.env.GEM_HINT_SHOT_DIR || join(tmpdir(), 'gem-hint-slot')

function hintSave() {
  const now = new Date()
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
  return {
    kind: SAVE_KIND,
    schemaVersion: SAVE_SCHEMA_VERSION,
    appVersion: '1.4.574',
    savedAt: now.toISOString(),
    progress: {
      started: true,
      easyMode: true,
      lastDailyDate: today,
      dailyDates: [today],
      completed: [],
      held: [],
      easyTaught: [],
      easyHeld: [],
      taught: [],
      journal: [],
      learnings: [],
      memory: {},
      matchLifetime: 5000,
      matchSkillSeen: 2,
    },
  }
}

async function hintPointer(page, locator) {
  await locator.scrollIntoViewIfNeeded()
  const box = await locator.boundingBox()
  assert.ok(box && box.width > 0 && box.height > 0, 'Easy Match pointer target has no box')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.up()
}

/** Story-docked Easy panel-blast. Same open as check-gem-pop-live: ?gemSeed, Settings debug, wait for the board. */
async function openEasyMatch(page, lineId, seed) {
  await page.goto(withPlaytest1(`/?gemSeed=${seed}`))
  await page.getByRole('main', { name: 'Home' }).waitFor()
  await hintPointer(page, page.getByRole('button', { name: 'Settings', exact: true }))
  await hintPointer(page, page.locator('details.settings-debug summary'))
  await hintPointer(page, page.locator('details.settings-debug').getByRole('button', { name: new RegExp(`^${lineId} ·`) }).first())
  await page.locator('.gem-board').waitFor()
  await page.locator('.gem-hint-slot').waitFor()
}

/**
 * #899. Easy Match open, story-docked panel-blast, html[data-easy=on].
 * From the first board-visible frame through at least 1.5s: the hint slot stays at least
 * HINT_GAP_MIN px above the board (overlap 0) at 375, 390 and 412, and its top stays at or
 * below the word-search header and any Gem Jar above it (topGap >= 0). A centre tap on the
 * jar or a header button lands on that element, not the slot. Letters stay >= 16.5px,
 * exactly one hint slot. Every painted text node in the slot must fit its own box
 * (scrollWidth/scrollHeight within 1px of the client box, whatever text-overflow is),
 * show no ellipsis, and paint the source string.
 * Gold cues use the mapGoldCues color test on the play screen. Tile fills are palette.
 * 1.4.564 removed the preselected gold cell; check-gem-tap-live locks goldCues at 0.
 */
export async function checkGemHintSlot(browser, port, errors = []) {
  const pending = []
  for (const [width, height] of HINT_SIZES) {
    const label = `${width}x${height}`
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: true,
    })
    await context.addInitScript(
      ({ key, save }) => localStorage.setItem(key, JSON.stringify(save)),
      { key: STORAGE_KEY, save: hintSave() },
    )
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`hint ${label} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`hint ${label} ${msg.text()}`)
    })
    await openEasyMatch(page, 'ob-tuning', 0)
    const sample = await page.evaluate(async ({ minMs, how, tap }) => {
      // Same gold test as mapGoldCues, rooted on the Easy Match play screen.
      const gold = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const shown = (el) => {
        if (!el) return false
        const style = getComputedStyle(el)
        const box = el.getBoundingClientRect()
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && box.width > 1 && box.height > 1
      }
      const overlapOf = (a, b) => {
        const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const tall = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        return wide > 0 && tall > 0 ? wide * tall : 0
      }
      const playGoldCues = () => {
        const root = document.querySelector('.play.is-gem-search')
        if (!root) return []
        const names = []
        for (const node of root.querySelectorAll('*')) {
          if (!shown(node)) continue
          const style = getComputedStyle(node)
          const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
          const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
          const tile = node.classList.contains('gem-cell')
          // Board tile fills are palette, not a cue (same skip as the Match gold helpers).
          const fill = tile ? false : gold(style.backgroundImage) || gold(style.backgroundColor)
          const glow = gold(style.boxShadow) || (text && gold(style.color))
          if (fill || border || glow) {
            names.push(`${node.tagName}.${node.getAttribute('class') || ''}`.replace(/\s+/g, '.').slice(0, 80))
          }
        }
        return names
      }
      const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      const hintLines = () => {
        const slot = document.querySelector('.gem-hint-slot')
        if (!shown(slot)) return []
        const out = []
        for (const node of slot.querySelectorAll('*')) {
          const directs = [...node.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
          if (!directs.length) continue
          const style = getComputedStyle(node)
          if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
          const rect = node.getBoundingClientRect()
          if (rect.width < 1 || rect.height < 1) continue
          const dom = norm(directs.map((child) => child.textContent).join(''))
          const source = node.classList.contains('gem-start-hint')
            ? (node.classList.contains('is-tap-next') ? tap : how)
            : dom
          const padL = parseFloat(style.paddingLeft) || 0
          const padR = parseFloat(style.paddingRight) || 0
          const padT = parseFloat(style.paddingTop) || 0
          const padB = parseFloat(style.paddingBottom) || 0
          const content = {
            left: rect.left + (parseFloat(style.borderLeftWidth) || 0) + padL - 1,
            right: rect.right - (parseFloat(style.borderRightWidth) || 0) - padR + 1,
            top: rect.top + (parseFloat(style.borderTopWidth) || 0) + padT - 1,
            bottom: rect.bottom - (parseFloat(style.borderBottomWidth) || 0) - padB + 1,
          }
          const range = document.createRange()
          let rendered = ''
          for (const child of directs) {
            const raw = child.textContent
            for (let i = 0; i < raw.length; i += 1) {
              const ch = raw[i]
              if (!ch.trim()) {
                rendered += ch
                continue
              }
              range.setStart(child, i)
              range.setEnd(child, i + 1)
              let painted = false
              for (const box of range.getClientRects()) {
                if (box.width <= 0 || box.height <= 0) continue
                if (box.left >= content.left && box.right <= content.right && box.top >= content.top && box.bottom <= content.bottom) {
                  painted = true
                  break
                }
              }
              if (painted) rendered += ch
            }
          }
          out.push({
            source,
            dom,
            rendered: norm(rendered),
            overflow: style.textOverflow,
            scroll: node.scrollWidth,
            client: node.clientWidth,
            scrollH: node.scrollHeight,
            clientH: node.clientHeight,
          })
        }
        return out
      }
      // Word-search header (top bar and story dock) is the neighbour above the slot even when the
      // slot's translate covers it. The Gem Jar counts only when it sits above the slot; on a win it
      // replaces the score line under the board and is not a top neighbour.
      const aboveBottom = (slotBox) => {
        let maxBottom = null
        const take = (box) => {
          maxBottom = maxBottom == null ? box.bottom : Math.max(maxBottom, box.bottom)
        }
        for (const el of document.querySelectorAll('header.topbar, .story-strip.is-dock, .match-teach-dock')) {
          if (!shown(el)) continue
          take(el.getBoundingClientRect())
        }
        const slotMid = slotBox.top + slotBox.height / 2
        for (const el of document.querySelectorAll('.gem-jar-slot, [data-gem-jar]')) {
          if (!shown(el)) continue
          const box = el.getBoundingClientRect()
          if (box.top + box.height / 2 < slotMid) take(box)
        }
        return maxBottom
      }
      const coverCheck = (slot) => {
        const bad = []
        let checked = 0
        for (const el of document.querySelectorAll('header.topbar button, .match-teach-dock button, .match-teach-dock [role="button"], .story-strip.is-dock, [data-gem-jar]')) {
          if (!shown(el)) continue
          const box = el.getBoundingClientRect()
          const x = box.left + box.width / 2
          const y = box.top + box.height / 2
          if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
          const hit = document.elementFromPoint(x, y)
          checked += 1
          const stolen = !hit || hit === slot || Boolean(slot && slot.contains(hit)) || !el.contains(hit)
          if (stolen) {
            const name = `${el.tagName}.${String(el.getAttribute('class') || '').split(/\s+/).slice(0, 2).join('.')}`
            const seen = hit ? `${hit.tagName}.${String(hit.getAttribute('class') || '').split(/\s+/).slice(0, 2).join('.')}` : 'none'
            bad.push(`${name} -> ${seen}`)
          }
        }
        return { checked, bad }
      }
      const frames = []
      let started = 0
      const giveUp = performance.now() + 8000
      while (performance.now() < giveUp) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        const slot = document.querySelector('.gem-hint-slot')
        const board = document.querySelector('.gem-board')
        if (!shown(board)) {
          if (started) break
          continue
        }
        const now = performance.now()
        if (!started) started = now
        const slotBox = shown(slot) ? slot.getBoundingClientRect() : null
        const boardBox = board.getBoundingClientRect()
        const above = slotBox ? aboveBottom(slotBox) : null
        const cover = coverCheck(slot)
        const sizes = [...document.querySelectorAll('.gem-board .gem-letter, .gem-board .gem-cell')]
          .map((el) => parseFloat(getComputedStyle(el).fontSize))
          .filter((n) => Number.isFinite(n) && n > 0)
        const cues = playGoldCues()
        frames.push({
          t: now - started,
          goldCues: cues.length,
          goldNames: cues.slice(0, 8),
          slots: [...document.querySelectorAll('.gem-hint-slot')].filter(shown).length,
          slotTop: slotBox ? slotBox.top : null,
          slotBottom: slotBox ? slotBox.bottom : null,
          aboveBottom: above,
          topGap: slotBox && above != null ? slotBox.top - above : null,
          hitChecked: cover.checked,
          hitBad: cover.bad,
          boardTop: boardBox.top,
          overlap: slotBox ? overlapOf(slotBox, boardBox) : null,
          letterMin: sizes.length ? Math.min(...sizes) : null,
          easy: document.documentElement.dataset.easy === 'on',
          docked: Boolean(document.querySelector('html[data-easy="on"] .play.is-gem-search.is-panel-blast.is-story-docked')),
          lines: hintLines(),
        })
        if (now - started >= minMs) break
      }
      const span = frames.length ? frames[frames.length - 1].t - frames[0].t : 0
      return { frames, span }
    }, { minMs: HINT_SAMPLE_MS, how: EASY.gemHow, tap: EASY.gemTapNext })
    const frames = sample.frames
    assert.ok(frames.length >= 20, `${label} sampled ${frames.length} frames across ${sample.span.toFixed(0)}ms`)
    assert.ok(sample.span >= HINT_SAMPLE_MS, `${label} sampled ${sample.span.toFixed(0)}ms from the first board frame (need ${HINT_SAMPLE_MS})`)
    let letterMin = Infinity
    let gapMin = Infinity
    let topGapMin = Infinity
    let clipped = 0
    let hitBad = 0
    const goldSeen = new Set()
    const hitSample = []
    const loggedLines = new Set()
    const clipSample = []
    const seenCopy = new Set()
    for (const [index, frame] of frames.entries()) {
      assert.equal(frame.easy, true, `${label} frame ${index} html[data-easy=on]`)
      assert.equal(frame.docked, true, `${label} frame ${index} story-docked panel-blast`)
      assert.equal(frame.slots, 1, `${label} frame ${index} hint slot count === 1 (saw ${frame.slots})`)
      assert.equal(
        frame.goldCues,
        0,
        `${label} frame ${index} goldCues === 0 (locked by check-gem-tap-live) (saw ${frame.goldCues} ${frame.goldNames.join(' | ')})`,
      )
      assert.ok(frame.slotTop != null && frame.slotBottom != null, `${label} frame ${index} hint slot has a rect`)
      assert.ok(frame.aboveBottom != null, `${label} frame ${index} header or gem jar sits above the hint`)
      assert.ok(frame.slotBottom <= frame.boardTop, `${label} frame ${index} slot bottom ${frame.slotBottom} <= board top ${frame.boardTop}`)
      topGapMin = Math.min(topGapMin, frame.topGap)
      assert.ok(frame.hitChecked >= 1, `${label} frame ${index} checked a header button or the gem jar`)
      if (frame.hitBad.length) {
        hitBad += frame.hitBad.length
        for (const item of frame.hitBad) {
          if (hitSample.length < 4 && !hitSample.includes(item)) hitSample.push(item)
        }
      }
      assert.equal(frame.overlap, 0, `${label} frame ${index} overlap area ${frame.overlap}`)
      assert.ok(frame.letterMin >= 16.5, `${label} frame ${index} letter ${frame.letterMin}px >= 16.5`)
      letterMin = Math.min(letterMin, frame.letterMin)
      gapMin = Math.min(gapMin, frame.boardTop - frame.slotBottom)
      goldSeen.add(frame.goldCues)
      if (!frame.lines.length) {
        clipped += 1
        if (clipSample.length < 4) clipSample.push(`frame ${index} painted no text`)
      }
      for (const line of frame.lines) {
        const cut = line.scroll > line.client + 1 || line.scrollH > line.clientH + 1
        const ellipsis = line.overflow === 'ellipsis' || line.rendered.includes('…') || (line.rendered.includes('...') && !line.source.includes('...'))
        const mismatch = line.rendered !== line.source || line.dom !== line.source
        const note = `${line.overflow}|${line.scroll}|${line.client}|${line.scrollH}|${line.clientH}|${line.rendered}|${line.source}`
        if (!loggedLines.has(note)) {
          loggedLines.add(note)
          console.log(
            `checkGemHintSlot line ${label} overflow=${line.overflow} scroll=${line.scroll} client=${line.client} scrollH=${line.scrollH} clientH=${line.clientH} rendered=${JSON.stringify(line.rendered)} source=${JSON.stringify(line.source)}`,
          )
        }
        seenCopy.add(line.source)
        if (cut || ellipsis || mismatch) {
          clipped += 1
          if (clipSample.length < 4) {
            clipSample.push(
              `overflow=${line.overflow} scroll=${line.scroll} client=${line.client} scrollH=${line.scrollH} clientH=${line.clientH} rendered=${JSON.stringify(line.rendered)} source=${JSON.stringify(line.source)}`,
            )
          }
        }
      }
    }
    assert.equal(goldSeen.size, 1, `${label} gold cue count changed across frames ${[...goldSeen].join(',')}`)
    assert.ok(
      seenCopy.has(EASY.gemHow) || seenCopy.has(EASY.gemTapNext),
      `${label} painted hint copy was not ${EASY.gemHow}`,
    )
    if (process.env.GEM_HINT_SHOT_DIR && width === 375) {
      mkdirSync(HINT_SHOTS, { recursive: true })
      const clip = await page.evaluate(() => {
        const slot = document.querySelector('.gem-hint-slot')?.getBoundingClientRect()
        const board = document.querySelector('.gem-board')?.getBoundingClientRect()
        if (!slot || !board) return null
        const top = Math.max(0, Math.min(slot.top, board.top) - 8)
        const bottom = Math.min(innerHeight, board.top + 48)
        return { x: 0, y: top, width: innerWidth, height: Math.max(8, bottom - top) }
      })
      if (clip) await page.screenshot({ path: join(HINT_SHOTS, '375-after.png'), clip })
    }
    const gap = Number(gapMin.toFixed(2))
    const topGap = Number(topGapMin.toFixed(2))
    const letters = Number(letterMin.toFixed(2))
    const gold = frames[0].goldCues
    if (gap < HINT_GAP_MIN) {
      const msg = `checkGemHintSlot fail ${label} frames=${frames.length} gap=${gap} < ${HINT_GAP_MIN}`
      console.log(msg)
      pending.push(msg)
    }
    if (!(topGap >= 0)) {
      const msg = `checkGemHintSlot fail ${label} frames=${frames.length} topGap=${topGap} < 0`
      console.log(msg)
      pending.push(msg)
    }
    if (clipped !== 0) {
      const msg = `checkGemHintSlot fail ${label} frames=${frames.length} gap=${gap} clipped=${clipped} ${clipSample.join(' | ')}`
      console.log(msg)
      pending.push(msg)
    }
    if (hitBad !== 0) {
      const msg = `checkGemHintSlot fail ${label} frames=${frames.length} headerHit=${hitBad} ${hitSample.join(' | ')}`
      console.log(msg)
      pending.push(msg)
    }
    if (gap >= HINT_GAP_MIN && topGap >= 0 && clipped === 0 && hitBad === 0) {
      console.log(`checkGemHintSlot ok ${label} frames=${frames.length} gap=${gap} clipped=0 topGap=${topGap} letterMin=${letters} gold=${gold}`)
    }
    await context.close()
  }
  assert.equal(pending.length, 0, pending.join('\n'))
}

const EASY_MATCH_BOARD_SIZES = [
  [360, 800],
  [375, 812],
  [390, 844],
  [412, 915],
  [430, 932],
]
const EASY_MATCH_BOARD_LINE = 'fg-ought'
const EASY_MATCH_BOARD_SEED = 0

function gemPathForWord(letters, word) {
  const size = letters.length
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [1, 1],
        [0, -1],
        [-1, 0],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ]) {
        const path = []
        let ok = true
        for (let i = 0; i < word.length; i += 1) {
          const rr = r + dr * i
          const cc = c + dc * i
          if (rr < 0 || rr >= size || cc < 0 || cc >= size || letters[rr][cc] !== word[i]) {
            ok = false
            break
          }
          path.push({ r: rr, c: cc })
        }
        if (ok && path.length === word.length) return path
      }
    }
  }
  return null
}

async function dragGemWord(page, path) {
  const firstBox = await page.locator(`[data-gem-cell][data-r="${path[0].r}"][data-c="${path[0].c}"]`).boundingBox()
  assert.ok(firstBox, 'gem cell has a box')
  await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2)
  await page.mouse.down()
  for (const cell of path.slice(1)) {
    const box = await page.locator(`[data-gem-cell][data-r="${cell.r}"][data-c="${cell.c}"]`).boundingBox()
    assert.ok(box, `gem cell ${cell.r}:${cell.c} has a box`)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 })
  }
  await page.waitForTimeout(40)
  await page.mouse.up()
}

async function openEasyMatchBoard(page, lineId = EASY_MATCH_BOARD_LINE, seed = EASY_MATCH_BOARD_SEED) {
  await openEasyMatch(page, lineId, seed)
  const puzzle = buildGemPuzzle(lineId, seed)
  for (const text of ['CLARA', 'PEAK', 'HEART', 'RIGHT']) {
    const path = gemPathForWord(puzzle.letters, text)
    assert.ok(path, `${text} is on the ${lineId} board`)
    await dragGemWord(page, path)
    await page.waitForTimeout(200)
  }
  await page.locator('.match-score').waitFor()
}

/**
 * #1033 Easy Match word-search board: grid stays inside its card, clears header/chips/counter,
 * counter stays tappable, and letter cells stay at least 44px on real phone widths.
 */
export async function checkEasyMatchBoardLayout(browser, port, errors = []) {
  const failures = []
  const fail = (line) => {
    failures.push(line)
    console.log(line)
  }

  for (const [width, height] of EASY_MATCH_BOARD_SIZES) {
    const tag = `${width}x${height}`
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: true,
      reducedMotion: 'reduce',
    })
    await context.addInitScript(
      ({ key, save }) => localStorage.setItem(key, JSON.stringify(save)),
      { key: STORAGE_KEY, save: hintSave() },
    )
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`easy-match-board ${tag} ${error}`))
    try {
      await openEasyMatchBoard(page)
    } catch (error) {
      fail(`checkEasyMatchBoardLayout fail ${tag} open ${error}`)
      await context.close()
      continue
    }

    const read = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect()
      const contentBox = (el) => {
        const rect = box(el)
        const style = getComputedStyle(el)
        const padL = Number.parseFloat(style.paddingLeft) || 0
        const padR = Number.parseFloat(style.paddingRight) || 0
        const padT = Number.parseFloat(style.paddingTop) || 0
        const padB = Number.parseFloat(style.paddingBottom) || 0
        return {
          left: rect.left + padL,
          right: rect.right - padR,
          top: rect.top + padT,
          bottom: rect.bottom - padB,
        }
      }
      const overlapArea = (a, b) => {
        const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const tall = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        return wide > 0 && tall > 0 ? wide * tall : 0
      }
      const inside = (target, frame) =>
        target.left >= frame.left &&
        target.right <= frame.right &&
        target.top >= frame.top &&
        target.bottom <= frame.bottom

      const board = document.querySelector('.gem-board')
      const scroll = document.querySelector('.gem-scroll')
      const stage = document.querySelector('.gem-stage')
      const score = document.querySelector('.match-score')
      const header = document.querySelector('header.topbar')
      const dock = document.querySelector('.match-teach-dock')
      const boardBox = box(board)
      const cardBox = contentBox(scroll)
      const stageBox = contentBox(stage)
      const scoreBox = box(score)
      const chips = [...document.querySelectorAll('.match-teach-chip')]
      const cells = [...document.querySelectorAll('[data-gem-cell]')]
      const say = document.querySelector('.match-teach-say')
      const chipLabel = document.querySelector('.match-teach-label')

      const overlaps = {
        score: overlapArea(boardBox, scoreBox),
        header: header ? overlapArea(boardBox, box(header)) : 0,
        dock: dock ? overlapArea(boardBox, box(dock)) : 0,
        chips: chips.map((chip) => overlapArea(boardBox, box(chip))),
      }
      const cellOverlaps = cells.map((cell) => ({
        score: overlapArea(box(cell), scoreBox),
        min: Math.min(box(cell).width, box(cell).height),
      }))
      const cellMin = cellOverlaps.length ? Math.min(...cellOverlaps.map((row) => row.min)) : 0
      const sayFont = say ? Number.parseFloat(getComputedStyle(say).fontSize) : 0
      const chipFont = chipLabel ? Number.parseFloat(getComputedStyle(chipLabel).fontSize) : 0
      const easyTextMin = Math.min(sayFont || Infinity, chipFont || Infinity)

      const cx = scoreBox.left + scoreBox.width / 2
      const cy = scoreBox.top + scoreBox.height / 2
      const hit = document.elementFromPoint(cx, cy)
      const counterHitOk = Boolean(hit && (hit === score || score.contains(hit)))
      const counterInView =
        scoreBox.top >= 0 && scoreBox.left >= 0 && scoreBox.bottom <= innerHeight && scoreBox.right <= innerWidth

      return {
        insideCard: inside(boardBox, cardBox),
        boardTopFlushStage: boardBox.top === stageBox.top,
        gapScore: scoreBox.top - boardBox.bottom,
        overlaps,
        cellMin,
        cellScoreOverlap: cellOverlaps.reduce((max, row) => Math.max(max, row.score), 0),
        easyTextMin,
        counterHitOk,
        counterInView,
        rects: {
          board: boardBox,
          card: cardBox,
          stage: stageBox,
          score: scoreBox,
        },
      }
    })

    if (!read.insideCard) fail(`checkEasyMatchBoardLayout fail ${tag} board outside card`)
    if (!read.boardTopFlushStage) fail(`checkEasyMatchBoardLayout fail ${tag} boardTop ${read.rects.board.top} stageTop ${read.rects.stage.top}`)
    if (read.overlaps.score !== 0) fail(`checkEasyMatchBoardLayout fail ${tag} board/score overlap ${read.overlaps.score}`)
    if (read.cellScoreOverlap !== 0) fail(`checkEasyMatchBoardLayout fail ${tag} cell/score overlap ${read.cellScoreOverlap}`)
    if (read.overlaps.header !== 0) fail(`checkEasyMatchBoardLayout fail ${tag} board/header overlap ${read.overlaps.header}`)
    if (read.overlaps.dock !== 0) fail(`checkEasyMatchBoardLayout fail ${tag} board/dock overlap ${read.overlaps.dock}`)
    if (read.overlaps.chips.some((area) => area !== 0)) {
      fail(`checkEasyMatchBoardLayout fail ${tag} board/chip overlap ${read.overlaps.chips.join(',')}`)
    }
    if (read.gapScore < 0) fail(`checkEasyMatchBoardLayout fail ${tag} gapScore ${read.gapScore}`)
    if (!read.counterInView) fail(`checkEasyMatchBoardLayout fail ${tag} counter off-screen`)
    if (!read.counterHitOk) fail(`checkEasyMatchBoardLayout fail ${tag} counter covered`)
    if (!(read.cellMin >= 44)) fail(`checkEasyMatchBoardLayout fail ${tag} cellMin ${read.cellMin}`)
    if (!(read.easyTextMin >= 13)) fail(`checkEasyMatchBoardLayout fail ${tag} easyText ${read.easyTextMin}`)

    if (!failures.some((line) => line.includes(` ${tag} `))) {
      const b = read.rects.board
      const c = read.rects.card
      const s = read.rects.score
      console.log(
        `checkEasyMatchBoardLayout ok ${tag} board=${JSON.stringify({ left: b.left, top: b.top, right: b.right, bottom: b.bottom })} card=${JSON.stringify({ left: c.left, top: c.top, right: c.right, bottom: c.bottom })} score=${JSON.stringify({ left: s.left, top: s.top, right: s.right, bottom: s.bottom })} gapScore=${read.gapScore} cellMin=${read.cellMin} easyTextMin=${read.easyTextMin}`,
      )
    }
    await context.close()
  }

  for (const line of failures) errors.push(line)
  assert.equal(failures.length, 0, failures.join('\n'))
}

const MATCH_STAR_SIZES = [
  [360, 800],
  [430, 932],
]
const MATCH_STAR_LINE = 'fg-ought'
const MATCH_STAR_SEED = 0
const MATCH_STAR_SETTLE_MS = 2600

function matchStarSave(extra = {}) {
  const held = EASY_LINE_ORDER.slice(0, EASY_LINE_ORDER.indexOf(MATCH_STAR_LINE))
  const base = hintSave()
  return {
    ...base,
    progress: { ...base.progress, held, easyTaught: held, easyHeld: held, taught: held, ...extra },
  }
}

async function newMatchStarContext(browser, port, width, height, save, reducedMotion = 'no-preference') {
  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: true,
    reducedMotion,
  })
  await context.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value))
      const real = performance.now.bind(performance)
      let skew = 0
      performance.now = () => real() + skew
      window.__matchClockSkew = (ms) => {
        skew += ms
      }
    },
    { key: STORAGE_KEY, value: save },
  )
  return context
}

/** A straight 3-cell swipe that touches no lesson or bonus word, so it can only be a miss. */
function missSwipePaths(puzzle) {
  const used = new Set()
  for (const trail of Object.values(puzzle.paths)) {
    for (const cell of trail) used.add(`${cell.r}:${cell.c}`)
  }
  const size = puzzle.letters.length
  const out = []
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const path = [0, 1, 2].map((i) => ({ r: r + dr * i, c: c + dc * i }))
        if (path.some((cell) => cell.r < 0 || cell.r >= size || cell.c < 0 || cell.c >= size)) continue
        if (path.some((cell) => used.has(`${cell.r}:${cell.c}`))) continue
        if (matchGemWord(path, puzzle, []) || matchBonusWord(path, puzzle, [])) continue
        out.push(path)
      }
    }
  }
  assert.ok(out.length >= 4, 'the board has a straight 3-cell swipe that can only be a miss')
  return out
}

async function startMatchStarSampler(page) {
  await page.evaluate((settleMs) => {
    const state = { frames: 0, fails: [], winAt: 0, done: false, litSeq: [], starMin: 999, textCount: 0 }
    window.__starFrames = state
    const overlaps = (a, b) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0
    const visible = (el) => {
      const style = getComputedStyle(el)
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
    }
    const frame = () => {
      if (state.done) return
      const root = document.querySelector('.play.is-gem-search.is-win')
      if (root) {
        if (!state.winAt) state.winAt = Date.now()
        const board = root.querySelector('.gem-board')?.getBoundingClientRect()
        const stars = [...root.querySelectorAll('[data-match-star]')].map((el, i) => ({
          name: `star${i + 1}`,
          rect: el.getBoundingClientRect(),
        }))
        const texts = []
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const label = node.textContent.trim()
          const el = node.parentElement
          if (!label || !el || el.closest('.gem-board') || !visible(el)) continue
          const range = document.createRange()
          range.selectNodeContents(node)
          const rect = range.getBoundingClientRect()
          if (rect.width < 1 || rect.height < 1) continue
          texts.push({ name: label.slice(0, 22), rect, el })
        }
        state.frames += 1
        state.textCount = Math.max(state.textCount, texts.length)
        const lit = root.querySelectorAll('[data-match-star="lit"]').length
        if (state.litSeq[state.litSeq.length - 1] !== lit) state.litSeq.push(lit)
        const note = (kind, a, b) => {
          if (state.fails.length < 8) state.fails.push(`${kind} ${a} x ${b} at ${Date.now() - state.winAt}ms`)
        }
        for (const star of stars) {
          state.starMin = Math.min(state.starMin, star.rect.width, star.rect.height)
          if (board && overlaps(star.rect, board)) note('star/board', star.name, 'board')
          for (const text of texts) if (overlaps(star.rect, text.rect)) note('star/text', star.name, text.name)
        }
        for (let i = 0; i < stars.length; i += 1) {
          for (let j = i + 1; j < stars.length; j += 1) {
            if (overlaps(stars[i].rect, stars[j].rect)) note('star/star', stars[i].name, stars[j].name)
          }
        }
        for (let i = 0; i < texts.length; i += 1) {
          if (board && overlaps(texts[i].rect, board)) note('text/board', texts[i].name, 'board')
          for (let j = i + 1; j < texts.length; j += 1) {
            if (texts[i].el === texts[j].el) continue
            if (overlaps(texts[i].rect, texts[j].rect)) note('text/text', texts[i].name, texts[j].name)
          }
        }
        if (Date.now() - state.winAt > settleMs) state.done = true
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }, MATCH_STAR_SETTLE_MS)
}

async function readMatchStarEndCard(page, line) {
  return page.evaluate(
    ({ key, line }) => {
      const goldTone = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const shown = (el) => {
        const style = getComputedStyle(el)
        const box = el.getBoundingClientRect()
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && box.width > 1 && box.height > 1
      }
      const root = document.querySelector('.play.is-gem-search.is-win')
      const rows = [...document.querySelectorAll('[data-match-stars]')]
      const row = root?.querySelector('[data-match-stars]') ?? null
      const goldNames = []
      for (const el of document.body.querySelectorAll('*')) {
        if (el.closest('.gem-board') || !shown(el)) continue
        const style = getComputedStyle(el)
        const paint = [style.backgroundColor, style.backgroundImage, style.boxShadow, style.filter, style.fill, style.stroke]
        if (paint.some(goldTone)) {
          const cls = String(el.getAttribute('class') || '').split(/\s+/).filter(Boolean).slice(0, 4).join('.')
          goldNames.push(`${el.tagName.toLowerCase()}.${cls}`)
        }
      }
      const starGold = row
        ? [row, ...row.querySelectorAll('*')].filter((el) => {
            const style = getComputedStyle(el)
            return [
              style.backgroundColor, style.backgroundImage, style.boxShadow, style.filter, style.fill, style.stroke,
              style.color, style.borderTopColor, style.borderBottomColor, style.outlineColor,
            ].some(goldTone)
          }).length
        : -1
      const taps = row ? [...row.querySelectorAll('button, a, [role="button"], [tabindex], input')] : []
      const tapMin = taps.length
        ? Math.min(...taps.flatMap((el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]))
        : null
      const dock = [...document.querySelectorAll('.play.is-gem-search.is-win .cta-dock .btn')]
      const dockMin = dock.length
        ? Math.min(...dock.flatMap((el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]))
        : 0
      let saved = null
      try {
        saved = JSON.parse(localStorage.getItem(key) || '{}').progress?.matchStars?.[line] ?? null
      } catch {
        saved = null
      }
      return {
        rows: rows.length,
        rowsInCard: root ? root.querySelectorAll('[data-match-stars]').length : 0,
        count: row ? Number(row.getAttribute('data-match-stars')) : -1,
        litAttr: row ? Number(row.getAttribute('data-lit')) : -1,
        lit: root ? root.querySelectorAll('[data-match-star="lit"]').length : -1,
        slots: root ? root.querySelectorAll('[data-match-star]').length : -1,
        quiet: row
          ? row.getAttribute('aria-hidden') === 'true' &&
            !row.hasAttribute('aria-label') &&
            !row.hasAttribute('title') &&
            row.querySelectorAll('[aria-label], [title], title, desc, text').length === 0 &&
            row.textContent.trim() === ''
          : false,
        starPx: root ? Math.min(...[...root.querySelectorAll('[data-match-star]')].map((el) => el.getBoundingClientRect().width)) : 0,
        tapCount: taps.length,
        tapMin,
        dockMin,
        gold: goldNames,
        starGold,
        animation: row ? getComputedStyle(row.querySelector('[data-match-star="lit"]') ?? row).animationName : 'none',
        saved,
      }
    },
    { key: STORAGE_KEY, line },
  )
}

async function playMatchStarRun(page, spec) {
  const { misses = 0, slow = false } = spec
  const puzzle = buildGemPuzzle(MATCH_STAR_LINE, spec.round)
  const { MATCH_PAR_MS } = await import('../src/lib/matchStars.ts').catch(() => ({ MATCH_PAR_MS: 90000 }))
  await page.locator('.gem-board').waitFor()
  const letters = await page.evaluate(() => {
    const out = []
    for (const cell of document.querySelectorAll('[data-gem-cell]')) {
      const r = Number(cell.getAttribute('data-r'))
      const c = Number(cell.getAttribute('data-c'))
      out[r] ??= []
      out[r][c] = cell.textContent.trim()
    }
    return out.map((row) => row.join(''))
  })
  assert.deepEqual(letters, puzzle.letters.map((row) => row.join('')), `${spec.name} board is the deal for round ${spec.round}`)
  await startMatchStarSampler(page)
  const misspaths = misses > 0 ? missSwipePaths(puzzle) : []
  for (let i = 0; i < misses; i += 1) {
    await dragGemWord(page, misspaths[(i * 7) % misspaths.length])
    await page.locator('.miss-banner').waitFor({ timeout: 3000 })
    await page.waitForTimeout(520)
  }
  for (const [index, word] of puzzle.words.entries()) {
    const path = gemPathForWord(puzzle.letters, word.text)
    assert.ok(path, `${word.text} is on the ${MATCH_STAR_LINE} board`)
    if (slow && index === puzzle.words.length - 1) await page.evaluate((ms) => window.__matchClockSkew(ms), MATCH_PAR_MS + 1000)
    await dragGemWord(page, path)
    await page.waitForTimeout(250)
  }
  await page.waitForFunction(() => window.__starFrames?.done === true, null, { timeout: 25000 })
  const frames = await page.evaluate(() => window.__starFrames)
  return { frames, end: await readMatchStarEndCard(page, MATCH_STAR_LINE) }
}

async function readMatchHomeTile(page) {
  return page.evaluate(() => {
    const tile = document.querySelector('.easy-home-steps li:nth-child(2)')
    const rows = tile ? [...tile.querySelectorAll('[data-match-stars]')] : []
    return {
      tileRows: rows.length,
      pageRows: document.querySelectorAll('[data-match-stars]').length,
      lit: rows[0] ? rows[0].querySelectorAll('[data-match-star="lit"]').length : -1,
      count: rows[0] ? Number(rows[0].getAttribute('data-match-stars')) : -1,
      quiet: rows[0]
        ? rows[0].getAttribute('aria-hidden') === 'true' &&
          !rows[0].hasAttribute('aria-label') &&
          rows[0].textContent.trim() === ''
        : false,
      starMin: rows[0] ? Math.min(...[...rows[0].querySelectorAll('[data-match-star]')].map((el) => el.getBoundingClientRect().width)) : 0,
      label: (tile?.querySelector('.easy-coach-step')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    }
  })
}

/**
 * Pure star thresholds. One named par constant, no tolerance bands: par itself is 3 stars,
 * one millisecond over is 2. Also the save side: normalize keeps only 1-3, and a saved best only rises.
 */
export async function checkMatchStarsThresholds(errors = []) {
  const failures = []
  const fail = (line) => {
    failures.push(line)
    console.log(line)
    errors.push(line)
  }
  let mod = null
  try {
    mod = await import('../src/lib/matchStars.ts')
  } catch (error) {
    fail(`checkMatchStarsThresholds fail src/lib/matchStars.ts is missing: ${String(error).split('\n')[0]}`)
  }
  if (mod) {
    const { MATCH_PAR_MS, matchStars } = mod
    if (!Number.isInteger(MATCH_PAR_MS) || !(MATCH_PAR_MS > 0)) fail(`checkMatchStarsThresholds fail MATCH_PAR_MS is not a positive whole number: ${MATCH_PAR_MS}`)
    if (typeof matchStars !== 'function') fail('checkMatchStarsThresholds fail matchStars is not exported')
    if (Number.isInteger(MATCH_PAR_MS) && typeof matchStars === 'function') {
      const rows = [
        ['finish, 3 misses', 3, 1, 1],
        ['finish, 3 misses, fast', 3, MATCH_PAR_MS, 1],
        ['finish, 9 misses', 9, 0, 1],
        ['2 misses', 2, 1, 2],
        ['2 misses at par', 2, MATCH_PAR_MS, 2],
        ['2 misses past par', 2, MATCH_PAR_MS + 1, 2],
        ['1 miss under par', 1, MATCH_PAR_MS - 1, 2],
        ['1 miss way under par', 1, 1, 2],
        ['0 misses at par exactly', 0, MATCH_PAR_MS, 3],
        ['0 misses one under par', 0, MATCH_PAR_MS - 1, 3],
        ['0 misses instant', 0, 0, 3],
        ['0 misses one past par', 0, MATCH_PAR_MS + 1, 2],
        ['0 misses far past par', 0, MATCH_PAR_MS * 10, 2],
      ]
      for (const [name, misses, elapsed, want] of rows) {
        const got = matchStars(misses, elapsed)
        if (got !== want) fail(`checkMatchStarsThresholds fail ${name}: misses=${misses} elapsed=${elapsed} got=${got} want=${want}`)
      }
      const source = readFileSync(new URL('../src/lib/matchStars.ts', import.meta.url), 'utf8')
      const declared = source.match(/export const MATCH_PAR_MS\b/g) ?? []
      if (declared.length !== 1) fail(`checkMatchStarsThresholds fail MATCH_PAR_MS is declared ${declared.length} times in matchStars.ts`)
      const play = readFileSync(new URL('../src/components/challenges/GemSearchPlay.tsx', import.meta.url), 'utf8')
      if (!/from '\.\.\/\.\.\/lib\/matchStars'/.test(play)) fail('checkMatchStarsThresholds fail GemSearchPlay does not score through lib/matchStars')
      if (/\b90_?000\b/.test(play)) fail('checkMatchStarsThresholds fail GemSearchPlay carries its own par number')
    }
  }
  const kept = normalizeProgress({ ...emptyProgress(), matchStars: { [MATCH_STAR_LINE]: 3, odd: 7, zero: 0, two: 2 } })
  if (JSON.stringify(Object.entries(kept.matchStars ?? {}).sort()) !== JSON.stringify([[MATCH_STAR_LINE, 3], ['two', 2]])) {
    fail(`checkMatchStarsThresholds fail save keeps ${JSON.stringify(kept.matchStars ?? null)}, want only the 1-3 entries`)
  }
  if (normalizeProgress({ ...emptyProgress() }).matchStars !== undefined) fail('checkMatchStarsThresholds fail an empty save grew a matchStars map')
  const raise = [
    [undefined, 2, 2],
    [1, 3, 3],
    [3, 1, 3],
    [2, 2, 2],
  ]
  for (const [saved, next, want] of raise) {
    const got = bestStars(saved, next)
    if (got !== want) fail(`checkMatchStarsThresholds fail best stars saved=${saved} next=${next} got=${got} want=${want}`)
  }
  if (failures.length === 0) {
    console.log(`checkMatchStarsThresholds ok par=${mod.MATCH_PAR_MS} rows=13 save=1-3-only raiseOnly=4`)
  }
  assert.equal(failures.length, 0, failures.join('\n'))
}

/**
 * Easy Match end card at 360x800 and 430x932. A scripted run finishes the board; the card has exactly one star
 * row with the right filled count, no new words, silver stars beside exactly one gold button, and no star
 * or end-card text rect overlaps the board or another rect on any frame of the pop. A saved best only rises.
 */
export async function checkEasyMatchStars(browser, port, errors = []) {
  const failures = []
  const fail = (line) => {
    failures.push(line)
    console.log(line)
    errors.push(line)
  }
  for (const [width, height] of MATCH_STAR_SIZES) {
    const tag = `${width}x${height}`
    const full = width === 360
    const plan = full
      ? [
          { name: 'three-misses', misses: 3, slow: false, want: 1 },
          { name: 'perfect', misses: 0, slow: false, want: 3 },
          { name: 'past-par', misses: 0, slow: true, want: 2 },
          { name: 'one-miss', misses: 1, slow: false, want: 2 },
        ]
      : [
          { name: 'perfect', misses: 0, slow: false, want: 3 },
          { name: 'past-par', misses: 0, slow: true, want: 2 },
        ]
    const context = await newMatchStarContext(browser, port, width, height, matchStarSave())
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`easy-match-stars ${tag} ${error}`))
    let best = 0
    try {
      await page.goto(withPlaytest1(`/?gemSeed=${MATCH_STAR_SEED}`))
      await page.getByRole('main', { name: 'Home' }).waitFor()
      await page.locator('.easy-home-steps li:nth-child(2) .easy-coach-step').click()
      for (const [index, spec] of plan.entries()) {
        const run = await playMatchStarRun(page, { ...spec, round: MATCH_STAR_SEED + index })
        const { frames, end } = run
        const label = `${tag} run=${spec.name}`
        best = Math.max(best, spec.want)
        const bad = []
        if (end.rows !== 1) bad.push(`star rows on the page ${end.rows}, want exactly 1`)
        if (end.rowsInCard !== 1) bad.push(`star rows on the end card ${end.rowsInCard}, want exactly 1`)
        if (end.slots !== 3) bad.push(`star slots ${end.slots}, want 3`)
        if (end.lit !== spec.want) bad.push(`filled stars ${end.lit}, want ${spec.want}`)
        if (end.count !== spec.want || end.litAttr !== spec.want) bad.push(`row says ${end.count}/${end.litAttr}, want ${spec.want}`)
        if (!end.quiet) bad.push('star row carries words, a label or a tooltip')
        if (end.tapCount > 0 && !(end.tapMin >= 44)) bad.push(`star tap target ${end.tapMin}px, want 44`)
        if (!(end.dockMin >= 44)) bad.push(`end card button ${end.dockMin}px, want 44`)
        if (end.gold.length !== 1 || !/btn\.primary/.test(end.gold[0] ?? '')) bad.push(`gold elements ${end.gold.length}: ${end.gold.join(' | ')}, want exactly the Lock In next button`)
        if (end.starGold !== 0) bad.push(`gold paint on the stars ${end.starGold}`)
        if (end.saved !== best) bad.push(`saved best ${end.saved}, want ${best}`)
        if (frames.frames < 20) bad.push(`only ${frames.frames} frames sampled`)
        if (frames.fails.length) bad.push(`overlap ${frames.fails.join('; ')}`)
        const steps = frames.litSeq.join('>')
        const wantSteps = Array.from({ length: spec.want + 1 }, (_, n) => n).join('>')
        if (steps !== wantSteps) bad.push(`stars popped ${steps}, want one at a time ${wantSteps}`)
        if (!(end.starPx >= 24)) bad.push(`star size at rest ${end.starPx}px, want 24 or more`)
        if (bad.length) fail(`checkEasyMatchStars fail ${label} ${bad.join(' ; ')}`)
        else {
          console.log(
            `checkEasyMatchStars ok ${label} stars=${spec.want} rows=${end.rows} filled=${end.lit} pop=${steps} frames=${frames.frames} texts=${frames.textCount} overlaps=0 gold=${end.gold.length} starGold=${end.starGold} starPx=${Math.round(end.starPx)} tapMin=${end.tapMin ?? 'none'} dockMin=${Math.round(end.dockMin)} saved=${end.saved}`,
          )
        }
        if (index < plan.length - 1) {
          await page.locator('[data-match-again]').click()
          await page.locator('.gem-board').waitFor()
          await page.waitForFunction(() => !document.querySelector('.play.is-gem-search.is-win'))
        }
      }
      await page.locator('.play.is-gem-search.is-win .cta-dock').getByRole('button', { name: EASY.home, exact: true }).click()
      await page.getByRole('main', { name: 'Home' }).waitFor()
      for (const phase of ['home', 'reload']) {
        if (phase === 'reload') {
          await page.reload()
          await page.getByRole('main', { name: 'Home' }).waitFor()
        }
        const tile = await readMatchHomeTile(page)
        const wrong = []
        if (tile.tileRows !== 1) wrong.push(`tile star rows ${tile.tileRows}, want exactly 1`)
        if (tile.pageRows !== 1) wrong.push(`page star rows ${tile.pageRows}, want exactly 1`)
        if (tile.lit !== best || tile.count !== best) wrong.push(`tile stars ${tile.lit}/${tile.count}, want best ${best}`)
        if (!tile.quiet) wrong.push('tile star row carries words or a label')
        if (wrong.length) fail(`checkEasyMatchStars fail ${tag} ${phase} ${wrong.join(' ; ')}`)
        else console.log(`checkEasyMatchStars ok ${tag} ${phase} best=${best} tileRows=${tile.tileRows} pageRows=${tile.pageRows} label=${JSON.stringify(tile.label)}`)
      }
    } catch (error) {
      fail(`checkEasyMatchStars fail ${tag} ${String(error).split('\n').slice(0, 3).join(' / ')}`)
    }
    await context.close()
  }

  const reduced = await newMatchStarContext(browser, port, 360, 800, matchStarSave(), 'reduce')
  const reducedPage = await reduced.newPage()
  reducedPage.on('pageerror', (error) => errors.push(`easy-match-stars reduced ${error}`))
  try {
    await reducedPage.goto(withPlaytest1(`/?gemSeed=${MATCH_STAR_SEED}`))
    await reducedPage.getByRole('main', { name: 'Home' }).waitFor()
    await reducedPage.locator('.easy-home-steps li:nth-child(2) .easy-coach-step').click()
    const run = await playMatchStarRun(reducedPage, { name: 'reduced', misses: 0, slow: false, round: MATCH_STAR_SEED })
    const bad = []
    if (run.end.rows !== 1 || run.end.lit !== 3) bad.push(`rows ${run.end.rows} filled ${run.end.lit}, want 1 and 3`)
    if (run.end.animation !== 'none') bad.push(`star still animates (${run.end.animation}) with reduced motion`)
    if (run.frames.litSeq.length > 2 || run.frames.litSeq[run.frames.litSeq.length - 1] !== 3) bad.push(`stars did not show at once: ${run.frames.litSeq.join('>')}`)
    if (run.frames.fails.length) bad.push(`overlap ${run.frames.fails.join('; ')}`)
    if (bad.length) fail(`checkEasyMatchStars fail reduced-motion 360x800 ${bad.join(' ; ')}`)
    else console.log(`checkEasyMatchStars ok reduced-motion 360x800 filled=${run.end.lit} animation=${run.end.animation} pop=${run.frames.litSeq.join('>')}`)
  } catch (error) {
    fail(`checkEasyMatchStars fail reduced-motion 360x800 ${String(error).split('\n').slice(0, 3).join(' / ')}`)
  }
  await reduced.close()
  assert.equal(failures.length, 0, failures.join('\n'))
}

/** The Home Match tile shows the saved best stars after a reload: one star row, on that tile only. */
export async function checkEasyMatchHomeStars(browser, port, errors = []) {
  const failures = []
  const fail = (line) => {
    failures.push(line)
    console.log(line)
    errors.push(line)
  }
  for (const [width, height] of MATCH_STAR_SIZES) {
    const tag = `${width}x${height}`
    for (const best of [2, 3]) {
      const context = await newMatchStarContext(browser, port, width, height, matchStarSave({ matchStars: { [MATCH_STAR_LINE]: best } }))
      const page = await context.newPage()
      page.on('pageerror', (error) => errors.push(`easy-match-home-stars ${tag} ${error}`))
      try {
        await page.goto(withPlaytest1('/'))
        await page.getByRole('main', { name: 'Home' }).waitFor()
        for (const phase of ['open', 'reload']) {
          if (phase === 'reload') {
            await page.reload()
            await page.getByRole('main', { name: 'Home' }).waitFor()
          }
          const tile = await readMatchHomeTile(page)
          const wrong = []
          if (tile.tileRows !== 1) wrong.push(`tile star rows ${tile.tileRows}, want exactly 1`)
          if (tile.pageRows !== 1) wrong.push(`page star rows ${tile.pageRows}, want exactly 1`)
          if (tile.lit !== best || tile.count !== best) wrong.push(`tile stars ${tile.lit}/${tile.count}, want ${best}`)
          if (!tile.quiet) wrong.push('tile star row carries words or a label')
          if (!(tile.starMin >= 13)) wrong.push(`tile star ${tile.starMin}px`)
          if (wrong.length) fail(`checkEasyMatchHomeStars fail ${tag} best=${best} ${phase} ${wrong.join(' ; ')}`)
          else console.log(`checkEasyMatchHomeStars ok ${tag} best=${best} ${phase} tileRows=${tile.tileRows} pageRows=${tile.pageRows} filled=${tile.lit} starPx=${tile.starMin}`)
        }
      } catch (error) {
        fail(`checkEasyMatchHomeStars fail ${tag} best=${best} ${String(error).split('\n').slice(0, 3).join(' / ')}`)
      }
      await context.close()
    }
    const bare = await newMatchStarContext(browser, port, width, height, matchStarSave())
    const barePage = await bare.newPage()
    try {
      await barePage.goto(withPlaytest1('/'))
      await barePage.getByRole('main', { name: 'Home' }).waitFor()
      const tile = await readMatchHomeTile(barePage)
      if (tile.pageRows !== 0) fail(`checkEasyMatchHomeStars fail ${tag} no saved stars but the page shows ${tile.pageRows} star rows`)
      else console.log(`checkEasyMatchHomeStars ok ${tag} unplayed pageRows=0`)
    } catch (error) {
      fail(`checkEasyMatchHomeStars fail ${tag} unplayed ${String(error).split('\n').slice(0, 3).join(' / ')}`)
    }
    await bare.close()
  }
  assert.equal(failures.length, 0, failures.join('\n'))
}

/**
 * 1.4.574 (#933). Live sweep at 375, 390 and 412: camera on, banked sparks, four neighbour lamps,
 * seats 600,88 | 464,224 | 464,360 | 464,768 | 600,904, love stages 2–7. The header glyph copy
 * never shows. NW_LAMP_CARD_573=1 restores the 1.4.573 card height, which fails this check.
 */
async function checkCompactLampCard(browser, port, errors) {
  const onlySize = process.env.NW_COMPACT_SIZE
  const onlySeat = process.env.NW_COMPACT_SEAT
  const tall = process.env.NW_LAMP_CARD_573 === '1'
  const clipFails = []
  for (const [width, height] of COMPACT_SIZES) {
    const label = `${width}x${height}`
    if (onlySize && onlySize !== label) continue
    const stats = blankCompact()
    let waved = false
    for (const seat of COMPACT_SEATS) {
      const seatKey = `${seat.cx},${seat.cy}`
      if (onlySeat && onlySeat !== seatKey) continue
      const where = `${label} seat ${seatKey}`
      const { context, page } = await openMap(browser, port, width, height, 'a2', { motion: true, search: GLYPH_LIVE_SEARCH })
      page.on('pageerror', (error) => errors.push(`compact ${where} ${error}`))
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`compact ${where} ${msg.text()}`)
      })
      if (tall) await page.evaluate(() => document.documentElement.classList.add('is-lamp-card-573'))
      await glyphSetup(page)
      await page.evaluate(() => { window.__compactLines = true })
      await assertGlyphCamera(page, where)
      const rings = await page.evaluate(() =>
        [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((ring) => ({ cx: Number(ring.getAttribute('cx')), cy: Number(ring.getAttribute('cy')) })),
      )
      for (const want of COMPACT_SEATS) {
        assert.ok(rings.some((ring) => ring.cx === want.cx && ring.cy === want.cy), `${where} seat ${want.cx},${want.cy} is live ${JSON.stringify(rings)}`)
      }
      const sparks = await page.evaluate(() => Number((document.body.innerText.match(/(\d+)\s*\n?\s*Sparks/) || [])[1] || 0))
      assert.ok(sparks >= 95, `${where} starts with banked sparks (${sparks})`)
      const others = COMPACT_SEATS.filter((other) => other !== seat)
      for (const [index, other] of others.entries()) {
        await glyphPlantAt(page, COMPACT_NEIGHBORS[index], other, where)
      }
      assert.equal(await page.locator('.defend-pad').count(), 4, `${where} four neighbour lamps`)
      await glyphPlantAt(page, 'love', seat, where)
      assert.equal(await page.locator('.defend-pad[data-tower-type="love"]').count(), 1, `${where} Love is planted`)
      for (let step = 0; step < 2; step += 1) await compactBuy(page, where, step)
      for (let stage = 2; stage <= 7; stage += 1) {
        const frames = await compactPop(page)
        const n = eatCompact(stats, frames)
        const placedBad = frames.filter((frame) => frame.card && (frame.header || (frame.glyph && glyphArea(frame.glyph, frame.card) > 0)))
        if (placedBad.length) {
          const worst = placedBad.reduce((best, frame) => Math.max(best, frame.glyph ? glyphArea(frame.glyph, frame.card) : 0), 0)
          console.log(`checkCompactLampCard place ${where} love@${stage} headerFrames=${placedBad.filter((frame) => frame.header).length} overlap=${worst.toFixed(1)}px2`)
        }
        assert.ok(n >= 8, `${where} love@${stage} sampled ${n} card frames`)
        const shown = await page.evaluate(() => document.querySelector('.defend-pad[data-tower-type="love"] .lamp-upgrade-glyph[data-glyph-variant="map"]')?.getAttribute('data-glyph-stage'))
        assert.equal(shown, String(stage), `${where} card opened on love@${stage}`)
        await compactGold(page, stats, `${where} love@${stage}`)
        await compactFonts(page, `${where} love@${stage}`)
        if (process.env.NW_REASON_SHOT === '1' && width === 375 && seat.cx === 464 && seat.cy === 360 && (stage === 4 || stage === 7)) {
          const dir = process.env.NW_REASON_SHOT_DIR || join(tmpdir(), 'nw-reason-shots')
          mkdirSync(dir, { recursive: true })
          const clip = await page.evaluate(() => {
            const card = document.querySelector('.defend-tower-card')?.getBoundingClientRect()
            if (!card) return null
            const left = Math.max(0, card.left - 8)
            const top = Math.max(0, card.top - 8)
            const right = Math.min(innerWidth, card.right + 8)
            const bottom = Math.min(innerHeight, card.bottom + 8)
            return { x: left, y: top, width: Math.max(8, right - left), height: Math.max(8, bottom - top) }
          })
          if (clip) await page.screenshot({ path: join(dir, `375-love-${stage}.png`), clip })
        }
        if (process.env.NW_COMPACT_SHOT === '1' && width === 375 && seat.cx === 464 && seat.cy === 768 && stage === 4) {
          const dir = process.env.NW_COMPACT_SHOT_DIR || join(tmpdir(), 'nw-compact-shots')
          mkdirSync(dir, { recursive: true })
          const name = tall ? '375-love4-before' : '375-love4-after'
          await page.screenshot({ path: join(dir, `${name}.png`) })
          const clip = await page.evaluate(() => {
            const card = document.querySelector('.defend-tower-card')?.getBoundingClientRect()
            const glyph = document.querySelector('.defend-pad[data-tower-type="love"] .lamp-upgrade-glyph[data-glyph-variant="map"]')?.getBoundingClientRect()
            if (!card) return null
            const left = Math.max(0, Math.min(card.left, glyph?.left ?? card.left) - 12)
            const top = Math.max(0, Math.min(card.top, glyph?.top ?? card.top) - 12)
            const right = Math.min(innerWidth, Math.max(card.right, glyph?.right ?? card.right) + 12)
            const bottom = Math.min(innerHeight, Math.max(card.bottom, glyph?.bottom ?? card.bottom) + 16)
            return { x: left, y: top, width: Math.max(8, right - left), height: Math.max(8, bottom - top) }
          })
          if (clip) await page.screenshot({ path: join(dir, `${name}-crop.png`), clip })
        }
        if (stage < 7) await compactBuy(page, where, stage)
      }
      if (!waved && seat.cx === 464 && seat.cy === 768 && process.env.NW_COMPACT_SKIP_WAVE !== '1') {
        if (await page.locator('.defend-tower-card').count()) {
          await page.keyboard.press('Escape')
          await page.locator('.defend-tower-card').waitFor({ state: 'detached' })
        }
        await page.locator('.defend-go').click()
        await page.waitForSelector('.easy-walker, [data-walker-id]', { state: 'attached', timeout: 20_000 })
        const waveFrames = await compactPop(page)
        const waveN = eatCompact(stats, waveFrames)
        const waveBad = waveFrames.filter((frame) => frame.card && (frame.header || (frame.glyph && glyphArea(frame.glyph, frame.card) > 0)))
        if (waveBad.length) {
          const worst = waveBad.reduce((best, frame) => Math.max(best, frame.glyph ? glyphArea(frame.glyph, frame.card) : 0), 0)
          console.log(`checkCompactLampCard place ${where} mid-wave headerFrames=${waveBad.filter((frame) => frame.header).length} overlap=${worst.toFixed(1)}px2`)
        }
        assert.ok(waveN >= 8, `${where} mid-wave sampled ${waveN} card frames`)
        await page.locator('.defend-raider.is-easy-cue').waitFor({ timeout: 8_000 }).catch(() => {})
        await compactGold(page, stats, `${where} mid-wave`)
        await page.keyboard.press('Escape')
        await page.locator('.defend-tower-card').waitFor({ state: 'detached' })
        const started = Date.now()
        while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
          const cue = await page.evaluate(() => {
            const face = document.querySelector('.defend-raider.is-easy-cue')
            if (!face) return null
            const id = face.getAttribute('data-walker-id')
            const tap = document.querySelector(`[data-walker-tap="${id}"]`)
            if (!tap) return null
            const box = tap.getBoundingClientRect()
            const x = box.x + box.width / 2
            const y = box.y + box.height / 2
            const node = document.elementFromPoint(x, y)
            if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
            return { x, y }
          })
          if (cue) await page.mouse.click(cue.x, cue.y)
          await page.waitForTimeout(80)
        }
        await page.locator('.defend-page.is-boost').waitFor()
        await page.locator('.defend-continue').waitFor()
        await page.waitForTimeout(400)
        const clearFrames = await compactPop(page)
        const clearN = eatCompact(stats, clearFrames)
        const clearBad = clearFrames.filter((frame) => frame.card && (frame.header || (frame.glyph && glyphArea(frame.glyph, frame.card) > 0)))
        if (clearBad.length) {
          const worst = clearBad.reduce((best, frame) => Math.max(best, frame.glyph ? glyphArea(frame.glyph, frame.card) : 0), 0)
          console.log(`checkCompactLampCard place ${where} clear-row headerFrames=${clearBad.filter((frame) => frame.header).length} overlap=${worst.toFixed(1)}px2`)
        }
        assert.ok(clearN >= 8, `${where} clear-row sampled ${clearN} card frames`)
        await compactGold(page, stats, `${where} clear-row`)
        if (!tall) await compactFonts(page, `${where} clear-row`)
        waved = true
      }
      await context.close()
    }
    const detail = compactDetail(label, stats)
    console.log(`checkCompactLampCard measure ${detail}`)
    assert.equal(stats.header, 0, `checkCompactLampCard header-copy frames ${detail}`)
    assert.equal(stats.overlap, 0, `checkCompactLampCard card intersects glyph ${detail}`)
    assert.ok(stats.minGap >= GLYPH_MIN_GAP, `checkCompactLampCard gap ${detail}`)
    if (Number.isFinite(stats.minTip)) assert.ok(stats.minTip >= GLYPH_MIN_GAP, `checkCompactLampCard pointer tip ${detail}`)
    assert.ok(stats.beginFrames > 0 && stats.beginSlack >= SOLVER_BEGIN_GAP - 0.01, `checkCompactLampCard Begin card bottom <= goTop-8 ${detail}`)
    assert.equal(stats.beginHitBad, 0, `checkCompactLampCard Begin centre hits .defend-go ${detail}`)
    assert.ok(stats.railFrames > 0 && stats.railOver === 0, `checkCompactLampCard rail overlap ${detail}`)
    if (process.env.NW_COMPACT_SKIP_WAVE !== '1') {
      assert.ok(stats.clearFrames > 0 && stats.clearOver === 0, `checkCompactLampCard clear-row overlap ${detail}`)
      assert.ok(stats.waveFrames > 0, `checkCompactLampCard mid-wave frames ${detail}`)
    }
    assert.equal(stats.goldBad, 0, `checkCompactLampCard gold count === 1 ${detail}`)
    assert.deepEqual([...stats.goldCounts], [1], `checkCompactLampCard gold === 1 ${detail}`)
    console.log(`checkCompactLampCard gold ${label} gold=1`)
    assert.ok(stats.frames > 0, `checkCompactLampCard sampled no card frames ${detail}`)
    assert.ok(stats.lineFrames > 0, `checkCompactLampCard sampled no text lines ${detail}`)
    for (const [rendered, source] of stats.reasons) {
      console.log(`checkCompactLampCard reason ${label} rendered=${JSON.stringify(rendered)} source=${JSON.stringify(source)}`)
    }
    for (const note of stats.lineNotes) console.log(`checkCompactLampCard line ${label} ${note}`)
    if (stats.clipped !== 0) {
      const msg = `checkCompactLampCard clip ${label} clipped=${stats.clipped} ${stats.clipSample.join(' | ')}`
      console.log(msg)
      clipFails.push(msg)
    } else {
      console.log(`checkCompactLampCard ok ${label} frames=${stats.frames} cardH=${Math.round(stats.cardH)} clipped=0`)
    }
    assert.equal(stats.reasons.get(TREE_LOCK), TREE_LOCK, `${label} path lock renders ${TREE_LOCK}`)
    assert.equal(stats.reasons.get(BRIGHT_LINE), BRIGHT_LINE, `${label} Bright line renders ${BRIGHT_LINE}`)
  }
  assert.equal(clipFails.length, 0, clipFails.join('\n'))
}

/** 1.4.576 Easy pre-plant, camera off, reduced motion. Begin, live seats, the rail, and the rail tower taps. */
const TABLET_BEGIN_MAIN = {
  '375x667': {
    begin: { x: 67.5, y: 602.6, w: 240, h: 56.4 },
    rail: { x: 310, y: 98, w: 60, h: 216 },
    seats: [
      { x: 266, y: 114.3, w: 46.6, h: 46.6 },
      { x: 197.1, y: 183.1, w: 46.6, h: 46.6 },
      { x: 197.1, y: 251.9, w: 46.6, h: 46.6 },
      { x: 197.1, y: 458.5, w: 46.6, h: 46.6 },
      { x: 266, y: 527.3, w: 46.6, h: 46.6 },
    ],
    towers: [
      { x: 316, y: 104, w: 48, h: 48 },
      { x: 316, y: 156, w: 48, h: 48 },
      { x: 316, y: 208, w: 48, h: 48 },
      { x: 316, y: 260, w: 48, h: 48 },
    ],
  },
  '390x844': {
    begin: { x: 75, y: 779.6, w: 240, h: 56.4 },
    rail: { x: 325, y: 98, w: 60, h: 216 },
    seats: [
      { x: 297.6, y: 120.8, w: 60.9, h: 60.9 },
      { x: 207.6, y: 210.9, w: 60.9, h: 60.9 },
      { x: 207.6, y: 300.9, w: 60.9, h: 60.9 },
      { x: 207.6, y: 571.1, w: 60.9, h: 60.9 },
      { x: 297.6, y: 661.2, w: 60.9, h: 60.9 },
    ],
    towers: [
      { x: 331, y: 104, w: 48, h: 48 },
      { x: 331, y: 156, w: 48, h: 48 },
      { x: 331, y: 208, w: 48, h: 48 },
      { x: 331, y: 260, w: 48, h: 48 },
    ],
  },
  '412x915': {
    begin: { x: 86, y: 850.6, w: 240, h: 56.4 },
    rail: { x: 347, y: 98, w: 60, h: 216 },
    seats: [
      { x: 318.4, y: 123.4, w: 66.7, h: 66.7 },
      { x: 219.8, y: 222, w: 66.7, h: 66.7 },
      { x: 219.8, y: 320.6, w: 66.7, h: 66.7 },
      { x: 219.8, y: 616.4, w: 66.7, h: 66.7 },
      { x: 318.4, y: 714.9, w: 66.7, h: 66.7 },
    ],
    towers: [
      { x: 353, y: 104, w: 48, h: 48 },
      { x: 353, y: 156, w: 48, h: 48 },
      { x: 353, y: 208, w: 48, h: 48 },
      { x: 353, y: 260, w: 48, h: 48 },
    ],
  },
  '768x1024': {
    begin: { x: 77.8, y: 934, w: 162, h: 56 },
    rail: { x: 674, y: 113, w: 76, h: 311.3 },
    seats: [
      { x: 505.3, y: 140.7, w: 72, h: 72 },
      { x: 398.9, y: 247.1, w: 72, h: 72 },
      { x: 398.9, y: 353.5, w: 72, h: 72 },
      { x: 398.9, y: 672.8, w: 72, h: 72 },
      { x: 505.3, y: 779.2, w: 72, h: 72 },
    ],
    towers: [
      { x: 682, y: 121, w: 60, h: 69.3 },
      { x: 682, y: 196.3, w: 60, h: 69.3 },
      { x: 682, y: 271.6, w: 60, h: 69.3 },
      { x: 682, y: 346.9, w: 60, h: 69.3 },
    ],
  },
}

const TABLET_BEGIN_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
  [768, 1024],
]

function rectDelta(now, was) {
  return {
    x: now.x - was.x,
    y: now.y - was.y,
    w: now.w - was.w,
    h: now.h - was.h,
  }
}

function maxRectDelta(pairs) {
  let worst = 0
  for (const { now, was } of pairs) {
    const d = rectDelta(now, was)
    for (const key of ['x', 'y', 'w', 'h']) worst = Math.max(worst, Math.abs(d[key]))
  }
  return worst
}

/**
 * 1.4.577 (#884a). Easy pre-plant Begin is grey on a tablet, same as a phone.
 * One gold cue (the first-seat ring). Begin is not in mapGoldCues.
 * `nwLamps=0` is the playtest bare path and paints Begin live (`is-after-plant`), so this opens
 * the filed camera-off pre-plant night instead.
 */
async function checkTabletBeginGold(browser, port, errors) {
  const only = process.env.NW_BEGIN_SIZE
  for (const [width, height] of TABLET_BEGIN_SIZES) {
    const label = `${width}x${height}`
    if (only && only !== label) continue
    const { context, page } = await openMap(browser, port, width, height, 'a2', {
      search: '?playtest=1&nwSeed=2&nwCam=0',
    })
    page.on('pageerror', (error) => errors.push(`begin-gold ${label} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`begin-gold ${label} ${msg.text()}`)
    })
    await page.locator('.defend-go.is-awaiting-plant').waitFor()
    const sampled = await page.evaluate(async () => {
      const gold = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const round = (n) => Math.round(n * 10) / 10
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        if (r.width < 1 || r.height < 1) return null
        return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height) }
      }
      const read = () => {
        const root = document.querySelector('.defend-page')
        const chrome = 'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
        const names = !root
          ? []
          : [...root.querySelectorAll(chrome)]
              .filter((node) => !node.closest('.defend-nw-debug'))
              .filter((node) => {
                const rect = node.getBoundingClientRect()
                const style = getComputedStyle(node)
                return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
              })
              .filter((node) => {
                const style = getComputedStyle(node)
                const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
                const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
                return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow) || (text && gold(style.color))
              })
              .map((node) => `${node.tagName}.${node.getAttribute('class') || ''}`.slice(0, 80))
        const rings = [...document.querySelectorAll('.defend-plant-ground circle')].filter((node) => {
          const rect = node.getBoundingClientRect()
          const style = getComputedStyle(node)
          if (rect.width <= 1 || rect.height <= 1 || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
          return gold(style.stroke) || gold(style.fill) || gold(style.filter)
        })
        const go = document.querySelector('.defend-go')
        const goStyle = go ? getComputedStyle(go) : null
        const goGold = Boolean(
          goStyle &&
            (gold(goStyle.backgroundImage) ||
              gold(goStyle.backgroundColor) ||
              gold(goStyle.color) ||
              gold(goStyle.boxShadow) ||
              ['Top', 'Right', 'Bottom', 'Left'].some((side) => goStyle[`border${side}Width`] !== '0px' && gold(goStyle[`border${side}Color`]))),
        )
        return {
          names,
          rings: rings.length,
          gold: names.length + rings.length,
          beginGold: names.some((name) => name.includes('defend-go')) || goGold ? 1 : 0,
          awaiting: go?.classList.contains('is-awaiting-plant') ? 1 : 0,
          text: (go?.textContent || '').replace(/\s+/g, ' ').trim(),
          begin: box(go),
          rail: box(document.querySelector('.nw-rail')),
          seats: [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map(box).filter(Boolean),
          towers: [...document.querySelectorAll('.nw-rail .defend-ability, button.defend-new-lamp, .defend-pad')].map(box).filter(Boolean),
        }
      }
      const frames = []
      const start = performance.now()
      await new Promise((resolve) => {
        const tick = () => {
          frames.push(read())
          if (performance.now() - start < 1500) requestAnimationFrame(tick)
          else resolve()
        }
        requestAnimationFrame(tick)
      })
      return { frames, ms: Math.round(performance.now() - start) }
    })
    const cues = await mapGoldCues(page)
    const last = sampled.frames.at(-1)
    assert.ok(last, `${label} sampled no pre-plant frames`)
    assert.deepEqual(
      cues.filter((name) => name.includes('defend-go')),
      last.names.filter((name) => name.includes('defend-go')),
      `${label} mapGoldCues Begin membership matches the last frame`,
    )
    assert.ok(sampled.ms >= 1500, `${label} sampled ${sampled.ms}ms, want at least 1500`)
    assert.ok(sampled.frames.length >= 30, `${label} sampled ${sampled.frames.length} frames`)
    const goldCounts = [...new Set(sampled.frames.map((frame) => frame.gold))]
    const beginCounts = [...new Set(sampled.frames.map((frame) => frame.beginGold))]
    const nameSet = [...new Set(sampled.frames.flatMap((frame) => frame.names))]
    console.log(
      `checkTabletBeginGold measure ${label} frames=${sampled.frames.length} ms=${sampled.ms} gold=${goldCounts.join('|')} beginGold=${beginCounts.join('|')} rings=${last.rings} names=${nameSet.join(' | ') || '(none)'}`,
    )
    const main = TABLET_BEGIN_MAIN[label]
    const worst = { begin: 0, seat: 0, rail: 0, tower: 0 }
    for (const frame of sampled.frames) {
      assert.equal(frame.awaiting, 1, `${label} Begin stays is-awaiting-plant`)
      assert.equal(frame.text, 'Begin the watch', `${label} Begin copy stays Begin the watch`)
      assert.equal(frame.seats.length, main.seats.length, `${label} live seat count`)
      assert.equal(frame.towers.length, main.towers.length, `${label} tower tap count`)
      assert.ok(frame.begin && frame.rail, `${label} Begin and rail have rects`)
      worst.begin = Math.max(worst.begin, maxRectDelta([{ now: frame.begin, was: main.begin }]))
      worst.rail = Math.max(worst.rail, maxRectDelta([{ now: frame.rail, was: main.rail }]))
      worst.seat = Math.max(
        worst.seat,
        maxRectDelta(frame.seats.map((now, index) => ({ now, was: main.seats[index] }))),
      )
      worst.tower = Math.max(
        worst.tower,
        maxRectDelta(frame.towers.map((now, index) => ({ now, was: main.towers[index] }))),
      )
    }
    const fmt = (n) => n.toFixed(1)
    console.log(
      `checkTabletBeginGold delta ${label} begin=${fmt(worst.begin)} seat=${fmt(worst.seat)} rail=${fmt(worst.rail)} tower=${fmt(worst.tower)}`,
    )
    assert.ok(worst.begin <= 1 && worst.seat <= 1 && worst.rail <= 1 && worst.tower <= 1, `${label} tap targets moved more than 1px`)
    const badGold = sampled.frames.filter((frame) => frame.gold !== 1 || frame.beginGold !== 0)
    if (process.env.NW_BEGIN_SHOT === '1' && (width === 375 || width === 768)) {
      const dir = process.env.NW_BEGIN_SHOT_DIR || join(tmpdir(), 'nw-begin-gold')
      mkdirSync(dir, { recursive: true })
      const tag = process.env.NW_BEGIN_SHOT_TAG || 'shot'
      await page.screenshot({ path: join(dir, `${width}-preplant-FREEZE-${tag}.png`) })
      const clip = await page.evaluate(() => {
        const go = document.querySelector('.defend-go')?.getBoundingClientRect()
        if (!go) return null
        const left = Math.max(0, go.left - 16)
        const top = Math.max(0, go.top - 24)
        const right = Math.min(innerWidth, go.right + 16)
        const bottom = Math.min(innerHeight, go.bottom + 16)
        return { x: left, y: top, width: Math.max(8, right - left), height: Math.max(8, bottom - top) }
      })
      if (clip) await page.screenshot({ path: join(dir, `${width}-preplant-begin-${tag}.png`), clip })
    }
    if (badGold.length) {
      console.log(
        `checkTabletBeginGold fail ${label} frames=${badGold.length} gold=${goldCounts.join('|')} beginGold=${beginCounts.join('|')} names=${nameSet.join(' | ') || '(none)'}`,
      )
    }
    assert.equal(badGold.length, 0, `${label} gold must be 1 and beginGold 0 on every frame (gold=${goldCounts.join('|')} beginGold=${beginCounts.join('|')})`)
    console.log(`checkTabletBeginGold ok ${label} gold=1 beginGold=0`)
    await context.close()
  }
}

const EASY_ONE_GOLD_SIZES = [[375, 667], [390, 844], [412, 915]]

const EASY_ONE_GOLD_MS = 1500

/**
 * Viewport rects of the gold button and the buttons this hop touches, measured on 1.4.579
 * at scroll 0 (settings included). Rounded to 0.1px. Null until that measure is pinned.
 */
const EASY_GOLD_BASE_1579 = {
  '375x667 home-first': { '2 Help': { x: 131, y: 561, w: 113, h: 48 } },
  '375x667 home-after-l1': { '3 Lock In': { x: 250, y: 584.1, w: 113, h: 48 } },
  // 1.4.596: y re-pinned from CI run 45026157592 (checkEasyOneGold rect lines); x/w unchanged.
  // 1.4.598 What's new row (wave banner): re-pinned from CI run 45329274078.
  // 1.4.608 What's new row (Night Run Quest mode): y re-pinned, x/w/h unchanged.
  '375x667 settings-more': {
    'Open Profile': { x: 41, y: 1406.5, w: 130, h: 52 },
    Candy: { x: 41, y: 1789.7, w: 84, h: 52 },
    'Dusk town': { x: 133, y: 1789.7, w: 112, h: 52 },
    'Clean parchment': { x: 41, y: 1849.7, w: 162, h: 52 },
    'Export JSON': { x: 41, y: 2153, w: 132, h: 52 },
    'Import pasted save': { x: 41, y: 2398.9, w: 176, h: 52 },
  },
  '390x844 home-first': { '2 Help': { x: 136, y: 738, w: 118, h: 48 } },
  '390x844 home-after-l1': { '3 Lock In': { x: 260, y: 761.1, w: 118, h: 48 } },
  // 1.4.598 What's new row (wave banner): re-pinned from CI run 45342239039 (Import y=2420.1).
  // 1.4.608 What's new row (Night Run Quest mode): y re-pinned, x/w/h unchanged.
  '390x844 settings-more': {
    'Open Profile': { x: 41, y: 1407.9, w: 130, h: 52 },
    Candy: { x: 41, y: 1791.1, w: 84, h: 52 },
    'Dusk town': { x: 133, y: 1791.1, w: 112, h: 52 },
    'Clean parchment': { x: 41, y: 1851.1, w: 162, h: 52 },
    'Export JSON': { x: 41, y: 2129.6, w: 132, h: 52 },
    'Import pasted save': { x: 41, y: 2375.5, w: 176, h: 52 },
  },
  '412x915 home-first': { '2 Help': { x: 143.3, y: 809, w: 125.3, h: 48 } },
  '412x915 home-after-l1': { '3 Lock In': { x: 274.7, y: 832.1, w: 125.3, h: 48 } },
  // 1.4.598 What's new row (wave banner): re-pinned from CI run 45351727603.
  // 1.4.608 What's new row (Night Run Quest mode): y re-pinned, x/w/h unchanged.
  '412x915 settings-more': {
    'Open Profile': { x: 41, y: 1360.7, w: 130, h: 52 },
    Candy: { x: 41, y: 1743.9, w: 84, h: 52 },
    'Dusk town': { x: 133, y: 1743.9, w: 112, h: 52 },
    'Clean parchment': { x: 41, y: 1803.9, w: 162, h: 52 },
    'Export JSON': { x: 41, y: 2082.4, w: 132, h: 52 },
    'Import pasted save': { x: 41, y: 2328.3, w: 176, h: 52 },
  },
}

function easyGoldRound(n) {
  return Math.round(n * 10) / 10
}

function assertEasyGoldRects(size, screen, rects) {
  const base = EASY_GOLD_BASE_1579[`${size} ${screen}`] || {}
  const shifts = []
  for (const [name, was] of Object.entries(base)) {
    const rect = rects[name]
    assert.ok(rect, `${size} ${screen} missing 1.4.579 rect for ${name}`)
    const d = {
      x: easyGoldRound(rect.x - was.x),
      y: easyGoldRound(rect.y - was.y),
      w: easyGoldRound(rect.w - was.w),
      h: easyGoldRound(rect.h - was.h),
    }
    assert.equal(d.x, 0, `${size} ${screen} ${name} x delta vs 1.4.579 is ${d.x}`)
    assert.equal(d.w, 0, `${size} ${screen} ${name} w delta vs 1.4.579 is ${d.w}`)
    assert.equal(d.h, 0, `${size} ${screen} ${name} h delta vs 1.4.579 is ${d.h}`)
    if (screen === 'settings-more' && name !== 'Open Profile') shifts.push(d.y)
    else assert.equal(d.y, 0, `${size} ${screen} ${name} y delta vs 1.4.579 is ${d.y}`)
  }
  if (shifts.length) {
    assert.equal(new Set(shifts).size, 1, `${size} ${screen} button y shift is not one What's new growth ${shifts.join(',')}`)
  }
}

/**
 * #916. Easy only. One gold cue per screen: a filled button or a ring/halo/glow.
 * Same gold color test as mapGoldCues. Rings use the home halo selector set
 * (stroke, fill, filter). A hairline --line border or gold text is not a cue.
 */
async function readEasyGold(page) {
  return page.evaluate(async (minMs) => {
    const gold = (value) => {
      const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
      let match
      while ((match = re.exec(value || ''))) {
        const r = Number(match[1])
        const g = Number(match[2])
        const b = Number(match[3])
        const a = match[4] === undefined ? 1 : Number(match[4])
        if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
      }
      return false
    }
    const shown = (el) => {
      const style = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && box.width > 1 && box.height > 1
    }
    const inView = (box) => box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth
    const round = (n) => Math.round(n * 10) / 10
    const boxOf = (el) => {
      const r = el.getBoundingClientRect()
      const scroller = document.querySelector('.app-body')
      const x = r.x + (scroller ? scroller.scrollLeft : 0)
      const y = r.y + (scroller ? scroller.scrollTop : 0)
      return { x: round(x), y: round(y), w: round(r.width), h: round(r.height), vx: r.x, vy: r.y }
    }
    const labelOf = (el) => {
      const parts = []
      const walk = (node) => {
        if (node.nodeType === 3) {
          const text = node.textContent.replace(/\s+/g, ' ').trim()
          if (text) parts.push(text)
          return
        }
        if (node.nodeType === 1) {
          for (const child of node.childNodes) walk(child)
        }
      }
      walk(el)
      const aria = el.getAttribute('aria-label')
      const text = parts.join(' ') || (aria || '').replace(/\s+/g, ' ').trim()
      return text.slice(0, 48)
    }
    const nameOf = (el) => {
      const cls = String(el.getAttribute('class') || '').split(/\s+/).filter(Boolean).slice(0, 4).join('.')
      const text = labelOf(el)
      return `${el.tagName.toLowerCase()}.${cls}${text ? ` "${text}"` : ''}`
    }
    const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
    const lineOf = (el) => {
      const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
      if (!directs.length || !shown(el)) return null
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      const source = norm(directs.map((child) => child.textContent).join(''))
      const padL = parseFloat(style.paddingLeft) || 0
      const padR = parseFloat(style.paddingRight) || 0
      const padT = parseFloat(style.paddingTop) || 0
      const padB = parseFloat(style.paddingBottom) || 0
      const content = {
        left: rect.left + (parseFloat(style.borderLeftWidth) || 0) + padL - 1,
        right: rect.right - (parseFloat(style.borderRightWidth) || 0) - padR + 1,
        top: rect.top + (parseFloat(style.borderTopWidth) || 0) + padT - 1,
        bottom: rect.bottom - (parseFloat(style.borderBottomWidth) || 0) - padB + 1,
      }
      const range = document.createRange()
      let rendered = ''
      for (const child of directs) {
        const raw = child.textContent
        for (let i = 0; i < raw.length; i += 1) {
          const ch = raw[i]
          if (!ch.trim()) {
            rendered += ch
            continue
          }
          range.setStart(child, i)
          range.setEnd(child, i + 1)
          let painted = false
          for (const bit of range.getClientRects()) {
            if (bit.width <= 0 || bit.height <= 0) continue
            if (bit.left >= content.left && bit.right <= content.right && bit.top >= content.top && bit.bottom <= content.bottom) {
              painted = true
              break
            }
          }
          if (painted) rendered += ch
        }
      }
      return {
        name: nameOf(el),
        source,
        rendered: norm(rendered),
        overflow: style.textOverflow,
        scroll: el.scrollWidth,
        client: el.clientWidth,
        scrollH: el.scrollHeight,
        clientH: el.clientHeight,
      }
    }
    const cues = () => {
      const names = []
      const buttons = []
      for (const el of document.querySelectorAll('button, a.btn')) {
        if (!(el instanceof HTMLElement)) continue
        if (el.closest('[hidden], .easy-core')) continue
        if (!shown(el) || !inView(el.getBoundingClientRect())) continue
        const style = getComputedStyle(el)
        const fill = gold(style.backgroundImage) || gold(style.backgroundColor)
        const glow = gold(style.boxShadow)
        if (!fill && !glow) continue
        names.push(nameOf(el))
        buttons.push(el)
      }
      const rings = []
      for (const el of document.querySelectorAll('.city-next-halo, .city-plot-select, .city-plot.is-ready .city-plot-hit, [class*="halo"], [class*="glow"]')) {
        if (el.closest('[hidden]')) continue
        if (!shown(el) || !inView(el.getBoundingClientRect())) continue
        const style = getComputedStyle(el)
        const stroke = style.stroke !== 'none' && parseFloat(style.strokeWidth) > 0 && gold(style.stroke)
        const fill = style.fill !== 'none' && gold(style.fill)
        const filter = gold(style.filter)
        const glow = gold(style.boxShadow)
        if (!stroke && !fill && !filter && !glow) continue
        const name = nameOf(el)
        if (!names.includes(name)) names.push(name)
        rings.push(el)
      }
      return { names, buttons }
    }
    const touched = () => {
      const out = []
      const take = (el) => {
        if (!(el instanceof HTMLElement) || out.includes(el)) return
        if (el.closest('[hidden], .easy-core')) return
        if (!shown(el)) return
        out.push(el)
      }
      for (const el of document.querySelectorAll('.theme-picks .btn, button')) {
        const text = labelOf(el)
        if (text === 'Import pasted save' || text === 'Export JSON') take(el)
      }
      for (const el of document.querySelectorAll('.theme-picks .btn')) take(el)
      for (const el of cues().buttons) take(el)
      return out
    }
    const read = () => {
      const found = cues()
      const theme = document.querySelector('.theme-picks')
      const themeBox = theme ? theme.getBoundingClientRect() : null
      const themeVisible = Boolean(themeBox && themeBox.height > 1 && inView(themeBox) && themeBox.bottom > 8 && themeBox.top < innerHeight - 8)
      const hits = []
      const rects = {}
      const lines = []
      for (const el of touched()) {
        const name = nameOf(el)
        const rect = boxOf(el)
        rects[labelOf(el)] = rect
        const cx = rect.vx + rect.w / 2
        const cy = rect.vy + rect.h / 2
        const barBottom = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0
        const centerIn = cy > barBottom + 1 && cy < innerHeight - 1 && cx > 1 && cx < innerWidth - 1
        if (centerIn) {
          const node = document.elementFromPoint(cx, cy)
          const hit = node === el || (node && el.contains(node))
          if (!hit) hits.push(`${name} -> ${node ? nameOf(node) : 'none'}`)
          const walk = (node) => {
            const line = lineOf(node)
            if (line) lines.push(line)
            for (const child of node.children) walk(child)
          }
          walk(el)
        }
      }
      return { names: found.names, gold: found.names.length, theme: themeVisible, hits, rects, lines }
    }
    const frames = []
    const start = performance.now()
    await new Promise((resolve) => {
      const tick = () => {
        frames.push(read())
        if (performance.now() - start < minMs) requestAnimationFrame(tick)
        else resolve()
      }
      requestAnimationFrame(tick)
    })
    return { frames, ms: Math.round(performance.now() - start) }
  }, EASY_ONE_GOLD_MS)
}

function easyGoldReport(size, screen, sampled) {
  const frames = sampled.frames
  const counts = [...new Set(frames.map((frame) => frame.gold))]
  const names = [...new Set(frames.flatMap((frame) => frame.names))]
  const themeFrames = frames.filter((frame) => frame.theme)
    const bad = frames.filter((frame) => (screen === 'settings-more' ? frame.gold >= 2 : frame.gold !== 1))
  const sawOne = frames.some((frame) => frame.gold === 1)
  const themeOk = screen !== 'settings-more' || (
    themeFrames.length > 0 &&
    themeFrames.some((frame) => frame.gold === 1) &&
    themeFrames.every((frame) => frame.gold < 2)
  )
  const ok = bad.length === 0 && sawOne && themeOk && sampled.ms >= EASY_ONE_GOLD_MS && frames.length >= 20
  const goldLabel = ok ? '1' : (bad.length ? [...new Set(bad.map((frame) => frame.gold))].join('|') : counts.join('|') || '0')
  const nameLabel = names.join(' | ') || '(none)'
  const line = ok
    ? `checkEasyOneGold ok ${size} ${screen} frames=${frames.length} gold=1 names=${nameLabel}`
    : `checkEasyOneGold fail ${size} ${screen} frames=${frames.length} gold=${goldLabel} names=${nameLabel}`
  return { ok, line, frames, names }
}

async function finishEasyLessonOne(page) {
  await page.locator('.easy-home-steps li.is-now .easy-coach-step').click()
  await page.locator('[data-maze-cell].is-here').waitFor({ timeout: 20_000 })
  const read = async (sel) => {
    const loc = page.locator(sel).first()
    return {
      r: Number(await loc.getAttribute('data-r')),
      c: Number(await loc.getAttribute('data-c')),
    }
  }
  const tap = async (cell) => {
    const loc = page.locator(`[data-maze-cell][data-r="${cell.r}"][data-c="${cell.c}"]`)
    const box = await loc.boundingBox()
    if (!box) throw new Error(`maze cell ${cell.r},${cell.c} has no box`)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  const walk = async (target) => {
    for (let guard = 0; guard < 40; guard += 1) {
      if ((await page.locator('[data-maze-cell].is-here').count()) === 0) return
      const at = await read('[data-maze-cell].is-here')
      if (at.r === target.r && at.c === target.c) return
      const path = shortestMazePath(at, target)
      if (!path || path.length < 2) throw new Error(`no road from ${at.r},${at.c} to ${target.r},${target.c}`)
      await tap(path[1])
      if (path[1].r === target.r && path[1].c === target.c) {
        await page.locator('.play.is-road-maze.is-helped, .play.is-road-maze.is-win, [data-maze-dock]').first().waitFor({ timeout: 4000 }).catch(() => {})
        return
      }
      await page.waitForFunction(
        ({ r, c }) => {
          const here = document.querySelector('[data-maze-cell].is-here')
          return here?.getAttribute('data-r') === String(r) && here?.getAttribute('data-c') === String(c)
        },
        path[1],
        { timeout: 4000 },
      )
    }
    throw new Error(`maze walk did not reach ${target.r},${target.c}`)
  }
  await walk(await read('[data-maze-cell].is-hurt'))
  await page.locator('.play.is-road-maze.is-helped, .play.is-road-maze.is-win').first().waitFor({ timeout: 4000 })
  await walk(await read('[data-maze-cell].is-inn'))
  await page.locator('[data-maze-dock]').waitFor({ timeout: 8000 })
  await page.locator('[data-maze-dock] button', { hasText: 'Home' }).click()
  await page.locator('main.hub.is-easy-home').waitFor()
}

async function sampleEasyScreen(page, size, screen, fails) {
  const sampled = await readEasyGold(page)
  const report = easyGoldReport(size, screen, sampled)
  console.log(report.line)
  const rects = report.frames[0]?.rects || {}
  for (const [name, rect] of Object.entries(rects)) {
    console.log(`checkEasyOneGold rect ${size} ${screen} ${name} x=${rect.x} y=${rect.y} w=${rect.w} h=${rect.h}`)
  }
  const logged = new Set()
  let clipped = 0
  for (const frame of report.frames) {
    for (const line of frame.lines) {
      const note = `${line.name}|${line.overflow}|${line.scroll}|${line.client}|${line.scrollH}|${line.clientH}|${line.rendered}|${line.source}`
      if (!logged.has(note)) {
        logged.add(note)
        console.log(
          `checkEasyOneGold line ${size} ${screen} ${line.name} overflow=${line.overflow} scroll=${line.scroll} client=${line.client} scrollH=${line.scrollH} clientH=${line.clientH} rendered=${JSON.stringify(line.rendered)} source=${JSON.stringify(line.source)}`,
        )
      }
      const cut = line.scroll > line.client + 1 || line.scrollH > line.clientH + 1
      if (cut || line.overflow === 'ellipsis' || line.rendered !== line.source) clipped += 1
    }
    for (const miss of frame.hits) {
      assert.equal(miss, '', `${size} ${screen} centre tap missed ${miss}`)
    }
  }
  assert.equal(clipped, 0, `${size} ${screen} clipped text`)
  assert.ok(sampled.ms >= EASY_ONE_GOLD_MS, `${size} ${screen} sampled ${sampled.ms}ms`)
  assert.ok(report.frames.length >= 20, `${size} ${screen} sampled ${report.frames.length} frames`)
  assertEasyGoldRects(size, screen, rects)
  if (!report.ok) fails.push(report.line)
}

/**
 * 1.4.581 (#916). Fresh Easy save. One gold cue on Home (first view and after lesson 1)
 * and on Settings → More at every scroll stop that shows a gold cue or the Look row.
 */
async function checkEasyOneGold(browser, port, errors) {
  const only = process.env.EASY_ONE_GOLD_SIZE
  const fails = []
  for (const [width, height] of EASY_ONE_GOLD_SIZES) {
    const size = `${width}x${height}`
    if (only && only !== size) continue
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    })
    await context.addInitScript(() => localStorage.clear())
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`easy-gold ${size} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`easy-gold ${size} ${msg.text()}`)
    })
    await page.goto('/?playtest=1')
    await page.getByRole('button', { name: 'Start Easy' }).click()
    await page.locator('main.hub.is-easy-home').waitFor()
    await page.locator('.city-next-halo, .easy-home-steps li.is-now').first().waitFor()
    await sampleEasyScreen(page, size, 'home-first', fails)
    await finishEasyLessonOne(page)
    await page.locator('.easy-home-steps li.is-now').waitFor()
    await sampleEasyScreen(page, size, 'home-after-l1', fails)
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.locator('summary', { hasText: 'More' }).click()
    await page.locator('.theme-picks').waitFor()
    const stops = []
    let guard = 0
    let lastTop = -1
    while (guard < 16) {
      const top = await page.evaluate(() => {
        const scroller = document.querySelector('.app-body')
        return scroller ? scroller.scrollTop : 0
      })
      if (guard > 0 && Math.abs(top - lastTop) < 2) break
      lastTop = top
      const sampled = await readEasyGold(page)
      stops.push(sampled)
      const moved = await page.evaluate(() => {
        const scroller = document.querySelector('.app-body')
        if (!scroller) return false
        const before = scroller.scrollTop
        scroller.scrollTop = before + Math.round(scroller.clientHeight * 0.7)
        return scroller.scrollTop !== before
      })
      guard += 1
      if (!moved) break
    }
    const frames = stops.flatMap((stop) => stop.frames)
    const merged = { frames, ms: stops.reduce((sum, stop) => sum + stop.ms, 0) }
    const report = easyGoldReport(size, 'settings-more', merged)
    console.log(report.line)
    const rects = {}
    for (const stop of stops) Object.assign(rects, stop.frames[0]?.rects || {})
    for (const [name, rect] of Object.entries(rects)) {
      console.log(`checkEasyOneGold rect ${size} settings-more ${name} x=${rect.x} y=${rect.y} w=${rect.w} h=${rect.h}`)
    }
    assertEasyGoldRects(size, 'settings-more', rects)
    const logged = new Set()
    let clipped = 0
    for (const frame of frames) {
      for (const line of frame.lines) {
        const note = `${line.name}|${line.rendered}|${line.source}|${line.scroll}|${line.client}`
        if (logged.has(note)) continue
        logged.add(note)
        console.log(
          `checkEasyOneGold line ${size} settings-more ${line.name} overflow=${line.overflow} scroll=${line.scroll} client=${line.client} scrollH=${line.scrollH} clientH=${line.clientH} rendered=${JSON.stringify(line.rendered)} source=${JSON.stringify(line.source)}`,
        )
        const cut = line.scroll > line.client + 1 || line.scrollH > line.clientH + 1
        if (cut || line.overflow === 'ellipsis' || line.rendered !== line.source) clipped += 1
      }
      for (const miss of frame.hits) assert.equal(miss, '', `${size} settings-more centre tap missed ${miss}`)
    }
    assert.equal(clipped, 0, `${size} settings-more clipped text`)
    assert.ok(frames.some((frame) => frame.theme), `${size} settings-more never showed the Look row`)
    if (!report.ok) fails.push(report.line)
    await context.close()
  }
  assert.equal(fails.length, 0, fails.join('\n'))
}

const NW_DOCK_GOLD_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
  [768, 1024],
]
const NW_DOCK_GOLD_MS = 1500
const NW_DOCK_GOLD_SEARCH = '?playtest=1&nwSeed=2&nwMap=a2&nwRound=18&nwLamps=0'

/**
 * Viewport rects of Begin, the rail, the four docks and the open card actions,
 * measured on unmodified 1.4.581 (the live fail). Rounded to 0.1px.
 * The pressed Candle dock sits 1px lower; that shift is the existing press, not this hop.
 */
// 1.4.588: 13px Easy chip moves the open card <=1.1px (placement avoids the chip rect)
const NW_DOCK_GOLD_BASE = {
  '375x667': {
    plant: {
      begin: { x: 67.5, y: 602.6, w: 240, h: 56.4 },
      rail: { x: 310, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {},
    },
    selected: {
      begin: { x: 67.5, y: 602.6, w: 240, h: 56.4 },
      rail: { x: 310, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 178, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {},
    },
    planted: {
      begin: { x: 67.5, y: 602.6, w: 240, h: 56.4 },
      rail: { x: 310, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {},
    },
    card: {
      begin: { x: 67.5, y: 602.6, w: 240, h: 56.4 },
      rail: { x: 310, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {
        pull: { x: 194.5, y: 168.4, w: 32, h: 32 },
        'pip-far': { x: 66.5, y: 202.8, w: 18, h: 16 },
        'buy-far': { x: 146.5, y: 178.1, w: 46, h: 44 },
        'pip-strong': { x: 66.5, y: 247.8, w: 18, h: 16 },
        'buy-strong': { x: 146.5, y: 223.1, w: 46, h: 44 },
      },
    },
  },
  '390x844': {
    plant: {
      begin: { x: 75, y: 779.6, w: 240, h: 56.4 },
      rail: { x: 325, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {},
    },
    selected: {
      begin: { x: 75, y: 779.6, w: 240, h: 56.4 },
      rail: { x: 325, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 178, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {},
    },
    planted: {
      begin: { x: 75, y: 779.6, w: 240, h: 56.4 },
      rail: { x: 325, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {},
    },
    card: {
      begin: { x: 75, y: 779.6, w: 240, h: 56.4 },
      rail: { x: 325, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {
        pull: { x: 273.3, y: 130, w: 32, h: 32 },
        'pip-far': { x: 145.3, y: 164.4, w: 18, h: 16 },
        'buy-far': { x: 225.3, y: 139.6, w: 46, h: 44 },
        'pip-strong': { x: 145.3, y: 209.4, w: 18, h: 16 },
        'buy-strong': { x: 225.3, y: 184.6, w: 46, h: 44 },
      },
    },
  },
  '412x915': {
    plant: {
      begin: { x: 86, y: 850.6, w: 240, h: 56.4 },
      rail: { x: 347, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {},
    },
    selected: {
      begin: { x: 86, y: 850.6, w: 240, h: 56.4 },
      rail: { x: 347, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 178, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {},
    },
    planted: {
      begin: { x: 86, y: 850.6, w: 240, h: 56.4 },
      rail: { x: 347, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {},
    },
    card: {
      begin: { x: 86, y: 850.6, w: 240, h: 56.4 },
      rail: { x: 347, y: 98, w: 60, h: 216 },
      docks: {
        'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 },
        'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 },
        'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 },
        'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 },
      },
      card: {
        pull: { x: 275.9, y: 130, w: 32, h: 32 },
        'pip-far': { x: 147.9, y: 164.4, w: 18, h: 16 },
        'buy-far': { x: 227.9, y: 139.6, w: 46, h: 44 },
        'pip-strong': { x: 147.9, y: 209.4, w: 18, h: 16 },
        'buy-strong': { x: 227.9, y: 184.6, w: 46, h: 44 },
      },
    },
  },
  '768x1024': {
    plant: {
      begin: { x: 77.8, y: 710, w: 162, h: 56 },
      rail: { x: 674, y: 113, w: 76, h: 311.3 },
      docks: {
        'dock-candle': { x: 77.8, y: 770, w: 162, h: 52 },
        'dock-bell': { x: 77.8, y: 826, w: 162, h: 52 },
        'dock-incense': { x: 77.8, y: 882, w: 162, h: 52 },
        'dock-cross': { x: 77.8, y: 938, w: 162, h: 52 },
      },
      card: {},
    },
    selected: {
      begin: { x: 77.8, y: 710, w: 162, h: 56 },
      rail: { x: 674, y: 113, w: 76, h: 311.3 },
      docks: {
        'dock-candle': { x: 77.8, y: 771, w: 162, h: 52 },
        'dock-bell': { x: 77.8, y: 826, w: 162, h: 52 },
        'dock-incense': { x: 77.8, y: 882, w: 162, h: 52 },
        'dock-cross': { x: 77.8, y: 938, w: 162, h: 52 },
      },
      card: {},
    },
    planted: {
      begin: { x: 77.8, y: 710, w: 162, h: 56 },
      rail: { x: 674, y: 113, w: 76, h: 311.3 },
      docks: {
        'dock-candle': { x: 77.8, y: 770, w: 162, h: 52 },
        'dock-bell': { x: 77.8, y: 826, w: 162, h: 52 },
        'dock-incense': { x: 77.8, y: 882, w: 162, h: 52 },
        'dock-cross': { x: 77.8, y: 938, w: 162, h: 52 },
      },
      card: {},
    },
    card: {
      begin: { x: 77.8, y: 710, w: 162, h: 56 },
      rail: { x: 674, y: 113, w: 76, h: 311.3 },
      docks: {
        'dock-candle': { x: 77.8, y: 770, w: 162, h: 52 },
        'dock-bell': { x: 77.8, y: 826, w: 162, h: 52 },
        'dock-incense': { x: 77.8, y: 882, w: 162, h: 52 },
        'dock-cross': { x: 77.8, y: 938, w: 162, h: 52 },
      },
      card: {
        pull: { x: 479.8, y: 121, w: 32, h: 32 },
        'pip-far': { x: 353.8, y: 170.8, w: 20, h: 20 },
        'buy-far': { x: 353.8, y: 196.8, w: 148, h: 52 },
        'pip-strong': { x: 353.8, y: 282.8, w: 20, h: 20 },
        'buy-strong': { x: 353.8, y: 308.8, w: 148, h: 52 },
      },
    },
  },
}

function nwDockRound(n) {
  return Math.round(n * 10) / 10
}

function nwDockRectDelta(now, was) {
  if (!now || !was) return null
  let worst = 0
  for (const key of ['x', 'y', 'w', 'h']) {
    worst = Math.max(worst, Math.abs(nwDockRound(now[key] - was[key])))
  }
  return worst
}

function nwDockGroupDelta(nowMap, wasMap) {
  const keys = new Set([...Object.keys(nowMap || {}), ...Object.keys(wasMap || {})])
  let worst = 0
  let missing = false
  for (const key of keys) {
    const delta = nwDockRectDelta(nowMap?.[key], wasMap?.[key])
    if (delta == null) missing = true
    else worst = Math.max(worst, delta)
  }
  return { worst, missing }
}

/**
 * #924. Easy R18 plant, debug freeze on, then Jump.
 * One gold cue per frame: computed background, border or lip (box-shadow) in the
 * same gold family as mapGoldCues, on a visible actionable control.
 * Never passes on 0 or on 2+.
 */
async function readNwDockGold(page) {
  return page.evaluate(async (minMs) => {
    const gold = (value) => {
      const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
      let match
      while ((match = re.exec(value || ''))) {
        const r = Number(match[1])
        const g = Number(match[2])
        const b = Number(match[3])
        const a = match[4] === undefined ? 1 : Number(match[4])
        if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
      }
      return false
    }
    const visible = (el) => {
      const style = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && box.width > 1 && box.height > 1
    }
    const shown = (el) => visible(el) && getComputedStyle(el).pointerEvents !== 'none'
    const inView = (box) => box.bottom > 1 && box.right > 1 && box.top < innerHeight - 1 && box.left < innerWidth - 1
    const round = (n) => Math.round(n * 10) / 10
    const boxOf = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) return null
      return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height) }
    }
    const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
    const nameOf = (el) => {
      const base = `${el.tagName}.${el.getAttribute('class') || ''}`.replace(/\s+/g, ' ').trim().slice(0, 80)
      const path = el.getAttribute('data-path-buy') || el.getAttribute('data-path-pip') || ''
      return path ? `${base} ${path}` : base
    }
    const tapKey = (el) => {
      if (el.classList.contains('defend-go')) return 'begin'
      if (el.classList.contains('defend-candle-lamp')) return 'dock-candle'
      if (el.classList.contains('defend-bell-lamp')) return 'dock-bell'
      if (el.classList.contains('defend-incense-lamp')) return 'dock-incense'
      if (el.classList.contains('defend-cross-lamp')) return 'dock-cross'
      if (el.classList.contains('defend-new-lamp')) return 'dock-new'
      const buy = el.getAttribute('data-path-buy')
      if (buy) return `buy-${buy}`
      const pip = el.getAttribute('data-path-pip')
      if (pip) return `pip-${pip}`
      if (el.classList.contains('defend-tower-pull')) return 'pull'
      if (el.classList.contains('defend-tower-upgrade')) return 'upgrade'
      if (el.classList.contains('defend-bright-buy')) return 'bright'
      if (el.classList.contains('defend-lesson-open')) return 'lesson'
      if (el.classList.contains('defend-pull-keep')) return 'keep'
      if (el.classList.contains('defend-pull-do')) return 'pull-do'
      return ''
    }
    const goldOf = (el) => {
      const style = getComputedStyle(el)
      const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => parseFloat(style[`border${side}Width`]) > 0 && gold(style[`border${side}Color`]))
      return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow)
    }
    const controls = () => [...document.querySelectorAll('button, a.btn, [role="button"]')].filter((el) => {
      if (!(el instanceof HTMLElement)) return false
      if (el.closest('.defend-nw-debug, [hidden]')) return false
      if (!shown(el)) return false
      return inView(el.getBoundingClientRect())
    })
    const lineOf = (el) => {
      const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
      if (!directs.length || !visible(el)) return null
      if (el.closest('svg')) return null
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return null
      const source = norm(directs.map((child) => child.textContent).join(''))
      const range = document.createRange()
      let rendered = ''
      const host = { left: rect.left - 1, right: rect.right + 1, top: rect.top - 1, bottom: rect.bottom + 1 }
      for (const child of directs) {
        const raw = child.textContent
        for (let i = 0; i < raw.length; i += 1) {
          const ch = raw[i]
          if (!ch.trim()) {
            rendered += ch
            continue
          }
          range.setStart(child, i)
          range.setEnd(child, i + 1)
          let painted = false
          for (const bit of range.getClientRects()) {
            if (bit.width <= 0 || bit.height <= 0) continue
            if (bit.right > host.left && bit.left < host.right && bit.bottom > host.top && bit.top < host.bottom) {
              painted = true
              break
            }
          }
          if (painted) rendered += ch
        }
      }
      return {
        name: nameOf(el),
        source,
        rendered: norm(rendered),
        overflow: style.textOverflow,
        scroll: el.scrollWidth,
        client: el.clientWidth,
        scrollH: el.scrollHeight,
        clientH: el.clientHeight,
      }
    }
    const cardLines = () => {
      const card = document.querySelector('.defend-tower-card')
      if (!card) return []
      const lines = []
      for (const node of card.querySelectorAll('*')) {
        const line = lineOf(node)
        if (line) lines.push(line)
      }
      return lines
    }
    const read = () => {
      const found = controls().filter(goldOf)
      const names = found.map(nameOf)
      const rects = {}
      const hits = []
      const take = (key, el) => {
        if (!key || !el || rects[key]) return
        const rect = boxOf(el)
        if (!rect) return
        rects[key] = rect
        const cx = rect.x + rect.w / 2
        const cy = rect.y + rect.h / 2
        if (cx <= 1 || cy <= 1 || cx >= innerWidth - 1 || cy >= innerHeight - 1) {
          hits.push(`${key} offscreen`)
          return
        }
        const node = document.elementFromPoint(cx, cy)
        const hit = node === el || Boolean(node && el.contains(node))
        if (!hit) hits.push(`${key} -> ${node ? nameOf(node) : 'none'}`)
      }
      const rail = document.querySelector('.nw-rail')
      if (rail) {
        const rect = boxOf(rail)
        if (rect) rects.rail = rect
      }
      for (const el of document.querySelectorAll('.nw-rail .defend-ability')) {
        take(`rail-${el.getAttribute('data-type') || 'x'}`, el)
      }
      for (const key of Object.keys(rects)) {
        if (key.startsWith('rail-')) delete rects[key]
      }
      for (const el of controls()) take(tapKey(el), el)
      return {
        names,
        gold: names.length,
        rects,
        hits,
        lines: cardLines(),
        card: document.querySelector('.defend-tower-card') ? 1 : 0,
        docks: document.querySelectorAll('button.defend-new-lamp').length,
      }
    }
    const frames = []
    const start = performance.now()
    await new Promise((resolve) => {
      const tick = () => {
        frames.push(read())
        if (performance.now() - start < minMs) requestAnimationFrame(tick)
        else resolve()
      }
      requestAnimationFrame(tick)
    })
    return { frames, ms: Math.round(performance.now() - start) }
  }, NW_DOCK_GOLD_MS)
}

async function openNwDockGold(browser, port, width, height, errors) {
  const label = `${width}x${height}`
  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
  await context.addInitScript(
    (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
    { key: STORAGE_KEY, save: SAVE },
  )
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(`dock-gold ${label} ${error}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (text.includes('Encountered two children with the same key')) return
    errors.push(`dock-gold ${label} ${text}`)
  })
  await page.goto(`/${NW_DOCK_GOLD_SEARCH}`)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.locator('summary', { hasText: 'Developer' }).click()
  await page.getByRole('button', { name: 'Debug freeze · OFF' }).click()
  await page.getByRole('button', { name: 'Debug freeze · ON' }).waitFor()
  await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
  await page.locator('.defend-board').waitFor()
  if (await page.locator('[data-map-overlay]').count()) {
    await page.locator('[data-map="a2"]').click()
    await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
  }
  await page.locator('.defend-go').waitFor()
  await page.locator('button.defend-new-lamp').nth(3).waitFor()
  const frozen = await page.evaluate(() => sessionStorage.getItem('silver-city-nw-debug-session'))
  assert.equal(frozen, 'on', `${label} debug freeze is on for this visit`)
  return { context, page, label }
}

async function nwDockSeat(page, label) {
  const ready = await page.evaluate(() => {
    const svg = document.querySelector('.defend-board')
    const ctm = svg?.getScreenCTM()
    if (!svg || !ctm) return null
    for (const ring of document.querySelectorAll('.defend-plant-ground circle.is-live')) {
      const p = svg.createSVGPoint()
      p.x = Number(ring.getAttribute('cx'))
      p.y = Number(ring.getAttribute('cy')) - 26
      const q = p.matrixTransform(ctm)
      if (q.x < 8 || q.y < 8 || q.x > innerWidth - 8 || q.y > innerHeight - 8) continue
      const hit = document.elementFromPoint(q.x, q.y)
      if (hit && hit.closest('.defend-board') && !hit.closest('button, .nw-rail, .nw-docks, .defend-tower-card')) {
        return { x: q.x, y: q.y }
      }
    }
    return null
  })
  if (ready) return ready
  return glyphNextSeat(page, label)
}

function nwDockSplit(rects) {
  const docks = {}
  const card = {}
  let begin = null
  let rail = null
  for (const [key, rect] of Object.entries(rects || {})) {
    if (key === 'begin') begin = rect
    else if (key === 'rail') rail = rect
    else if (key.startsWith('dock-')) docks[key] = rect
    else card[key] = rect
  }
  return { begin, rail, docks, card }
}

/**
 * #924a. Easy Night Watch keeps one gold cue on the R18 plant and on the
 * banked-spark selected, planted and card-open boards. Phone and tablet.
 */
async function checkNwDockGold(browser, port, errors) {
  const only = process.env.NW_DOCK_GOLD_SIZE
  const fails = []
  const clips = []
  const tapFails = []
  for (const [width, height] of NW_DOCK_GOLD_SIZES) {
    const size = `${width}x${height}`
    if (only && only !== size) continue
    const { context, page, label } = await openNwDockGold(browser, port, width, height, errors)
    const sparks = Number((await page.locator('.nw-balloon-count').innerText()).replace(/[^\d]/g, ''))
    const dockCount = await page.locator('button.defend-new-lamp').count()
    console.log(`checkNwDockGold sparks ${size} ${sparks} docks=${dockCount}`)
    if (dockCount !== 4) fails.push(`checkNwDockGold fail ${size} plant docks=${dockCount} want 4`)
    const seen = {}
    const sample = async (state) => {
      await page.waitForTimeout(80)
      const sampled = await readNwDockGold(page)
      const frames = sampled.frames
      assert.ok(sampled.ms >= NW_DOCK_GOLD_MS, `${label} ${state} sampled ${sampled.ms}ms`)
      assert.ok(frames.length >= 20, `${label} ${state} sampled ${frames.length} frames`)
      const counts = [...new Set(frames.map((frame) => frame.gold))]
      const names = [...new Set(frames.flatMap((frame) => frame.names))]
      const bad = frames.filter((frame) => frame.gold !== 1)
      const line = bad.length
        ? `checkNwDockGold fail ${size} ${state} frames=${frames.length} gold=${counts.join('|')} names=${names.join(' | ') || '(none)'}`
        : `checkNwDockGold ok ${size} ${state} frames=${frames.length} gold=1 names=${names.join(' | ') || '(none)'}`
      console.log(line)
      if (bad.length) fails.push(line)
      const rects = frames[0]?.rects || {}
      seen[state] = rects
      let move = 0
      for (const frame of frames) {
        const splitNow = nwDockSplit(frame.rects)
        const splitWas = nwDockSplit(rects)
        for (const group of ['begin', 'rail']) {
          const delta = nwDockRectDelta(splitNow[group], splitWas[group])
          if (delta == null) continue
          move = Math.max(move, delta)
        }
        move = Math.max(move, nwDockGroupDelta(splitNow.docks, splitWas.docks).worst, nwDockGroupDelta(splitNow.card, splitWas.card).worst)
      }
      if (move !== 0) tapFails.push(`${size} ${state} frame delta ${move}`)
      const wantHit = state === 'card'
        ? Object.keys(rects).filter((key) => !key.startsWith('dock-') && key !== 'rail' && key !== 'begin')
        : ['begin', 'dock-candle', 'dock-bell', 'dock-incense', 'dock-cross']
      const hitBad = new Set()
      for (const frame of frames) {
        for (const miss of frame.hits) {
          const key = miss.split(' ')[0]
          if (wantHit.includes(key) || (state !== 'card' && key.startsWith('rail-'))) hitBad.add(miss)
        }
      }
      if (hitBad.size) tapFails.push(`${size} ${state} ${[...hitBad].join(' | ')}`)
      console.log(`checkNwDockGold pin ${size} ${state} ${JSON.stringify(nwDockSplit(rects))}`)
      if (state === 'card') {
        const logged = new Set()
        let clipped = 0
        for (const frame of frames) {
          for (const row of frame.lines) {
            const note = `${row.name}|${row.overflow}|${row.scroll}|${row.client}|${row.scrollH}|${row.clientH}|${row.rendered}|${row.source}`
            if (!logged.has(note)) {
              logged.add(note)
              console.log(
                `checkNwDockGold line ${size} ${state} ${row.name} overflow=${row.overflow} scroll=${row.scroll} client=${row.client} scrollH=${row.scrollH} clientH=${row.clientH} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`,
              )
            }
            if (row.scroll > row.client + 1 || row.scrollH > row.clientH + 1) clipped += 1
          }
        }
        if (logged.size === 0) clips.push(`checkNwDockGold clip ${size} card had no text lines`)
        if (clipped !== 0) clips.push(`checkNwDockGold clip ${size} clipped=${clipped}`)
        else if (logged.size) console.log(`checkNwDockGold clip ${size} clipped=0`)
      }
    }
    await sample('plant')
    await page.locator('button.defend-candle-lamp').click()
    await page.locator('button.defend-candle-lamp[aria-pressed="true"]').waitFor()
    await sample('selected')
    await page.locator('button.defend-candle-lamp[aria-pressed="true"]').click()
    await page.waitForFunction(() => !document.querySelector('button.defend-candle-lamp[aria-pressed="true"]'))
    await page.locator('.nw-rail .defend-ability[data-type="love"]').click()
    const seat = await nwDockSeat(page, `${label} plant`)
    await page.mouse.click(seat.x, seat.y)
    await page.locator('.defend-pad[data-tower-type="love"]').waitFor()
    if (await page.locator('.defend-tower-card').count()) {
      await page.keyboard.press('Escape')
      await page.locator('.defend-tower-card').waitFor({ state: 'detached' })
    }
    await sample('planted')
    await page.locator('.defend-pad[data-tower-type="love"]').click({ force: true })
    await page.locator('.defend-tower-card').waitFor()
    await sample('card')
    const base = NW_DOCK_GOLD_BASE[size]
    const worst = { begin: 0, rail: 0, dock: 0, card: 0 }
    for (const [state, rects] of Object.entries(seen)) {
      const split = nwDockSplit(rects)
      const pinned = base?.[state]
      if (!pinned) continue
      const begin = nwDockRectDelta(split.begin, pinned.begin)
      const rail = nwDockRectDelta(split.rail, pinned.rail)
      const dock = nwDockGroupDelta(split.docks, pinned.docks)
      const card = nwDockGroupDelta(split.card, pinned.card)
      if (begin == null || rail == null || dock.missing || card.missing) {
        tapFails.push(`${size} ${state} missing a pinned rect`)
      }
      worst.begin = Math.max(worst.begin, begin || 0)
      worst.rail = Math.max(worst.rail, rail || 0)
      worst.dock = Math.max(worst.dock, dock.worst)
      worst.card = Math.max(worst.card, card.worst)
    }
    const fmt = (n) => (n === 0 ? '0' : nwDockRound(n).toFixed(1))
    console.log(`checkNwDockGold delta ${size} begin=${fmt(worst.begin)} rail=${fmt(worst.rail)} dock=${fmt(worst.dock)} card=${fmt(worst.card)}`)
    if (base && (worst.begin !== 0 || worst.rail !== 0 || worst.dock !== 0 || worst.card !== 0)) {
      tapFails.push(`checkNwDockGold delta ${size} begin=${fmt(worst.begin)} rail=${fmt(worst.rail)} dock=${fmt(worst.dock)} card=${fmt(worst.card)}`)
    }
    await context.close()
  }
  const problems = [...fails, ...clips, ...tapFails]
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #949. Easy, camera on. Science sits on 464,768 and Love on 464,360. */
const TYPE_LABEL_SEARCH = '?playtest=1&nwSeed=2&nwMap=a2&nwRound=18&nwLamps=0&nwCam=1'
const TYPE_LABEL_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
  [768, 1024],
]
const TYPE_LABEL_SEATS = [
  { type: 'love', cx: 464, cy: 360 },
  { type: 'logic', cx: 600, cy: 88 },
  { type: 'reason', cx: 464, cy: 224 },
  { type: 'science', cx: 464, cy: 768 },
]
/** Tap rects measured on this Easy night. Begin at 390 matches the 1.4.582 dock pin. */
const TYPE_LABEL_PINS = {
  '375x667': {
    planted: { begin: { x: 67.5, y: 602.6, w: 240, h: 56.4 }, continue: null, rail: { 'rail-love': { x: 316, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 316, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 316, y: 208, w: 48, h: 48 }, 'rail-science': { x: 316, y: 260, w: 48, h: 48 } }, docks: { 'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 }, 'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 }, 'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 }, 'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 } }, card: {} },
    card: { begin: { x: 67.5, y: 602.6, w: 240, h: 56.4 }, continue: null, rail: { 'rail-love': { x: 316, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 316, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 316, y: 208, w: 48, h: 48 }, 'rail-science': { x: 316, y: 260, w: 48, h: 48 } }, docks: { 'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 }, 'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 }, 'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 }, 'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 } }, card: { pull: { x: 216, y: 398, w: 32, h: 32 }, 'pip-far': { x: 88, y: 432.4, w: 18, h: 16 }, 'buy-far': { x: 168, y: 407.7, w: 46, h: 44 }, 'pip-strong': { x: 88, y: 477.4, w: 18, h: 16 }, 'buy-strong': { x: 168, y: 452.7, w: 46, h: 44 } } },
    r5: { begin: null, continue: { x: 125, y: 603, w: 125, h: 56 }, rail: { 'rail-love': { x: 316, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 316, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 316, y: 208, w: 48, h: 48 }, 'rail-science': { x: 316, y: 260, w: 48, h: 48 } }, docks: { 'dock-new': { x: 6, y: 321.9, w: 52, h: 53.1 }, 'dock-candle': { x: 6, y: 377.9, w: 52, h: 53.1 } }, card: {} },
    r1: { begin: null, continue: { x: 125, y: 603, w: 125, h: 56 }, rail: { 'rail-love': { x: 316, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 316, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 316, y: 208, w: 48, h: 48 }, 'rail-science': { x: 316, y: 260, w: 48, h: 48 } }, docks: { 'dock-new': { x: 6, y: 321.9, w: 52, h: 53.1 } }, card: {} },
  },
  '390x844': {
    planted: { begin: { x: 75, y: 779.6, w: 240, h: 56.4 }, continue: null, rail: { 'rail-love': { x: 331, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 331, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 331, y: 208, w: 48, h: 48 }, 'rail-science': { x: 331, y: 260, w: 48, h: 48 } }, docks: { 'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 }, 'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 }, 'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 }, 'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 } }, card: {} },
    card: { begin: { x: 75, y: 779.6, w: 240, h: 56.4 }, continue: null, rail: { 'rail-love': { x: 331, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 331, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 331, y: 208, w: 48, h: 48 }, 'rail-science': { x: 331, y: 260, w: 48, h: 48 } }, docks: { 'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 }, 'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 }, 'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 }, 'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 } }, card: { pull: { x: 233.3, y: 269.9, w: 32, h: 32 }, 'pip-far': { x: 105.3, y: 304.3, w: 18, h: 16 }, 'buy-far': { x: 185.3, y: 279.5, w: 46, h: 44 }, 'pip-strong': { x: 105.3, y: 349.3, w: 18, h: 16 }, 'buy-strong': { x: 185.3, y: 324.5, w: 46, h: 44 } } },
    r5: { begin: null, continue: { x: 132.5, y: 780, w: 125, h: 56 }, rail: { 'rail-love': { x: 331, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 331, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 331, y: 208, w: 48, h: 48 }, 'rail-science': { x: 331, y: 260, w: 48, h: 48 } }, docks: { 'dock-new': { x: 6, y: 498.9, w: 52, h: 53.1 }, 'dock-candle': { x: 6, y: 554.9, w: 52, h: 53.1 } }, card: {} },
    r1: { begin: null, continue: { x: 132.5, y: 780, w: 125, h: 56 }, rail: { 'rail-love': { x: 331, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 331, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 331, y: 208, w: 48, h: 48 }, 'rail-science': { x: 331, y: 260, w: 48, h: 48 } }, docks: { 'dock-new': { x: 6, y: 498.9, w: 52, h: 53.1 } }, card: {} },
  },
  '412x915': {
    planted: { begin: { x: 86, y: 850.6, w: 240, h: 56.4 }, continue: null, rail: { 'rail-love': { x: 353, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 353, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 353, y: 208, w: 48, h: 48 }, 'rail-science': { x: 353, y: 260, w: 48, h: 48 } }, docks: { 'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 }, 'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 }, 'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 }, 'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 } }, card: {} },
    card: { begin: { x: 86, y: 850.6, w: 240, h: 56.4 }, continue: null, rail: { 'rail-love': { x: 353, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 353, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 353, y: 208, w: 48, h: 48 }, 'rail-science': { x: 353, y: 260, w: 48, h: 48 } }, docks: { 'dock-candle': { x: 6, y: 177, w: 52, h: 53.1 }, 'dock-bell': { x: 6, y: 235, w: 52, h: 53.1 }, 'dock-incense': { x: 6, y: 293, w: 52, h: 53.1 }, 'dock-cross': { x: 6, y: 351, w: 52, h: 53.1 } }, card: { pull: { x: 226, y: 349, w: 32, h: 32 }, 'pip-far': { x: 98, y: 383.4, w: 18, h: 16 }, 'buy-far': { x: 178, y: 358.6, w: 46, h: 44 }, 'pip-strong': { x: 98, y: 428.4, w: 18, h: 16 }, 'buy-strong': { x: 178, y: 403.6, w: 46, h: 44 } } },
    r5: { begin: null, continue: { x: 143.5, y: 851, w: 125, h: 56 }, rail: { 'rail-love': { x: 353, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 353, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 353, y: 208, w: 48, h: 48 }, 'rail-science': { x: 353, y: 260, w: 48, h: 48 } }, docks: { 'dock-new': { x: 6, y: 569.9, w: 52, h: 53.1 }, 'dock-candle': { x: 6, y: 625.9, w: 52, h: 53.1 } }, card: {} },
    r1: { begin: null, continue: { x: 143.5, y: 851, w: 125, h: 56 }, rail: { 'rail-love': { x: 353, y: 104, w: 48, h: 48 }, 'rail-logic': { x: 353, y: 156, w: 48, h: 48 }, 'rail-reason': { x: 353, y: 208, w: 48, h: 48 }, 'rail-science': { x: 353, y: 260, w: 48, h: 48 } }, docks: { 'dock-new': { x: 6, y: 569.9, w: 52, h: 53.1 } }, card: {} },
  },
  '768x1024': {
    planted: { begin: { x: 77.8, y: 710, w: 162, h: 56 }, continue: null, rail: { 'rail-love': { x: 682, y: 121, w: 60, h: 69.3 }, 'rail-logic': { x: 682, y: 196.3, w: 60, h: 69.3 }, 'rail-reason': { x: 682, y: 271.6, w: 60, h: 69.3 }, 'rail-science': { x: 682, y: 346.9, w: 60, h: 69.3 } }, docks: { 'dock-candle': { x: 77.8, y: 770, w: 162, h: 52 }, 'dock-bell': { x: 77.8, y: 826, w: 162, h: 52 }, 'dock-incense': { x: 77.8, y: 882, w: 162, h: 52 }, 'dock-cross': { x: 77.8, y: 938, w: 162, h: 52 } }, card: {} },
    card: { begin: { x: 77.8, y: 710, w: 162, h: 56 }, continue: null, rail: { 'rail-love': { x: 682, y: 121, w: 60, h: 69.3 }, 'rail-logic': { x: 682, y: 196.3, w: 60, h: 69.3 }, 'rail-reason': { x: 682, y: 271.6, w: 60, h: 69.3 }, 'rail-science': { x: 682, y: 346.9, w: 60, h: 69.3 } }, docks: { 'dock-candle': { x: 77.8, y: 770, w: 162, h: 52 }, 'dock-bell': { x: 77.8, y: 826, w: 162, h: 52 }, 'dock-incense': { x: 77.8, y: 882, w: 162, h: 52 }, 'dock-cross': { x: 77.8, y: 938, w: 162, h: 52 } }, card: { pull: { x: 372.7, y: 305, w: 32, h: 32 }, 'pip-far': { x: 246.7, y: 354.8, w: 20, h: 20 }, 'buy-far': { x: 246.7, y: 380.8, w: 148, h: 52 }, 'pip-strong': { x: 246.7, y: 466.8, w: 20, h: 20 }, 'buy-strong': { x: 246.7, y: 492.8, w: 148, h: 52 } } },
    r5: { begin: null, continue: { x: 86.8, y: 937, w: 70, h: 40 }, rail: { 'rail-love': { x: 682, y: 121, w: 60, h: 69.3 }, 'rail-logic': { x: 682, y: 196.3, w: 60, h: 69.3 }, 'rail-reason': { x: 682, y: 271.6, w: 60, h: 69.3 }, 'rail-science': { x: 682, y: 346.9, w: 60, h: 69.3 } }, docks: { 'dock-new': { x: 160.8, y: 937, w: 95.5, h: 40 }, 'dock-candle': { x: 260.3, y: 937, w: 79.5, h: 40 } }, card: {} },
    r1: { begin: null, continue: { x: 86.8, y: 937, w: 70, h: 40 }, rail: { 'rail-love': { x: 682, y: 121, w: 60, h: 69.3 }, 'rail-logic': { x: 682, y: 196.3, w: 60, h: 69.3 }, 'rail-reason': { x: 682, y: 271.6, w: 60, h: 69.3 }, 'rail-science': { x: 682, y: 346.9, w: 60, h: 69.3 } }, docks: { 'dock-new': { x: 160.8, y: 937, w: 95.5, h: 40 } }, card: {} },
  },
}

function typeLabelRound(n) {
  return Math.round(n * 10) / 10
}

function typeLabelBoxDelta(now, was) {
  if (!now || !was) return null
  let worst = 0
  for (const key of ['x', 'y', 'w', 'h']) worst = Math.max(worst, Math.abs(typeLabelRound(now[key] - was[key])))
  return worst
}

function typeLabelSearch(round) {
  return TYPE_LABEL_SEARCH.replace('nwRound=18', `nwRound=${round}`)
}

/** One gold on this frame: Begin when planted, a path buy on the open card, Continue after a clear. */
async function typeLabelGoldCount(page, state) {
  return page.evaluate((state) => {
    const gold = (value) => {
      const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
      let match
      while ((match = re.exec(value || ''))) {
        const r = Number(match[1])
        const g = Number(match[2])
        const b = Number(match[3])
        const a = match[4] === undefined ? 1 : Number(match[4])
        if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
      }
      return false
    }
    const visible = (el) => {
      const style = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && box.width > 1 && box.height > 1
    }
    const goldOf = (el) => {
      const style = getComputedStyle(el)
      const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => parseFloat(style[`border${side}Width`]) > 0 && gold(style[`border${side}Color`]))
      return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow)
    }
    const nameOf = (el) => `${el.tagName}.${el.getAttribute('class') || ''}`.replace(/\s+/g, ' ').trim().slice(0, 80)
    const want =
      state === 'planted'
        ? document.querySelectorAll('.defend-go')
        : state === 'card'
          ? document.querySelectorAll('.defend-tower-card [data-path-buy]')
          : document.querySelectorAll('.defend-continue, button.defend-new-lamp')
    const names = [...want].filter((el) => visible(el) && goldOf(el)).map(nameOf)
    return { gold: names.length, names }
  }, state)
}

async function sampleTypeLabelChrome(page) {
  return page.evaluate(async () => {
    const round = (n) => Math.round(n * 10) / 10
    const shown = (el) => {
      if (!el) return false
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
      const box = el.getBoundingClientRect()
      return box.width > 1 && box.height > 1
    }
    const boxOf = (el) => {
      const rect = el.getBoundingClientRect()
      return {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        x: round(rect.x),
        y: round(rect.y),
        w: round(rect.width),
        h: round(rect.height),
      }
    }
    const paintOf = (el) => {
      const rect = el.getBoundingClientRect()
      let left = rect.left
      let right = rect.right
      let top = rect.top
      let bottom = rect.bottom
      const range = document.createRange()
      for (const child of el.childNodes) {
        if (child.nodeType !== 3 || !(child.textContent || '').trim()) continue
        range.selectNodeContents(child)
        for (const bit of range.getClientRects()) {
          if (bit.width <= 0 || bit.height <= 0) continue
          left = Math.min(left, bit.left)
          right = Math.max(right, bit.right)
          top = Math.min(top, bit.top)
          bottom = Math.max(bottom, bit.bottom)
        }
      }
      const extraW = Math.max(0, el.scrollWidth - Math.max(el.clientWidth, right - left))
      const extraH = Math.max(0, el.scrollHeight - Math.max(el.clientHeight, bottom - top))
      left -= extraW / 2
      right += extraW / 2
      top -= extraH / 2
      bottom += extraH / 2
      return { left, top, right, bottom, x: round(left), y: round(top), w: round(right - left), h: round(bottom - top) }
    }
    const area = (a, b) => {
      const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
      const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
      return w * h
    }
    const union = (sel) => [...document.querySelectorAll(sel)].filter(shown).map(boxOf)
    const nameOf = (el) => `${el.tagName}.${el.getAttribute('class') || ''}`.replace(/\s+/g, ' ').trim().slice(0, 80)
    const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
    const lineOf = (el) => {
      if (!shown(el)) return null
      const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      const source = norm(directs.length ? directs.map((child) => child.textContent).join('') : el.textContent)
      const range = document.createRange()
      let rendered = ''
      const host = { left: rect.left - 1, right: rect.right + 1, top: rect.top - 1, bottom: rect.bottom + 1 }
      const nodes = directs.length ? directs : []
      for (const child of nodes) {
        const raw = child.textContent || ''
        for (let i = 0; i < raw.length; i += 1) {
          const ch = raw[i]
          if (!ch.trim()) {
            rendered += ch
            continue
          }
          range.setStart(child, i)
          range.setEnd(child, i + 1)
          let painted = false
          for (const bit of range.getClientRects()) {
            if (bit.width <= 0 || bit.height <= 0) continue
            if (bit.right > host.left && bit.left < host.right && bit.bottom > host.top && bit.top < host.bottom) {
              painted = true
              break
            }
          }
          if (painted) rendered += ch
        }
      }
      if (!nodes.length) rendered = source
      return {
        name: nameOf(el),
        source,
        rendered: norm(rendered),
        overflow: style.overflow,
        overflowX: style.overflowX,
        overflowY: style.overflowY,
        scroll: el.scrollWidth,
        client: el.clientWidth,
        scrollH: el.scrollHeight,
        clientH: el.clientHeight,
      }
    }
    const tapKey = (el) => {
      if (el.classList.contains('defend-go')) return 'begin'
      if (el.classList.contains('defend-continue')) return 'continue'
      if (el.classList.contains('defend-candle-lamp')) return 'dock-candle'
      if (el.classList.contains('defend-bell-lamp')) return 'dock-bell'
      if (el.classList.contains('defend-incense-lamp')) return 'dock-incense'
      if (el.classList.contains('defend-cross-lamp')) return 'dock-cross'
      if (el.classList.contains('defend-new-lamp')) return 'dock-new'
      const buy = el.getAttribute('data-path-buy')
      if (buy) return `buy-${buy}`
      const pip = el.getAttribute('data-path-pip')
      if (pip) return `pip-${pip}`
      if (el.classList.contains('defend-tower-pull')) return 'pull'
      if (el.classList.contains('defend-bright-buy')) return 'bright'
      if (el.classList.contains('defend-lesson-open')) return 'lesson'
      return ''
    }
    const selOf = (el) => {
      const cls = (el.getAttribute('class') || '').replace(/\s+/g, '.')
      const plot = el.getAttribute('data-chip-plot')
      const hide = el.getAttribute('data-chrome-hide')
      return `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}${plot ? `[data-chip-plot=${plot}]` : ''}${hide ? `[data-chrome-hide=${hide}]` : ''}`
    }
    const labelBox = (el) => (el.matches('.defend-type-chip') ? boxOf(el) : paintOf(el))
    const read = () => {
      const nodes = [...document.querySelectorAll('text.defend-type-label, .defend-type-chip')]
      const visibleNodes = nodes.filter(shown).map((el) => ({
        selector: selOf(el),
        text: norm(el.textContent),
        kind: el.matches('.defend-type-chip') ? 'chip' : 'svg',
        box: labelBox(el),
      }))
      const regions = {
        begin: union('.defend-go'),
        continue: union('.defend-continue'),
        rail: union('.nw-rail'),
        clearRow: union('.defend-clear-row button:not(.defend-continue), button.defend-new-lamp'),
        hud: union('.nw-hud, .nw-wave-overlay .defend-wave'),
      }
      const sum = (key) =>
        Math.round(
          visibleNodes.reduce(
            (total, label) => total + regions[key].reduce((hit, box) => hit + area(label.box, box), 0),
            0,
          ),
        )
      const byText = {}
      for (const n of visibleNodes) {
        byText[n.text] = byText[n.text] || []
        byText[n.text].push(`${n.kind}:${n.selector}`)
      }
      const doubles = Object.entries(byText).filter(([, v]) => v.length > 1)
      const rects = {}
      const hits = []
      const take = (key, el) => {
        if (!key || !el || !shown(el) || rects[key]) return
        const rect = boxOf(el)
        rects[key] = { x: rect.x, y: rect.y, w: rect.w, h: rect.h }
        const cx = rect.left + (rect.right - rect.left) / 2
        const cy = rect.top + (rect.bottom - rect.top) / 2
        if (cx <= 1 || cy <= 1 || cx >= innerWidth - 1 || cy >= innerHeight - 1) {
          hits.push(`${key} offscreen`)
          return
        }
        const node = document.elementFromPoint(cx, cy)
        const hit = node === el || Boolean(node && el.contains(node))
        if (!hit) hits.push(`${key} -> ${node ? nameOf(node) : 'none'}`)
      }
      for (const el of document.querySelectorAll('.nw-rail .defend-ability')) take(`rail-${el.getAttribute('data-type') || 'x'}`, el)
      for (const el of document.querySelectorAll('button, a.btn, [role="button"]')) {
        if (!(el instanceof HTMLElement)) continue
        if (el.closest('.defend-nw-debug, [hidden]')) continue
        take(tapKey(el), el)
      }
      const labelNodes = [...document.querySelectorAll('text.defend-type-label, .defend-type-chip')]
      const fonts = labelNodes
        .filter(shown)
        .map((el) => ({ name: nameOf(el), px: parseFloat(getComputedStyle(el).fontSize) }))
      const lines = labelNodes.map(lineOf).filter(Boolean)
      const pan = document.querySelector('.nw-pan')?.style?.transform || ''
      return {
        begin: sum('begin'),
        continue: sum('continue'),
        rail: sum('rail'),
        clearRow: sum('clearRow'),
        hud: sum('hud'),
        visibleLabels: visibleNodes.length,
        labels: visibleNodes,
        selectors: visibleNodes.map((n) => n.selector),
        doubles,
        rects,
        hits,
        lines,
        fonts,
        pan,
      }
    }
    const frames = []
    await new Promise((resolve) => {
      const tick = () => {
        frames.push(read())
        if (frames.length < 8) requestAnimationFrame(tick)
        else resolve()
      }
      requestAnimationFrame(tick)
    })
    return frames
  })
}

async function plantTypeLabelSeats(page, label) {
  const rings = await page.evaluate(() =>
    [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((ring) => ({
      cx: Number(ring.getAttribute('cx')),
      cy: Number(ring.getAttribute('cy')),
    })),
  )
  for (const seat of TYPE_LABEL_SEATS) {
    assert.ok(
      rings.some((ring) => ring.cx === seat.cx && ring.cy === seat.cy),
      `${label} seat ${seat.type}@${seat.cx},${seat.cy} is live ${JSON.stringify(rings)}`,
    )
    await glyphPlantAt(page, seat.type, seat, label)
  }
  assert.equal(await page.locator('.defend-pad').count(), 4, `${label} four lamps are planted`)
  if (process.env.NW_TYPE_LABEL_RECENTER === '1') {
    const recenter = page.getByRole('button', { name: 'Recenter map' })
    if (await recenter.count()) {
      await recenter.click()
      await page.waitForTimeout(250)
    }
  }
}

function typeLabelSplit(rects) {
  const docks = {}
  const card = {}
  const rail = {}
  let begin = null
  let cont = null
  for (const [key, rect] of Object.entries(rects || {})) {
    if (key === 'begin') begin = rect
    else if (key === 'continue') cont = rect
    else if (key.startsWith('rail-')) rail[key] = rect
    else if (key.startsWith('dock-')) docks[key] = rect
    else card[key] = rect
  }
  return { begin, continue: cont, rail, docks, card }
}

/**
 * #949. Easy type labels stay off Begin, Continue, the rail, the clear row and the HUD.
 * Phone and tablet. Reuses the Night Watch plant helpers and clearToBoost.
 */
async function checkNwTypeLabelChrome(browser, port, errors) {
  const only = process.env.NW_TYPE_LABEL_SIZE
  const wantStates = new Set((process.env.NW_TYPE_LABEL_STATE || 'planted,card,r5,r1').split(','))
  const liveBase =
    process.env.NW_TYPE_LABEL_LIVE === '1' ? 'https://cphillippe.github.io/Silver-dollar-city/' : undefined
  const problems = []
  const seenProblems = new Set()
  const fail = (line) => {
    if (seenProblems.has(line)) return
    seenProblems.add(line)
    problems.push(line)
  }
  for (const [width, height] of TYPE_LABEL_SIZES) {
    const size = `${width}x${height}`
    if (only && only !== size) continue
    const seen = {}
    const run = async (round, states) => {
      const { context, page } = await openMap(browser, port, width, height, 'a2', {
        motion: true,
        search: typeLabelSearch(round),
        baseURL: liveBase,
      })
      page.on('pageerror', (error) => errors.push(`type-label ${size} r${round} ${error}`))
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return
        const text = msg.text()
        if (text.includes('Encountered two children with the same key')) return
        errors.push(`type-label ${size} r${round} ${text}`)
      })
      if (width <= 480) await assertGlyphCamera(page, `${size} r${round}`)
      await page.evaluate(() => document.fonts?.ready)
      await plantTypeLabelSeats(page, `${size} r${round}`)
      const sample = async (state) => {
        if (!wantStates.has(state)) return
        if (width === 768) {
          const settled = await page.evaluate(async () => {
            const go = document.querySelector('.defend-go')
            if (!(go instanceof HTMLElement) || go.getClientRects().length === 0) return { ok: true, absent: true }
            const running = () => go.getAnimations().some((anim) => anim.animationName === 'defend-go' && anim.playState === 'running')
            const box = () => {
              const rect = go.getBoundingClientRect()
              return [rect.x, rect.y, rect.width, rect.height].map((n) => (Math.round(n * 10) / 10).toFixed(1)).join(',')
            }
            const start = performance.now()
            let reads = []
            while (performance.now() - start < 200) {
              if (running()) reads = []
              else {
                reads.push(box())
                if (reads.length > 4) reads.shift()
                if (reads.length === 4 && reads.every((item) => item === reads[0])) return { ok: true, running: false, box: reads[0] }
              }
              await new Promise((resolve) => requestAnimationFrame(resolve))
            }
            return { ok: false, running: running(), animation: getComputedStyle(go).animation, box: box() }
          })
          if (!settled.ok) fail(`checkNwTypeLabelChrome bob ${size} ${state} defend-go still running animation=${settled.animation} box=${settled.box}`)
        }
        await page.waitForTimeout(80)
        const frames = await sampleTypeLabelChrome(page)
        const goldCues = await typeLabelGoldCount(page, state)
        assert.ok(frames.length >= 8, `${size} ${state} sampled ${frames.length} frames`)
        seen[state] = frames[0]?.rects || {}
        console.log(
          `checkNwTypeLabelChrome box ${size} ${state} pan=${JSON.stringify(frames[0]?.pan || '')} selectors=${JSON.stringify(frames[0]?.selectors || [])}`,
        )
        console.log(`checkNwTypeLabelChrome sel ${size} ${state} ${JSON.stringify(frames[0]?.selectors || [])}`)
        let clipped = 0
        let lineMismatch = 0
        const logged = new Set()
        for (const frame of frames) {
          const fontMin =
            frame.fonts?.length > 0 ? Math.min(...frame.fonts.map((row) => row.px)) : 0
          console.log(`checkNwTypeLabelChrome font ${size} ${state} min=${fontMin}`)
          for (const row of frame.fonts || []) {
            if (row.px < 13) {
              fail(`checkNwTypeLabelChrome font ${size} ${state} ${row.name}=${row.px} min=13`)
            }
          }
          const line = `checkNwTypeLabelChrome ov ${size} ${state} begin=${frame.begin} continue=${frame.continue} rail=${frame.rail} clearRow=${frame.clearRow} hud=${frame.hud} visibleLabels=${frame.visibleLabels}`
          console.log(line)
          if (frame.begin !== 0 || frame.continue !== 0 || frame.rail !== 0 || frame.clearRow !== 0 || frame.hud !== 0) fail(line)
          if (frame.visibleLabels < 1) fail(`checkNwTypeLabelChrome ov ${size} ${state} visibleLabels=0`)
          for (const [text, parts] of frame.doubles || []) {
            fail(`checkNwTypeLabelChrome double ${size} ${state} ${text} ${parts.join(' ')}`)
          }
          for (const row of frame.lines) {
            const note = `${row.name}|${row.overflow}|${row.overflowX}|${row.overflowY}|${row.scroll}|${row.client}|${row.scrollH}|${row.clientH}|${row.rendered}|${row.source}`
            if (!logged.has(note)) {
              logged.add(note)
              console.log(
                `checkNwTypeLabelChrome line ${size} ${state} ${row.name} overflow=${row.overflow} overflowX=${row.overflowX} overflowY=${row.overflowY} scroll=${row.scroll} client=${row.client} scrollH=${row.scrollH} clientH=${row.clientH} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`,
              )
            }
            if (row.rendered !== row.source) {
              lineMismatch += 1
              fail(
                `checkNwTypeLabelChrome line ${size} ${state} ${row.name} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`,
              )
            }
            if (row.scroll > row.client + 1 || row.scrollH > row.clientH + 1) clipped += 1
          }
          const wantHit = []
          if (frame.rects.begin) wantHit.push('begin')
          if (frame.rects.continue) wantHit.push('continue')
          for (const key of Object.keys(frame.rects)) if (key.startsWith('rail-')) wantHit.push(key)
          for (const miss of frame.hits) {
            const key = miss.split(' ')[0]
            if (wantHit.includes(key)) fail(`checkNwTypeLabelChrome hit ${size} ${state} ${miss}`)
          }
        }
        if (clipped !== 0) fail(`checkNwTypeLabelChrome clip ${size} ${state} clipped=${clipped}`)
        else if (logged.size) console.log(`checkNwTypeLabelChrome clip ${size} ${state} clipped=0`)
        const centre = (key) => {
          if (!frames.some((frame) => frame.rects?.[key])) return 'absent'
          return frames.some((frame) => frame.hits.some((miss) => miss.startsWith(`${key} `))) ? 'miss' : 'button'
        }
        const beginHit = centre('begin')
        const continueHit = centre('continue')
        const railKeys = [...new Set(frames.flatMap((frame) => Object.keys(frame.rects || {}).filter((key) => key.startsWith('rail-'))))]
        const railHit =
          railKeys.length === 0
            ? 'absent'
            : railKeys.some((key) => frames.some((frame) => frame.hits.some((miss) => miss.startsWith(`${key} `))))
              ? 'miss'
              : 'button'
        console.log(`checkNwTypeLabelChrome hit ${size} ${state} begin=${beginHit} continue=${continueHit} rail=${railHit}`)
        if (beginHit === 'miss' || continueHit === 'miss' || railHit === 'miss') {
          fail(`checkNwTypeLabelChrome hit ${size} ${state} begin=${beginHit} continue=${continueHit} rail=${railHit}`)
        }
        const gold = goldCues.gold
        if (gold !== 1) fail(`checkNwTypeLabelChrome gold ${size} ${state} gold=${gold} names=${goldCues.names.join(' | ') || '(none)'}`)
        const worstOv = frames.reduce(
          (acc, frame) => ({
            begin: Math.max(acc.begin, frame.begin),
            continue: Math.max(acc.continue, frame.continue),
            rail: Math.max(acc.rail, frame.rail),
            clearRow: Math.max(acc.clearRow, frame.clearRow),
            hud: Math.max(acc.hud, frame.hud),
            visibleLabels: Math.min(acc.visibleLabels, frame.visibleLabels),
          }),
          { begin: 0, continue: 0, rail: 0, clearRow: 0, hud: 0, visibleLabels: frames[0].visibleLabels },
        )
        if (
          worstOv.begin === 0 &&
          worstOv.continue === 0 &&
          worstOv.rail === 0 &&
          worstOv.clearRow === 0 &&
          worstOv.hud === 0 &&
          worstOv.visibleLabels >= 1 &&
          clipped === 0 &&
          lineMismatch === 0 &&
          beginHit !== 'miss' &&
          continueHit !== 'miss' &&
          railHit !== 'miss' &&
          gold === 1
        ) {
          console.log(
            `checkNwTypeLabelChrome ok ${size} ${state} frames=${frames.length} begin=0 continue=0 rail=0 clearRow=0 hud=0 visibleLabels=${worstOv.visibleLabels} clipped=0 gold=1`,
          )
        }
        console.log(`checkNwTypeLabelChrome pin ${size} ${state} ${JSON.stringify(typeLabelSplit(frames[0]?.rects || {}))}`)
      }
      if (round === 18) {
        await sample('planted')
        if (wantStates.has('card')) {
          if (width === 375) await panOnBoard(page, -20, 240)
          await page.locator('.defend-clear-lamp[data-tower-type="love"]').click()
          await page.locator('.defend-tower-card').waitFor()
          await page.waitForTimeout(400)
          await sample('card')
        }
      } else {
        if (round === 5) await clearToBoost(page, `${size} r${round}`)
        else await clearTypeLabelRound(page, `${size} r${round}`)
        await page.locator('.defend-continue').waitFor()
        await page.waitForTimeout(300)
        await sample(round === 5 ? 'r5' : 'r1')
      }
      await context.close()
    }
    if (wantStates.has('planted') || wantStates.has('card')) await run(18, ['planted', 'card'])
    if (wantStates.has('r5')) await run(5, ['r5'])
    if (wantStates.has('r1')) await run(1, ['r1'])
    const worst = { begin: 0, continue: 0, rail: 0, dock: 0, card: 0 }
    const pin = TYPE_LABEL_PINS?.[size]
    for (const [state, rects] of Object.entries(seen)) {
      const split = typeLabelSplit(rects)
      const pinned = pin?.[state]
      if (!pinned) continue
      const lone = (key, now, was) => {
        const delta = typeLabelBoxDelta(now, was)
        if (delta == null) {
          if (!now && !was) return
          fail(`checkNwTypeLabelChrome delta ${size} ${state} missing ${key}`)
          return
        }
        worst[key] = Math.max(worst[key], delta)
      }
      lone('begin', split.begin, pinned.begin)
      lone('continue', split.continue, pinned.continue)
      for (const [key, now, was] of [
        ['rail', split.rail, pinned.rail],
        ['dock', split.docks, pinned.docks],
        ['card', split.card, pinned.card],
      ]) {
        const group = nwDockGroupDelta(now, was)
        if (group.missing) fail(`checkNwTypeLabelChrome delta ${size} ${state} missing ${key}`)
        worst[key] = Math.max(worst[key], group.worst)
      }
    }
    if (pin) {
      const fmt = (n) => typeLabelRound(n).toFixed(1)
      const line = `checkNwTypeLabelChrome delta ${size} begin=${fmt(worst.begin)} continue=${fmt(worst.continue)} rail=${fmt(worst.rail)} dock=${fmt(worst.dock)} card=${fmt(worst.card)}`
      console.log(line)
      if (worst.begin > 0.5 || worst.continue > 0.5 || worst.rail > 0.5 || worst.dock > 0.5 || worst.card > 0.5) fail(line)
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** Easy map05 camera-off pre-plant. `nwLamps=0` paints Begin gold, so this night omits it. openMap adds nwMap. */
const MAP05_RING_SEARCH = '?playtest=1&nwSeed=2&nwCam=0'

const MAP05_RING_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
  [768, 1024],
]

/** Tap rects on 1.4.583, camera off, before the Candle dock was added to the seat picker. */
const MAP05_RING_PINS = {
  '375x667': {
    begin: { x: 67.5, y: 602.6, w: 240, h: 56.4 },
    candle: { x: 6, y: 177, w: 52, h: 53.1 },
    rail: { x: 310, y: 98, w: 60, h: 216 },
    seats: [
      { x: 59.4, y: 183.1, w: 46.6, h: 46.6 },
      { x: 128.3, y: 527.3, w: 46.6, h: 46.6 },
      { x: 197.1, y: 527.3, w: 46.6, h: 46.6 },
    ],
  },
  '390x844': {
    begin: { x: 75, y: 779.6, w: 240, h: 56.4 },
    candle: { x: 6, y: 177, w: 52, h: 53.1 },
    rail: { x: 325, y: 98, w: 60, h: 216 },
    seats: [
      { x: 27.4, y: 210.9, w: 60.9, h: 60.9 },
      { x: 117.5, y: 661.2, w: 60.9, h: 60.9 },
      { x: 207.6, y: 661.2, w: 60.9, h: 60.9 },
    ],
  },
  '412x915': {
    begin: { x: 86, y: 850.6, w: 240, h: 56.4 },
    candle: { x: 6, y: 177, w: 52, h: 53.1 },
    rail: { x: 347, y: 98, w: 60, h: 216 },
    seats: [
      { x: 22.6, y: 222, w: 66.7, h: 66.7 },
      { x: 121.2, y: 714.9, w: 66.7, h: 66.7 },
      { x: 219.8, y: 714.9, w: 66.7, h: 66.7 },
    ],
  },
  '768x1024': {
    begin: { x: 77.8, y: 878, w: 162, h: 56 },
    candle: { x: 77.8, y: 938, w: 162, h: 52 },
    rail: { x: 674, y: 113, w: 76, h: 311.3 },
    seats: [
      { x: 186, y: 247.1, w: 72, h: 72 },
      { x: 292.5, y: 779.2, w: 72, h: 72 },
      { x: 398.9, y: 779.2, w: 72, h: 72 },
    ],
  },
}

/** Gold seat the camera-on picker used on 1.4.583 at 390. The cam-off stroke test must not move it. */
const MAP05_CAM_ON_GOLD = '328,904'

/** Camera-off gold seats. 375 and 768 were already clear on 192,224. */
const MAP05_GOLD_SEAT = {
  '375x667': '192,224',
  '390x844': '328,904',
  '412x915': '328,904',
  '768x1024': '192,224',
}

/** Camera-on map05 at 390. The picker must not move these. */
const MAP05_RING_CAM_ON = {
  begin: { x: 75, y: 779.6, w: 240, h: 56.4 },
  candle: { x: 6, y: 177, w: 52, h: 53.1 },
  rail: { x: 325, y: 98, w: 60, h: 216 },
  seats: [
    { x: -39.6, y: -42.4, w: 85.3, h: 85.3 },
    { x: 86.5, y: 588.1, w: 85.3, h: 85.3 },
    { x: 212.6, y: 588.1, w: 85.3, h: 85.3 },
  ],
}

function map05Round(n) {
  return Math.round(n * 10) / 10
}

function map05RectDelta(now, was) {
  if (!now || !was) return null
  let worst = 0
  for (const key of ['x', 'y', 'w', 'h']) worst = Math.max(worst, Math.abs(now[key] - was[key]))
  return worst
}

/**
 * #884b. Easy map05, camera off. The first-seat gold ring stays fully visible.
 * One gold cue. Begin stays grey. Candle, Begin, the rail, and the live seats do not move.
 */
async function checkMap05CamOffRing(browser, port, errors) {
  const only = process.env.NW_MAP05_RING_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const sample = async (page) =>
    page.evaluate(async () => {
      const gold = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const round = (n) => Math.round(n * 10) / 10
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        if (r.width < 1 && r.height < 1) return null
        return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height) }
      }
      const selectorOf = (el) => {
        if (!el) return 'none'
        const tag = el.tagName.toLowerCase()
        const cls = (el.getAttribute('class') || '')
          .trim()
          .split(/\s+/)
          .filter((part) => part && part !== 'btn')
          .slice(0, 4)
          .join('.')
        return cls ? `${tag}.${cls}` : tag
      }
      const lineOf = (el) => {
        if (!el) return null
        const style = getComputedStyle(el)
        const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
        const source = directs.map((child) => child.textContent).join('').replace(/\s+/g, ' ').trim()
        const range = document.createRange()
        const host = el.getBoundingClientRect()
        let rendered = ''
        let left = Infinity
        let top = Infinity
        let right = -Infinity
        let bottom = -Infinity
        for (const child of directs) {
          const raw = child.textContent
          for (let i = 0; i < raw.length; i += 1) {
            const ch = raw[i]
            if (!ch.trim()) {
              rendered += ch
              continue
            }
            range.setStart(child, i)
            range.setEnd(child, i + 1)
            let painted = false
            for (const bit of range.getClientRects()) {
              if (bit.width <= 0 || bit.height <= 0) continue
              if (bit.right > host.left - 1 && bit.left < host.right + 1 && bit.bottom > host.top - 1 && bit.top < host.bottom + 1) {
                painted = true
                left = Math.min(left, bit.left)
                top = Math.min(top, bit.top)
                right = Math.max(right, bit.right)
                bottom = Math.max(bottom, bit.bottom)
                break
              }
            }
            if (painted) rendered += ch
          }
        }
        return {
          name: selectorOf(el),
          overflow: style.overflow,
          scroll: el.scrollWidth,
          client: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
          rendered: rendered.replace(/\s+/g, ' ').trim(),
          source,
          box: left === Infinity ? null : { x: round(left), y: round(top), w: round(right - left), h: round(bottom - top) },
        }
      }
      const cssText = (value) => {
        if (!value || value === 'none' || value === 'normal') return ''
        const first = /^"((?:\\.|[^"\\])*)"/.exec(value)
        return first ? first[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : ''
      }
      const paintBox = (text, style, host) => {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        if (!ctx) return null
        const size = Number.isFinite(parseFloat(style.lineHeight)) ? `${style.fontSize}/${style.lineHeight}` : style.fontSize
        ctx.font = `${style.fontStyle} ${style.fontWeight} ${size} ${style.fontFamily}`
        const width = ctx.measureText(text).width
        const line = parseFloat(style.lineHeight)
        const height = Number.isFinite(line) && line > 0 ? line : parseFloat(style.fontSize) * 1.2
        const align = style.textAlign || 'center'
        let x = host.x
        if (align === 'center') x = host.x + (host.width - width) / 2
        else if (align === 'right' || align === 'end') x = host.right - width
        const y = host.y + (host.height - height) / 2
        return { x: round(x), y: round(y), w: round(width), h: round(height) }
      }
      const pseudoParts = (el) => {
        const host = el.getBoundingClientRect()
        const hostStyle = getComputedStyle(el)
        const parts = ['::before', '::after']
          .map((pseudo) => {
            const style = getComputedStyle(el, pseudo)
            const source = cssText(style.content).replace(/\s+/g, ' ').trim()
            if (!source) return null
            const painted =
              style.display !== 'none' &&
              style.visibility !== 'hidden' &&
              Number(style.opacity) > 0 &&
              parseFloat(style.fontSize) > 0 &&
              host.width > 1 &&
              host.height > 1
            const measured = paintBox(source, style, host)
            const cssW = parseFloat(style.width)
            const cssH = parseFloat(style.height)
            const w = Number.isFinite(cssW) && cssW > 0 ? cssW : measured?.w || 0
            const h = Number.isFinite(cssH) && cssH > 0 ? cssH : measured?.h || 0
            return { pseudo, style, source, painted, w, h, hostStyle, host }
          })
          .filter(Boolean)
        const column = hostStyle.display === 'flex' && hostStyle.flexDirection === 'column'
        const total = parts.reduce((sum, part) => sum + part.h, 0)
        let y = host.y + Math.max(0, (host.height - total) / 2)
        return parts.map((part) => {
          const x = host.x + Math.max(0, (host.width - part.w) / 2)
          const box = part.painted ? { x: round(x), y: round(column ? y : host.y + (host.height - part.h) / 2), w: round(part.w), h: round(part.h) } : null
          if (column) y += part.h
          return {
            name: `${selectorOf(el)}${part.pseudo}`,
            overflow: hostStyle.overflow,
            scroll: el.scrollWidth,
            client: el.clientWidth,
            scrollH: el.scrollHeight,
            clientH: el.clientHeight,
            rendered: part.painted ? part.source : '',
            source: part.source,
            box,
          }
        })
      }
      const linesFor = (el) => {
        if (!el) return []
        const pseudos = pseudoParts(el)
        if (pseudos.length) return pseudos
        const text = lineOf(el)
        return text ? [text] : []
      }
      const read = () => {
        const root = document.querySelector('.defend-page')
        const chrome = 'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
        const names = !root
          ? []
          : [...root.querySelectorAll(chrome)]
              .filter((node) => !node.closest('.defend-nw-debug'))
              .filter((node) => {
                const rect = node.getBoundingClientRect()
                const style = getComputedStyle(node)
                return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
              })
              .filter((node) => {
                const style = getComputedStyle(node)
                const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
                const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
                return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow) || (text && gold(style.color))
              })
              .map((node) => `${node.tagName}.${node.getAttribute('class') || ''}`.slice(0, 80))
        const ringNodes = [...document.querySelectorAll('.defend-plant-ground circle')].filter((node) => {
          const rect = node.getBoundingClientRect()
          const style = getComputedStyle(node)
          if (rect.width <= 1 || rect.height <= 1 || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
          return gold(style.stroke) || gold(style.fill) || gold(style.filter)
        })
        const go = document.querySelector('.defend-go')
        const goStyle = go ? getComputedStyle(go) : null
        const beginGold = Boolean(
          goStyle &&
            (gold(goStyle.backgroundImage) ||
              gold(goStyle.backgroundColor) ||
              gold(goStyle.color) ||
              gold(goStyle.boxShadow) ||
              ['Top', 'Right', 'Bottom', 'Left'].some((side) => goStyle[`border${side}Width`] !== '0px' && gold(goStyle[`border${side}Color`]))),
        )
        const first = document.querySelector('.defend-plant-ground circle.is-first-seat')
        const counts = {}
        let clear = 0
        let samples = 0
        if (first?.ownerSVGElement?.getScreenCTM()) {
          const svg = first.ownerSVGElement
          const ctm = svg.getScreenCTM()
          const radius = Number(first.getAttribute('r'))
          const cx = Number(first.getAttribute('cx'))
          const cy = Number(first.getAttribute('cy'))
          const point = svg.createSVGPoint()
          samples = 48
          for (let i = 0; i < 48; i += 1) {
            const angle = (i / 48) * Math.PI * 2
            point.x = cx + Math.cos(angle) * radius
            point.y = cy + Math.sin(angle) * radius
            const at = point.matrixTransform(ctm)
            if (at.x < 0 || at.y < 0 || at.x > innerWidth || at.y > innerHeight) {
              counts.offscreen = (counts.offscreen || 0) + 1
              continue
            }
            const top = document.elementFromPoint(at.x, at.y)
            const cover = top?.closest?.('button, .nw-rail, .nw-docks, .defend-hud, .defend-go')
            if (cover && !cover.closest('.defend-board')) counts[selectorOf(cover)] = (counts[selectorOf(cover)] || 0) + 1
            else if (top?.closest?.('.defend-board') || top === first) clear += 1
            else counts[selectorOf(top)] = (counts[selectorOf(top)] || 0) + 1
          }
        }
        const hitOf = (el) => {
          if (!el) return { hit: 'missing', on: 0, own: 0 }
          const rect = el.getBoundingClientRect()
          const cx = rect.x + rect.width / 2
          const cy = rect.y + rect.height / 2
          const on = cx > 1 && cy > 1 && cx < innerWidth - 1 && cy < innerHeight - 1 ? 1 : 0
          const node = on ? document.elementFromPoint(cx, cy) : null
          const own = node === el || Boolean(node && el.contains(node)) ? 1 : 0
          return { hit: node ? selectorOf(node) : 'offscreen', on, own }
        }
        const plateOf = (clientX, clientY) => {
          const svg = document.querySelector('.defend-board')
          const ctm = svg?.getScreenCTM()
          if (!svg || !ctm) return null
          const point = svg.createSVGPoint()
          point.x = clientX
          point.y = clientY
          const local = point.matrixTransform(ctm.inverse())
          return { x: local.x, y: local.y }
        }
        const nearestSeat = (clientX, clientY) => {
          const at = plateOf(clientX, clientY)
          if (!at) return ''
          let best = ''
          let bestD = 46
          for (const ring of document.querySelectorAll('.defend-plant-ground circle.is-live')) {
            const away = Math.hypot(at.x - Number(ring.getAttribute('cx')), at.y - Number(ring.getAttribute('cy')))
            if (away > bestD) continue
            bestD = away
            best = `${ring.getAttribute('cx')},${ring.getAttribute('cy')}`
          }
          return best
        }
        const seats = [...document.querySelectorAll('.defend-plant-ground circle.is-live')]
        const candle = document.querySelector('button.defend-new-lamp.defend-candle-lamp')
        const railButtons = [...document.querySelectorAll('.nw-rail button.defend-ability')].filter((el) => {
          const rect = el.getBoundingClientRect()
          const style = getComputedStyle(el)
          return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
        })
        const filed = [...document.querySelectorAll('.defend-plant-ground circle')].find(
          (node) => node.getAttribute('cx') === '192' && node.getAttribute('cy') === '224',
        )
        const filedBox = filed ? filed.getBoundingClientRect() : null
        const candleBox = candle ? candle.getBoundingClientRect() : null
        const pad = 4
        const padOverlap = Boolean(
          filedBox &&
            candleBox &&
            filedBox.left - pad < candleBox.right &&
            filedBox.right + pad > candleBox.left &&
            filedBox.top - pad < candleBox.bottom &&
            filedBox.bottom + pad > candleBox.top,
        )
        let strokeCovered = 0
        let strokeSelector = ''
        if (filed?.ownerSVGElement?.getScreenCTM()) {
          const svg = filed.ownerSVGElement
          const ctm = svg.getScreenCTM()
          const point = svg.createSVGPoint()
          const radius = Number(filed.getAttribute('r'))
          const strokeCounts = {}
          for (let i = 0; i < 48; i += 1) {
            const angle = (i / 48) * Math.PI * 2
            point.x = 192 + Math.cos(angle) * radius
            point.y = 224 + Math.sin(angle) * radius
            const at = point.matrixTransform(ctm)
            if (at.x < 0 || at.y < 0 || at.x > innerWidth || at.y > innerHeight) continue
            const top = document.elementFromPoint(at.x, at.y)
            const cover = top?.closest?.('button, .nw-rail, .nw-docks, .defend-hud, .defend-go')
            if (cover && !cover.closest('.defend-board')) {
              strokeCovered += 1
              const name = selectorOf(cover)
              strokeCounts[name] = (strokeCounts[name] || 0) + 1
            }
          }
          const ranked = Object.entries(strokeCounts).sort((a, b) => b[1] - a[1])
          strokeSelector = ranked[0]?.[0] || ''
        }
        const cueNames = ringNodes.length ? [...names, 'circle.is-first-seat'] : names
        return {
          names: cueNames,
          gold: names.length + ringNodes.length,
          beginGold: beginGold ? 1 : 0,
          awaiting: go?.classList.contains('is-awaiting-plant') ? 1 : 0,
          text: (go?.textContent || '').replace(/\s+/g, ' ').trim(),
          cam: document.querySelector('[data-nw-cam]')?.getAttribute('data-nw-cam') || '',
          map: root?.getAttribute('data-night-map') || '',
          arrow: document.querySelectorAll('.nw-seat-arrow').length,
          seat: first ? `${first.getAttribute('cx')},${first.getAttribute('cy')}` : '',
          clear,
          samples,
          counts,
          begin: box(go),
          candle: box(candle),
          rail: box(document.querySelector('.nw-rail')),
          seats: seats.map(box),
          hits: {
            begin: hitOf(go),
            candle: hitOf(candle),
            railCount: document.querySelectorAll('.nw-rail').length,
            railButtons: railButtons.map((el) => {
              const hit = hitOf(el)
              return { type: el.getAttribute('data-type') || '', hit: hit.hit, own: hit.own, on: hit.on }
            }),
            seats: seats.map((el) => {
              const hit = hitOf(el)
              const rect = el.getBoundingClientRect()
              const mapped = hit.on ? nearestSeat(rect.x + rect.width / 2, rect.y + rect.height / 2) : ''
              return { hit: hit.hit, on: hit.on, at: `${el.getAttribute('cx')},${el.getAttribute('cy')}`, mapped }
            }),
          },
          lines: [...linesFor(go), ...linesFor(candle)],
          ringLine: lineOf(first),
          cover: {
            ring: filedBox ? box(filed) : null,
            candle: candleBox ? box(candle) : null,
            padOverlap: padOverlap ? 1 : 0,
            strokeCovered,
            strokeSelector,
          },
        }
      }
      const frames = []
      const start = performance.now()
      await new Promise((resolve) => {
        const tick = () => {
          frames.push(read())
          if (performance.now() - start < 1500) requestAnimationFrame(tick)
          else resolve()
        }
        requestAnimationFrame(tick)
      })
      return { frames, ms: Math.round(performance.now() - start) }
    })

  const run = async (width, height, camOn) => {
    const size = `${width}x${height}`
    const label = camOn ? `${size} cam-on` : size
    if (only && only !== size && only !== label) return
    const search = camOn ? '?playtest=1&nwSeed=2&nwCam=1' : MAP05_RING_SEARCH
    const { context, page } = await openMap(browser, port, width, height, 'map05', { search })
    page.on('pageerror', (error) => errors.push(`map05-ring ${label} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return
      const text = msg.text()
      if (text.includes('Encountered two children with the same key')) return
      errors.push(`map05-ring ${label} ${text}`)
    })
    await page.locator('.defend-go.is-awaiting-plant').waitFor()
    await page.locator('.defend-plant-ground circle.is-first-seat').waitFor()
    const sampled = await sample(page)
    const frames = sampled.frames
    const last = frames.at(-1)
    assert.ok(last, `${label} sampled no frames`)
    assert.ok(sampled.ms >= 1500, `${label} sampled ${sampled.ms}ms, want at least 1500`)
    assert.ok(frames.length >= 30, `${label} sampled ${frames.length} frames`)
    const pin = camOn ? MAP05_RING_CAM_ON : MAP05_RING_PINS[size]
    const before = problems.length
    const worst = { begin: 0, candle: 0, rail: 0, seat: 0 }
    let clipped = 0
    const goldCounts = [...new Set(frames.map((frame) => frame.gold))]
    const nameSet = [...new Set(frames.flatMap((frame) => frame.names))]
    let coverSelector = ''
    let coverCount = 0
    let worstShare = 1
    for (const frame of frames) {
      assert.equal(frame.map, 'map05', `${label} stays on map05`)
      assert.equal(frame.cam, camOn ? 'on' : 'off', `${label} camera`)
      assert.equal(frame.awaiting, 1, `${label} Begin stays is-awaiting-plant`)
      assert.equal(frame.text, 'Begin the watch', `${label} Begin copy`)
      assert.equal(frame.arrow, 0, `${label} has no .nw-seat-arrow`)
      assert.equal(frame.seats.length, pin.seats.length, `${label} live seat count`)
      const beginDelta = map05RectDelta(frame.begin, pin.begin)
      const candleDelta = map05RectDelta(frame.candle, pin.candle)
      const railDelta = map05RectDelta(frame.rail, pin.rail)
      const seatDelta = frame.seats.reduce((acc, now, index) => {
        const delta = map05RectDelta(now, pin.seats[index])
        return delta == null ? acc : Math.max(acc, delta)
      }, 0)
      if (beginDelta == null || candleDelta == null || railDelta == null) fail(`checkMap05CamOffRing delta ${label} missing a tap rect`)
      worst.begin = Math.max(worst.begin, beginDelta || 0)
      worst.candle = Math.max(worst.candle, candleDelta || 0)
      worst.rail = Math.max(worst.rail, railDelta || 0)
      worst.seat = Math.max(worst.seat, seatDelta)
      const share = frame.samples ? frame.clear / frame.samples : 0
      worstShare = Math.min(worstShare, share)
      const covered = Object.entries(frame.counts)
      if (covered.length) {
        covered.sort((a, b) => b[1] - a[1])
        coverSelector = covered[0][0]
        coverCount = Math.max(coverCount, covered[0][1])
      }
      for (const row of [frame.ringLine, ...frame.lines]) {
        if (!row) continue
        if (row.scroll > row.client + 1 || row.scrollH > row.clientH + 1) clipped += 1
      }
      const own = (hit, token) => hit.on === 1 && hit.own === 1 && hit.hit.includes(token)
      const railMiss = frame.hits.railButtons.filter((hit) => hit.on !== 1 || hit.own !== 1)
      const seatMiss = frame.hits.seats.filter(
        (hit) => hit.on === 1 && (!hit.hit.includes('defend-board') || hit.mapped !== hit.at),
      )
      if (!own(frame.hits.begin, 'defend-go') || !own(frame.hits.candle, 'defend-candle-lamp') || railMiss.length || seatMiss.length) {
        const railText = frame.hits.railButtons.length
          ? frame.hits.railButtons.map((hit) => `${hit.type}:${hit.hit}`).join(',')
          : `absent buttons=0 rails=${frame.hits.railCount}`
        fail(
          `checkMap05CamOffRing hit ${label} begin=${frame.hits.begin.hit} candle=${frame.hits.candle.hit} rail=${railText} seats=${frame.hits.seats.map((hit) => (hit.on ? `${hit.hit}→${hit.mapped}` : 'offscreen')).join(',')}`,
        )
      }
    }
    const fmt = (n) => map05Round(n).toFixed(1)
    const deltaLine = `checkMap05CamOffRing delta ${label} begin=${fmt(worst.begin)} candle=${fmt(worst.candle)} rail=${fmt(worst.rail)} seat=${fmt(worst.seat)}`
    console.log(deltaLine)
    if (worst.begin > 0.5 || worst.candle > 0.5 || worst.rail > 0.5 || worst.seat > 0.5) fail(deltaLine)
    const logged = new Set()
    if (!last.lines.length) fail(`checkMap05CamOffRing line ${label} rendered="" source=""`)
    for (const row of last.lines) {
      if (!row || logged.has(row.name)) continue
      logged.add(row.name)
      const boxText = row.box ? `${row.box.x},${row.box.y},${row.box.w},${row.box.h}` : 'none'
      console.log(
        `checkMap05CamOffRing line ${label} ${row.name} overflow=${row.overflow} scroll=${row.scroll} client=${row.client} scrollH=${row.scrollH} clientH=${row.clientH} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)} box=${boxText}`,
      )
      if (!row.rendered || row.rendered !== row.source) {
        fail(
          `checkMap05CamOffRing line ${label} ${row.name} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`,
        )
      }
    }
    const cover = last.cover
    const ringText = cover.ring ? `${cover.ring.x},${cover.ring.y},${cover.ring.w},${cover.ring.h}` : 'none'
    const candleText = cover.candle ? `${cover.candle.x},${cover.candle.y},${cover.candle.w},${cover.candle.h}` : 'none'
    console.log(
      `checkMap05CamOffRing cover ${label} filed=192,224 ring=${ringText} candle=${candleText} padOverlap=${cover.padOverlap} strokeCovered=${cover.strokeCovered} selector=${cover.strokeSelector || 'none'}`,
    )
    if (clipped !== 0) fail(`checkMap05CamOffRing clip ${label} clipped=${clipped}`)
    else console.log(`checkMap05CamOffRing clip ${label} clipped=0`)
    const railText = last.hits.railButtons.length
      ? last.hits.railButtons.map((hit) => `${hit.type}:button.defend-ability`).join(',')
      : `absent buttons=0 rails=${last.hits.railCount}`
    const seatText = last.hits.seats.map((hit) => (hit.on ? `board→${hit.mapped}` : 'offscreen')).join(',')
    const hitLine = `checkMap05CamOffRing hit ${label} begin=${last.hits.begin.hit} candle=${last.hits.candle.hit} rail=${railText} seats=${seatText}`
    console.log(hitLine)
    const wantSeat = camOn ? MAP05_CAM_ON_GOLD : MAP05_GOLD_SEAT[size]
    if (wantSeat && last.seat !== wantSeat) fail(`checkMap05CamOffRing seat ${label} gold=${last.seat} want=${wantSeat}`)
    if (camOn) console.log(`checkMap05CamOffRing pin ${label} liveSeat=${MAP05_CAM_ON_GOLD}`)
    const nameLabel = nameSet.join(' | ') || '(none)'
    const badGold = frames.filter((frame) => frame.gold !== 1 || frame.beginGold !== 0)
    const covered = worstShare < 1 || coverSelector
    const localFail = problems.length > before
    if (badGold.length || covered) {
      const shareText = worstShare.toFixed(3)
      fail(
        `checkMap05CamOffRing fail ${label} frames=${frames.length} gold=${goldCounts.join('|')} names=${nameLabel} strokeShare=${shareText} covered=${coverCount} selector=${coverSelector || 'none'}`,
      )
    } else if (!localFail) {
      console.log(`checkMap05CamOffRing ok ${label} frames=${frames.length} gold=1 names=${nameLabel} seat=${last.seat}`)
    }
    await context.close()
  }

  for (const [width, height] of MAP05_RING_SIZES) await run(width, height, false)
  if (!only || only === '390x844' || only === '390x844 cam-on') await run(390, 844, true)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #957 Easy first plant shockwave — live hook and no-fire cases. */
async function checkNwPlantIgnite(browser, port, errors) {
  const only = process.env.NW_PLANT_IGNITE_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }

  const installSampler = (page) =>
    page.evaluate(() => {
      window.__nwPlantIgnite = {
        frames: [],
        firstSeen: null,
        lastSeen: null,
        running: true,
        start: performance.now(),
        peakScale: 0,
      }
      const gold = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const round = (n) => Math.round(n * 10) / 10
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        if (r.width < 1 && r.height < 1) return null
        return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height) }
      }
      const readFrame = () => {
        const root = document.querySelector('.defend-page')
        const chrome =
          'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
        const names = !root
          ? []
          : [...root.querySelectorAll(chrome)]
              .filter((node) => !node.closest('.defend-nw-debug'))
              .filter((node) => {
                const rect = node.getBoundingClientRect()
                const style = getComputedStyle(node)
                return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
              })
              .filter((node) => {
                const style = getComputedStyle(node)
                const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
                const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
                return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow) || (text && gold(style.color))
              })
              .map((node) => `${node.tagName}.${node.getAttribute('class') || ''}`.slice(0, 80))
        const rings = [...document.querySelectorAll('.defend-plant-ground circle')].filter((node) => {
          const rect = node.getBoundingClientRect()
          const style = getComputedStyle(node)
          if (rect.width <= 1 || rect.height <= 1 || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
          return gold(style.stroke) || gold(style.fill) || gold(style.filter)
        })
        let igniteGold = 0
        for (const node of document.querySelectorAll('.defend-plant-ignite, .defend-plant-ignite *')) {
          const style = getComputedStyle(node)
          if (
            gold(style.stroke) ||
            gold(style.fill) ||
            gold(style.filter) ||
            gold(style.color) ||
            gold(style.backgroundColor) ||
            gold(style.boxShadow)
          ) igniteGold += 1
        }
        const ignites = [...document.querySelectorAll('.defend-plant-ignite')].filter((node) => {
          const style = getComputedStyle(node)
          return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && node.getClientRects().length > 0
        })
        const igniteVisible = ignites.length
        const ptr = igniteVisible === 0 || ignites.every((node) => getComputedStyle(node).pointerEvents === 'none')
        const ring = document.querySelector('.defend-plant-ignite-ring')
        let scale = 0
        if (ring) {
          const tr = getComputedStyle(ring).transform
          if (tr && tr !== 'none') {
            const m = tr.match(/matrix\(([^)]+)\)/)
            if (m) {
              const parts = m[1].split(',').map((v) => Number(v.trim()))
              scale = Math.max(Math.abs(parts[0] || 0), Math.abs(parts[3] || 0))
            }
          } else scale = 1
        }
        const go = document.querySelector('.defend-go')
        const candle = document.querySelector('button.defend-new-lamp.defend-candle-lamp')
        const rail = document.querySelector('.nw-rail .defend-ability[data-type="love"], .nw-rail button.defend-ability')
        const hitOf = (el, rootSel) => {
          if (!el) return 'missing'
          const rect = el.getBoundingClientRect()
          if (rect.width < 1 || rect.height < 1) return 'missing'
          const node = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
          if (!node) return 'none'
          if (node === el || el.contains(node)) return 'ok'
          if (rootSel && node.closest?.(rootSel) === el) return 'ok'
          return String(node.tagName || 'none')
        }
        return {
          names,
          rings: rings.length,
          gold: names.length + rings.length,
          igniteGold,
          igniteVisible,
          ptr,
          scale,
          igniteBox: ring ? box(ring) : null,
          begin: box(go),
          candle: box(candle),
          rail: box(rail),
          hits: {
            begin: hitOf(go, '.defend-go'),
            rail: hitOf(rail, '.defend-ability'),
            candle: hitOf(candle, 'button.defend-candle-lamp'),
          },
          awaiting: go?.classList.contains('is-awaiting-plant') ? 1 : 0,
          sprites: document.querySelectorAll('.defend-lamp-sprite').length,
        }
      }
      const tick = () => {
        const frame = readFrame()
        window.__nwPlantIgnite.frames.push(frame)
        const now = performance.now()
        if (frame.igniteVisible) {
          if (window.__nwPlantIgnite.firstSeen == null) window.__nwPlantIgnite.firstSeen = now
          window.__nwPlantIgnite.lastSeen = now
        }
        window.__nwPlantIgnite.peakScale = Math.max(window.__nwPlantIgnite.peakScale, frame.scale)
        if (window.__nwPlantIgnite.running && now - window.__nwPlantIgnite.start < 920) requestAnimationFrame(tick)
        else window.__nwPlantIgnite.running = false
      }
      requestAnimationFrame(tick)
    })

  const lineRecords = async (page) =>
    page.evaluate(() => {
      const cssText = (value) => {
        if (!value || value === 'none' || value === 'normal') return ''
        const first = /^"((?:\\.|[^"\\])*)"/.exec(value)
        return first ? first[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : ''
      }
      const selectorOf = (el) => {
        const tag = el.tagName.toLowerCase()
        const cls = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 4).join('.')
        return cls ? `${tag}.${cls}` : tag
      }
      const lineOf = (el) => {
        const style = getComputedStyle(el)
        const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
        const source = directs.map((child) => child.textContent).join('').replace(/\s+/g, ' ').trim()
        const range = document.createRange()
        const host = el.getBoundingClientRect()
        let rendered = ''
        for (const child of directs) {
          const raw = child.textContent
          for (let i = 0; i < raw.length; i += 1) {
            const ch = raw[i]
            if (!ch.trim()) {
              rendered += ch
              continue
            }
            range.setStart(child, i)
            range.setEnd(child, i + 1)
            let painted = false
            for (const bit of range.getClientRects()) {
              if (bit.width <= 0 || bit.height <= 0) continue
              if (bit.right > host.left - 1 && bit.left < host.right + 1 && bit.bottom > host.top - 1 && bit.top < host.bottom + 1) {
                painted = true
                break
              }
            }
            if (painted) rendered += ch
          }
        }
        return {
          name: selectorOf(el),
          overflow: style.overflow,
          scroll: el.scrollWidth,
          client: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
          rendered: rendered.replace(/\s+/g, ' ').trim(),
          source,
        }
      }
      const pseudoParts = (el) => {
        const host = el.getBoundingClientRect()
        const hostStyle = getComputedStyle(el)
        return ['::before', '::after']
          .map((pseudo) => {
            const style = getComputedStyle(el, pseudo)
            const source = cssText(style.content).replace(/\s+/g, ' ').trim()
            if (!source) return null
            const painted =
              style.display !== 'none' &&
              style.visibility !== 'hidden' &&
              Number(style.opacity) > 0 &&
              parseFloat(style.fontSize) > 0 &&
              host.width > 1 &&
              host.height > 1
            return {
              name: `${selectorOf(el)}${pseudo}`,
              overflow: hostStyle.overflow,
              scroll: el.scrollWidth,
              client: el.clientWidth,
              scrollH: el.scrollHeight,
              clientH: el.clientHeight,
              rendered: painted ? source : '',
              source,
            }
          })
          .filter(Boolean)
      }
      const linesFor = (el) => {
        if (!el) return []
        const pseudos = pseudoParts(el)
        if (pseudos.length) return pseudos
        const text = lineOf(el)
        return text ? [text] : []
      }
      const go = document.querySelector('.defend-go')
      const candle = document.querySelector('button.defend-candle-lamp')
      return [...linesFor(go), ...linesFor(candle)]
    })

  const runPlant = async (width, height, motion) => {
    const label = `${width}x${height}${motion ? ' motion' : ''}`
    if (only && only !== label && only !== `${width}x${height}`) return
    const { context, page } = await openMap(browser, port, width, height, 'a2', {
      motion,
      search: plantIgniteSearch(width),
    })
    page.on('pageerror', (error) => errors.push(`plant-ignite ${label} ${error}`))
    await page.locator('.defend-plant-ground circle.is-first-seat').waitFor()
    const pre = await page.evaluate(() => {
      const round = (n) => Math.round(n * 10) / 10
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height) }
      }
      return {
        begin: box(document.querySelector('.defend-go')),
        rail: box(document.querySelector('.nw-rail .defend-ability[data-type="love"], .nw-rail button.defend-ability')),
        candle: box(document.querySelector('button.defend-new-lamp.defend-candle-lamp')),
      }
    })
    assert.ok(pre.candle, `${label} Candle tap rect before plant`)
    assert.ok(pre.rail, `${label} rail tap rect before plant`)
    await installSampler(page)
    await page.locator('[data-type="love"]').click()
    const seat = await firstGoldSeat(page)
    await page.mouse.click(seat.x, seat.y)
    await page.waitForFunction(() => window.__nwPlantIgnite && !window.__nwPlantIgnite.running, undefined, { timeout: 5000 })
    assert.equal(await page.locator('.defend-go.is-awaiting-plant').count(), 0, `${label} Begin stops awaiting plant`)
    assert.equal(await page.locator('.defend-lamp-sprite').count(), 1, `${label} one lamp sprite`)
    const sample = await page.evaluate(() => window.__nwPlantIgnite)
    const visibleFrames = sample.frames.filter((frame) => frame.igniteVisible > 0).length
    const holdMs =
      sample.firstSeen != null && sample.lastSeen != null ? Math.round(sample.lastSeen - sample.firstSeen) : 0
    const motionReduce = !motion
    const wantPeak = motionReduce ? 1.6 : 2.1
    const peakOk = sample.peakScale >= wantPeak - 0.35
    const nameLabel = [...new Set(sample.frames.flatMap((row) => row.names))].join(' | ') || '(none)'
    const fmt = (n) => plantIgniteRound(n).toFixed(1)
    const worst = { begin: 0, rail: 0, candle: 0 }
    for (const row of sample.frames) {
      if (pre.begin && row.begin) worst.begin = Math.max(worst.begin, Math.abs(row.begin.x - pre.begin.x), Math.abs(row.begin.y - pre.begin.y))
      if (pre.rail && row.rail) worst.rail = Math.max(worst.rail, Math.abs(row.rail.x - pre.rail.x), Math.abs(row.rail.y - pre.rail.y))
      if (pre.candle && row.candle) worst.candle = Math.max(worst.candle, Math.abs(row.candle.x - pre.candle.x), Math.abs(row.candle.y - pre.candle.y))
      if (row.sprites < 1) continue
      if (row.igniteGold > 0) fail(`checkNwPlantIgnite fail ${label} ignite tree gold=${row.igniteGold}`)
      if (row.gold !== 1) fail(`checkNwPlantIgnite fail ${label} gold=${row.gold} names=${nameLabel}`)
      if (!row.ptr && row.igniteVisible) fail(`checkNwPlantIgnite fail ${label} ignite pointer-events`)
      if (row.hits.begin !== 'ok' || row.hits.rail !== 'ok' || row.hits.candle !== 'ok')
        fail(`checkNwPlantIgnite hit ${label} begin=${row.hits.begin} rail=${row.hits.rail} candle=${row.hits.candle}`)
    }
    console.log(`checkNwPlantIgnite delta ${label} begin=${fmt(worst.begin)} rail=${fmt(worst.rail)} candle=${fmt(worst.candle)}`)
    if (worst.begin > 0.5 || worst.rail > 0.5 || worst.candle > 0.5)
      fail(`checkNwPlantIgnite delta ${label} begin=${fmt(worst.begin)} rail=${fmt(worst.rail)} candle=${fmt(worst.candle)}`)
    const lines = await lineRecords(page)
    let clipped = 0
    for (const row of lines) {
      console.log(
        `checkNwPlantIgnite line ${label} ${row.name} overflow=${row.overflow} scroll=${row.scroll} client=${row.client} scrollH=${row.scrollH} clientH=${row.clientH} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`,
      )
      if (row.rendered !== row.source) fail(`checkNwPlantIgnite line ${label} ${row.name}`)
      if (row.scroll > row.client + 1 || row.scrollH > row.clientH + 1) clipped += 1
    }
    if (clipped !== 0) fail(`checkNwPlantIgnite clip ${label} clipped=${clipped}`)
    else console.log(`checkNwPlantIgnite clip ${label} clipped=0`)
    if (visibleFrames === 0 || holdMs < 500)
      fail(`checkNwPlantIgnite fail ${label} ignite=${visibleFrames} visibleFrames=${visibleFrames}`)
    if (visibleFrames > 0 && peakOk) {
      const { frame: frameBox, boxes } = await frameBoxes(page, '.defend-plant-ignite-ring')
      const okBox = boxes.some((box) => inside(box, frameBox))
      if (!okBox) fail(`checkNwPlantIgnite bbox ${label} peak=${sample.peakScale}`)
      else console.log(`checkNwPlantIgnite bbox ${label} peak=${sample.peakScale.toFixed(2)} holdMs=${holdMs}`)
    } else if (visibleFrames > 0 && !peakOk) {
      fail(`checkNwPlantIgnite bbox ${label} peak=${sample.peakScale} want=${wantPeak}`)
    }
    const bad = problems.length
    if (visibleFrames > 0 && bad === 0)
      console.log(`checkNwPlantIgnite ok ${label} gold=1 names=${nameLabel} ignite=${visibleFrames} holdMs=${holdMs}`)
    await context.close()
  }

  for (const [width, height] of PLANT_IGNITE_SIZES) {
    await runPlant(width, height, false)
    await runPlant(width, height, true)
  }

  const jumpSearch = '?playtest=1&nwSeed=2&nwMap=a2&nwRound=18&nwLamps=2'
  {
    const { context, page } = await openMap(browser, port, 375, 667, 'a2', { search: jumpSearch })
    page.on('pageerror', (error) => errors.push(`plant-ignite jump ${error}`))
    await page.waitForTimeout(100)
    const jumpSample = await page.evaluate(async () => {
      const frames = []
      const start = performance.now()
      while (performance.now() - start < 920) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        frames.push(document.querySelectorAll('.defend-plant-ignite').length)
      }
      return { max: Math.max(0, ...frames), ms: Math.round(performance.now() - start) }
    })
    if (jumpSample.max !== 0) fail(`checkNwPlantIgnite no-fire jump ignite=${jumpSample.max}`)
    else console.log(`checkNwPlantIgnite no-fire jump ignite=0 ms=${jumpSample.ms}`)
    await context.close()
  }

  const hardSave = { ...SAVE, progress: { ...SAVE.progress, easyMode: false } }
  const hard = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width: 375, height: 667 },
    deviceScaleFactor: 1,
  })
  await hard.addInitScript(
    (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
    { key: STORAGE_KEY, save: hardSave },
  )
  const hardPage = await hard.newPage()
  hardPage.on('pageerror', (error) => errors.push(`plant-ignite hard ${error}`))
  await hardPage.goto('/?playtest=1')
  await hardPage.getByRole('button', { name: 'Hold the night' }).click()
  await hardPage.locator('.defend-board').waitFor()
  assert.equal(await hardPage.locator('.defend-page.is-easy-watch').count(), 0, 'Hard has no easy-watch class')
  const hardSample = await hardPage.evaluate(async () => {
    const frames = []
    const start = performance.now()
    while (performance.now() - start < 920) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      frames.push(document.querySelectorAll('.defend-plant-ignite').length)
    }
    return { max: Math.max(0, ...frames), ms: Math.round(performance.now() - start) }
  })
  if (hardSample.max !== 0) fail(`checkNwPlantIgnite no-fire hard ignite=${hardSample.max}`)
  else console.log(`checkNwPlantIgnite no-fire hard ignite=0 ms=${hardSample.ms}`)
  await hard.close()

  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #962 Easy round-clear lamp cheer. Parent (no hook) fails only cheer=0 visibleFrames=0. */
const ROUND_CHEER_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
  [768, 1024],
]
const ROUND_CHEER_TRACK_MS = 1600

async function checkNwRoundCheer(browser, port, errors) {
  const only = process.env.NW_ROUND_CHEER_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length

  const installSampler = (page) =>
    page.evaluate((trackMs) => {
      const state = {
        frames: [],
        names: [],
        firstSeen: null,
        lastSeen: null,
        dots: {},
        order: null,
        boostAt: null,
        done: false,
        running: true,
        dotR: null,
      }
      window.__nwRoundCheer = state
      const gold = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        if (r.width < 1 && r.height < 1) return null
        return { x: r.x, y: r.y, w: r.width, h: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      }
      const hitOf = (el, loose) => {
        if (!el) return 'missing'
        const rect = el.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) return 'missing'
        const node = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        if (!node) return 'none'
        if (node === el || el.contains(node)) return 'ok'
        if (loose && node.closest?.(loose)) return 'ok'
        const pad = el.closest?.('.defend-pad')
        if (pad && (node === pad || pad.contains(node) || node.closest?.('.defend-clear-lamp'))) return 'ok'
        return `${node.tagName || 'none'}.${node.getAttribute?.('class') || ''}`.replace(/\s+/g, ' ').trim().slice(0, 70)
      }
      const worstHit = (nodes, loose) => {
        if (!nodes.length) return 'missing'
        let bad = ''
        for (const node of nodes) {
          const hit = hitOf(node, loose)
          if (hit !== 'ok') bad = hit
        }
        return bad || 'ok'
      }
      const overlapPx = (a, b) => {
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (w <= 0.5 || h <= 0.5) return 0
        return Math.min(w, h)
      }
      const translateY = (el) => {
        const tr = getComputedStyle(el).transform
        if (!tr || tr === 'none') return 0
        const m = tr.match(/matrix\(([^)]+)\)/)
        if (!m) return 0
        const parts = m[1].split(',').map((v) => Number(v.trim()))
        return parts.length >= 6 ? parts[5] : 0
      }
      const identity = (el) => {
        const tr = getComputedStyle(el).transform
        if (!tr || tr === 'none') return true
        const m = tr.match(/matrix\(([^)]+)\)/)
        if (!m) return false
        const p = m[1].split(',').map((v) => Number(v.trim()))
        if (p.length < 6) return false
        return Math.abs(p[0] - 1) < 0.02 && Math.abs(p[1]) < 0.02 && Math.abs(p[2]) < 0.02 && Math.abs(p[3] - 1) < 0.02 && Math.abs(p[4]) < 0.5 && Math.abs(p[5]) < 0.5
      }
      const readFrame = () => {
        const root = document.querySelector('.defend-page')
        const chrome =
          'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
        const names = !root
          ? []
          : [...root.querySelectorAll(chrome)]
              .filter((node) => !node.closest('.defend-nw-debug'))
              .filter((node) => {
                const rect = node.getBoundingClientRect()
                const style = getComputedStyle(node)
                return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
              })
              .filter((node) => {
                const style = getComputedStyle(node)
                const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
                const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
                return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow) || (text && gold(style.color))
              })
              .map((node) => `${node.tagName}.${node.getAttribute('class') || ''}`.replace(/\s+/g, ' ').trim().slice(0, 80))
        const rings = [...document.querySelectorAll('.defend-plant-ground circle')].filter((node) => {
          const rect = node.getBoundingClientRect()
          const style = getComputedStyle(node)
          if (rect.width <= 1 || rect.height <= 1 || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
          return gold(style.stroke) || gold(style.fill) || gold(style.filter)
        })
        let cheerGold = 0
        for (const node of document.querySelectorAll('.defend-clear-cheer, .defend-clear-cheer *')) {
          const style = getComputedStyle(node)
          if (
            gold(style.stroke) ||
            gold(style.fill) ||
            gold(style.filter) ||
            gold(style.color) ||
            gold(style.backgroundColor) ||
            gold(style.boxShadow)
          ) cheerGold += 1
        }
        for (const name of names) {
          if (!state.names.includes(name)) state.names.push(name)
        }
        const planted = [...document.querySelectorAll('.defend-pad.is-planted')]
        const hits = planted.map((pad) => pad.querySelector('.defend-hit')).filter(Boolean)
        const rails = [...document.querySelectorAll('.nw-rail button.defend-ability')]
        const docks = [...document.querySelectorAll('button.defend-new-lamp')]
        const candle = document.querySelector('button.defend-new-lamp.defend-candle-lamp')
        const cont = document.querySelector('.defend-continue')
        const begin = document.querySelector('.defend-go')
        const beginBox = box(begin)
        const circles = [...document.querySelectorAll('.defend-clear-cheer circle')]
        let litDots = 0
        let dotMin = 1
        let dotMax = 0
        const litBoxes = []
        for (const circle of circles) {
          const style = getComputedStyle(circle)
          const opacity = Number(style.opacity)
          const shown =
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            opacity > 0.05 &&
            circle.getClientRects().length > 0
          if (!shown) continue
          litDots += 1
          dotMin = Math.min(dotMin, opacity)
          dotMax = Math.max(dotMax, opacity)
          const b = box(circle)
          if (b) litBoxes.push({ el: circle, box: b, ty: translateY(circle) })
          if (state.dotR == null && b) state.dotR = b.w / 2
        }
        const groups = document.querySelectorAll('.defend-clear-cheer').length
        const cheerNodes = [...document.querySelectorAll('.defend-clear-cheer, .defend-clear-cheer *')]
        const ptr = cheerNodes.length === 0 || cheerNodes.every((node) => getComputedStyle(node).pointerEvents === 'none')
        const sprites = [...document.querySelectorAll('.defend-pad.is-clear-cheer .defend-lamp-sprite')]
        let hopped = false
        let anim = sprites.length ? getComputedStyle(sprites[0]).animationName : ''
        for (const sprite of sprites) {
          if (!identity(sprite)) hopped = true
          const name = getComputedStyle(sprite).animationName
          if (name && name !== 'none') anim = name
        }
        const frameEl = document.querySelector('.defend-frame')
        const frameBox = frameEl ? frameEl.getBoundingClientRect() : null
        const frame = frameBox
          ? { left: frameBox.left, right: frameBox.right, top: frameBox.top, bottom: frameBox.bottom }
          : null
        const insideOf = (b) =>
          !frame ||
          (b.left >= frame.left - 1 && b.right <= frame.right + 1 && b.top >= frame.top - 1 && b.bottom <= frame.bottom + 1)
        let inside = true
        for (const dot of litBoxes) {
          if (!insideOf(dot.box)) inside = false
          const extra = Math.max(0, 40 + dot.ty)
          if (extra > 0 && !insideOf({ ...dot.box, top: dot.box.top - extra })) inside = false
        }
        for (const sprite of sprites) {
          const b = box(sprite)
          if (b && !insideOf(b)) inside = false
        }
        const chromeBoxes = []
        const pushChrome = (el) => {
          const b = box(el)
          if (b) chromeBoxes.push(b)
        }
        pushChrome(cont)
        rails.forEach(pushChrome)
        docks.forEach(pushChrome)
        if (beginBox) pushChrome(begin)
        const hitBoxes = hits.map((el) => ({ el, box: box(el) })).filter((row) => row.box)
        let cover = 0
        for (const pad of document.querySelectorAll('.defend-pad.is-clear-cheer')) {
          const own = pad.querySelector('.defend-hit')
          const pieces = []
          for (const circle of pad.querySelectorAll('.defend-clear-cheer circle')) {
            const style = getComputedStyle(circle)
            if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) <= 0.05) continue
            const b = box(circle)
            if (b) pieces.push(b)
          }
          const sprite = pad.querySelector('.defend-lamp-sprite')
          if (sprite) {
            const b = box(sprite)
            const ty = translateY(sprite)
            if (b && ty < -0.5) pieces.push({ left: b.left, right: b.right, top: b.top, bottom: Math.min(b.bottom, b.top - ty) })
          }
          for (const piece of pieces) {
            for (const target of chromeBoxes) cover = Math.max(cover, overlapPx(piece, target))
            for (const hit of hitBoxes) {
              // The sparkle sits on its own lamp. That lamp's hit is the tap, not a cover.
              if (own && hit.el === own) continue
              cover = Math.max(cover, overlapPx(piece, hit.box))
            }
          }
        }
        if (!state.order && groups > 0) {
          state.order = [...document.querySelectorAll('.defend-pad.is-clear-cheer')].map((pad) => ({
            x: pad.getBoundingClientRect().x,
            i: Number(getComputedStyle(pad).getPropertyValue('--cheer-i')) || 0,
          }))
        }
        const slim = (b) => (b ? { x: b.x, y: b.y, w: b.w, h: b.h } : null)
        return {
          gold: names.length + rings.length + cheerGold,
          cheerGold,
          litDots,
          groups,
          pads: planted.length,
          ptr,
          hopped,
          anim,
          dotMin: litDots ? dotMin : 0,
          dotMax: litDots ? dotMax : 0,
          inside,
          cover,
          hits: {
            continue: hitOf(cont, '.defend-continue'),
            rail: worstHit(rails, '.defend-ability'),
            candle: candle ? hitOf(candle, 'button.defend-candle-lamp') : 'absent',
            dock: worstHit(docks, 'button.defend-new-lamp'),
            begin: beginBox ? hitOf(begin, '.defend-go') : 'absent',
            pad: worstHit(hits, '.defend-pad'),
          },
          rects: {
            continue: slim(box(cont)),
            rail: rails.map((el) => slim(box(el))).filter(Boolean),
            candle: slim(box(candle)),
            dock: docks.map((el) => slim(box(el))).filter(Boolean),
            begin: slim(beginBox),
            pad: hits.map((el) => slim(box(el))).filter(Boolean),
          },
        }
      }
      const stampDots = (now) => {
        const circles = [...document.querySelectorAll('.defend-clear-cheer circle')]
        circles.forEach((circle, index) => {
          const style = getComputedStyle(circle)
          const on =
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            Number(style.opacity) > 0.05 &&
            circle.getClientRects().length > 0
          if (!on) return
          const rec = state.dots[index] || (state.dots[index] = { first: now, last: now })
          rec.last = now
          if (state.firstSeen == null) state.firstSeen = now
          state.lastSeen = now
        })
      }
      const obs = new MutationObserver(() => stampDots(performance.now()))
      obs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] })
      const tick = () => {
        const now = performance.now()
        const boost = document.querySelector('.defend-page.is-boost')
        if (boost && state.boostAt == null) state.boostAt = now
        if (state.boostAt != null) {
          stampDots(now)
          state.frames.push(readFrame())
          if (now - state.boostAt >= trackMs) {
            state.done = true
            state.running = false
            obs.disconnect()
            return
          }
        }
        if (state.running) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, ROUND_CHEER_TRACK_MS)

  const lineRecords = async (page) =>
    page.evaluate(() => {
      const cssText = (value) => {
        if (!value || value === 'none' || value === 'normal') return ''
        const first = /^"((?:\\.|[^"\\])*)"/.exec(value)
        return first ? first[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : ''
      }
      const selectorOf = (el) => {
        const tag = el.tagName.toLowerCase()
        const cls = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 4).join('.')
        return cls ? `${tag}.${cls}` : tag
      }
      const lineOf = (el) => {
        const style = getComputedStyle(el)
        const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
        const source = directs.map((child) => child.textContent).join('').replace(/\s+/g, ' ').trim()
        const range = document.createRange()
        const host = el.getBoundingClientRect()
        let rendered = ''
        for (const child of directs) {
          const raw = child.textContent
          for (let i = 0; i < raw.length; i += 1) {
            const ch = raw[i]
            if (!ch.trim()) {
              rendered += ch
              continue
            }
            range.setStart(child, i)
            range.setEnd(child, i + 1)
            let painted = false
            for (const bit of range.getClientRects()) {
              if (bit.width <= 0 || bit.height <= 0) continue
              if (bit.right > host.left - 1 && bit.left < host.right + 1 && bit.bottom > host.top - 1 && bit.top < host.bottom + 1) {
                painted = true
                break
              }
            }
            if (painted) rendered += ch
          }
        }
        return {
          name: selectorOf(el),
          overflow: style.overflow,
          scroll: el.scrollWidth,
          client: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
          rendered: rendered.replace(/\s+/g, ' ').trim(),
          source,
        }
      }
      const pseudoParts = (el) => {
        const host = el.getBoundingClientRect()
        const hostStyle = getComputedStyle(el)
        return ['::before', '::after']
          .map((pseudo) => {
            const style = getComputedStyle(el, pseudo)
            const source = cssText(style.content).replace(/\s+/g, ' ').trim()
            if (!source) return null
            const painted =
              style.display !== 'none' &&
              style.visibility !== 'hidden' &&
              Number(style.opacity) > 0 &&
              parseFloat(style.fontSize) > 0 &&
              host.width > 1 &&
              host.height > 1
            return {
              name: `${selectorOf(el)}${pseudo}`,
              overflow: hostStyle.overflow,
              scroll: el.scrollWidth,
              client: el.clientWidth,
              scrollH: el.scrollHeight,
              clientH: el.clientHeight,
              rendered: painted ? source : '',
              source,
            }
          })
          .filter(Boolean)
      }
      const linesFor = (el) => {
        if (!el) return []
        const pseudos = pseudoParts(el)
        if (pseudos.length) return pseudos
        const text = lineOf(el)
        return text ? [text] : []
      }
      const cont = document.querySelector('.defend-continue')
      const candle = document.querySelector('button.defend-candle-lamp')
      return [...linesFor(cont), ...linesFor(candle)]
    })

  const tapUntilBoost = async (page) => {
    const started = Date.now()
    while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
      const cue = await page.evaluate(() => {
        const face = document.querySelector('.defend-raider.is-easy-cue')
        if (!face) return null
        const id = face.getAttribute('data-walker-id')
        const tap = document.querySelector(`[data-walker-tap="${id}"]`)
        if (!tap) return null
        const box = tap.getBoundingClientRect()
        const x = box.x + box.width / 2
        const y = box.y + box.height / 2
        const node = document.elementFromPoint(x, y)
        if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
        return { x, y }
      })
      if (cue) await page.mouse.click(cue.x, cue.y)
      await page.waitForTimeout(80)
    }
  }

  const rectDelta = (a, b) => {
    if (!a || !b) return 0
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.w), Math.abs(a.h - b.h))
  }
  const listDelta = (a, b) => {
    if (!a || !b) return 0
    let worst = 0
    const n = Math.min(a.length, b.length)
    for (let i = 0; i < n; i += 1) worst = Math.max(worst, rectDelta(a[i], b[i]))
    return worst
  }

  const runClear = async (width, height, motion) => {
    const label = `${width}x${height}${motion ? ' motion' : ''}`
    if (only && only !== label) return
    const { context, page } = await openMap(browser, port, width, height, 'a2', {
      motion,
      search: '?playtest=1&nwSeed=2&nwRound=2',
    })
    page.on('pageerror', (error) => errors.push(`round-cheer ${label} ${error}`))
    await page.locator('.defend-go').waitFor()
    await installSampler(page)
    await page.locator('.defend-go').click()
    await tapUntilBoost(page)
    const reached = (await page.locator('.defend-page.is-boost').count()) > 0
    if (!reached) {
      fail(`checkNwRoundCheer fail ${label} boost=0`)
      await context.close()
      return
    }
    await page.waitForFunction(() => window.__nwRoundCheer && window.__nwRoundCheer.done, undefined, { timeout: 8000 })
    const sample = await page.evaluate(() => window.__nwRoundCheer)
    const frames = sample.frames
    const visibleFrames = frames.filter((frame) => frame.litDots > 0).length
    const holdMs = sample.firstSeen != null && sample.lastSeen != null ? Math.round(sample.lastSeen - sample.firstSeen) : 0
    const dotHold = Math.max(0, ...Object.values(sample.dots).map((dot) => dot.last - dot.first), 0)
    const nameLabel = sample.names.join(' | ') || '(none)'
    const fmt = (n) => n.toFixed(1)
    const bundleDelta = (a, b) =>
      Math.max(
        rectDelta(a?.rects.continue, b?.rects.continue),
        listDelta(a?.rects.rail, b?.rects.rail),
        rectDelta(a?.rects.candle, b?.rects.candle),
        listDelta(a?.rects.dock, b?.rects.dock),
        rectDelta(a?.rects.begin, b?.rects.begin),
        listDelta(a?.rects.pad, b?.rects.pad),
      )
    // The clear bar's first paint still settles the board for a few frames under motion.
    // That shift is present with no cheer. The 0.5px cutoff applies once the rects hold still.
    let settle = 0
    for (let i = 0; i < frames.length - 2; i += 1) {
      if (bundleDelta(frames[i], frames[i + 1]) <= 0.5 && bundleDelta(frames[i], frames[i + 2]) <= 0.5) {
        settle = i
        break
      }
    }
    const base = frames[settle] || frames[0]
    const rawBase = frames[0]
    const worst = { continue: 0, rail: 0, candle: 0, dock: 0, begin: 0, pad: 0 }
    const raw = { continue: 0, rail: 0, candle: 0, dock: 0, begin: 0, pad: 0 }
    let cover = 0
    let inside = true
    let hopped = false
    let anim = ''
    let dotMin = 1
    let dotMax = 0
    let cheerGroups = 0
    let pads = 0
    if (!frames.length) fail(`checkNwRoundCheer fail ${label} frames=0`)
    for (const row of frames) {
      if (!base || !rawBase) break
      const use = frames.indexOf(row) >= settle
      if (use) {
        worst.continue = Math.max(worst.continue, rectDelta(base.rects.continue, row.rects.continue))
        worst.rail = Math.max(worst.rail, listDelta(base.rects.rail, row.rects.rail))
        worst.candle = Math.max(worst.candle, rectDelta(base.rects.candle, row.rects.candle))
        worst.dock = Math.max(worst.dock, listDelta(base.rects.dock, row.rects.dock))
        worst.begin = Math.max(worst.begin, rectDelta(base.rects.begin, row.rects.begin))
        worst.pad = Math.max(worst.pad, listDelta(base.rects.pad, row.rects.pad))
      }
      raw.continue = Math.max(raw.continue, rectDelta(rawBase.rects.continue, row.rects.continue))
      raw.rail = Math.max(raw.rail, listDelta(rawBase.rects.rail, row.rects.rail))
      raw.candle = Math.max(raw.candle, rectDelta(rawBase.rects.candle, row.rects.candle))
      raw.dock = Math.max(raw.dock, listDelta(rawBase.rects.dock, row.rects.dock))
      raw.begin = Math.max(raw.begin, rectDelta(rawBase.rects.begin, row.rects.begin))
      raw.pad = Math.max(raw.pad, listDelta(rawBase.rects.pad, row.rects.pad))
      cover = Math.max(cover, row.cover)
      if (!row.inside) inside = false
      if (row.hopped) hopped = true
      if (row.anim) anim = row.anim
      if (row.litDots > 0) {
        cheerGroups = row.groups
        pads = row.pads
        dotMin = Math.min(dotMin, row.dotMin)
        dotMax = Math.max(dotMax, row.dotMax)
        if (row.groups !== row.pads) fail(`checkNwRoundCheer fail ${label} cheer=${row.groups} pads=${row.pads}`)
        if (!row.ptr) fail(`checkNwRoundCheer fail ${label} pointer-events`)
      }
      if (row.gold !== 1) fail(`checkNwRoundCheer fail ${label} gold=${row.gold} names=${nameLabel}`)
      const hit = row.hits
      const hitBad =
        hit.continue !== 'ok' ||
        hit.rail !== 'ok' ||
        hit.dock !== 'ok' ||
        hit.pad !== 'ok' ||
        (hit.candle !== 'ok' && hit.candle !== 'absent') ||
        (hit.begin !== 'ok' && hit.begin !== 'absent')
      if (hitBad) fail(`checkNwRoundCheer hit ${label} continue=${hit.continue} rail=${hit.rail} candle=${hit.candle} dock=${hit.dock} begin=${hit.begin} pad=${hit.pad}`)
    }
    const golds = [...new Set(frames.map((frame) => frame.gold))]
    console.log(`checkNwRoundCheer gold ${label} gold=${golds.join('|') || 'none'} names=${nameLabel}`)
    const hit = frames.at(-1)?.hits
    if (hit) console.log(`checkNwRoundCheer hit ${label} continue=${hit.continue} rail=${hit.rail} candle=${hit.candle} dock=${hit.dock} begin=${hit.begin} pad=${hit.pad}`)
    console.log(
      `checkNwRoundCheer delta ${label} continue=${fmt(worst.continue)} rail=${fmt(worst.rail)} candle=${fmt(worst.candle)} dock=${fmt(worst.dock)} begin=${fmt(worst.begin)} pad=${fmt(worst.pad)} rawPad=${fmt(raw.pad)} settle=${settle}`,
    )
    if (worst.continue > 0.5 || worst.rail > 0.5 || worst.candle > 0.5 || worst.dock > 0.5 || worst.begin > 0.5 || worst.pad > 0.5) {
      fail(
        `checkNwRoundCheer delta ${label} continue=${fmt(worst.continue)} rail=${fmt(worst.rail)} candle=${fmt(worst.candle)} dock=${fmt(worst.dock)} begin=${fmt(worst.begin)} pad=${fmt(worst.pad)}`,
      )
    }
    console.log(`checkNwRoundCheer cover ${label} overlap=${fmt(cover)}`)
    if (cover > 0.5) fail(`checkNwRoundCheer cover ${label} overlap=${fmt(cover)}`)
    const lines = await lineRecords(page)
    let clipped = 0
    for (const row of lines) {
      console.log(
        `checkNwRoundCheer line ${label} ${row.name} overflow=${row.overflow} scroll=${row.scroll} client=${row.client} scrollH=${row.scrollH} clientH=${row.clientH} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`,
      )
      if (row.rendered !== row.source) fail(`checkNwRoundCheer line ${label} ${row.name}`)
      if (row.scroll > row.client + 1 || row.scrollH > row.clientH + 1) clipped += 1
    }
    if (clipped !== 0) fail(`checkNwRoundCheer clip ${label} clipped=${clipped}`)
    else console.log(`checkNwRoundCheer clip ${label} clipped=0`)
    if (visibleFrames === 0) fail(`checkNwRoundCheer fail ${label} cheer=0 visibleFrames=0`)
    else if (holdMs < 500 || dotHold < 500) fail(`checkNwRoundCheer fail ${label} cheer=${visibleFrames} visibleFrames=${visibleFrames} holdMs=${holdMs} dotHold=${Math.round(dotHold)}`)
    if (visibleFrames > 0 && !inside) fail(`checkNwRoundCheer bbox ${label} inside=0`)
    else if (visibleFrames > 0) console.log(`checkNwRoundCheer bbox ${label} inside=1 holdMs=${holdMs}`)
    if (visibleFrames > 0 && motion && !hopped) fail(`checkNwRoundCheer motion ${label} transform=identity`)
    if (visibleFrames > 0 && !motion) {
      if (anim && anim !== 'none') fail(`checkNwRoundCheer reduce ${label} animation=${anim}`)
      if (dotMin < 0.8 || dotMax > 0.95) fail(`checkNwRoundCheer reduce ${label} opacity=${dotMin.toFixed(2)}..${dotMax.toFixed(2)}`)
    }
    if (sample.order && visibleFrames > 0) {
      const order = [...sample.order].sort((a, b) => a.x - b.x)
      for (let i = 1; i < order.length; i += 1) {
        if (order[i].i < order[i - 1].i) fail(`checkNwRoundCheer order ${label} x=${order.map((row) => row.i).join(',')}`)
      }
      if (order.some((row) => row.i > 4)) fail(`checkNwRoundCheer order ${label} cap`)
    }
    if (width === 375 && sample.dotR != null) console.log(`checkNwRoundCheer radius 375 r=${sample.dotR.toFixed(2)}`)
    const localFail = problems.some((line) => line.includes(` ${label} `) || line.endsWith(` ${label}`))
    if (visibleFrames > 0 && !localFail) {
      console.log(`checkNwRoundCheer ok ${label} cheer=${cheerGroups} pads=${pads} gold=1 names=${nameLabel} visibleFrames=${visibleFrames} holdMs=${holdMs}`)
    }
    await context.close()
  }

  for (const [width, height] of ROUND_CHEER_SIZES) await runClear(width, height, false)
  await runClear(375, 667, true)
  await runClear(768, 1024, true)

  if (!only) {
    const jumpSearch = '?playtest=1&nwSeed=2&nwMap=a2&nwRound=18&nwLamps=2'
    {
      const { context, page } = await openMap(browser, port, 375, 667, 'a2', { search: jumpSearch })
      page.on('pageerror', (error) => errors.push(`round-cheer jump ${error}`))
      await page.waitForTimeout(100)
      const jumpSample = await page.evaluate(async () => {
        const frames = []
        const start = performance.now()
        while (performance.now() - start < 950) {
          await new Promise((resolve) => requestAnimationFrame(resolve))
          frames.push(document.querySelectorAll('.defend-clear-cheer').length)
        }
        return { max: Math.max(0, ...frames), ms: Math.round(performance.now() - start), boost: document.querySelector('.defend-page.is-boost') ? 1 : 0 }
      })
      if (jumpSample.max !== 0) fail(`checkNwRoundCheer no-fire jump cheer=${jumpSample.max}`)
      else console.log(`checkNwRoundCheer no-fire jump cheer=0 ms=${jumpSample.ms} boost=${jumpSample.boost}`)
      await context.close()
    }

    const snap = {
      phase: 'boost',
      waveIndex: 1,
      plants: { 'at:490:1000': 'love' },
      paths: {
        love: { far: 0, strong: 0 },
        logic: { far: 0, strong: 0 },
        reason: { far: 0, strong: 0 },
        science: { far: 0, strong: 0 },
      },
      sparks: 2,
      hearts: 3,
      paid: [],
    }
    const snapCtx = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 375, height: 667 },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    })
    await snapCtx.addInitScript(
      (payload) => {
        localStorage.setItem(payload.key, JSON.stringify(payload.save))
        sessionStorage.setItem('nw-night-return', JSON.stringify(payload.snap))
      },
      { key: STORAGE_KEY, save: SAVE, snap },
    )
    const snapPage = await snapCtx.newPage()
    snapPage.on('pageerror', (error) => errors.push(`round-cheer snap ${error}`))
    await snapPage.goto('/?playtest=1&nwCam=0')
    await snapPage.getByRole('button', { name: 'Settings' }).click()
    await snapPage.locator('summary', { hasText: 'Developer' }).click()
    await snapPage.getByRole('button', { name: 'Jump · Night Watch' }).click()
    await snapPage.locator('.defend-board').waitFor()
    if (await snapPage.locator('[data-map-overlay]').count()) {
      await snapPage.locator('[data-map="a2"]').click()
      await snapPage.locator('[data-map-overlay]').waitFor({ state: 'detached' })
    }
    await snapPage.locator('.defend-page.is-boost').waitFor({ timeout: 15_000 })
    const planted = await snapPage.locator('.defend-pad.is-planted').count()
    if (planted < 1) fail('checkNwRoundCheer no-fire snap planted=0')
    const snapSample = await snapPage.evaluate(async () => {
      const frames = []
      const start = performance.now()
      while (performance.now() - start < 950) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        frames.push(document.querySelectorAll('.defend-clear-cheer').length)
      }
      return { max: Math.max(0, ...frames), ms: Math.round(performance.now() - start) }
    })
    if (snapSample.max !== 0) fail(`checkNwRoundCheer no-fire snap cheer=${snapSample.max}`)
    else console.log(`checkNwRoundCheer no-fire snap cheer=0 ms=${snapSample.ms} phase=boost planted=${planted}`)
    await snapCtx.close()

    const hardSave = { ...SAVE, progress: { ...SAVE.progress, easyMode: false } }
    const hard = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 375, height: 667 },
      deviceScaleFactor: 1,
    })
    await hard.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: hardSave },
    )
    const hardPage = await hard.newPage()
    hardPage.on('pageerror', (error) => errors.push(`round-cheer hard ${error}`))
    await hardPage.goto('/?playtest=1')
    await hardPage.getByRole('button', { name: 'Hold the night' }).click()
    await hardPage.locator('.defend-board').waitFor()
    if ((await hardPage.locator('.defend-page.is-easy-watch').count()) !== 0) fail('checkNwRoundCheer no-fire hard easy-watch')
    const hardSample = await hardPage.evaluate(async () => {
      const frames = []
      const start = performance.now()
      while (performance.now() - start < 950) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        frames.push(document.querySelectorAll('.defend-clear-cheer').length)
      }
      return { max: Math.max(0, ...frames), ms: Math.round(performance.now() - start) }
    })
    if (hardSample.max !== 0) fail(`checkNwRoundCheer no-fire hard cheer=${hardSample.max}`)
    else console.log(`checkNwRoundCheer no-fire hard cheer=0 ms=${hardSample.ms}`)
    await hard.close()
  }

  for (const err of errors.slice(errorMark)) fail(`checkNwRoundCheer error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #970 Easy clear screen: the Candle dock gets a plain name line (source: candle.ts). */
const NW_CANDLE_NAME_SIZES = [
  [375, 812],
  [390, 844],
  [412, 915],
]

function nwCandleNameSource() {
  const src = readFileSync(new URL('../src/nightWatch/candle.ts', import.meta.url), 'utf8')
  const intro = src.match(/export const CANDLE_INTRO = '([^']+)'/)?.[1]
  const cost = src.match(/export const CANDLE_COST = (\d+)/)?.[1]
  assert.ok(intro && cost, 'checkNwCandleName reads CANDLE_INTRO and CANDLE_COST')
  return `${intro} · ${cost} sparks`
}

async function checkNwCandleName(browser, port, errors) {
  const only = process.env.NW_CANDLE_NAME_SIZE
  const want = nwCandleNameSource()
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length
  const snap = {
    phase: 'boost',
    waveIndex: 2,
    plants: { 'at:490:1000': 'love' },
    paths: {
      love: { far: 0, strong: 0 },
      logic: { far: 0, strong: 0 },
      reason: { far: 0, strong: 0 },
      science: { far: 0, strong: 0 },
    },
    sparks: 13,
    hearts: 3,
    paid: [],
  }
  for (const [width, height] of NW_CANDLE_NAME_SIZES) {
    const label = `${width}x${height}`
    if (only && only !== label) continue
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    })
    await context.addInitScript(
      (payload) => {
        localStorage.setItem(payload.key, JSON.stringify(payload.save))
        sessionStorage.setItem('nw-night-return', JSON.stringify(payload.snap))
      },
      { key: STORAGE_KEY, save: SAVE, snap },
    )
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`candle-name ${label} ${error}`))
    await page.goto('/?playtest=1&nwCam=0')
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.locator('summary', { hasText: 'Developer' }).click()
    await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
    await page.locator('.defend-board').waitFor()
    if (await page.locator('[data-map-overlay]').count()) {
      await page.locator('[data-map="a2"]').click()
      await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
    }
    await page.locator('.defend-page.is-boost').waitFor({ timeout: 15_000 })
    await page.locator('button.defend-candle-lamp').waitFor({ timeout: 5000 })
    await page.waitForTimeout(300)
    const read = await page.evaluate((source) => {
      const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      const rectOf = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        if (r.width < 1 || r.height < 1) return null
        return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }
      }
      const overlapPx2 = (a, b) => {
        if (!a || !b) return 0
        const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x))
        const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y))
        return w * h
      }
      const goldish = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const nameEl = document.querySelector('[data-candle-name="yes"]')
      const candleDock = document.querySelector('button.defend-candle-lamp')
      const dockBox = rectOf(candleDock)
      const nameBox = rectOf(nameEl)
      const style = nameEl ? getComputedStyle(nameEl) : null
      const name = nameEl
        ? {
            text: norm(nameEl.textContent),
            scrollW: nameEl.scrollWidth,
            clientW: nameEl.clientWidth,
            scrollH: nameEl.scrollHeight,
            clientH: nameEl.clientHeight,
            font: style ? parseFloat(style.fontSize) : 0,
            box: nameBox,
            inView:
              nameBox &&
              nameBox.x >= 0 &&
              nameBox.y >= 0 &&
              nameBox.right <= innerWidth &&
              nameBox.bottom <= innerHeight,
            gold:
              style &&
              (goldish(style.backgroundColor) ||
                goldish(style.backgroundImage) ||
                goldish(style.borderColor) ||
                goldish(style.boxShadow)),
            beside:
              dockBox &&
              nameBox &&
              nameBox.x >= dockBox.right - 4 &&
              Math.abs(nameBox.y + nameBox.h / 2 - (dockBox.y + dockBox.h / 2)) <= dockBox.h,
          }
        : null
      const nodes = name ? [name] : []
      const chrome = {
        continue: overlapPx2(nameBox, rectOf(document.querySelector('.defend-continue'))),
        rail: overlapPx2(nameBox, rectOf(document.querySelector('.nw-rail'))),
        hud: overlapPx2(nameBox, rectOf(document.querySelector('.nw-hud'))),
        dock: overlapPx2(nameBox, dockBox),
      }
      let chips = 0
      for (const chip of document.querySelectorAll('.defend-type-label, .defend-tower-card[data-strip="yes"]')) {
        chips += overlapPx2(nameBox, rectOf(chip))
      }
      const overlap = chrome.continue + chrome.rail + chrome.hud + chrome.dock + chips
      const docks = [...document.querySelectorAll('button.defend-new-lamp')].map((el) =>
        el.getAttribute('data-candle-lamp') ? 'candle' : el.getAttribute('data-new-lamp') ? 'sparkle' : 'other',
      )
      return {
        nodes,
        overlap,
        chrome,
        chips,
        beside: name?.beside === true,
        nameGold: name?.gold === true,
        docks,
        source,
      }
    }, want)
    const sampled = await readNwDockGold(page)
    const golds = [...new Set(sampled.frames.map((frame) => frame.gold))]
    const names = [...new Set(sampled.frames.flatMap((frame) => frame.names))]
    const state = 'clear-r3'
    let clipped = 0
    let minFont = Infinity
    const texts = new Set()
    for (const node of read.nodes) {
      texts.add(node.text)
      if (node.scrollW > node.clientW + 1 || node.scrollH > node.clientH + 1) clipped += 1
      if (!node.inView) clipped += 1
      minFont = Math.min(minFont, node.font)
    }
    const tag = `${label} ${state}`
    if (!read.nodes.length) {
      fail(`checkNwCandleName fail ${tag} text=missing want=${JSON.stringify(want)} docks=${read.docks.join(',')} gold=${golds.join('|')}`)
    } else {
      if (![...texts].every((text) => text === want)) fail(`checkNwCandleName fail ${tag} text=${JSON.stringify([...texts])} want=${JSON.stringify(want)}`)
      if (clipped !== 0) fail(`checkNwCandleName fail ${tag} clipped=${clipped}`)
      if (!(minFont >= 13)) fail(`checkNwCandleName fail ${tag} font=${minFont}`)
      if (read.overlap !== 0) {
        fail(
          `checkNwCandleName fail ${tag} overlap=${read.overlap} continue=${read.chrome?.continue ?? '?'} rail=${read.chrome?.rail ?? '?'} hud=${read.chrome?.hud ?? '?'} dock=${read.chrome?.dock ?? '?'} chips=${read.chips ?? '?'}`,
        )
      }
      if (!read.beside) fail(`checkNwCandleName fail ${tag} beside=candle-dock`)
      if (read.nameGold) fail(`checkNwCandleName fail ${tag} nameGold=1`)
    }
    if (golds.length !== 1 || golds[0] !== 1) fail(`checkNwCandleName fail ${tag} gold=${golds.join('|')} names=${names.join(' | ')}`)
    if (!problems.some((line) => line.includes(` ${tag} `))) {
      console.log(
        `checkNwCandleName ok ${tag} text=${JSON.stringify(want)} nodes=${read.nodes.length} clipped=0 font=${minFont}px gold=1 overlap=0 beside=1 continue=0 rail=0 hud=0 chips=0 nameGold=0`,
      )
    }
    await context.close()
  }

  if (!only) {
    const hardSave = { ...SAVE, progress: { ...SAVE.progress, easyMode: false } }
    const hard = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    })
    await hard.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: hardSave },
    )
    const hardPage = await hard.newPage()
    hardPage.on('pageerror', (error) => errors.push(`candle-name hard ${error}`))
    await hardPage.goto('/?playtest=1')
    await hardPage.getByRole('button', { name: 'Hold the night' }).click()
    await hardPage.locator('.defend-board').waitFor()
    await hardPage.waitForTimeout(300)
    const hardRead = await hardPage.evaluate(() => ({
      easy: document.querySelectorAll('.defend-page.is-easy-watch').length,
      name: document.querySelectorAll('[data-candle-name]').length,
      dock: document.querySelectorAll('button.defend-candle-lamp').length,
    }))
    if (hardRead.easy !== 0 || hardRead.name !== 0) fail(`checkNwCandleName fail hard easy=${hardRead.easy} name=${hardRead.name} candleDock=${hardRead.dock}`)
    else console.log(`checkNwCandleName ok hard unchanged easy=0 name=0 candleDock=${hardRead.dock}`)
    await hard.close()
  }

  for (const err of errors.slice(errorMark)) fail(`checkNwCandleName error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #957 / Refs #959: Easy shockwave ring only on the first plant of the run. */
const PLANT_RING_ONCE_SIZES = [
  [375, 812],
  [390, 844],
]

async function checkNwPlantRingOnce(browser, port, errors) {
  const only = process.env.NW_PLANT_RING_ONCE_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }

  const installRingCounter = (page) =>
    page.evaluate(() => {
      const gold = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const countGold = () => {
        const root = document.querySelector('.defend-page')
        if (!root) return 0
        const chrome =
          'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
        const names = [...root.querySelectorAll(chrome)]
          .filter((node) => !node.closest('.defend-nw-debug'))
          .filter((node) => {
            const rect = node.getBoundingClientRect()
            const style = getComputedStyle(node)
            return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
          })
          .filter((node) => {
            const style = getComputedStyle(node)
            const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
            const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
            return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow) || (text && gold(style.color))
          })
        const rings = [...document.querySelectorAll('.defend-plant-ground circle')].filter((node) => {
          const style = getComputedStyle(node)
          return gold(style.stroke) || gold(style.fill) || gold(style.filter)
        })
        return names.length + rings.length
      }
      window.__nwPlantRingOnce = { rings: 0, saw: false, firstPlant: null, gold: null, running: true }
      const tick = () => {
        const ring = document.querySelector('.defend-plant-ignite-ring')
        const lit =
          ring &&
          getComputedStyle(ring).display !== 'none' &&
          getComputedStyle(ring).visibility !== 'hidden' &&
          Number(getComputedStyle(ring).opacity) > 0.05
        if (lit && !window.__nwPlantRingOnce.saw) {
          window.__nwPlantRingOnce.rings += 1
          if (window.__nwPlantRingOnce.firstPlant == null) {
            window.__nwPlantRingOnce.firstPlant = document.querySelectorAll('.defend-lamp-sprite').length
            window.__nwPlantRingOnce.gold = countGold()
          }
          window.__nwPlantRingOnce.saw = true
        }
        if (!lit) window.__nwPlantRingOnce.saw = false
        if (window.__nwPlantRingOnce.running) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })

  const tapUntilBoost = async (page) => {
    const started = Date.now()
    while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
      const cue = await page.evaluate(() => {
        const face = document.querySelector('.defend-raider.is-easy-cue')
        if (!face) return null
        const id = face.getAttribute('data-walker-id')
        const tap = document.querySelector(`[data-walker-tap="${id}"]`)
        if (!tap) return null
        const box = tap.getBoundingClientRect()
        const x = box.x + box.width / 2
        const y = box.y + box.height / 2
        const node = document.elementFromPoint(x, y)
        if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
        return { x, y }
      })
      if (cue) await page.mouse.click(cue.x, cue.y)
      await page.waitForTimeout(80)
    }
  }

  const seatPoint = async (page, pick) =>
    page.evaluate((mode) => {
      const svg = document.querySelector('.defend-board')
      const ctm = svg?.getScreenCTM()
      if (!svg || !ctm) return null
      const screen = (x, y) => {
        const p = svg.createSVGPoint()
        p.x = x
        p.y = y
        const q = p.matrixTransform(ctm)
        return { x: q.x, y: q.y }
      }
      const pad = document.querySelector('.defend-pad.is-planted')
      const tr = pad?.getAttribute('transform') || ''
      const parsed = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)/.exec(tr)
      const ax = parsed ? Number(parsed[1]) : null
      const ay = parsed ? Number(parsed[2]) : null
      const margin = 16
      const onScreen = (point) => point.x > margin && point.y > margin && point.x < innerWidth - margin && point.y < innerHeight - margin
      if (mode === 'first') {
        const ring = document.querySelector('.defend-plant-ground circle.is-first-seat')
        if (!ring) return null
        return screen(Number(ring.getAttribute('cx')), Number(ring.getAttribute('cy')) - 26)
      }
      let best = null
      for (const ring of document.querySelectorAll('.defend-plant-ground circle.is-live')) {
        const cx = Number(ring.getAttribute('cx'))
        const cy = Number(ring.getAttribute('cy'))
        if (ax != null && Math.hypot(cx - ax, cy - ay) < 8) continue
        const at = screen(cx, cy)
        const lifted = screen(cx, cy - 26)
        for (const point of [at, lifted]) {
          if (!onScreen(point)) continue
          const node = document.elementFromPoint(point.x, point.y)
          if (!node?.closest?.('.defend-board')) continue
          if (node.closest('button, a, .nw-rail, .nw-docks, .topbar, .brand')) continue
          const away = ax == null ? 1 : Math.hypot(cx - ax, cy - ay)
          if (!best || away > best.away) best = { point, away }
          break
        }
      }
      return best?.point ?? null
    }, pick)

  const waitIgniteClear = async (page) => {
    await page.waitForFunction(
      () => document.querySelectorAll('.defend-pad.is-plant-ignite').length === 0,
      undefined,
      { timeout: 2500 },
    ).catch(() => {})
    await page.waitForTimeout(120)
  }

  for (const [width, height] of PLANT_RING_ONCE_SIZES) {
    const label = `${width}x${height}`
    if (only && only !== label) continue
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
      hasTouch: true,
      isMobile: true,
    })
    await context.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: SAVE },
    )
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`plant-ring-once ${label} ${error}`))
    await page.goto(PLANT_NO_CARD_SEARCH)
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.locator('summary', { hasText: 'Developer' }).click()
    await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
    await page.locator('.defend-board').waitFor()
    if (await page.locator('[data-map-overlay]').count()) {
      await page.locator('[data-map="a2"]').click()
      await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
    }
    await page.locator('.defend-go').waitFor()
    await installRingCounter(page)
    await page.locator('[data-type="love"]').click()
    const first = await seatPoint(page, 'first')
    assert.ok(first, `${label} first gold seat`)
    await page.touchscreen.tap(first.x, first.y)
    await waitIgniteClear(page)
    const second = await seatPoint(page, 'next')
    assert.ok(second, `${label} second seat`)
    await page.touchscreen.tap(second.x, second.y)
    await waitIgniteClear(page)
    await page.locator('.defend-go').click()
    await tapUntilBoost(page)
    const reached = (await page.locator('.defend-page.is-boost').count()) > 0
    if (reached) {
      await page.locator('.defend-continue').click()
      await page.locator('.defend-page:not(.is-boost)').waitFor({ timeout: 20_000 }).catch(() => {})
      const third = await seatPoint(page, 'next')
      if (third && (await page.locator('.defend-go').count()) > 0) {
        if ((await page.locator('[data-type="love"]').count()) > 0) await page.locator('[data-type="love"]').click()
        await page.touchscreen.tap(third.x, third.y)
        await waitIgniteClear(page)
      }
    }
    const tally = await page.evaluate(() => {
      const out = window.__nwPlantRingOnce
      if (out) out.running = false
      return out
    })
    if (tally.rings !== 1) fail(`checkNwPlantRingOnce fail ${label} rings=${tally.rings} want=1 firstPlant=${tally.firstPlant}`)
    if (tally.firstPlant !== 1) fail(`checkNwPlantRingOnce fail ${label} firstPlant=${tally.firstPlant} want=1`)
    if (tally.gold !== 1) fail(`checkNwPlantRingOnce fail ${label} gold=${tally.gold} want=1`)
    if (!problems.some((line) => line.includes(` ${label} `))) {
      console.log(`checkNwPlantRingOnce ok ${label} rings=1 firstPlant=1 gold=1`)
    }
    await context.close()
  }

  const plantRingPlaythrough = async (page, label, fromJump = true) => {
    if (fromJump) {
      await page.goto(PLANT_NO_CARD_SEARCH)
      await page.getByRole('button', { name: 'Settings' }).click()
      await page.locator('summary', { hasText: 'Developer' }).click()
      await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
      await page.locator('.defend-board').waitFor()
      if (await page.locator('[data-map-overlay]').count()) {
        await page.locator('[data-map="a2"]').click()
        await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
      }
    }
    await page.locator('.defend-go').waitFor()
    await installRingCounter(page)
    await page.locator('[data-type="love"]').click()
    const first = await seatPoint(page, 'first')
    assert.ok(first, `${label} first gold seat`)
    await page.touchscreen.tap(first.x, first.y)
    await waitIgniteClear(page)
    const second = await seatPoint(page, 'next')
    assert.ok(second, `${label} second seat`)
    await page.touchscreen.tap(second.x, second.y)
    await waitIgniteClear(page)
    await page.locator('.defend-go').click()
    await tapUntilBoost(page)
    const reached = (await page.locator('.defend-page.is-boost').count()) > 0
    if (reached) {
      await page.locator('.defend-continue').click()
      await page.locator('.defend-page:not(.is-boost)').waitFor({ timeout: 20_000 }).catch(() => {})
      const third = await seatPoint(page, 'next')
      if (third && (await page.locator('.defend-go').count()) > 0) {
        if ((await page.locator('[data-type="love"]').count()) > 0) await page.locator('[data-type="love"]').click()
        await page.touchscreen.tap(third.x, third.y)
        await waitIgniteClear(page)
      }
    }
    return page.evaluate(() => {
      const out = window.__nwPlantRingOnce
      if (out) out.running = false
      return out
    })
  }

  if (!only) {
    const run2Label = '375x812 run2'
    const homeSave = {
      ...SAVE,
      progress: { ...SAVE.progress, easyHeld: ['ph-road'], defense: { cleared: 0, met: [] } },
    }
    const run2 = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 375, height: 812 },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
      hasTouch: true,
      isMobile: true,
    })
    await run2.addInitScript(
      (payload) => {
        localStorage.setItem(payload.key, JSON.stringify(payload.save))
        localStorage.setItem('silver-city-easy-open-v1', '2026-10-13')
      },
      { key: STORAGE_KEY, save: homeSave },
    )
    const run2Page = await run2.newPage()
    run2Page.on('pageerror', (error) => errors.push(`plant-ring-once run2 ${error}`))
    const tally1 = await plantRingPlaythrough(run2Page, run2Label)
    if (tally1.rings !== 1) fail(`checkNwPlantRingOnce fail ${run2Label} run1 rings=${tally1.rings} want=1`)
    await run2Page.goto('/?playtest=1')
    await run2Page.getByRole('button', { name: 'Begin the watch' }).click()
    await run2Page.locator('.defend-board').waitFor({ timeout: 20_000 })
    if (await run2Page.locator('[data-map-overlay]').count()) {
      await run2Page.locator('[data-map="a2"]').click()
      await run2Page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
    }
    const tally2 = await plantRingPlaythrough(run2Page, `${run2Label} home`, false)
    console.log(`checkNwPlantRingOnce run2 rings=${tally2.rings}`)
    if (tally2.rings !== 1) fail(`checkNwPlantRingOnce fail ${run2Label} rings=${tally2.rings} want=1`)
    const jumpSnap = {
      phase: 'plant',
      waveIndex: 2,
      plants: { 'at:490:1000': 'love', 'at:250:300': 'logic' },
      paths: {
        love: { far: 0, strong: 0 },
        logic: { far: 0, strong: 0 },
        reason: { far: 0, strong: 0 },
        science: { far: 0, strong: 0 },
      },
      sparks: 8,
      hearts: 3,
      paid: [],
    }
    await run2.addInitScript(
      (payload) => {
        localStorage.setItem(payload.key, JSON.stringify(payload.save))
        sessionStorage.setItem('nw-night-return', JSON.stringify(payload.snap))
      },
      { key: STORAGE_KEY, save: homeSave, snap: jumpSnap },
    )
    const jumpPage = await run2.newPage()
    jumpPage.on('pageerror', (error) => errors.push(`plant-ring-once jump ${error}`))
    await jumpPage.goto('/?playtest=1&nwCam=0')
    await jumpPage.getByRole('button', { name: 'Settings' }).click()
    await jumpPage.locator('summary', { hasText: 'Developer' }).click()
    await jumpPage.getByRole('button', { name: 'Jump · Night Watch' }).click()
    await jumpPage.locator('.defend-board').waitFor()
    await installRingCounter(jumpPage)
    await jumpPage.waitForTimeout(400)
    const jumpTally = await jumpPage.evaluate(() => {
      const out = window.__nwPlantRingOnce
      if (out) out.running = false
      return out
    })
    if (jumpTally.rings !== 0) fail(`checkNwPlantRingOnce fail jump-in lamps rings=${jumpTally.rings} want=0`)
    else console.log(`checkNwPlantRingOnce ok jump-in lamps rings=0`)
    await run2.close()
  }

  if (!only) {
    const hardSave = { ...SAVE, progress: { ...SAVE.progress, easyMode: false } }
    const hard = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    })
    await hard.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: hardSave },
    )
    const hardPage = await hard.newPage()
    hardPage.on('pageerror', (error) => errors.push(`plant-ring-once hard ${error}`))
    await hardPage.goto('/?playtest=1')
    await hardPage.getByRole('button', { name: 'Hold the night' }).click()
    await hardPage.locator('.defend-board').waitFor()
    await hardPage.waitForTimeout(400)
    const hardRead = await hardPage.evaluate(() => ({
      easy: document.querySelectorAll('.defend-page.is-easy-watch').length,
      ignite: document.querySelectorAll('.defend-plant-ignite').length,
    }))
    if (hardRead.easy !== 0 || hardRead.ignite !== 0) {
      fail(`checkNwPlantRingOnce fail hard easy=${hardRead.easy} ignite=${hardRead.ignite}`)
    } else {
      console.log(`checkNwPlantRingOnce ok hard unchanged easy=0 ignite=0`)
    }
    await hard.close()
  }

  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #950 Easy mid-wave buy strip: Far / Strong words and sparks cost (not F / S placeholder letters). */
const NW_STRIP_WORDS_SIZES = [
  [375, 812],
  [390, 844],
  [412, 915],
]
const NW_STRIP_WORDS_LAMPS = [
  { tool: 'love', cx: 464, cy: 360 },
  { tool: 'logic', cx: 600, cy: 88 },
  { tool: 'reason', cx: 464, cy: 224 },
  { tool: 'science', cx: 464, cy: 768 },
]
const NW_STRIP_WORDS_SEARCH = '?playtest=1&nwSeed=2&nwRound=24&nwLamps=0&nwCam=1'
/** Parent 1.4.593 tap boxes relative to the strip card (mid-wave lamp; tap geometry must not move). */
const NW_STRIP_TAP_PLAN = {
  far: { x: 4, y: 2, w: 104, h: 44 },
  strong: { x: 4, y: 50, w: 104, h: 44 },
}
const NW_STRIP_TAP_BASELINE = Object.fromEntries(
  NW_STRIP_WORDS_SIZES.map(([w, h]) => [`${w}x${h}`, NW_STRIP_TAP_PLAN]),
)

async function checkNwStripWords(browser, port, errors) {
  const only = process.env.NW_STRIP_WORDS_SIZE
  const onlyTool = process.env.NW_STRIP_WORDS_TOOL
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length
  const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
  const cssText = (value) => {
    if (!value || value === 'none' || value === 'normal') return ''
    const first = /^"((?:\\.|[^"\\])*)"/.exec(value)
    return first ? first[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : ''
  }
  const rawDelta = (now, was) => {
    if (!now && !was) return 0
    if (!now || !was) return null
    return Math.max(Math.abs(now.x - was.x), Math.abs(now.y - was.y), Math.abs(now.w - was.w), Math.abs(now.h - was.h))
  }

  for (const [width, height] of NW_STRIP_WORDS_SIZES) {
    const label = `${width}x${height}`
    if (only && only !== label) continue
    let sizeRoadFrames = 0
    let sizeRoadOverlap = 0
    let sizeRoadCard = null
    for (const lamp of NW_STRIP_WORDS_LAMPS) {
      if (onlyTool && onlyTool !== lamp.tool) continue
      const { context, page } = await openMap(browser, port, width, height, 'a2', {
        motion: true,
        search: NW_STRIP_WORDS_SEARCH,
      })
      page.on('pageerror', (error) => errors.push(`strip-words ${label} ${lamp.tool} ${error}`))
      await glyphSetup(page)
      await assertGlyphCamera(page, `${label} ${lamp.tool} strip`)
      const rings = await page.evaluate(() =>
        [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((ring) => ({
          cx: Number(ring.getAttribute('cx')),
          cy: Number(ring.getAttribute('cy')),
        })),
      )
      const ring = rings.find((entry) => entry.cx === lamp.cx && entry.cy === lamp.cy)
      assert.ok(ring, `${label} ${lamp.tool} has a live seat ${lamp.cx},${lamp.cy}`)
      await glyphPlantAt(page, lamp.tool, ring, `${label} ${lamp.tool} strip`)
      const sparks = await page.evaluate(() => Number((document.body.innerText.match(/(\d+)\s*\n?\s*Sparks/) || [])[1] || 0))
      assert.ok(sparks >= 3, `${label} ${lamp.tool} strip has sparks to buy (${sparks})`)
      await page.locator('.defend-go').click()
      await page.locator('.defend-page.is-easy-tap').waitFor({ timeout: 120_000 })
      for (let attempt = 0; attempt < 6 && (await page.locator('.defend-tower-card[data-strip="yes"]').count()) < 1; attempt += 1) {
        await page.locator(`.defend-pad[data-tower-type="${lamp.tool}"]`).click({ force: true })
        await page.waitForTimeout(350)
      }
      await page.locator('.defend-tower-card[data-strip="yes"]').waitFor({ timeout: 5000 })
      await page.locator('.defend-raider.is-easy-cue').waitFor({ timeout: 60_000 })
      await page.waitForTimeout(300)

      const read = await page.evaluate((tool) => {
      const normLocal = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      const cssTextLocal = (value) => {
        if (!value || value === 'none' || value === 'normal') return ''
        const first = /^"((?:\\.|[^"\\])*)"/.exec(value)
        return first ? first[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : ''
      }
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      }
      const glyphRects = (el, pseudo) => {
        const style = getComputedStyle(el, pseudo)
        const source = cssTextLocal(style.content).replace(/\s+/g, ' ').trim()
        if (!source) return { source: '', rendered: '', glyphs: [] }
        const host = el.getBoundingClientRect()
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0 || host.width < 1) {
          return { source, rendered: '', glyphs: [] }
        }
        const range = document.createRange()
        range.selectNodeContents(el)
        const before = (() => {
          const probe = document.createElement('span')
          probe.textContent = source
          probe.style.cssText = `position:fixed;left:${host.left}px;top:${host.top}px;font:${style.font};font-size:${style.fontSize};font-weight:${style.fontWeight};white-space:nowrap;pointer-events:none;opacity:0`
          document.body.appendChild(probe)
          const r = probe.getBoundingClientRect()
          document.body.removeChild(probe)
          return [{ x: r.x, y: r.y, right: r.right, bottom: r.bottom, w: r.width, h: r.height }]
        })()
        void range
        return { source, rendered: source, glyphs: before }
      }
      const lineOf = (el) => {
        if (!el) return null
        const style = getComputedStyle(el)
        const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
        if (!directs.length) return null
        const source = normLocal(directs.map((child) => child.textContent).join(''))
        const rect = el.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) return null
        const range = document.createRange()
        let rendered = ''
        const host = { left: rect.left - 1, right: rect.right + 1, top: rect.top - 1, bottom: rect.bottom + 1 }
        for (const child of directs) {
          const raw = child.textContent
          for (let i = 0; i < raw.length; i += 1) {
            const ch = raw[i]
            if (!ch.trim()) {
              rendered += ch
              continue
            }
            range.setStart(child, i)
            range.setEnd(child, i + 1)
            let painted = false
            for (const bit of range.getClientRects()) {
              if (bit.width <= 0 || bit.height <= 0) continue
              if (bit.right > host.left && bit.left < host.right && bit.bottom > host.top && bit.top < host.bottom) {
                painted = true
                break
              }
            }
            if (painted) rendered += ch
          }
        }
        const glyphs = []
        for (const child of directs) {
          const raw = child.textContent
          for (let i = 0; i < raw.length; i += 1) {
            if (!raw[i].trim()) continue
            range.setStart(child, i)
            range.setEnd(child, i + 1)
            for (const bit of range.getClientRects()) {
              if (bit.width > 0 && bit.height > 0) {
                glyphs.push({ x: bit.x, y: bit.y, right: bit.right, bottom: bit.bottom })
              }
            }
          }
        }
        return {
          source,
          rendered: normLocal(rendered),
          font: parseFloat(style.fontSize),
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
          box: box(el),
          glyphs,
        }
      }
      const hit = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y
      const overlap = (ga, gb) => ga.some((a) => gb.some((b) => hit(a, b)))
      const paths = ['far', 'strong']
      const rows = paths.map((path) => {
        const el = document.querySelector(`.defend-tower-card[data-strip='yes'] .defend-path[data-path='${path}'] .defend-path-buy`)
        const before = glyphRects(el, '::before')
        const cost = lineOf(el)
        const center = el ? { x: el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2, y: el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2 } : null
        let hitTarget = 'missing'
        if (center) {
          const node = document.elementFromPoint(center.x, center.y)
          hitTarget = node === el || el?.contains(node) ? 'ok' : `${node?.tagName}.${node?.getAttribute('class') || ''}`.slice(0, 60)
        }
        const labelOverlap = cost && before.glyphs.length ? overlap(before.glyphs, cost.glyphs) : false
        return { path, el: box(el), before, cost, hitTarget, labelOverlap }
      })
      const cardEl = document.querySelector('.defend-tower-card[data-strip="yes"]')
      const cardBox = box(cardEl)
      if (cardBox) {
        for (const row of rows) {
          if (!row.el) {
            row.tap = null
            continue
          }
          row.tap = {
            x: row.el.x - cardBox.x,
            y: row.el.y - cardBox.y,
            w: row.el.w,
            h: row.el.h,
          }
        }
      }
      const overlapPx2 = (a, b) => {
        if (!a || !b) return 0
        const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x))
        const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y))
        return w * h
      }
      const chrome = {
        begin: overlapPx2(cardBox, box(document.querySelector('.defend-go'))),
        continue: overlapPx2(cardBox, box(document.querySelector('.defend-continue'))),
        rail: overlapPx2(cardBox, box(document.querySelector('.nw-rail'))),
        hud: overlapPx2(cardBox, box(document.querySelector('.nw-hud'))),
        lamp: overlapPx2(cardBox, box(document.querySelector(`.defend-pad[data-tower-type="${tool}"]`))),
      }
      const chromeOverlap = chrome.begin + chrome.continue + chrome.rail + chrome.hud + chrome.lamp
      return {
        rows,
        cardLeft: cardBox?.x ?? null,
        card: cardBox
          ? {
              x: cardBox.x,
              y: cardBox.y,
              w: cardBox.w,
              h: cardBox.h,
              right: cardBox.right,
              bottom: cardBox.bottom,
            }
          : null,
        chromeOverlap,
        chrome,
      }
    }, lamp.tool)

      const onScreen = await page.evaluate(async () => {
      const inView = (r) => r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
      const round = (n) => Math.round(n * 10) / 10
      const roadHalf = 11
      const roadSamples = () => {
        const road = document.querySelector('.defend-road')
        if (!(road instanceof SVGGeometryElement)) return []
        const svg = road.ownerSVGElement
        const ctm = svg?.getScreenCTM()
        if (!svg || !ctm) return []
        const length = road.getTotalLength()
        const step = Math.max(6, length / 52)
        const spots = []
        for (let d = 0; d <= length; d += step) {
          const at = road.getPointAtLength(Math.min(length, d))
          const point = svg.createSVGPoint()
          point.x = at.x
          point.y = at.y
          const s = point.matrixTransform(ctm)
          spots.push({ x: s.x, y: s.y })
        }
        return spots
      }
      const roadOverlapPx2 = (card, spots) => {
        let sum = 0
        for (const spot of spots) {
          const left = spot.x - roadHalf
          const top = spot.y - roadHalf
          const right = spot.x + roadHalf
          const bottom = spot.y + roadHalf
          const w = Math.max(0, Math.min(card.right, right) - Math.max(card.left, left))
          const h = Math.max(0, Math.min(card.bottom, bottom) - Math.max(card.top, top))
          sum += w * h
        }
        return sum
      }
      const spots = roadSamples()
      const bad = []
      let cardSnap = null
      let frames = 0
      let stripFrames = 0
      let maxRoadOverlap = 0
      const start = performance.now()
      while (performance.now() - start < 400) {
        const card = document.querySelector('.defend-tower-card[data-strip="yes"]')
        if (!card) {
          bad.push('card-missing')
        } else {
          const cr = card.getBoundingClientRect()
          cardSnap = { x: round(cr.x), y: round(cr.y), w: round(cr.width), h: round(cr.height) }
          stripFrames += 1
          if (spots.length) maxRoadOverlap = Math.max(maxRoadOverlap, roadOverlapPx2(cr, spots))
          if (!inView(cr)) bad.push(`card-offscreen x=${cardSnap.x} y=${cardSnap.y} w=${cardSnap.w} h=${cardSnap.h}`)
        }
        for (const path of ['far', 'strong']) {
          const el = document.querySelector(
            `.defend-tower-card[data-strip='yes'] .defend-path[data-path='${path}'] .defend-path-buy`,
          )
          if (!el) bad.push(`${path}-missing`)
          else {
            const br = el.getBoundingClientRect()
            if (br.height < 44) bad.push(`${path}-h=${round(br.height)}`)
            if (!inView(br)) bad.push(`${path}-offscreen x=${round(br.x)} y=${round(br.y)} w=${round(br.width)} h=${round(br.height)}`)
          }
        }
        frames += 1
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
      return { bad, card: cardSnap, frames, stripFrames, maxRoadOverlap }
    })

      const tag = `${label} ${lamp.tool} mid-wave`
      const baseline = NW_STRIP_TAP_BASELINE[label]
      let clipped = 0
      let minFont = Infinity
      const stripGold = await page.evaluate(() => {
      const goldish = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = +match[1]
          const g = +match[2]
          const b = +match[3]
          const a = match[4] === undefined ? 1 : +match[4]
          if (a > 0.05 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const names = []
      const sels =
        '.defend-go, .defend-continue, .defend-raider.is-easy-cue .defend-raider-face, .defend-path-buy, .defend-bright-buy, .defend-tower-card, .lamp-upgrade-glyph .is-stroke, .lamp-upgrade-glyph .is-gap, .lamp-upgrade-glyph .is-dot'
      for (const el of document.querySelectorAll(sels)) {
        const style = getComputedStyle(el)
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
        const rect = el.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) continue
        let why = false
        if (el instanceof SVGElement) {
          if (style.stroke !== 'none' && parseFloat(style.strokeWidth) > 0 && goldish(style.stroke)) why = true
          if (style.fill !== 'none' && goldish(style.fill)) why = true
          if (goldish(style.filter)) why = true
        } else if (
          goldish(style.backgroundImage) ||
          goldish(style.backgroundColor) ||
          goldish(style.boxShadow) ||
          goldish(style.borderTopColor) ||
          goldish(style.filter)
        )
          why = true
        if (why) names.push(String(el.getAttribute('class') || el.tagName).split(/\s+/).slice(0, 3).join('.'))
      }
      return names.length
    })
      if (!read.card) fail(`checkNwStripWords fail ${tag} strip card=missing`)
      if (onScreen.frames < 8) fail(`checkNwStripWords fail ${tag} onScreenFrames=${onScreen.frames}`)
      if (onScreen.stripFrames < 1) fail(`checkNwStripWords fail ${tag} stripFrames=0`)
      if (onScreen.maxRoadOverlap > 0) {
        fail(`checkNwStripWords fail ${tag} roadOverlap=${onScreen.maxRoadOverlap.toFixed(2)}px2`)
      }
      if (onScreen.bad.length) fail(`checkNwStripWords fail ${tag} onScreen=${onScreen.bad.join('|')}`)
      sizeRoadFrames += onScreen.stripFrames
      sizeRoadOverlap = Math.max(sizeRoadOverlap, onScreen.maxRoadOverlap)
      if (onScreen.card) sizeRoadCard = onScreen.card
      if (read.chromeOverlap !== 0) {
        fail(
          `checkNwStripWords fail ${tag} overlap=${read.chromeOverlap} begin=${read.chrome?.begin ?? '?'} continue=${read.chrome?.continue ?? '?'} rail=${read.chrome?.rail ?? '?'} hud=${read.chrome?.hud ?? '?'} lamp=${read.chrome?.lamp ?? '?'}`,
        )
      }
      for (const row of read.rows) {
      const word = row.path === 'far' ? 'Far' : 'Strong'
      const wantCost = '3 sparks'
      if (!row.before.source || row.before.source !== word) {
        fail(`checkNwStripWords fail ${tag} ${row.path} label=${JSON.stringify(row.before.source)} want=${word}`)
      }
      if (row.before.rendered !== row.before.source) {
        fail(`checkNwStripWords fail ${tag} ${row.path} label rendered=${JSON.stringify(row.before.rendered)} source=${JSON.stringify(row.before.source)}`)
      }
      if (row.before.source === 'F' || row.before.source === 'S') {
        fail(`checkNwStripWords fail ${tag} ${row.path} lone-letter label=${JSON.stringify(row.before.source)}`)
      }
      if (!row.cost) fail(`checkNwStripWords fail ${tag} ${row.path} cost=missing`)
      else {
        if (row.cost.rendered !== row.cost.source) {
          fail(`checkNwStripWords fail ${tag} ${row.path} cost rendered=${JSON.stringify(row.cost.rendered)} source=${JSON.stringify(row.cost.source)}`)
        }
        if (row.cost.source !== wantCost) fail(`checkNwStripWords fail ${tag} ${row.path} cost=${JSON.stringify(row.cost.source)} want=${wantCost}`)
        if (row.cost.scrollW > row.cost.clientW + 1 || row.cost.scrollH > row.cost.clientH + 1) clipped += 1
        minFont = Math.min(minFont, row.cost.font)
      }
      if (row.labelOverlap) fail(`checkNwStripWords fail ${tag} ${row.path} label-cost overlap`)
      if (row.hitTarget !== 'ok') fail(`checkNwStripWords fail ${tag} ${row.path} hit=${row.hitTarget}`)
      if (!baseline) fail(`checkNwStripWords fail ${tag} tapPlan=missing cardLeft=${read.cardLeft}`)
      if (!row.tap) fail(`checkNwStripWords fail ${tag} ${row.path} tap=missing`)
      const plan = baseline[row.path]
      const delta = rawDelta(
        {
          x: Math.round(row.tap.x * 10) / 10,
          y: Math.round(row.tap.y * 10) / 10,
          w: Math.round(row.tap.w * 10) / 10,
          h: Math.round(row.tap.h * 10) / 10,
        },
        plan,
      )
      if (delta == null || delta > 0.5) {
        fail(`checkNwStripWords fail ${tag} ${row.path} tapDelta=${delta == null ? 'missing' : delta.toFixed(2)} want<=0.5`)
      }
    }
      if (clipped !== 0) fail(`checkNwStripWords fail ${tag} clipped=${clipped}`)
      if (!(minFont >= 13)) fail(`checkNwStripWords fail ${tag} font=${minFont}`)
      if (stripGold !== 1) fail(`checkNwStripWords fail ${tag} gold=${stripGold}`)
      if (!problems.some((line) => line.includes(` ${tag} `))) {
        const c = read.card
        const cardLine =
          c != null
            ? `card=${Math.round(c.x * 10) / 10},${Math.round(c.y * 10) / 10},${Math.round(c.w * 10) / 10},${Math.round(c.h * 10) / 10}`
            : 'card=missing'
        console.log(
          `checkNwStripWords ok ${tag} far=Far strong=Strong cost="3 sparks" clipped=0 font=${minFont}px gold=1 overlap=0 tapDelta<=0.5 onScreen=${onScreen.frames}frames ${cardLine}`,
        )
      }
      await context.close()
    }
    if (!onlyTool) {
      if (sizeRoadFrames < 1) fail(`checkNwStripWords fail ${label} stripFrames=0`)
      else if (sizeRoadOverlap > 0) fail(`checkNwStripWords fail ${label} roadOverlap=${sizeRoadOverlap.toFixed(2)}px2`)
      else if (!problems.some((line) => line.includes(` ${label} `) && line.includes('fail'))) {
        const cardLine = sizeRoadCard
          ? `card=${sizeRoadCard.x},${sizeRoadCard.y},${sizeRoadCard.w},${sizeRoadCard.h}`
          : 'card=missing'
        console.log(`checkNwStripWords road ok ${label} frames=${sizeRoadFrames} roadOverlap=0 ${cardLine}`)
      }
    }
  }

  if (!only && !onlyTool) {
    const hardSave = { ...SAVE, progress: { ...SAVE.progress, easyMode: false } }
    const hard = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    })
    await hard.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: hardSave },
    )
    const hardPage = await hard.newPage()
    hardPage.on('pageerror', (error) => errors.push(`strip-words hard ${error}`))
    await hardPage.goto('/?playtest=1')
    await hardPage.getByRole('button', { name: 'Hold the night' }).click()
    await hardPage.locator('.defend-board').waitFor()
    await hardPage.waitForTimeout(300)
    const hardRead = await hardPage.evaluate(() => ({
      easy: document.querySelectorAll('.defend-page.is-easy-watch').length,
      strip: document.querySelectorAll('.defend-tower-card[data-strip="yes"]').length,
    }))
    if (hardRead.easy !== 0) fail(`checkNwStripWords fail hard easy=${hardRead.easy}`)
    else console.log(`checkNwStripWords ok hard unchanged easy=0 strip=${hardRead.strip}`)
    await hard.close()
  }

  for (const err of errors.slice(errorMark)) fail(`checkNwStripWords error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #964 Easy golden-path Dig DUG! (wb-women) — readable secondaries and takeaway gap above Lock In. */
const DIG_WIN_READABLE_SIZES = [
  [375, 667],
  [375, 812],
  [390, 844],
  [412, 915],
]
const DIG_WIN_LINE = 'wb-women'
/** Tap boxes at scroll 0 — CI run 44791015323. */
const DIG_WIN_TAP_BASELINE = {
  '375x667': {
    again: { x: 22, y: 564.2, w: 161.5, h: 54.8 },
    home: { x: 191.5, y: 564.2, w: 161.5, h: 54.8 },
  },
  '375x812': {
    again: { x: 22, y: 709.2, w: 161.5, h: 54.8 },
    home: { x: 191.5, y: 709.2, w: 161.5, h: 54.8 },
  },
  '390x844': {
    again: { x: 22, y: 741.2, w: 169, h: 54.8 },
    home: { x: 199, y: 741.2, w: 169, h: 54.8 },
  },
  '412x915': {
    again: { x: 23, y: 812.2, w: 179, h: 54.8 },
    home: { x: 210, y: 812.2, w: 179, h: 54.8 },
  },
}

async function scrubSourceDigWin(page) {
  for (let round = 0; round < 8; round += 1) {
    if (await page.locator('.play.is-source-dig.is-win').count()) return
    const dirt = page.locator('.dig-tablet.is-buried .dig-dirt').first()
    if (!(await dirt.count())) break
    const box = await dirt.boundingBox()
    if (!box?.width) break
    const y = box.y + box.height / 2
    let x = box.x + 12
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 0; i < 45; i += 1) {
      x += 7
      await page.mouse.move(x, y + (i % 3) - 1)
    }
    await page.mouse.up()
    await page.waitForTimeout(60)
  }
  await page.locator('.play.is-source-dig.is-win').waitFor({ timeout: 20000 })
  await page.waitForTimeout(350)
}

async function jumpSettingsDigLine(page, lineId = DIG_WIN_LINE) {
  await hintPointer(page, page.getByRole('button', { name: 'Settings', exact: true }))
  const debug = page.locator('details.settings-debug')
  await debug.waitFor({ timeout: 15000 })
  await hintPointer(page, debug.locator('summary'))
  const jump = debug.locator('button', { hasText: new RegExp(`^${lineId} ·`) }).first()
  await jump.waitFor({ state: 'attached', timeout: 15000 })
  await jump.evaluate((el) => el.click())
  await page.locator('.play.is-source-dig').waitFor({ timeout: 15000 })
}

async function openEasyDigWin(page, lineId = DIG_WIN_LINE) {
  await page.goto(withPlaytest1('/'))
  await page.getByRole('main', { name: 'Home' }).waitFor({ timeout: 15000 }).catch(() => {})
  if (await page.getByRole('button', { name: 'Start Easy' }).count()) {
    await page.getByRole('button', { name: 'Start Easy' }).click()
    await page.getByRole('main', { name: 'Home' }).waitFor()
  }
  await jumpSettingsDigLine(page, lineId)
  await scrubSourceDigWin(page)
}

async function openHardDigWin(page, lineId = DIG_WIN_LINE) {
  await page.goto(withPlaytest1('/'))
  await page.getByRole('main', { name: 'Home' }).waitFor({ timeout: 15000 }).catch(() => {})
  await jumpSettingsDigLine(page, lineId)
  await scrubSourceDigWin(page)
}

async function solveEasyMatchWin(page) {
  for (let guard = 0; guard < 6; guard += 1) {
    if (await page.locator('.play.is-match.is-win').count()) break
    await page.waitForFunction(() => document.querySelector('[data-match-picture]')?.classList.contains('is-selected'))
    const id = await page.locator('[data-match-picture]').first().getAttribute('data-match-picture')
    assert.ok(id, 'match picture id')
    await page.locator(`[data-match-line="${id}"]`).click()
    await page.waitForTimeout(280)
  }
  await page.locator('.play.is-match.is-win').waitFor({ timeout: 20000 })
  await page.waitForTimeout(350)
}

async function openEasyMatchWin(page) {
  await page.goto(withPlaytest1('/?sequence=daily-gems'))
  await page.getByRole('main', { name: 'Home' }).waitFor({ timeout: 15000 }).catch(() => {})
  if (await page.getByRole('button', { name: 'Start Easy' }).count()) {
    await page.getByRole('button', { name: 'Start Easy' }).click()
    await page.getByRole('main', { name: 'Home' }).waitFor()
  }
  await page.getByRole('button', { name: 'Find the gems' }).click()
  await page.locator('[data-match-picture]').waitFor()
  await page.waitForFunction(() => !document.querySelector('.is-arming'))
  await solveEasyMatchWin(page)
}

function digPraiseOverlapFails(read) {
  return read.worstOverlap > 0
}

/** mut dig praise overlap — praise on Dig must fail worstOverlap > 0 (Dig stays unwired in prod). */
function mutDigPraiseOverlapGate() {
  const digPlay = readFileSync(new URL('../src/components/challenges/SourceDigPlay.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(digPlay, /EasyWinPraise/, 'mut dig praise overlap: Dig stays unwired')
  const wired = digPlay.replace(
    /(\s*)<WinBurst play=\{winStamp\}/,
    '$1<EasyWinPraise play={winStamp} />\n$1<WinBurst play={winStamp}',
  )
  assert.match(wired, /EasyWinPraise/, 'mut dig praise overlap: wiring Dig would mount praise')
  assert.equal(digPraiseOverlapFails({ worstOverlap: 12083.2 }), true, 'mut dig praise overlap: overlap blocks')
  assert.equal(digPraiseOverlapFails({ worstOverlap: 0 }), false, 'mut dig praise overlap: zero overlap passes')
}

const EASY_WIN_PRAISE_SIZES = [
  [375, 667],
  [390, 844],
]

const EASY_WIN_PRAISE_ALLOWED = [...WIN_PRAISE_EASY_LINES]

/** #1021 Easy win praise popup — Match only; one toast, no button overlap, three-line rotation. */
async function checkEasyWinPraise(browser, port, errors) {
  mutDigPraiseOverlapGate()
  const failures = []
  const fail = (line) => {
    failures.push(line)
    console.log(line)
  }
  const praiseLines = new Set(WIN_PRAISE_EASY_LINES)
  const games = [{ key: 'match', gameSel: '.play.is-match.is-win', open: (page) => openEasyMatchWin(page) }]

  const sampleWinPraise = async (page, tag, game) => {
    return page.evaluate(
      async ({ allowed, gameSel }) => {
        const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
        const shown = (el) => {
          if (!el) return false
          const style = getComputedStyle(el)
          if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
          const box = el.getBoundingClientRect()
          return box.width > 1 && box.height > 1
        }
        const goldTone = (value) => {
          const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
          let match
          while ((match = re.exec(value || ''))) {
            const r = Number(match[1])
            const g = Number(match[2])
            const b = Number(match[3])
            const a = match[4] === undefined ? 1 : Number(match[4])
            if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
          }
          return false
        }
        const area = (a, b) => {
          const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
          const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
          return w * h
        }
        const boxOf = (el) => {
          const rect = el.getBoundingClientRect()
          return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
        }
        const playRoot = document.querySelector(gameSel)
        const goldRoot = document.querySelector('.challenge-page') || playRoot
        let gold = 0
        if (goldRoot) {
          for (const node of goldRoot.querySelectorAll('button.btn, a.btn, button, a')) {
            if (!shown(node)) continue
            if (node.closest('.dig-board, .gem-board')) continue
            const style = getComputedStyle(node)
            const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
            const border = ['Top', 'Right', 'Bottom', 'Left'].some(
              (side) => style[`border${side}Width`] !== '0px' && goldTone(style[`border${side}Color`]),
            )
            const paintGold =
              goldTone(style.backgroundImage) ||
              goldTone(style.backgroundColor) ||
              border ||
              goldTone(style.boxShadow) ||
              (text && goldTone(style.color))
            if (node.classList.contains('primary') || node.classList.contains('gold') || paintGold) {
              gold += 1
            }
          }
        }
        const frames = []
        const deadline = performance.now() + 1600
        let praiseEver = 0
        while (performance.now() < deadline) {
          const pops = [...document.querySelectorAll('[data-easy-win-praise="yes"]')].filter(shown)
          praiseEver = Math.max(praiseEver, pops.length)
          const body = pops[0]?.querySelector('.easy-win-praise__body')
          const text = norm(body?.textContent ?? pops[0]?.textContent ?? '')
          let minFont = 0
          let clipped = 0
          const praiseBox = pops[0] ? boxOf(pops[0]) : null
          if (body) {
            const style = getComputedStyle(body)
            minFont = Math.max(minFont, Number.parseFloat(style.fontSize) || 0)
            if (
              body.scrollWidth > body.clientWidth + 1 ||
              body.scrollHeight > body.clientHeight + 1 ||
              (praiseBox &&
                (praiseBox.left < -1 ||
                  praiseBox.top < -1 ||
                  praiseBox.right > window.innerWidth + 1 ||
                  praiseBox.bottom > window.innerHeight + 1))
            ) {
              clipped = 1
            }
          }
          let overlap = 0
          let smallTaps = 0
          if (praiseBox) {
            for (const btn of document.querySelectorAll('button, a, [role="button"]')) {
              if (!shown(btn)) continue
              const box = boxOf(btn)
              overlap = Math.max(overlap, area(praiseBox, box))
              if (area(praiseBox, box) > 0) {
                const w = box.right - box.left
                const h = box.bottom - box.top
                if (w < 44 || h < 44) smallTaps += 1
              }
            }
          }
          frames.push({ count: pops.length, text, minFont, clipped, overlap, gold, smallTaps })
          await new Promise((resolve) => requestAnimationFrame(() => resolve()))
        }
        const allowedSet = new Set(allowed)
        const texts = frames.filter((f) => f.count > 0).map((f) => f.text)
        const maxCount = Math.max(praiseEver, ...frames.map((f) => f.count), 0)
        const worstOverlap = Math.max(...frames.map((f) => f.overlap), 0)
        const worstSmall = Math.max(...frames.map((f) => f.smallTaps), 0)
        const minFont = Math.min(...frames.filter((f) => f.count > 0).map((f) => f.minFont).filter((n) => n > 0), 999)
        const clipped = frames.some((f) => f.count > 0 && f.clipped)
        const goldOk = frames.every((f) => f.gold === 1)
        const textOk = texts.length > 0 && texts.every((t) => allowedSet.has(t))
        return { frames: frames.length, maxCount, worstOverlap, worstSmall, minFont, clipped, goldOk, textOk, text: texts[0] ?? '' }
      },
      { allowed: EASY_WIN_PRAISE_ALLOWED, gameSel: game },
    )
  }

  for (const [width, height] of EASY_WIN_PRAISE_SIZES) {
    const tag = `${width}x${height}`
    for (const { key, gameSel, open } of games) {
      const context = await browser.newContext({
        baseURL: `http://127.0.0.1:${port}/`,
        viewport: { width, height },
        deviceScaleFactor: 1,
        isMobile: true,
        reducedMotion: 'reduce',
      })
      await context.addInitScript(
        ({ key: storageKey, save, praiseKey }) => {
          localStorage.setItem(storageKey, JSON.stringify(save))
          localStorage.removeItem(praiseKey)
        },
        { key: STORAGE_KEY, save: SAVE, praiseKey: EASY_WIN_PRAISE_KEY },
      )
      const page = await context.newPage()
      page.on('pageerror', (error) => errors.push(`easy-win-praise ${tag} ${key} ${error}`))
      try {
        await open(page)
      } catch (error) {
        fail(`checkEasyWinPraise fail ${tag} ${key} open ${error}`)
        await context.close()
        continue
      }
      const read = await sampleWinPraise(page, tag, gameSel)
      if (read.maxCount !== 1) fail(`checkEasyWinPraise fail ${tag} ${key} praiseCount=${read.maxCount} want=1`)
      if (!read.textOk) fail(`checkEasyWinPraise fail ${tag} ${key} text=${JSON.stringify(read.text)}`)
      if (read.minFont < 13) fail(`checkEasyWinPraise fail ${tag} ${key} font=${read.minFont}`)
      if (read.clipped) fail(`checkEasyWinPraise fail ${tag} ${key} clipped`)
      if (read.worstOverlap > 0) fail(`checkEasyWinPraise fail ${tag} ${key} overlap=${read.worstOverlap}`)
      if (read.worstSmall > 0) fail(`checkEasyWinPraise fail ${tag} ${key} smallTaps=${read.worstSmall}`)
      if (!read.goldOk) fail(`checkEasyWinPraise fail ${tag} ${key} gold!=1`)
      if (!failures.some((f) => f.includes(`${tag} ${key}`))) {
        console.log(
          `checkEasyWinPraise ok ${tag} ${key} count=1 text=${JSON.stringify(read.text)} font=${read.minFont}px overlap=0 gold=1`,
        )
      }
      await context.close()
    }
  }

  {
    const rotContext = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 375, height: 667 },
      deviceScaleFactor: 1,
      isMobile: true,
      reducedMotion: 'reduce',
    })
    await rotContext.addInitScript(
      ({ key: storageKey, save }) => {
        localStorage.setItem(storageKey, JSON.stringify(save))
      },
      { key: STORAGE_KEY, save: SAVE },
    )
    const rotPage = await rotContext.newPage()
    await rotPage.goto(withPlaytest1('/'))
    await rotPage.evaluate((praiseKey) => localStorage.removeItem(praiseKey), EASY_WIN_PRAISE_KEY)
    const seen = []
    for (let round = 0; round < 3; round += 1) {
      await openEasyMatchWin(rotPage)
      const text = await rotPage.evaluate(() => {
        const el = document.querySelector('[data-easy-win-praise="yes"] .easy-win-praise__body')
        return (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
      })
      if (!praiseLines.has(text)) {
        fail(`checkEasyWinPraise fail 375x667 rot${round} text=${JSON.stringify(text)}`)
        break
      }
      if (seen.length && seen[seen.length - 1] === text) {
        fail(`checkEasyWinPraise fail 375x667 rot${round} backToBack=${JSON.stringify(text)}`)
        break
      }
      seen.push(text)
    }
    if (seen.length === 3 && new Set(seen).size !== 3) {
      fail(`checkEasyWinPraise fail 375x667 rot missing lines=${JSON.stringify(seen)}`)
    } else if (seen.length === 3) {
      console.log(`checkEasyWinPraise ok 375x667 rot lines=${seen.join(' | ')}`)
    }
    await rotContext.close()
  }

  for (const line of failures) errors.push(line)
}

async function checkDigWinReadable(browser, port, errors) {
  const only = process.env.DIG_WIN_READABLE_ONLY === '1' ? null : process.env.DIG_WIN_READABLE_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length
  const want = lineTakeaway(DIG_WIN_LINE)
  const rawDelta = (now, was) => {
    if (!now && !was) return 0
    if (!now || !was) return null
    return Math.max(Math.abs(now.x - was.x), Math.abs(now.y - was.y), Math.abs(now.w - was.w), Math.abs(now.h - was.h))
  }

  for (const [width, height] of DIG_WIN_READABLE_SIZES) {
    const tag = `${width}x${height}`
    if (only && only !== tag) continue
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`dig-win ${tag} ${error}`))
    try {
      await openEasyDigWin(page)
    } catch (error) {
      fail(`checkDigWinReadable fail ${tag} open ${error}`)
      await context.close()
      continue
    }

    const read = await page.evaluate(({ claim, why, homeLabel }) => {
      const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      const parseRgb = (css) => {
        if (!css || css === 'transparent') return null
        const m = css.match(/rgba?\(([^)]+)\)/)
        if (!m) return null
        const parts = m[1].split(',').map((s) => parseFloat(s.trim()))
        if (parts.length === 4 && parts[3] <= 0.02) return null
        return parts.slice(0, 3)
      }
      const relLum = ([r, g, b]) => {
        const f = (v) => {
          const c = v / 255
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        }
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
      }
      const contrast = (fg, bg) => (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
      const effectiveBg = (el) => {
        let node = el
        while (node && node !== document.documentElement) {
          const style = getComputedStyle(node)
          const solid = parseRgb(style.backgroundColor)
          if (solid) return solid
          const img = style.backgroundImage
          if (img && img !== 'none') {
            for (const m of img.matchAll(/#([0-9a-fA-F]{6})/g)) {
              const n = m[1]
              return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)]
            }
            for (const m of img.matchAll(/rgba?\(([^)]+)\)/g)) {
              const p = m[1].split(',').map((s) => parseFloat(s.trim()))
              if (p.length >= 3 && (p[3] === undefined || p[3] > 0.08)) return p.slice(0, 3)
            }
          }
          node = node.parentElement
        }
        return [42, 13, 88]
      }
      const lineOf = (el, source) => {
        if (!el) return null
        const style = getComputedStyle(el)
        const rendered = norm(el.textContent)
        return {
          source,
          rendered,
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
          font: parseFloat(style.fontSize),
          overflow: style.textOverflow,
        }
      }
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      }
      const goldPaint = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let m
        while ((m = re.exec(value || ''))) {
          const r = Number(m[1])
          const g = Number(m[2])
          const b = Number(m[3])
          const a = m[4] === undefined ? 1 : Number(m[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const inViewport = (rect) =>
        rect &&
        rect.w > 1 &&
        rect.h > 1 &&
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= window.innerHeight &&
        rect.right <= window.innerWidth
      const hitAtCenter = (el) => {
        const rect = box(el)
        if (!rect) return { hitOk: false, rect: null, inView: false }
        const cx = rect.left + rect.w / 2
        const cy = rect.top + rect.h / 2
        const hit = document.elementFromPoint(cx, cy)
        return {
          rect,
          inView: inViewport(rect),
          hitOk: Boolean(hit && (hit === el || el.contains(hit))),
        }
      }
      const btnOf = (el) => {
        if (!el) return null
        const style = getComputedStyle(el)
        return {
          font: parseFloat(style.fontSize),
          clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 ? 1 : 0,
        }
      }
      const play = document.querySelector('.play.is-source-dig.is-win')
      const match = play?.querySelector('.match-yes')
      const strong = match?.querySelector('strong')
      const whyEl = match?.querySelector('span:not(.held-from)')
      const primary = play?.querySelector('.cta-dock .btn.primary')
      const again = play?.querySelector('[data-dig-again]')
      const home = [...(play?.querySelectorAll('.cta-dock .btn:not(.primary)') || [])].find(
        (el) => norm(el.textContent) === homeLabel,
      )
      const gap =
        strong && whyEl && primary
          ? primary.getBoundingClientRect().top -
            Math.max(strong.getBoundingClientRect().bottom, whyEl.getBoundingClientRect().bottom)
          : null
      const extras = [again, home].filter(Boolean).map((el) => {
        const style = getComputedStyle(el)
        const fg = parseRgb(style.color)
        const ratio = fg ? contrast(relLum(fg), relLum(effectiveBg(el))) : 0
        const probe = hitAtCenter(el)
        const meta = btnOf(el)
        return {
          label: norm(el.textContent),
          ratio,
          rect: probe.rect,
          inView: probe.inView,
          hitOk: probe.hitOk,
          font: meta?.font ?? 0,
          btnClipped: meta?.clipped ?? 0,
        }
      })
      let gold = 0
      const root = document.querySelector('.challenge-page') || document.body
      for (const el of root.querySelectorAll('button.btn, a.btn')) {
        if (el.closest('.dig-board')) continue
        const style = getComputedStyle(el)
        if (!inViewport(box(el))) continue
        const paint = `${style.backgroundColor} ${style.backgroundImage} ${style.boxShadow}`
        const primary = el.classList.contains('primary')
        if (primary || goldPaint(paint)) gold += 1
      }
      return {
        gap,
        gold,
        lines: [lineOf(strong, claim), lineOf(whyEl, why)].filter(Boolean),
        extras,
      }
    }, { claim: want.claim, why: want.why, homeLabel: EASY.home })

    const baseline = DIG_WIN_TAP_BASELINE[tag]
    let clipped = 0
    let minFont = 99
    let btnClipped = 0
    let minBtnFont = 99
    for (const line of read.lines) {
      if (line.rendered !== line.source) fail(`checkDigWinReadable fail ${tag} line rendered=${JSON.stringify(line.rendered)} source=${JSON.stringify(line.source)}`)
      const cut = line.scrollW > line.clientW + 1 || line.scrollH > line.clientH + 1
      if (cut) clipped += 1
      minFont = Math.min(minFont, line.font)
    }
    if (clipped !== 0) fail(`checkDigWinReadable fail ${tag} takeaway clipped=${clipped}`)
    if (!(minFont >= 13)) fail(`checkDigWinReadable fail ${tag} takeaway font=${minFont}`)
    if (!(read.gap >= 8)) fail(`checkDigWinReadable fail ${tag} gap=${read.gap == null ? 'missing' : read.gap.toFixed(2)} want>=8`)
    for (const row of read.extras) {
      minBtnFont = Math.min(minBtnFont, row.font)
      btnClipped += row.btnClipped
      if (!row.inView) fail(`checkDigWinReadable fail ${tag} ${row.label} offScreen bottom=${row.rect?.bottom?.toFixed(1)}`)
      if (!row.hitOk) fail(`checkDigWinReadable fail ${tag} ${row.label} hit`)
      if (!(row.ratio >= 4.5)) fail(`checkDigWinReadable fail ${tag} ${row.label} contrast=${row.ratio.toFixed(2)}`)
      const pin = row.label === SOURCE_DIG_AGAIN ? baseline?.again : row.label === EASY.home ? baseline?.home : null
      if (pin) {
        const delta = rawDelta(row.rect, pin)
        if (delta == null || delta > 0.5) {
          fail(`checkDigWinReadable fail ${tag} ${row.label} tapDelta=${delta == null ? 'missing' : delta.toFixed(2)} pin=${JSON.stringify(pin)} now=${JSON.stringify(row.rect)}`)
        }
      }
    }
    if (btnClipped !== 0) fail(`checkDigWinReadable fail ${tag} btnClipped=${btnClipped}`)
    if (!(minBtnFont >= 13)) fail(`checkDigWinReadable fail ${tag} btnFont=${minBtnFont}`)
    if (read.gold !== 1) fail(`checkDigWinReadable fail ${tag} gold=${read.gold}`)
    if (!problems.some((line) => line.includes(` ${tag} `))) {
      const againRatio = read.extras.find((row) => row.label === SOURCE_DIG_AGAIN)?.ratio
      console.log(
        `checkDigWinReadable ok ${tag} gap=${read.gap.toFixed(1)} again=${againRatio?.toFixed(1)} takeawayClipped=0 takeawayFont=${minFont}px btnFont=${minBtnFont}px btnClipped=0 gold=1`,
      )
      for (const row of read.extras) {
        const r = row.rect
        if (!r) continue
        console.log(
          `checkDigWinReadable rect ${tag} ${row.label} x=${r.x.toFixed(2)} y=${r.y.toFixed(2)} w=${r.w.toFixed(2)} h=${r.h.toFixed(2)}`,
        )
      }
    }
    await context.close()
  }

  if (!only) {
    const hardSave = {
      kind: SAVE_KIND,
      schemaVersion: SAVE_SCHEMA_VERSION,
      appVersion: '1.4.594',
      savedAt: new Date().toISOString(),
      progress: { ...SAVE.progress, easyMode: false, started: true },
    }
    const hard = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    })
    await hard.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: hardSave },
    )
    const hardPage = await hard.newPage()
    hardPage.on('pageerror', (error) => errors.push(`dig-win hard ${error}`))
    try {
      await openHardDigWin(hardPage)
      await hardPage.locator('.play.is-source-dig.is-win').waitFor({ timeout: 20000 })
    } catch (error) {
      fail(`checkDigWinReadable fail hard open ${error}`)
    }
    const hardRead = await hardPage.evaluate((cream) => {
      const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      const play = document.querySelector('.play.is-source-dig.is-win')
      const creamSecondary = (el) => {
        if (!el) return false
        const style = getComputedStyle(el)
        return norm(style.webkitTextFillColor || style.color) === cream
      }
      const secondaries = [...(play?.querySelectorAll('.cta-dock .btn:not(.primary)') || [])]
      return {
        win: Boolean(play),
        creamEasy: secondaries.some(creamSecondary),
      }
    }, '#fff6e8')
    if (!hardRead.win) fail(`checkDigWinReadable fail hard win=missing`)
    if (hardRead.creamEasy) fail(`checkDigWinReadable fail hard creamSecondary=yes`)
    if (!problems.some((line) => line.includes(' hard '))) {
      console.log(`checkDigWinReadable ok hard wb-women=${DIG_WIN_LINE} cream=0`)
    }
    await hard.close()
  }

  for (const err of errors.slice(errorMark)) fail(`checkDigWinReadable error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}


const GEM_SIGHT_SIZES = [
  [375, 812],
  [390, 844],
]
const GEM_SIGHT_LINE = 'ob-tuning'
const GEM_SIGHT_SEED = 0

function gemSightSave() {
  const now = new Date()
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
  return {
    kind: SAVE_KIND,
    schemaVersion: SAVE_SCHEMA_VERSION,
    appVersion: '1.4.595',
    savedAt: now.toISOString(),
    progress: {
      started: true,
      easyMode: true,
      lastDailyDate: today,
      dailyDates: [today],
      completed: [],
      held: [],
      easyTaught: [],
      easyHeld: [],
      taught: [],
      journal: [],
      learnings: [],
      memory: {},
      matchLifetime: 5000,
      matchSkillSeen: 1,
    },
  }
}

async function openGemSightBoard(page, lineId, seed) {
  await page.goto(withPlaytest1(`/?gemSeed=${seed}`))
  await page.getByRole('main', { name: 'Home' }).waitFor()
  await hintPointer(page, page.getByRole('button', { name: 'Settings', exact: true }))
  await hintPointer(page, page.locator('details.settings-debug summary'))
  await hintPointer(page, page.locator('details.settings-debug').getByRole('button', { name: new RegExp(`^${lineId} ·`) }).first())
  await page.locator('.gem-board').waitFor()
}

async function checkGemSightCue(browser, port, errors) {
  const only = process.env.GEM_SIGHT_CUE_ONLY === '1' ? null : process.env.GEM_SIGHT_CUE_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length
  const puzzle = buildGemPuzzle(GEM_SIGHT_LINE, GEM_SIGHT_SEED)
  const totalWords = puzzle.words.length

  for (const [width, height] of GEM_SIGHT_SIZES) {
    const tag = `${width}x${height}`
    if (only && only !== tag) continue
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: true,
      reducedMotion: 'reduce',
    })
    await context.addInitScript(
      ({ key, save }) => localStorage.setItem(key, JSON.stringify(save)),
      { key: STORAGE_KEY, save: gemSightSave() },
    )
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`gem-sight ${tag} ${error}`))
    let goldBefore = 0
    try {
      await openGemSightBoard(page, GEM_SIGHT_LINE, GEM_SIGHT_SEED)
      goldBefore = await page.evaluate(() => {
        const shown = (el) => {
          if (!el) return false
          const style = getComputedStyle(el)
          const box = el.getBoundingClientRect()
          return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.05 && box.width > 1 && box.height > 1
        }
        const gold = (value) => {
          const text = String(value || '')
          if (/#ffcc33|#ffb020|#ff9f1a|rgb\(255,\s*204,\s*51/i.test(text)) return true
          const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
          let match
          while ((match = re.exec(text))) {
            const r = Number(match[1])
            const g = Number(match[2])
            const b = Number(match[3])
            const a = match[4] === undefined ? 1 : Number(match[4])
            if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
          }
          return false
        }
        const root = document.querySelector('.challenge-page') || document.querySelector('.play.is-gem-search')
        if (!root) return 0
        const dockSealed = [...document.querySelectorAll('.story-strip.is-dock.is-sealed')].filter(shown)
        if (dockSealed.length) return 1
        let count = 0
        for (const node of root.querySelectorAll('*')) {
          if (node.closest('[data-gem-sight-cue]')) continue
          if (!shown(node)) continue
          const tile = node.classList.contains('gem-cell')
          const sight = tile && node.classList.contains('is-sight')
          if (tile || sight) continue
          const style = getComputedStyle(node)
          const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
          const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
          const fill = gold(style.backgroundImage) || gold(style.backgroundColor)
          const glow = gold(style.boxShadow) || (text && gold(style.color))
          if (fill || border || glow) count += 1
        }
        return count
      })
      await page.locator('.gem-cell.is-sight').first().waitFor({ timeout: 2000 })
    } catch (error) {
      fail(`checkGemSightCue fail ${tag} open ${error}`)
      await context.close()
      continue
    }

    const read = await page.evaluate((cueSource) => {
      const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      const shown = (el) => {
        if (!el) return false
        const style = getComputedStyle(el)
        const box = el.getBoundingClientRect()
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.05 && box.width > 1 && box.height > 1
      }
      const gold = (value) => {
        const text = String(value || '')
        if (/#ffcc33|#ffb020|#ff9f1a|rgb\(255,\s*204,\s*51/i.test(text)) return true
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(text))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const playGoldCues = () => {
        const dockSealed = [...document.querySelectorAll('.story-strip.is-dock.is-sealed')].filter(shown)
        if (dockSealed.length) return ['story-strip.is-dock.is-sealed']
        const root = document.querySelector('.challenge-page') || document.querySelector('.play.is-gem-search')
        if (!root) return []
        const names = []
        for (const node of root.querySelectorAll('*')) {
          if (node.closest('[data-gem-sight-cue]')) continue
          if (!shown(node)) continue
          const style = getComputedStyle(node)
          const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
          const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
          const tile = node.classList.contains('gem-cell')
          const sight = tile && node.classList.contains('is-sight')
          const fill = tile || sight ? false : gold(style.backgroundImage) || gold(style.backgroundColor)
          const glow = gold(style.boxShadow) || (text && gold(style.color))
          if (fill || border || glow) names.push(node.className)
        }
        return names
      }
      const cue = document.querySelector('[data-gem-sight-cue]')
      const cueStyle = cue ? getComputedStyle(cue) : null
      const sightCells = [...document.querySelectorAll('.gem-cell.is-sight')]
      const found = document.querySelectorAll('.story-dock-word.is-found, .gem-word.is-found').length
      const boardHits = []
      for (const cell of document.querySelectorAll('[data-gem-cell]')) {
        const rect = cell.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) continue
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height / 2
        const hit = document.elementFromPoint(cx, cy)
        if (!hit || (!cell.contains(hit) && hit !== cell)) boardHits.push(`${cell.dataset.r}:${cell.dataset.c}`)
      }
      return {
        cueRendered: cue ? norm(cue.textContent) : '',
        cueFont: cueStyle ? parseFloat(cueStyle.fontSize) : 0,
        cueScrollW: cue?.scrollWidth ?? 0,
        cueClientW: cue?.clientWidth ?? 0,
        cueScrollH: cue?.scrollHeight ?? 0,
        cueClientH: cue?.clientHeight ?? 0,
        gold: playGoldCues().length,
        sightCount: sightCells.length,
        sightKeys: sightCells.map((n) => `${n.dataset.r}:${n.dataset.c}`),
        found,
        boardHits,
        cueSource,
      }
    }, GEM_SIGHT_CUE)

    const clipped =
      read.cueScrollW > read.cueClientW + 1 || read.cueScrollH > read.cueClientH + 1 ? 1 : 0
    if (!read.cueRendered) fail(`checkGemSightCue fail ${tag} cue missing`)
    if (read.cueRendered !== GEM_SIGHT_CUE) {
      fail(`checkGemSightCue fail ${tag} cue rendered=${JSON.stringify(read.cueRendered)} source=${JSON.stringify(GEM_SIGHT_CUE)}`)
    }
    if (clipped !== 0) fail(`checkGemSightCue fail ${tag} clipped=${clipped}`)
    if (!(read.cueFont >= 13)) fail(`checkGemSightCue fail ${tag} font=${read.cueFont}`)
    if (read.gold !== goldBefore) fail(`checkGemSightCue fail ${tag} gold=${read.gold} before=${goldBefore}`)
    const goldLabel = read.gold
    const cueGold = await page.locator('[data-gem-sight-cue]').evaluate((el) => {
      const gold = (value) => /rgba?\(255,\s*204,\s*51/.test(String(value || ''))
      const style = getComputedStyle(el)
      return gold(style.backgroundColor) || gold(style.color) || gold(style.boxShadow)
    })
    if (cueGold) fail(`checkGemSightCue fail ${tag} cueGold=1`)
    if (read.sightCount < 1) fail(`checkGemSightCue fail ${tag} sightCount=${read.sightCount}`)
    if (read.found !== 0) fail(`checkGemSightCue fail ${tag} found=${read.found}/${totalWords}`)
    if (read.boardHits.length) {
      fail(`checkGemSightCue fail ${tag} cueCovers=${read.boardHits.join(',')}`)
    }
    const planted = puzzle.planted.map((word) => (puzzle.bonusPaths[word.id] ?? []).map((cell) => `${cell.r}:${cell.c}`))
    const sightOnOne = planted.some((cells) => read.sightKeys.length > 0 && read.sightKeys.every((key) => cells.includes(key)))
    if (!sightOnOne) {
      fail(`checkGemSightCue fail ${tag} sightKeys=${read.sightKeys.join(',')} not one planted word`)
    }

    await context.close()

    const seenSave = {
      ...gemSightSave(),
      progress: { ...gemSightSave().progress, matchSightCueSeen: true },
    }
    const second = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: true,
      reducedMotion: 'reduce',
    })
    await second.addInitScript(
      ({ key, save }) => localStorage.setItem(key, JSON.stringify(save)),
      { key: STORAGE_KEY, save: seenSave },
    )
    const secondPage = await second.newPage()
    secondPage.on('pageerror', (error) => errors.push(`gem-sight ${tag}-2 ${error}`))
    await openGemSightBoard(secondPage, GEM_SIGHT_LINE, GEM_SIGHT_SEED + 1)
    await secondPage.locator('.gem-cell.is-sight').first().waitFor({ timeout: 2000 })
    const secondCue = await secondPage.locator('[data-gem-sight-cue]').count()
    if (secondCue !== 0) fail(`checkGemSightCue fail ${tag} secondCue=${secondCue}`)
    await second.close()

    if (!problems.some((line) => line.includes(` ${tag} `))) {
      console.log(`checkGemSightCue ok ${tag} sight=${read.sightCount} clipped=0 font=${read.cueFont}px gold=${goldLabel} found=0/${totalWords} secondCue=0`)
    }
  }

  if (!only) {
    const hardSave = {
      kind: SAVE_KIND,
      schemaVersion: SAVE_SCHEMA_VERSION,
      appVersion: '1.4.595',
      savedAt: new Date().toISOString(),
      progress: { ...SAVE.progress, easyMode: false, started: true, matchLifetime: 5000, matchSkillSeen: 1 },
    }
    const hard = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    })
    await hard.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: hardSave },
    )
    const hardPage = await hard.newPage()
    hardPage.on('pageerror', (error) => errors.push(`gem-sight hard ${error}`))
    await hardPage.goto(withPlaytest1('/'))
    const hardRead = await hardPage.evaluate(() => ({
      easy: document.documentElement.getAttribute('data-easy'),
      cue: document.querySelectorAll('[data-gem-sight-cue]').length,
    }))
    if (hardRead.easy === 'on') fail(`checkGemSightCue fail hard easy=on`)
    else if (hardRead.cue !== 0) fail(`checkGemSightCue fail hard cue=${hardRead.cue}`)
    else console.log(`checkGemSightCue ok hard easy=0 cue=0`)
    await hard.close()
  }

  for (const err of errors.slice(errorMark)) fail(`checkGemSightCue error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #984 Easy wave-survived banner must clear the Sparks label at the 1.05 animation peak. */
const NW_WAVE_SURVIVED_SEARCH = '?playtest=1&nwSeed=2&nwMap=a2&nwRound=5&nwLamps=0&nwCam=1'
const NW_WAVE_SURVIVED_SIZES = [
  [375, 667],
  [375, 812],
  [390, 844],
  [412, 915],
  [768, 1024],
]

async function sampleWaveSurvivedHold(page) {
  return page.evaluate(async () => {
    const round = (n) => Math.round(n * 10) / 10
    const shown = (el) => {
      if (!el) return false
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
      const box = el.getBoundingClientRect()
      return box.width > 1 && box.height > 1
    }
    const boxOf = (el) => {
      const rect = el.getBoundingClientRect()
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
    }
    const area = (a, b) => {
      const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
      const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
      return w * h
    }
    const goldTone = (value) => {
      const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
      let match
      while ((match = re.exec(value || ''))) {
        const r = Number(match[1])
        const g = Number(match[2])
        const b = Number(match[3])
        const a = match[4] === undefined ? 1 : Number(match[4])
        if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
      }
      return false
    }
    const goldCues = () => {
      const root = document.querySelector('.defend-page')
      if (!root) return 0
      const chrome =
        'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
      const names = [...root.querySelectorAll(chrome)]
        .filter((node) => !node.closest('.defend-nw-debug'))
        .filter((node) => {
          const rect = node.getBoundingClientRect()
          const style = getComputedStyle(node)
          return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
        })
        .filter((node) => {
          const style = getComputedStyle(node)
          const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
          const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && goldTone(style[`border${side}Color`]))
          return goldTone(style.backgroundImage) || goldTone(style.backgroundColor) || border || goldTone(style.boxShadow) || (text && goldTone(style.color))
        })
      return names.length
    }
    const waitStart = performance.now()
    while (performance.now() - waitStart < 8000) {
      const banner = document.querySelector('.nw-wave-survived')
      if (banner && shown(banner)) break
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const chromeUnion = (selector) => {
      const boxes = [...document.querySelectorAll(selector)].filter(shown).map(boxOf)
      if (!boxes.length) return null
      return boxes.reduce((acc, b) => ({
        left: Math.min(acc.left, b.left),
        top: Math.min(acc.top, b.top),
        right: Math.max(acc.right, b.right),
        bottom: Math.max(acc.bottom, b.bottom),
      }))
    }
    const maxChromeOverlap = (bannerBox, selector) => {
      let max = 0
      for (const node of document.querySelectorAll(selector)) {
        if (!shown(node)) continue
        max = Math.max(max, area(bannerBox, boxOf(node)))
      }
      return max
    }
    const paintOfLabel = (el) => {
      const rect = el.getBoundingClientRect()
      let left = rect.left
      let right = rect.right
      let top = rect.top
      let bottom = rect.bottom
      const range = document.createRange()
      for (const child of el.childNodes) {
        if (child.nodeType !== 3 || !(child.textContent || '').trim()) continue
        range.selectNodeContents(child)
        for (const bit of range.getClientRects()) {
          if (bit.width <= 0 || bit.height <= 0) continue
          left = Math.min(left, bit.left)
          right = Math.max(right, bit.right)
          top = Math.min(top, bit.top)
          bottom = Math.max(bottom, bit.bottom)
        }
      }
      return { left, top, right, bottom }
    }
    const inViewport = (box) =>
      box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight
    const chipOverlap = (bannerBox) => {
      let max = 0
      let chipsOn = 0
      for (const el of document.querySelectorAll('.defend-type-chip, text.defend-type-label')) {
        if (el.getAttribute('data-chrome-hide') === 'yes') continue
        if (!shown(el)) continue
        const box = el.matches('.defend-type-chip') ? boxOf(el) : paintOfLabel(el)
        if (!inViewport(box)) continue
        chipsOn += 1
        max = Math.max(max, area(bannerBox, box))
      }
      return { max, chipsOn }
    }
    const banner = document.querySelector('.nw-wave-survived')
    const label = document.querySelector('.nw-balloon-label')
    const countNode = document.querySelector('.nw-balloon-count')
    if (!banner) return { missing: 'banner' }
    if (!label) return { missing: 'label' }
    if (!countNode) return { missing: 'count' }
    const samples = []
    const holdStart = performance.now()
    while (performance.now() - holdStart < 2200) {
      if (!shown(banner)) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        continue
      }
      const bannerBox = boxOf(banner)
      const count = document.querySelector('.nw-balloon-count')
      if (!count) return { missing: 'count' }
      const cont = document.querySelector('.defend-continue')
      const rail = chromeUnion('.nw-rail')
      const targets = {
        label: boxOf(label),
        count: shown(count) ? boxOf(count) : null,
        continue: cont && shown(cont) ? boxOf(cont) : null,
        rail,
      }
      const ov = {}
      for (const [key, box] of Object.entries(targets)) {
        if (key === 'rail' || key === 'dock') continue
        ov[key] = box ? area(bannerBox, box) : null
      }
      ov.rail = rail ? area(bannerBox, rail) : null
      ov.dock = maxChromeOverlap(
        bannerBox,
        'button.defend-new-lamp, .defend-clear-row button:not(.defend-continue)',
      )
      const chip = chipOverlap(bannerBox)
      ov.chip = chip.chipsOn > 0 ? chip.max : 0
      const style = getComputedStyle(banner)
      const inside =
        bannerBox.left >= -1 &&
        bannerBox.top >= -1 &&
        bannerBox.right <= window.innerWidth + 1 &&
        bannerBox.bottom <= window.innerHeight + 1
      const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      const lineClip = (el) => {
        const style = getComputedStyle(el)
        const scrollClip = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
        if (!scrollClip) return 0
        if (style.textOverflow && style.textOverflow !== 'clip') return 0
        const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
        const source = norm(directs.length ? directs.map((child) => child.textContent).join('') : el.textContent)
        const rect = el.getBoundingClientRect()
        const range = document.createRange()
        let rendered = ''
        const host = { left: rect.left - 1, right: rect.right + 1, top: rect.top - 1, bottom: rect.bottom + 1 }
        for (const child of directs.length ? directs : []) {
          const raw = child.textContent || ''
          for (let i = 0; i < raw.length; i += 1) {
            const ch = raw[i]
            if (!ch.trim()) {
              rendered += ch
              continue
            }
            range.setStart(child, i)
            range.setEnd(child, i + 1)
            let painted = false
            for (const bit of range.getClientRects()) {
              if (bit.width <= 0 || bit.height <= 0) continue
              if (bit.right > host.left && bit.left < host.right && bit.bottom > host.top && bit.top < host.bottom) {
                painted = true
                break
              }
            }
            if (painted) rendered += ch
          }
        }
        if (!directs.length) rendered = source
        return norm(rendered) !== source ? 1 : 0
      }
      const texts = [...banner.querySelectorAll('.nw-wave-survived-title, .nw-wave-survived-round')]
      let fontMin = Infinity
      let clipped = 0
      for (const node of texts) {
        if (!shown(node)) continue
        const fs = parseFloat(getComputedStyle(node).fontSize)
        if (Number.isFinite(fs)) fontMin = Math.min(fontMin, fs)
        clipped += lineClip(node)
      }
      samples.push({
        ov,
        banner: {
          left: round(bannerBox.left),
          top: round(bannerBox.top),
          right: round(bannerBox.right),
          bottom: round(bannerBox.bottom),
        },
        inside,
        fontMin: Number.isFinite(fontMin) ? fontMin : 0,
        clipped,
        gold: goldCues(),
        opacity: Number(style.opacity),
        chipsOn: chip.chipsOn,
      })
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    return { samples }
  })
}

async function checkNwWaveSurvivedClear(browser, port, errors) {
  const only = process.env.NW_WAVE_SURVIVED_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length

  const tapUntilBoost = async (page) => {
    const started = Date.now()
    while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
      const cue = await page.evaluate(() => {
        const face = document.querySelector('.defend-raider.is-easy-cue')
        if (!face) return null
        const id = face.getAttribute('data-walker-id')
        const tap = document.querySelector(`[data-walker-tap="${id}"]`)
        if (!tap) return null
        const box = tap.getBoundingClientRect()
        const x = box.x + box.width / 2
        const y = box.y + box.height / 2
        const node = document.elementFromPoint(x, y)
        if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
        return { x, y }
      })
      if (cue) await page.mouse.click(cue.x, cue.y)
      await page.waitForTimeout(80)
    }
  }

  for (const [width, height] of NW_WAVE_SURVIVED_SIZES) {
    const size = `${width}x${height}`
    if (only && only !== size) continue
    const { context, page } = await openMap(browser, port, width, height, 'a2', {
      motion: true,
      search: NW_WAVE_SURVIVED_SEARCH,
    })
    page.on('pageerror', (error) => errors.push(`wave-survived ${size} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return
      const text = msg.text()
      if (text.includes('Encountered two children with the same key')) return
      errors.push(`wave-survived ${size} ${text}`)
    })
    await page.evaluate(() => document.fonts?.ready)
    await plantTypeLabelSeats(page, size)
    await page.locator('.defend-go').click()
    await page.locator('.defend-page.is-easy-tap').waitFor({ timeout: 120_000 })
    await tapUntilBoost(page)
    const reached = (await page.locator('.defend-page.is-boost').count()) > 0
    if (!reached) {
      fail(`checkNwWaveSurvivedClear fail ${size} boost=0`)
      await context.close()
      continue
    }
    await page.waitForTimeout(150)
    const sample = await sampleWaveSurvivedHold(page)
    if (sample.missing === 'banner') fail(`checkNwWaveSurvivedClear fail ${size} banner=0`)
    if (sample.missing === 'label') fail(`checkNwWaveSurvivedClear fail ${size} label=0`)
    if (sample.missing === 'count') fail(`checkNwWaveSurvivedClear fail ${size} count=0`)
    const holdSamples = (sample.samples || []).filter((row) => row.opacity > 0.4)
    if (holdSamples.length < 10) fail(`checkNwWaveSurvivedClear fail ${size} samples=${holdSamples.length}`)
    if (holdSamples.some((row) => row.ov.count === null)) fail(`checkNwWaveSurvivedClear fail ${size} count=0`)
    const maxOv = { label: 0, count: 0, continue: 0, rail: 0, dock: 0, chip: 0 }
    let maxChipsOn = 0
    let worst = holdSamples[0]
    for (const row of holdSamples) {
      maxChipsOn = Math.max(maxChipsOn, row.chipsOn || 0)
      for (const key of Object.keys(maxOv)) {
        const val = row.ov[key]
        if (val == null) continue
        if (key === 'chip' && (row.chipsOn || 0) < 1) continue
        maxOv[key] = Math.max(maxOv[key], val)
      }
      if ((row.ov.label || 0) >= (worst?.ov.label || 0)) worst = row
    }
    if (width === 375 && height === 667 && maxChipsOn < 1) fail(`checkNwWaveSurvivedClear fail ${size} chipsOn=0`)
    if (maxOv.label > 0) fail(`checkNwWaveSurvivedClear fail ${size} vsLabel=${maxOv.label.toFixed(1)}`)
    if (maxOv.count > 0) fail(`checkNwWaveSurvivedClear fail ${size} vsCount=${maxOv.count.toFixed(1)}`)
    if (maxOv.continue > 0) fail(`checkNwWaveSurvivedClear fail ${size} vsContinue=${maxOv.continue.toFixed(1)}`)
    if (maxOv.rail > 0) fail(`checkNwWaveSurvivedClear fail ${size} vsRail=${maxOv.rail.toFixed(1)}`)
    if (maxOv.dock > 0) fail(`checkNwWaveSurvivedClear fail ${size} vsDock=${maxOv.dock.toFixed(1)}`)
    if (maxChipsOn > 0 && maxOv.chip > 0) fail(`checkNwWaveSurvivedClear fail ${size} vsChip=${maxOv.chip.toFixed(1)} chipsOn=${maxChipsOn}`)
    if (!holdSamples.every((row) => row.inside)) fail(`checkNwWaveSurvivedClear fail ${size} viewport`)
    if (holdSamples.some((row) => row.fontMin < 13)) fail(`checkNwWaveSurvivedClear fail ${size} fontMin`)
    if (holdSamples.some((row) => row.clipped !== 0)) fail(`checkNwWaveSurvivedClear fail ${size} clipped`)
    if (holdSamples.some((row) => row.gold !== 1)) fail(`checkNwWaveSurvivedClear fail ${size} gold`)
    const b = worst.banner
    const localFail = problems.some((line) => line.includes(` ${size} `))
    if (!localFail) {
      const vsChip = maxChipsOn > 0 ? maxOv.chip.toFixed(1) : '0.0'
      console.log(
        `checkNwWaveSurvivedClear ok ${size} vsLabel=${maxOv.label.toFixed(1)} vsCount=${maxOv.count.toFixed(1)} vsChip=${vsChip} chipsOn=${maxChipsOn} go=absent banner=${b.left},${b.top},${b.right},${b.bottom} samples=${holdSamples.length} gold=1`,
      )
    }
    await context.close()
  }

  for (const err of errors.slice(errorMark)) fail(`checkNwWaveSurvivedClear error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #998 Easy unlock toast must not cover Wave survived! on sloppy late-round clears. */
const NW_UNLOCK_TOAST_SIZES = [
  [360, 780],
  [375, 667],
  [375, 812],
  [384, 812],
  [384, 844],
  [384, 854],
  [390, 844],
  [393, 852],
  [412, 915],
  [768, 1024],
]
const NW_UNLOCK_TOAST_ROUNDS = [18, 24]

function nwUnlockToastSizesForRun() {
  if (process.env.NW_UNLOCK_TOAST_SAMPLER !== '1' || !process.env.NW_UNLOCK_TOAST_EXTRA_SIZES) {
    return NW_UNLOCK_TOAST_SIZES
  }
  try {
    const extra = JSON.parse(process.env.NW_UNLOCK_TOAST_EXTRA_SIZES)
    if (!Array.isArray(extra)) return NW_UNLOCK_TOAST_SIZES
    if (process.env.NW_UNLOCK_TOAST_EXTRA_ONLY === '1') {
      return extra
        .filter((pair) => Array.isArray(pair) && pair.length >= 2)
        .map(([w, h]) => [Number(w), Number(h)])
    }
    const seen = new Set(NW_UNLOCK_TOAST_SIZES.map(([w, h]) => `${w}x${h}`))
    const out = [...NW_UNLOCK_TOAST_SIZES]
    for (const pair of extra) {
      if (!Array.isArray(pair) || pair.length < 2) continue
      const key = `${pair[0]}x${pair[1]}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push([Number(pair[0]), Number(pair[1])])
    }
    return out
  } catch {
    return NW_UNLOCK_TOAST_SIZES
  }
}

async function sampleUnlockToastOverlap(page, bannerClipMut = false) {
  return page.evaluate(async (bannerClipMut) => {
    const round = (n) => Math.round(n * 10) / 10
    const shown = (el) => {
      if (!el) return false
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
      const box = el.getBoundingClientRect()
      return box.width > 1 && box.height > 1
    }
    const boxOf = (el) => {
      const rect = el.getBoundingClientRect()
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
    }
    const area = (a, b) => {
      const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
      const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
      return w * h
    }
    const goldTone = (value) => {
      const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
      let match
      while ((match = re.exec(value || ''))) {
        const r = Number(match[1])
        const g = Number(match[2])
        const b = Number(match[3])
        const a = match[4] === undefined ? 1 : Number(match[4])
        if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
      }
      return false
    }
    const goldCues = () => {
      const root = document.querySelector('.defend-page')
      if (!root) return 0
      const chrome =
        'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
      return [...root.querySelectorAll(chrome)]
        .filter((node) => !node.closest('.defend-nw-debug'))
        .filter((node) => {
          const rect = node.getBoundingClientRect()
          const style = getComputedStyle(node)
          return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
        })
        .filter((node) => {
          const style = getComputedStyle(node)
          const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
          const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && goldTone(style[`border${side}Color`]))
          return goldTone(style.backgroundImage) || goldTone(style.backgroundColor) || border || goldTone(style.boxShadow) || (text && goldTone(style.color))
        }).length
    }
    const maxChromeOverlap = (bannerBox, selector) => {
      let max = 0
      for (const node of document.querySelectorAll(selector)) {
        if (!shown(node)) continue
        max = Math.max(max, area(bannerBox, boxOf(node)))
      }
      return max
    }
    const paintOfLabel = (el) => {
      const rect = el.getBoundingClientRect()
      let left = rect.left
      let right = rect.right
      let top = rect.top
      let bottom = rect.bottom
      const range = document.createRange()
      for (const child of el.childNodes) {
        if (child.nodeType !== 3 || !(child.textContent || '').trim()) continue
        range.selectNodeContents(child)
        for (const bit of range.getClientRects()) {
          if (bit.width <= 0 || bit.height <= 0) continue
          left = Math.min(left, bit.left)
          right = Math.max(right, bit.right)
          top = Math.min(top, bit.top)
          bottom = Math.max(bottom, bit.bottom)
        }
      }
      return { left, top, right, bottom }
    }
    const plantedLampOverlap = (refBox) => {
      let max = 0
      for (const pad of document.querySelectorAll('g.defend-pad.is-planted')) {
        for (const el of pad.querySelectorAll('.defend-type-ring, image.defend-tower-lamp, .defend-lamp-sprite image')) {
          if (!shown(el)) continue
          max = Math.max(max, area(refBox, boxOf(el)))
        }
      }
      return max
    }
    const chipOverlap = (refBox) => {
      let max = 0
      let chipsOn = 0
      for (const el of document.querySelectorAll('.defend-type-chip, text.defend-type-label')) {
        if (el.getAttribute('data-chrome-hide') === 'yes') continue
        if (!shown(el)) continue
        const box = el.matches('.defend-type-chip') ? boxOf(el) : paintOfLabel(el)
        if (box.right <= 0 || box.bottom <= 0 || box.left >= innerWidth || box.top >= innerHeight) continue
        if (el.matches('text.defend-type-label') && box.right - box.left < 2) continue
        chipsOn += 1
        max = Math.max(max, area(refBox, box))
      }
      return { max, chipsOn }
    }
    const tapAudit = (bannerBox, toastBox) => {
      const union = {
        left: Math.min(bannerBox.left, toastBox.left),
        top: Math.min(bannerBox.top, toastBox.top),
        right: Math.max(bannerBox.right, toastBox.right),
        bottom: Math.max(bannerBox.bottom, toastBox.bottom),
      }
      let taps = 0
      let small = 0
      for (const btn of document.querySelectorAll('button')) {
        if (!shown(btn)) continue
        const box = boxOf(btn)
        if (area(union, box) <= 0) continue
        taps += 1
        const w = box.right - box.left
        const h = box.bottom - box.top
        if (w < 44 || h < 44) small += 1
      }
      return { taps, small }
    }
    const normClipText = (value) => String(value || '').replace(/\s+/g, ' ').trim()
    const clipSelector = (el) => {
      if (!el?.matches) return el?.nodeName || '?'
      const bits = []
      if (el.id) bits.push(`#${el.id}`)
      if (el.classList?.length) bits.push(`.${[...el.classList].join('.')}`)
      return bits.length ? bits.join('') : el.nodeName.toLowerCase()
    }
  /** Skip zero-box nodes that never paint (scroll clip is meaningless). */
    const clipSkipsZeroBox = (el, style) =>
      el.clientWidth === 0 &&
      el.clientHeight === 0 &&
      (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0)
    // Decorative ✦ pseudo-elements inflate scroll metrics on .nw-wave-survived; measure painted text in the line spans.
    const inspectBannerLineClip = (el) => {
      if (!el || !shown(el)) return null
      const style = getComputedStyle(el)
      if (clipSkipsZeroBox(el, style)) return null
      const rect = el.getBoundingClientRect()
      const host = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
      const source = normClipText(el.textContent)
      const range = document.createRange()
      const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
      let rendered = ''
      let glyphOutside = false
      const stampGlyph = (child, index) => {
        const ch = (child.textContent || '')[index]
        if (!ch?.trim()) return true
        range.setStart(child, index)
        range.setEnd(child, index + 1)
        let painted = false
        for (const bit of range.getClientRects()) {
          if (bit.width <= 0 || bit.height <= 0) continue
          painted = true
          const intersects =
            bit.right > host.left && bit.left < host.right && bit.bottom > host.top && bit.top < host.bottom
          if (!intersects) glyphOutside = true
        }
        return painted
      }
      if (directs.length) {
        for (const child of directs) {
          const raw = child.textContent || ''
          for (let i = 0; i < raw.length; i += 1) {
            const ch = raw[i]
            if (!ch.trim()) {
              rendered += ch
              continue
            }
            if (stampGlyph(child, i)) rendered += ch
          }
        }
      } else {
        rendered = source
      }
      rendered = normClipText(rendered)
      const ellipsis =
        style.textOverflow === 'ellipsis' &&
        (style.overflow === 'hidden' || style.overflowX === 'hidden' || style.overflowY === 'hidden')
      const scrollClip = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
      const textTrimmed = rendered !== source
      if (!textTrimmed && !glyphOutside && !(ellipsis && scrollClip)) return null
      return {
        sel: clipSelector(el),
        mode: 'banner-text-range',
        text: source.slice(0, 80),
        source,
        rendered,
        glyphOutside,
        ellipsis: Boolean(ellipsis && scrollClip),
        scrollW: el.scrollWidth,
        clientW: el.clientWidth,
        scrollH: el.scrollHeight,
        clientH: el.clientHeight,
        overflow: style.overflow,
        textOverflow: style.textOverflow,
        whiteSpace: style.whiteSpace,
      }
    }
    const inspectClipScroll = (el) => {
      if (!el) return null
      const style = getComputedStyle(el)
      if (clipSkipsZeroBox(el, style)) return null
      const wOver = el.scrollWidth > el.clientWidth + 1
      const hOver = el.scrollHeight > el.clientHeight + 1
      if (!wOver && !hOver) return null
      const source = normClipText(el.textContent)
      return {
        sel: clipSelector(el),
        mode: 'scroll',
        text: source.slice(0, 80),
        source,
        rendered: source,
        scrollW: el.scrollWidth,
        clientW: el.clientWidth,
        scrollH: el.scrollHeight,
        clientH: el.clientHeight,
        overflow: style.overflow,
        textOverflow: style.textOverflow,
        whiteSpace: style.whiteSpace,
      }
    }
    const label = document.querySelector('.nw-balloon-label')
    const countNode = document.querySelector('.nw-balloon-count')
    const hud = document.querySelector('.nw-hud')
    const samples = []
    const waitStart = performance.now()
    while (performance.now() - waitStart < 5000) {
      const banner = document.querySelector('.nw-wave-survived')
      const toast = document.querySelector('.nw-map-toast')
      if (banner && toast && shown(banner) && shown(toast) && label && countNode) break
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    if (bannerClipMut) {
      const title = document.querySelector('.nw-wave-survived-title')
      if (title) {
        title.style.maxWidth = '52px'
        title.style.overflow = 'hidden'
        title.style.whiteSpace = 'nowrap'
      }
    }
    const loopStart = performance.now()
    while (performance.now() - loopStart < 2600) {
      const banner = document.querySelector('.nw-wave-survived')
      const toast = document.querySelector('.nw-map-toast')
      if (!banner || !toast || !shown(banner) || !shown(toast)) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        continue
      }
      const bannerBox = boxOf(banner)
      const toastBox = boxOf(toast)
      const toastOv = area(bannerBox, toastBox)
      const count = document.querySelector('.nw-balloon-count')
      const cont = document.querySelector('.defend-continue')
      const targets = {
        label: boxOf(label),
        count: shown(count) ? boxOf(count) : null,
        continue: cont && shown(cont) ? boxOf(cont) : null,
        hud: hud && shown(hud) ? boxOf(hud) : null,
      }
      const ov = { toast: toastOv }
      for (const [key, box] of Object.entries(targets)) {
        ov[key] = box ? area(bannerBox, box) : null
      }
      ov.dock = maxChromeOverlap(bannerBox, 'button.defend-new-lamp, .defend-clear-row button:not(.defend-continue)')
      const chip = chipOverlap(bannerBox)
      ov.chip = chip.chipsOn > 0 ? chip.max : null
      ov.toastLabel = area(toastBox, boxOf(label))
      ov.toastCount = shown(count) ? area(toastBox, boxOf(count)) : 0
      const toastChip = chipOverlap(toastBox)
      ov.toastChip = toastChip.chipsOn > 0 ? toastChip.max : null
      ov.toastLamp = plantedLampOverlap(toastBox)
      const taps = tapAudit(bannerBox, toastBox)
      let fontMin = Infinity
      let clipped = 0
      const clipHits = []
      const bannerLines = [...banner.querySelectorAll('.nw-wave-survived-title, .nw-wave-survived-round')]
      for (const root of [banner, toast]) {
        for (const el of root.querySelectorAll('*').length ? [root, ...root.querySelectorAll('*')] : [root]) {
          if (!shown(el) || el.children.length) continue
          const fs = parseFloat(getComputedStyle(el).fontSize)
          if (Number.isFinite(fs)) fontMin = Math.min(fontMin, fs)
        }
      }
      for (const el of bannerLines) {
        const hit = inspectBannerLineClip(el)
        if (hit) {
          clipped += 1
          clipHits.push(hit)
        }
      }
      const toastHit = inspectClipScroll(toast)
      if (toastHit) {
        clipped += 1
        clipHits.push(toastHit)
      }
      const insideBanner =
        bannerBox.left >= -1 &&
        bannerBox.top >= -1 &&
        bannerBox.right <= window.innerWidth + 1 &&
        bannerBox.bottom <= window.innerHeight + 1
      const insideToast =
        toastBox.left >= -1 &&
        toastBox.top >= -1 &&
        toastBox.right <= window.innerWidth + 1 &&
        toastBox.bottom <= window.innerHeight + 1
      samples.push({
        ov,
        banner: {
          left: round(bannerBox.left),
          top: round(bannerBox.top),
          right: round(bannerBox.right),
          bottom: round(bannerBox.bottom),
          w: round(bannerBox.right - bannerBox.left),
          h: round(bannerBox.bottom - bannerBox.top),
        },
        toast: {
          left: round(toastBox.left),
          top: round(toastBox.top),
          right: round(toastBox.right),
          bottom: round(toastBox.bottom),
          w: round(toastBox.right - toastBox.left),
          h: round(toastBox.bottom - toastBox.top),
        },
        insideBanner,
        insideToast,
        fontMin: Number.isFinite(fontMin) ? fontMin : 0,
        clipped,
        clipHits,
        gold: goldCues(),
        chipsOn: chip.chipsOn,
        taps: taps.taps,
        tapSmall: taps.small,
      })
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    return { samples, missing: !samples.length ? 'frames' : null }
  }, bannerClipMut)
}

async function checkNwUnlockToastBanner(browser, port, errors) {
  const onlySize = process.env.NW_UNLOCK_TOAST_SIZE
  const onlyRound = process.env.NW_UNLOCK_TOAST_ROUND
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length

  const tapUntilBoost = async (page) => {
    const started = Date.now()
    while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
      const cue = await page.evaluate(() => {
        const face = document.querySelector('.defend-raider.is-easy-cue')
        if (!face) return null
        const id = face.getAttribute('data-walker-id')
        const tap = document.querySelector(`[data-walker-tap="${id}"]`)
        if (!tap) return null
        const box = tap.getBoundingClientRect()
        const x = box.x + box.width / 2
        const y = box.y + box.height / 2
        const node = document.elementFromPoint(x, y)
        if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
        return { x, y }
      })
      if (cue) await page.mouse.click(cue.x, cue.y)
      await page.waitForTimeout(80)
    }
  }

  for (const round of NW_UNLOCK_TOAST_ROUNDS) {
    if (onlyRound && onlyRound !== String(round)) continue
    const search = `?playtest=1&nwSeed=2&nwMap=a2&nwRound=${round}&nwLamps=0&nwCam=1`
    for (const [width, height] of nwUnlockToastSizesForRun()) {
      const size = `${width}x${height}`
      if (onlySize && onlySize !== size) continue
      const { context, page } = await openMap(browser, port, width, height, 'a2', {
        motion: true,
        search,
      })
      page.on('pageerror', (error) => errors.push(`unlock-toast r${round} ${size} ${error}`))
      await waitNwUnlockToastCamReady(page, size, round)
      await plantTypeLabelSeats(page, `${size} r${round}`)
      await snapNwLoveChipOfficialCam(page)
      await page.locator('.defend-go').click()
      await page.locator('.defend-page.is-easy-tap').waitFor({ timeout: 120_000 })
      await tapUntilBoost(page)
      if ((await page.locator('.defend-page.is-boost').count()) < 1) {
        fail(`checkNwUnlockToastBanner fail r${round} ${size} boost=0`)
        await context.close()
        continue
      }
      await page.waitForTimeout(100)
      const hasToast = (await page.locator('.nw-map-toast').count()) > 0
      if (!hasToast) {
        fail(`checkNwUnlockToastBanner fail r${round} ${size} toast=0`)
        await context.close()
        continue
      }
      const sample = await sampleUnlockToastOverlap(page, process.env.NW_UNLOCK_TOAST_BANNER_CLIP_MUT === '1')
      if (sample.missing === 'frames') {
        fail(`checkNwUnlockToastBanner fail r${round} ${size} frames=0`)
        await context.close()
        continue
      }
      const frames = sample.samples || []
      const both = frames.filter((row) => row.ov.toast != null)
      if (both.length < 20) fail(`checkNwUnlockToastBanner fail r${round} ${size} frames=${both.length}`)
      const maxToast = Math.max(...both.map((row) => row.ov.toast || 0))
      const maxOv = {
        label: 0,
        count: 0,
        continue: 0,
        hud: 0,
        dock: 0,
        chip: 0,
        toastLabel: 0,
        toastCount: 0,
        toastChip: 0,
        toastLamp: 0,
      }
      let worst = both[0]
      let maxChipsOn = 0
      let maxTaps = 0
      for (const row of both) {
        maxChipsOn = Math.max(maxChipsOn, row.chipsOn || 0)
        maxTaps = Math.max(maxTaps, row.taps || 0)
        for (const key of Object.keys(maxOv)) {
          const val = row.ov[key]
          if (val == null) continue
          if (key === 'chip' && (row.chipsOn || 0) < 1) continue
          if (key === 'toastChip' && (row.chipsOn || 0) < 1) continue
          maxOv[key] = Math.max(maxOv[key], val)
        }
        if ((row.ov.toast || 0) >= (worst?.ov.toast || 0)) worst = row
      }
      if (maxToast > 0) fail(`checkNwUnlockToastBanner fail r${round} ${size} toastVsBanner=${maxToast.toFixed(1)}`)
      if (maxOv.label > 0) fail(`checkNwUnlockToastBanner fail r${round} ${size} vsLabel=${maxOv.label.toFixed(1)}`)
      if (maxOv.count > 0) fail(`checkNwUnlockToastBanner fail r${round} ${size} vsCount=${maxOv.count.toFixed(1)}`)
      if (maxOv.continue > 0) fail(`checkNwUnlockToastBanner fail r${round} ${size} vsContinue=${maxOv.continue.toFixed(1)}`)
      if (maxOv.hud > 0) fail(`checkNwUnlockToastBanner fail r${round} ${size} vsHud=${maxOv.hud.toFixed(1)}`)
      if (maxOv.dock > 0) fail(`checkNwUnlockToastBanner fail r${round} ${size} vsDock=${maxOv.dock.toFixed(1)}`)
      if (maxChipsOn > 0 && maxOv.chip > 0) {
        fail(`checkNwUnlockToastBanner fail r${round} ${size} vsChip=${maxOv.chip.toFixed(1)} chipsOn=${maxChipsOn}`)
      }
      if (maxOv.toastLabel > 0) fail(`checkNwUnlockToastBanner fail r${round} ${size} toastVsLabel=${maxOv.toastLabel.toFixed(1)}`)
      if (maxOv.toastCount > 0) fail(`checkNwUnlockToastBanner fail r${round} ${size} toastVsCount=${maxOv.toastCount.toFixed(1)}`)
      if (maxChipsOn > 0 && maxOv.toastChip > 0) {
        fail(`checkNwUnlockToastBanner fail r${round} ${size} toastVsChip=${maxOv.toastChip.toFixed(1)} chipsOn=${maxChipsOn}`)
      }
      if (height <= 667 && width <= 375 && maxOv.toastLamp > 0) {
        fail(`checkNwUnlockToastBanner fail r${round} ${size} toastVsLamp=${maxOv.toastLamp.toFixed(1)}`)
      }
      if (both.some((row) => (row.tapSmall || 0) > 0)) {
        fail(`checkNwUnlockToastBanner fail r${round} ${size} tapMin`)
      }
      if (both.some((row) => !row.insideBanner || !row.insideToast)) fail(`checkNwUnlockToastBanner fail r${round} ${size} viewport`)
      if (both.some((row) => row.fontMin < 13)) fail(`checkNwUnlockToastBanner fail r${round} ${size} fontMin`)
      if (both.some((row) => row.clipped !== 0)) {
        const worstClip =
          both
            .filter((row) => row.clipped !== 0)
            .flatMap((row, frameIdx) => (row.clipHits || []).map((hit) => ({ frameIdx, hit })))
            .sort((a, b) => b.hit.scrollW - b.hit.clientW - (a.hit.scrollW - a.hit.clientW))[0] ||
          both.find((row) => row.clipped !== 0)?.clipHits?.[0]
        const clipIdx = worstClip?.frameIdx ?? '?'
        const hit = worstClip?.hit || worstClip
        if (hit?.sel) {
          fail(
            `checkNwUnlockToastBanner fail r${round} ${size} clipped frame=${clipIdx} sel=${hit.sel} mode=${hit.mode || 'scroll'} text=${JSON.stringify(hit.text)} rendered=${JSON.stringify(hit.rendered)} source=${JSON.stringify(hit.source)} glyphOutside=${hit.glyphOutside ? 1 : 0} ellipsis=${hit.ellipsis ? 1 : 0} scrollW=${hit.scrollW} clientW=${hit.clientW} scrollH=${hit.scrollH} clientH=${hit.clientH} overflow=${hit.overflow} text-overflow=${hit.textOverflow} white-space=${hit.whiteSpace}`,
          )
        } else {
          fail(`checkNwUnlockToastBanner fail r${round} ${size} clipped frame=${clipIdx} detail=${JSON.stringify(hit)}`)
        }
      }
      if (both.some((row) => row.gold !== 1)) fail(`checkNwUnlockToastBanner fail r${round} ${size} gold=${both.find((row) => row.gold !== 1)?.gold}`)
      const localFail = problems.some((line) => line.includes(`r${round} ${size}`))
      if (!localFail) {
        const b = worst.banner
        const t = worst.toast
        const vsChip = maxChipsOn > 0 ? maxOv.chip.toFixed(1) : '0.0'
        const toastVsChip = maxChipsOn > 0 ? maxOv.toastChip.toFixed(1) : '0.0'
        const tapsLog = maxTaps > 0 ? String(maxTaps) : '0'
        console.log(
          `checkNwUnlockToastBanner ok r${round} ${size} banner=${b.left},${b.top},${b.w},${b.h} toast=${t.left},${t.top},${t.w},${t.h} overlap=${maxToast.toFixed(1)} vsLabel=${maxOv.label.toFixed(1)} vsCount=${maxOv.count.toFixed(1)} vsChip=${vsChip} toastVsLabel=${maxOv.toastLabel.toFixed(1)} toastVsCount=${maxOv.toastCount.toFixed(1)} toastVsChip=${toastVsChip} toastVsLamp=${maxOv.toastLamp.toFixed(1)} chipsOn=${maxChipsOn} taps=${tapsLog} gold=1`,
        )
      }
      await context.close()
    }
  }

  for (const err of errors.slice(errorMark)) fail(`checkNwUnlockToastBanner error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #998 Easy wave-survived banner text must clear the right ability rail and the new-lamp row. */
async function sampleNwWaveBannerRailClear(page) {
  return page.evaluate(async () => {
    const round = (n) => Math.round(n * 10) / 10
    const shown = (el) => {
      if (!el) return false
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
      const box = el.getBoundingClientRect()
      return box.width > 1 && box.height > 1
    }
    const boxOf = (el) => {
      const rect = el.getBoundingClientRect()
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
    }
    const area = (a, b) => {
      const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
      const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
      return w * h
    }
    const unionBox = (a, b) =>
      !a
        ? b
        : !b
          ? a
          : {
              left: Math.min(a.left, b.left),
              top: Math.min(a.top, b.top),
              right: Math.max(a.right, b.right),
              bottom: Math.max(a.bottom, b.bottom),
            }
    const paintOfLabel = (el) => {
      const rect = el.getBoundingClientRect()
      let left = rect.left
      let right = rect.right
      let top = rect.top
      let bottom = rect.bottom
      const range = document.createRange()
      for (const child of el.childNodes) {
        if (child.nodeType !== 3 || !(child.textContent || '').trim()) continue
        range.selectNodeContents(child)
        for (const bit of range.getClientRects()) {
          if (bit.width <= 0 || bit.height <= 0) continue
          left = Math.min(left, bit.left)
          right = Math.max(right, bit.right)
          top = Math.min(top, bit.top)
          bottom = Math.max(bottom, bit.bottom)
        }
      }
      return { left, top, right, bottom }
    }
    const bannerTextBox = (banner) => {
      let textBox = null
      for (const el of banner.querySelectorAll('.nw-wave-survived-title, .nw-wave-survived-round')) {
        if (!shown(el)) continue
        textBox = unionBox(textBox, paintOfLabel(el))
      }
      return textBox || boxOf(banner)
    }
    /** Walker cue rings can sit in the map band the centered hold banner shares (not only title ink). */
    const bannerCueBox = (banner) => {
      const full = boxOf(banner)
      const text = bannerTextBox(banner)
      const topPad = innerHeight >= 900 && innerWidth <= 430 ? 32 : innerHeight >= 790 && innerHeight <= 899 ? 28 : 24
      return {
        left: Math.min(full.left, text.left),
        top: Math.min(full.top, text.top) - topPad,
        right: Math.max(full.right, text.right),
        bottom: Math.max(full.bottom, text.bottom),
      }
    }
    const chipRailOverlap = (refBox) => {
      let max = 0
      let chipsOn = 0
      let railMax = 0
      for (const el of document.querySelectorAll(
        '.defend-type-chip, text.defend-type-label, .nw-rail .defend-ability',
      )) {
        if (el.getAttribute('data-chrome-hide') === 'yes') continue
        if (!shown(el)) continue
        const box = el.matches('.defend-type-chip')
          ? boxOf(el)
          : el.matches('text.defend-type-label')
            ? paintOfLabel(el)
            : boxOf(el)
        if (box.right <= 0 || box.bottom <= 0 || box.left >= innerWidth || box.top >= innerHeight) continue
        if (el.matches('text.defend-type-label') && box.right - box.left < 2) continue
        if (el.matches('.defend-type-chip, text.defend-type-label')) chipsOn += 1
        const hit = area(refBox, box)
        max = Math.max(max, hit)
        if (el.closest('.nw-rail')) railMax = Math.max(railMax, hit)
      }
      return { max, chipsOn, railMax }
    }
    const newLampUnion = () => {
      const boost = document.querySelector('.defend-page.is-boost')
      const selector = boost
        ? '.defend-clear-row button.defend-new-lamp, .defend-candle-name'
        : 'button.defend-new-lamp, .defend-candle-name'
      let union = null
      for (const el of document.querySelectorAll(selector)) {
        if (!shown(el)) continue
        union = unionBox(union, boxOf(el))
      }
      return union
    }
    const goldTone = (value) => {
      const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
      let match
      while ((match = re.exec(value || ''))) {
        const r = Number(match[1])
        const g = Number(match[2])
        const b = Number(match[3])
        const a = match[4] === undefined ? 1 : Number(match[4])
        if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
      }
      return false
    }
    const goldCues = () => {
      const root = document.querySelector('.defend-page')
      if (!root) return 0
      const chrome =
        'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
      return [...root.querySelectorAll(chrome)]
        .filter((node) => !node.closest('.defend-nw-debug'))
        .filter((node) => {
          const rect = node.getBoundingClientRect()
          const style = getComputedStyle(node)
          return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
        })
        .filter((node) => {
          const style = getComputedStyle(node)
          const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
          const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && goldTone(style[`border${side}Color`]))
          return goldTone(style.backgroundImage) || goldTone(style.backgroundColor) || border || goldTone(style.boxShadow) || (text && goldTone(style.color))
        }).length
    }
    const waitStart = performance.now()
    while (performance.now() - waitStart < 5000) {
      const banner = document.querySelector('.nw-wave-survived')
      const toast = document.querySelector('.nw-map-toast')
      if (banner && toast && shown(banner) && shown(toast)) break
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const cuePainted = (el) => {
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
      const box = el.getBoundingClientRect()
      return box.width > 0.25 && box.height > 0.25
    }
    const cueStackHit = (textBox) => {
      if (!textBox || textBox.right <= textBox.left) return 0
      const cx = (textBox.left + textBox.right) / 2
      const cy = (textBox.top + textBox.bottom) / 2
      let hit = 0
      for (const el of document.elementsFromPoint(cx, cy)) {
        const cue = el.closest?.('.walker-target-cue')
        if (!cue) continue
        for (const part of cue.querySelectorAll('.walker-cue-ring, .walker-cue-pulse, .walker-cue-pad, circle, path')) {
          if (!cuePainted(part)) continue
          hit = Math.max(hit, area(textBox, boxOf(part)))
        }
        if (cuePainted(cue)) hit = Math.max(hit, area(textBox, boxOf(cue)))
      }
      return hit
    }
    const sampleCueVsBanner = (textBox) => {
      if (!textBox) return 0
      let max = 0
      for (const root of document.querySelectorAll('.walker-target-cue')) {
        const bits = [
          root,
          ...root.querySelectorAll('.walker-cue-ring, .walker-cue-pulse, .walker-cue-pad, .walker-cue-under, circle, path'),
        ]
        for (const el of bits) {
          if (!cuePainted(el)) continue
          max = Math.max(max, area(textBox, boxOf(el)))
        }
      }
      return Math.max(max, cueStackHit(textBox))
    }
    const sampleHoldShotFxVsBanner = (bannerBox) => {
      if (!bannerBox) return 0
      let max = 0
      for (const sel of ['.defend-face-flash', '.defend-beam', '.defend-beam-halo']) {
        for (const el of document.querySelectorAll(sel)) {
          if (!cuePainted(el)) continue
          max = Math.max(max, area(bannerBox, boxOf(el)))
        }
      }
      return max
    }
    const samples = []
    const loopStart = performance.now()
    let maxWalkerCueOnBanner = 0
    let maxShotFxOnBanner = 0
    let maxCueOnBanner = 0
    while (performance.now() - loopStart < 2600) {
      const banner = document.querySelector('.nw-wave-survived')
      const toast = document.querySelector('.nw-map-toast')
      if (banner && shown(banner)) {
        const textBox = bannerTextBox(banner)
        const cueBox = bannerCueBox(banner)
        const bannerBox = boxOf(banner)
        const walkerCue = sampleCueVsBanner(cueBox)
        const shotFx = sampleHoldShotFxVsBanner(bannerBox)
        maxWalkerCueOnBanner = Math.max(maxWalkerCueOnBanner, walkerCue)
        maxShotFxOnBanner = Math.max(maxShotFxOnBanner, shotFx)
        maxCueOnBanner = Math.max(maxCueOnBanner, walkerCue, shotFx)
      }
      if (!banner || !toast || !shown(banner) || !shown(toast)) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        continue
      }
      const textBox = bannerTextBox(banner)
      const toastBox = boxOf(toast)
      const chip = chipRailOverlap(textBox)
      const lamps = newLampUnion()
      const toastNewLamp = lamps ? area(toastBox, lamps) : 0
      const toastDeep = innerHeight >= 720 && innerHeight <= 789 ? toastBox.top : 0
      samples.push({
        ov: { rail: chip.railMax, chip: chip.max, toastNewLamp, toastDeep },
        chipsOn: chip.chipsOn,
        gold: goldCues(),
      })
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const waitBannerGone = performance.now()
    while (performance.now() - waitBannerGone < 3000) {
      const banner = document.querySelector('.nw-wave-survived')
      if (!banner || !shown(banner)) break
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    for (let frame = 0; frame < 90; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const trackIds = new Set()
    for (const el of document.querySelectorAll('.defend-type-chip')) {
      if (el.getAttribute('data-chrome-hide') === 'yes') continue
      if (!shown(el)) continue
      trackIds.add(el.getAttribute('data-chip-plot') || el.className)
    }
    const prevTops = new Map()
    let maxChipJitter = 0
    let scienceJitter = 0
    const stabilityUntil = performance.now() + 3000
    while (performance.now() < stabilityUntil) {
      for (const el of document.querySelectorAll('.defend-type-chip')) {
        if (el.getAttribute('data-chrome-hide') === 'yes') continue
        if (!shown(el)) continue
        const id = el.getAttribute('data-chip-plot') || el.className
        if (!trackIds.has(id)) continue
        const top = el.getBoundingClientRect().top
        const prev = prevTops.get(id)
        if (prev != null) {
          const d = Math.abs(top - prev)
          maxChipJitter = Math.max(maxChipJitter, d)
          if (el.classList.contains('is-science')) scienceJitter = Math.max(scienceJitter, d)
        }
        prevTops.set(id, top)
      }
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    return {
      samples,
      missing: !samples.length ? 'frames' : null,
      chipJitter: { max: round(maxChipJitter), science: round(scienceJitter) },
      maxWalkerCueOnBanner: round(maxWalkerCueOnBanner),
      maxShotFxOnBanner: round(maxShotFxOnBanner),
      maxCueOnBanner: round(maxCueOnBanner),
    }
  })
}

async function checkNwWaveBannerHoldMutations(browser, port, errors) {
  const problems = []
  const fail = (line) => {
    if (problems.includes(line)) return
    problems.push(line)
    console.log(line)
  }
  const tapUntilBoost = async (page) => {
    const started = Date.now()
    while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
      const cue = await page.evaluate(() => {
        const face = document.querySelector('.defend-raider.is-easy-cue')
        if (!face) return null
        const id = face.getAttribute('data-walker-id')
        const tap = document.querySelector(`[data-walker-tap="${id}"]`)
        if (!tap) return null
        const box = tap.getBoundingClientRect()
        const x = box.x + box.width / 2
        const y = box.y + box.height / 2
        const node = document.elementFromPoint(x, y)
        if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
        return { x, y }
      })
      if (cue) await page.mouse.click(cue.x, cue.y)
      await page.waitForTimeout(80)
    }
  }
  const runMut = async (mutParam, label) => {
    const search = `?playtest=1&nwSeed=2&nwMap=a2&nwRound=24&nwLamps=0&nwCam=1&nwWaveBannerCueProbe=1&${mutParam}`
    const { context, page } = await openMap(browser, port, 412, 915, 'a2', { motion: true, search })
    page.on('pageerror', (error) => errors.push(`wave-banner-hold-mut ${label} ${error}`))
    await waitNwUnlockToastCamReady(page, '412x915', 24)
    await plantTypeLabelSeats(page, `412x915 r24 ${label}`)
    await snapNwLoveChipOfficialCam(page)
    await page.locator('.defend-go').click()
    await page.locator('.defend-page.is-easy-tap').waitFor({ timeout: 120_000 })
    await tapUntilBoost(page)
    if ((await page.locator('.defend-page.is-boost').count()) < 1) {
      await context.close()
      fail(`checkNwWaveBannerHoldMut fail ${label} boost=0`)
      return null
    }
    await page.waitForTimeout(100)
    const sample = await sampleNwWaveBannerRailClear(page)
    await context.close()
    if (sample.missing === 'frames') {
      fail(`checkNwWaveBannerHoldMut fail ${label} frames=0`)
      return null
    }
    return sample
  }
  const cueMut = await runMut('nwWaveBannerCueHoldMut=1', 'cue-hold')
  if (!cueMut) {
    for (const line of problems) errors.push(line)
    return
  }
  const cueHit = cueMut.maxWalkerCueOnBanner ?? 0
  if (cueHit <= 0) fail(`checkNwWaveBannerHoldMut fail cue-hold walkerCueVsBanner=${cueHit.toFixed(1)}`)
  else {
    console.log(
      `checkNwWaveBannerHoldMut ok cue-hold walkerCueVsBanner=${cueHit.toFixed(1)} shotFxVsBanner=${(cueMut.maxShotFxOnBanner ?? 0).toFixed(1)}`,
    )
  }
  const shotMut = await runMut('nwWaveBannerShotHoldMut=1', 'shot-hold')
  if (!shotMut) {
    for (const line of problems) errors.push(line)
    return
  }
  const shotHit = shotMut.maxShotFxOnBanner ?? 0
  if (shotHit <= 0) {
    fail(`checkNwWaveBannerHoldMut fail shot-hold shotFxVsBanner=${shotHit.toFixed(1)}`)
  } else {
    console.log(
      `checkNwWaveBannerHoldMut ok shot-hold walkerCueVsBanner=${(shotMut.maxWalkerCueOnBanner ?? 0).toFixed(1)} shotFxVsBanner=${shotHit.toFixed(1)}`,
    )
  }
  for (const line of problems) errors.push(line)
}

async function checkNwWaveBannerRailClear(browser, port, errors) {
  const onlySize = process.env.NW_WAVE_BANNER_RAIL_SIZE
  const onlyRound = process.env.NW_WAVE_BANNER_RAIL_ROUND
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length

  const tapUntilBoost = async (page) => {
    const started = Date.now()
    let maxInWaveFlash = 0
    while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
      if (process.env.NW_IN_WAVE_FLASH_LOG === '1') {
        const n = await page.evaluate(() => {
          const shown = (el) => {
            const style = getComputedStyle(el)
            if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
            const box = el.getBoundingClientRect()
            return box.width > 0.25 && box.height > 0.25
          }
          return [...document.querySelectorAll('.defend-face-flash')].filter(shown).length
        })
        maxInWaveFlash = Math.max(maxInWaveFlash, n)
      }
      const cue = await page.evaluate(() => {
        const face = document.querySelector('.defend-raider.is-easy-cue')
        if (!face) return null
        const id = face.getAttribute('data-walker-id')
        const tap = document.querySelector(`[data-walker-tap="${id}"]`)
        if (!tap) return null
        const box = tap.getBoundingClientRect()
        const x = box.x + box.width / 2
        const y = box.y + box.height / 2
        const node = document.elementFromPoint(x, y)
        if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
        return { x, y }
      })
      if (cue) await page.mouse.click(cue.x, cue.y)
      await page.waitForTimeout(80)
    }
    if (process.env.NW_IN_WAVE_FLASH_LOG === '1') {
      console.log(`NW_IN_WAVE_FLASH maxFaceFlash=${maxInWaveFlash}`)
    }
  }

  for (const round of NW_UNLOCK_TOAST_ROUNDS) {
    if (onlyRound && onlyRound !== String(round)) continue
      const search =
        process.env.NW_WAVE_BANNER_NO_PROBE === '1'
          ? `?playtest=1&nwSeed=2&nwMap=a2&nwRound=${round}&nwLamps=0&nwCam=1`
          : `?playtest=1&nwSeed=2&nwMap=a2&nwRound=${round}&nwLamps=0&nwCam=1&nwWaveBannerCueProbe=1`
      for (const [width, height] of nwUnlockToastSizesForRun()) {
        const size = `${width}x${height}`
        if (onlySize && onlySize !== size) continue
        const proofShot =
          process.env.NW_UNLOCK_TOAST_PROOF_SHOT === '1' && width === 375 && height === 667 && round === 24
        const { context, page } = await openMap(browser, port, width, height, 'a2', {
          motion: true,
          search,
          deviceScaleFactor: proofShot ? 2 : 1,
        })
        page.on('pageerror', (error) => errors.push(`wave-banner-rail r${round} ${size} ${error}`))
        await waitNwUnlockToastCamReady(page, size, round)
        await plantTypeLabelSeats(page, `${size} r${round}`)
        await snapNwLoveChipOfficialCam(page)
        await page.locator('.defend-go').click()
        await page.locator('.defend-page.is-easy-tap').waitFor({ timeout: 120_000 })
        await tapUntilBoost(page)
        if ((await page.locator('.defend-page.is-boost').count()) < 1) {
          fail(`checkNwWaveBannerRailClear fail r${round} ${size} boost=0`)
          await context.close()
          continue
        }
        await page.waitForTimeout(100)
        if ((await page.locator('.nw-map-toast').count()) < 1) {
          fail(`checkNwWaveBannerRailClear fail r${round} ${size} toast=0`)
          await context.close()
          continue
        }
        const sample = await sampleNwWaveBannerRailClear(page)
        if (sample.missing === 'frames') {
        fail(`checkNwWaveBannerRailClear fail r${round} ${size} frames=0`)
        await context.close()
        continue
      }
      const frames = sample.samples || []
      if (frames.length < 20) fail(`checkNwWaveBannerRailClear fail r${round} ${size} frames=${frames.length}`)
      const maxOv = { rail: 0, chip: 0, toastNewLamp: 0, toastDeep: 0 }
      let maxChipsOn = 0
      for (const row of frames) {
        maxChipsOn = Math.max(maxChipsOn, row.chipsOn || 0)
        for (const key of Object.keys(maxOv)) {
          const val = row.ov[key]
          if (val == null) continue
          maxOv[key] = Math.max(maxOv[key], val)
        }
      }
      if (maxOv.rail > 0) fail(`checkNwWaveBannerRailClear fail r${round} ${size} vsRail=${maxOv.rail.toFixed(1)}`)
      if (maxChipsOn > 0 && maxOv.chip > 0) {
        fail(`checkNwWaveBannerRailClear fail r${round} ${size} vsChip=${maxOv.chip.toFixed(1)} chipsOn=${maxChipsOn}`)
      }
      if (maxOv.toastNewLamp > 0) {
        fail(`checkNwWaveBannerRailClear fail r${round} ${size} toastVsNewLamp=${maxOv.toastNewLamp.toFixed(1)}`)
      }
      if (height >= 720 && height <= 789 && maxOv.toastDeep > 350) {
        fail(`checkNwWaveBannerRailClear fail r${round} ${size} toastStackTop=${maxOv.toastDeep.toFixed(1)}`)
      }
      if (frames.some((row) => row.gold !== 1)) {
        fail(`checkNwWaveBannerRailClear fail r${round} ${size} gold=${frames.find((row) => row.gold !== 1)?.gold}`)
      }
      const jitter = sample.chipJitter || { max: 0, science: 0 }
      const cueVsBanner = sample.maxCueOnBanner ?? 0
      if (cueVsBanner > 0) {
        fail(`checkNwWaveBannerRailClear fail r${round} ${size} cueVsBanner=${cueVsBanner.toFixed(1)}`)
      }
      if (jitter.max > 4) {
        fail(
          `checkNwWaveBannerRailClear fail r${round} ${size} chipJitter=${jitter.max.toFixed(1)} science=${jitter.science.toFixed(1)}`,
        )
      }
      const localFail = problems.some((line) => line.includes(`r${round} ${size}`))
      if (!localFail) {
        const vsChip = maxChipsOn > 0 ? maxOv.chip.toFixed(1) : '0.0'
        console.log(
          `checkNwWaveBannerRailClear ok r${round} ${size} vsRail=${maxOv.rail.toFixed(1)} vsChip=${vsChip} toastVsNewLamp=${maxOv.toastNewLamp.toFixed(1)} chipsOn=${maxChipsOn} chipJitter=${jitter.max.toFixed(1)} scienceJitter=${jitter.science.toFixed(1)} cueVsBanner=${cueVsBanner.toFixed(1)} gold=1`,
        )
      }
      if (
        !localFail &&
        process.env.NW_UNLOCK_TOAST_PROOF_SHOT === '1' &&
        width === 375 &&
        height === 667 &&
        round === 24
      ) {
        const shotDir = join(tmpdir(), 'nw-unlock-toast-proof-601')
        mkdirSync(shotDir, { recursive: true })
        const shotPath = join(shotDir, '375x667-r24-toast-2x.png')
        const clip = await page.evaluate(() => {
          const toast = document.querySelector('.nw-map-toast')
          const banner = document.querySelector('.nw-wave-survived')
          if (!toast) return null
          const t = toast.getBoundingClientRect()
          const b = banner?.getBoundingClientRect()
          const top = Math.max(0, (b ? Math.min(b.top, t.top) : t.top) - 12)
          const bottom = Math.max(t.bottom, b?.bottom ?? t.bottom) + 96
          return { x: 0, y: top, width: innerWidth, height: Math.min(innerHeight - top, bottom - top) }
        })
        if (clip) {
          await page.screenshot({ path: shotPath, clip })
          console.log(`nw-unlock-toast-proof-shot ${shotPath}`)
        }
      }
      await context.close()
    }
  }

  for (const err of errors.slice(errorMark)) fail(`checkNwWaveBannerRailClear error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

const NW_LAMP_STACK_LAMP_SEL =
  '.defend-clear-row button.defend-new-lamp, .defend-clear-row button.defend-candle-lamp, .defend-clear-row button.defend-bell-lamp, .defend-clear-row button.defend-incense-lamp, .defend-clear-row button.defend-cross-lamp'

async function sampleNwLampStackClear(page) {
  return page.evaluate(async (lampSel) => {
    const innerWidth = window.innerWidth
    const innerHeight = window.innerHeight
    const shown = (el) => {
      if (!el) return false
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity) > 0.05 &&
        rect.width > 1 &&
        rect.height > 1
      )
    }
    const area = (a, b) => {
      const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
      const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
      return x * y
    }
    const boxOf = (el) => {
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height }
    }
    const waitStart = performance.now()
    while (performance.now() - waitStart < 5000) {
      const banner = document.querySelector('.nw-wave-survived')
      const toast = document.querySelector('.nw-map-toast')
      if (banner && toast && shown(banner) && shown(toast)) break
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const samples = []
    const loopStart = performance.now()
    while (performance.now() - loopStart < 2600) {
      const banner = document.querySelector('.nw-wave-survived')
      const toast = document.querySelector('.nw-map-toast')
      if (!banner || !toast || !shown(banner) || !shown(toast)) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        continue
      }
      const buttons = [...document.querySelectorAll(lampSel)].filter(shown)
      if (buttons.length < 5) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        continue
      }
      const rects = buttons.map((el) => {
        const r = boxOf(el)
        const afterSize = parseFloat(getComputedStyle(el, '::after').fontSize)
        const bodySize = parseFloat(getComputedStyle(el).fontSize)
        return {
          tag: el.className.split(/\s+/).find((c) => c.includes('lamp')) || 'lamp',
          ...r,
          costPx: Number.isFinite(afterSize) ? afterSize : bodySize,
        }
      })
      let lampStackOverlap = 0
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          lampStackOverlap = Math.max(lampStackOverlap, area(rects[i], rects[j]))
        }
      }
      const sorted = [...rects].sort((a, b) => a.top - b.top)
      const gaps = []
      let minGap = Infinity
      for (let i = 0; i < sorted.length - 1; i++) {
        const gap = sorted[i + 1].top - sorted[i].bottom
        gaps.push(Number(gap.toFixed(2)))
        minGap = Math.min(minGap, gap)
      }
      let minTap = Infinity
      let minCost = Infinity
      let onScreen = true
      for (const r of rects) {
        minTap = Math.min(minTap, r.w, r.h)
        minCost = Math.min(minCost, r.costPx)
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) onScreen = false
      }
      samples.push({
        lampStackOverlap,
        minGap,
        minTap,
        minCost,
        onScreen,
        gaps,
        rects: sorted.map((r) => ({
          tag: r.tag,
          t: Number(r.top.toFixed(1)),
          b: Number(r.bottom.toFixed(1)),
          l: Number(r.left.toFixed(1)),
          w: Number(r.w.toFixed(1)),
          h: Number(r.h.toFixed(1)),
        })),
      })
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    return { samples, missing: !samples.length ? 'frames' : null }
  }, NW_LAMP_STACK_LAMP_SEL)
}

function nwLampStackSizesForRun() {
  return nwUnlockToastSizesForRun().filter(([width, height]) => height <= 719 && width <= 480)
}

async function checkNwLampStackClear(browser, port, errors) {
  const onlySize = process.env.NW_LAMP_STACK_SIZE
  const onlyRound = process.env.NW_LAMP_STACK_ROUND
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length

  const tapUntilBoost = async (page) => {
    const started = Date.now()
    while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
      const cue = await page.evaluate(() => {
        const face = document.querySelector('.defend-raider.is-easy-cue')
        if (!face) return null
        const id = face.getAttribute('data-walker-id')
        const tap = document.querySelector(`[data-walker-tap="${id}"]`)
        if (!tap) return null
        const box = tap.getBoundingClientRect()
        const x = box.x + box.width / 2
        const y = box.y + box.height / 2
        const node = document.elementFromPoint(x, y)
        if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
        return { x, y }
      })
      if (cue) await page.mouse.click(cue.x, cue.y)
      await page.waitForTimeout(80)
    }
  }

  for (const round of NW_UNLOCK_TOAST_ROUNDS) {
    if (onlyRound && onlyRound !== String(round)) continue
    const search = `?playtest=1&nwSeed=2&nwMap=a2&nwRound=${round}&nwLamps=0&nwCam=1`
    for (const [width, height] of nwLampStackSizesForRun()) {
      const size = `${width}x${height}`
      if (onlySize && onlySize !== size) continue
      const proofShot =
        process.env.NW_LAMP_STACK_PROOF_SHOT === '1' &&
        width === 375 &&
        height === 667 &&
        (round === 18 || round === 24)
      const { context, page } = await openMap(browser, port, width, height, 'a2', {
        motion: true,
        search,
        deviceScaleFactor: proofShot ? 2 : 1,
      })
      page.on('pageerror', (error) => errors.push(`lamp-stack r${round} ${size} ${error}`))
      await waitNwUnlockToastCamReady(page, size, round)
      await plantTypeLabelSeats(page, `${size} r${round}`)
      await snapNwLoveChipOfficialCam(page)
      await page.locator('.defend-go').click()
      await page.locator('.defend-page.is-easy-tap').waitFor({ timeout: 120_000 })
      await tapUntilBoost(page)
      if ((await page.locator('.defend-page.is-boost').count()) < 1) {
        fail(`checkNwLampStackClear fail r${round} ${size} boost=0`)
        await context.close()
        continue
      }
      await page.waitForTimeout(100)
      if ((await page.locator('.nw-map-toast').count()) < 1) {
        fail(`checkNwLampStackClear fail r${round} ${size} toast=0`)
        await context.close()
        continue
      }
      const sample = await sampleNwLampStackClear(page)
      if (sample.missing === 'frames') {
        fail(`checkNwLampStackClear fail r${round} ${size} frames=0`)
        await context.close()
        continue
      }
      const frames = sample.samples || []
      if (frames.length < 20) fail(`checkNwLampStackClear fail r${round} ${size} frames=${frames.length}`)
      let maxOverlap = 0
      let minGap = Infinity
      let minTap = Infinity
      let minCost = Infinity
      let lastGaps = []
      let lastRects = []
      for (const row of frames) {
        maxOverlap = Math.max(maxOverlap, row.lampStackOverlap || 0)
        minGap = Math.min(minGap, row.minGap ?? Infinity)
        minTap = Math.min(minTap, row.minTap ?? Infinity)
        minCost = Math.min(minCost, row.minCost ?? Infinity)
        lastGaps = row.gaps || lastGaps
        lastRects = row.rects || lastRects
        if (!row.onScreen) fail(`checkNwLampStackClear fail r${round} ${size} offScreen`)
      }
      if (maxOverlap > 0) {
        fail(`checkNwLampStackClear fail r${round} ${size} lampStackOverlap=${maxOverlap.toFixed(1)}`)
      }
      if (minGap < 4) {
        fail(`checkNwLampStackClear fail r${round} ${size} minGap=${minGap.toFixed(1)}`)
      }
      if (minTap < 44) {
        fail(`checkNwLampStackClear fail r${round} ${size} minTap=${minTap.toFixed(1)}`)
      }
      if (minCost < 13) {
        fail(`checkNwLampStackClear fail r${round} ${size} minCost=${minCost.toFixed(1)}`)
      }
      const localFail = problems.some((line) => line.includes(`r${round} ${size}`))
      if (!localFail) {
        console.log(
          `checkNwLampStackClear ok r${round} ${size} lampStackOverlap=${maxOverlap.toFixed(1)} minGap=${minGap === Infinity ? '0.0' : minGap.toFixed(1)} minTap=${minTap === Infinity ? '0.0' : minTap.toFixed(1)} gaps=${JSON.stringify(lastGaps)} rects=${JSON.stringify(lastRects)}`,
        )
      }
      if (proofShot && !localFail) {
        const shotDir = join(tmpdir(), 'nw-lamp-stack-proof-601')
        mkdirSync(shotDir, { recursive: true })
        const shotPath = join(shotDir, `375x667-r${round}-lamp-stack-2x.png`)
        const clip = await page.evaluate(() => {
          const toast = document.querySelector('.nw-map-toast')
          const banner = document.querySelector('.nw-wave-survived')
          const lamps = document.querySelector('.defend-clear-row button.defend-cross-lamp')
          if (!toast) return null
          const t = toast.getBoundingClientRect()
          const b = banner?.getBoundingClientRect()
          const l = lamps?.getBoundingClientRect()
          const top = Math.max(0, (b ? Math.min(b.top, t.top) : t.top) - 8)
          const bottom = Math.max(t.bottom, l?.bottom ?? t.bottom) + 12
          const right = Math.max(80, (l?.right ?? 70) + 8)
          return { x: 0, y: top, width: right, height: Math.min(innerHeight - top, bottom - top) }
        })
        if (clip) {
          await page.screenshot({ path: shotPath, clip })
          console.log(`nw-lamp-stack-proof-shot ${shotPath}`)
        }
      }
      await context.close()
    }
  }

  for (const err of errors.slice(errorMark)) fail(`checkNwLampStackClear error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #951 Easy round-clear Spend and ? stay on screen (fixed to the viewport, not the collapsed clear bar). */
const NW_SPEND_ON_SCREEN_SIZES = [
  [375, 812],
  [390, 844],
  [412, 915],
]
const NW_SPEND_SPEND_SOURCE = 'Spend'
const NW_SPEND_HELP_SOURCE = '?'
const NW_SPEND_ICON = '✦'

function assertNwSpendMidWaveNodes(mid, midOk, innerWidth, fail, problems) {
  if (mid.nodes.length < 1) {
    fail(`checkNwSpendOnScreen fail ${midOk} nodes=0`)
    return
  }
  if (problems.some((line) => line.includes(` ${midOk} `))) return
  for (const row of mid.nodes) {
    if (row.left < 8) fail(`checkNwSpendOnScreen fail ${midOk} ${row.name} left=${row.left}`)
    if (row.right > innerWidth - 8) fail(`checkNwSpendOnScreen fail ${midOk} ${row.name} right=${row.right}`)
    if (row.clipped !== 0) fail(`checkNwSpendOnScreen fail ${midOk} ${row.name} clipped=${row.clipped}`)
    if (row.w < 44 || row.h < 44) fail(`checkNwSpendOnScreen fail ${midOk} ${row.name} size=${row.w}x${row.h}`)
    if (row.font > 0 && row.font < 13) fail(`checkNwSpendOnScreen fail ${midOk} ${row.name} font=${row.font}`)
    if (row.rendered !== row.source && row.name !== 'spend')
      fail(`checkNwSpendOnScreen fail ${midOk} ${row.name} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`)
    if (row.name === 'spend' && row.rendered !== NW_SPEND_ICON && row.rendered !== row.text) {
      if (row.before !== NW_SPEND_ICON) fail(`checkNwSpendOnScreen fail ${midOk} spend painted=${JSON.stringify(row.rendered)}`)
    }
    if (row.blockers.length) fail(`checkNwSpendOnScreen fail ${midOk} ${row.name} overlap=${row.blockers.join(',')}`)
    if (!row.hitOk) fail(`checkNwSpendOnScreen fail ${midOk} ${row.name} hit=0`)
  }
  if (mid.gold !== 1) fail(`checkNwSpendOnScreen fail ${midOk} gold=${mid.gold}`)
  console.log(`checkNwSpendOnScreen ok ${midOk} nodes=${mid.nodes.length} clipped=0 gold=${mid.gold || 1}`)
}

async function tapUntilBoostForSpend(page) {
  const started = Date.now()
  while (Date.now() - started < 90_000 && (await page.locator('.defend-page.is-boost').count()) < 1) {
    const cue = await page.evaluate(() => {
      const face = document.querySelector('.defend-raider.is-easy-cue')
      if (!face) return null
      const id = face.getAttribute('data-walker-id')
      const tap = document.querySelector(`[data-walker-tap="${id}"]`)
      if (!tap) return null
      const box = tap.getBoundingClientRect()
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      const node = document.elementFromPoint(x, y)
      if (node?.closest?.('[data-walker-tap]')?.getAttribute('data-walker-tap') !== id) return null
      return { x, y }
    })
    if (cue) await page.mouse.click(cue.x, cue.y)
    await page.waitForTimeout(80)
  }
}

async function checkNwSpendOnScreen(browser, port, errors) {
  const only = process.env.NW_SPEND_ON_SCREEN_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length

  const readSpendNodes = async (page) =>
    page.evaluate(
      ({ spendSource, helpSource, icon }) => {
        const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
        const cssText = (value) => {
          if (!value || value === 'none' || value === 'normal') return ''
          const first = /^"((?:\\.|[^"\\])*)"/.exec(value)
          return first ? first[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : ''
        }
        const overlapPx = (a, b) => {
          if (!a || !b) return 0
          const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
          const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
          if (w <= 0.5 || h <= 0.5) return 0
          return w * h
        }
        const gold = (value) => {
          const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
          let match
          while ((match = re.exec(value || ''))) {
            const r = Number(match[1])
            const g = Number(match[2])
            const b = Number(match[3])
            const a = match[4] === undefined ? 1 : Number(match[4])
            if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
          }
          return false
        }
        const goldCues = () => {
          const shown = (el) => {
            if (!el) return false
            const style = getComputedStyle(el)
            const box = el.getBoundingClientRect()
            return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.05 && box.width > 1 && box.height > 1
          }
          let count = 0
          const chrome =
            '.defend-go, .defend-continue, .defend-raider.is-easy-cue .defend-raider-face, .defend-clear-spend, .defend-clear-help, .defend-tower-card, .lamp-upgrade-glyph .is-stroke'
          for (const el of document.querySelectorAll(chrome)) {
            if (!shown(el)) continue
            const style = getComputedStyle(el)
            const text = [...el.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
            const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
            if (gold(style.backgroundImage) || gold(style.backgroundColor) || gold(style.boxShadow) || (text && gold(style.color))) count += 1
          }
          return count
        }
        const nodes = []
        for (const el of document.querySelectorAll('.defend-clear-spend, .defend-clear-help, .nw-spark-spend')) {
          const style = getComputedStyle(el)
          if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
          const rect = el.getBoundingClientRect()
          if (rect.width < 1 || rect.height < 1) continue
          const before = cssText(getComputedStyle(el, '::before').content)
          const text = norm(el.textContent)
          const painted = [text, before].filter(Boolean).join(' ')
          const isSpend = el.classList.contains('defend-clear-spend') || /\bspend\b/i.test(painted) || before === icon
          const isHelp = el.classList.contains('defend-clear-help') || text === helpSource || before === helpSource
          if (!isSpend && !isHelp) continue
          const beforeStyle = getComputedStyle(el, '::before')
          const beforeFont = parseFloat(beforeStyle.fontSize) || parseFloat(style.fontSize) || 0
          let source = text
          if (el.classList.contains('defend-clear-spend')) source = spendSource
          if (el.classList.contains('defend-clear-help')) source = helpSource
          const rendered = el.classList.contains('defend-clear-spend') ? before || text || icon : before || text || helpSource
          const clipped = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 ? 1 : 0
          const cx = rect.left + rect.width / 2
          const cy = rect.top + rect.height / 2
          const hit = document.elementFromPoint(cx, cy)
          const hitOk = hit && (el === hit || el.contains(hit))
          const blockers = []
          for (const dock of document.querySelectorAll('.nw-docks button.defend-new-lamp')) {
            const d = dock.getBoundingClientRect()
            if (d.width > 1 && d.height > 1 && overlapPx(rect, d) > 0.5) blockers.push('dock')
          }
          for (const chip of document.querySelectorAll('.defend-type-chip')) {
            const cs = getComputedStyle(chip)
            const c = chip.getBoundingClientRect()
            if (cs.display === 'none' || c.width < 1) continue
            if (overlapPx(rect, c) > 0.5) blockers.push('chip')
          }
          for (const goldBtn of document.querySelectorAll('.defend-go, .defend-continue')) {
            const g = goldBtn.getBoundingClientRect()
            const gs = getComputedStyle(goldBtn)
            if (gs.display === 'none' || g.width < 1) continue
            if (overlapPx(rect, g) > 0.5) blockers.push('gold')
          }
          nodes.push({
            name: el.classList.contains('defend-clear-help') ? 'help' : 'spend',
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            w: rect.width,
            h: rect.height,
            source,
            rendered,
            before,
            text,
            font: Math.max(beforeFont, parseFloat(style.fontSize) || 0),
            clipped,
            hitOk,
            blockers,
          })
        }
        for (const textEl of document.querySelectorAll('text, tspan')) {
          const t = norm(textEl.textContent)
          if (t !== helpSource && !/\bspend\b/i.test(t)) continue
          const rect = textEl.getBoundingClientRect()
          if (rect.width < 1 || rect.height < 1) continue
          const style = getComputedStyle(textEl)
          if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
          nodes.push({
            name: t === helpSource ? 'help-svg' : 'spend-svg',
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            w: rect.width,
            h: rect.height,
            source: t === helpSource ? helpSource : spendSource,
            rendered: t,
            before: '',
            text: t,
            font: parseFloat(style.fontSize) || 0,
            clipped: textEl.scrollWidth > textEl.clientWidth + 1 ? 1 : 0,
            hitOk: true,
            blockers: [],
          })
        }
        return { innerWidth: window.innerWidth, nodes, gold: goldCues() }
      },
      { spendSource: NW_SPEND_SPEND_SOURCE, helpSource: NW_SPEND_HELP_SOURCE, icon: NW_SPEND_ICON },
    )

  for (const [width, height] of NW_SPEND_ON_SCREEN_SIZES) {
    const tag = `${width}x${height}`
    if (only && only !== tag) continue
    const { context, page } = await openMap(browser, port, width, height, 'a2', {
      motion: false,
      search: '?playtest=1&nwSeed=2&nwRound=2',
    })
    page.on('pageerror', (error) => errors.push(`nw-spend ${tag} ${error}`))
    await page.locator('.defend-go').click()
    await page.locator('.defend-raider.is-easy-cue').waitFor({ timeout: 120_000 })
    await page.waitForTimeout(200)

    await tapUntilBoostForSpend(page)
    const reached = (await page.locator('.defend-page.is-boost').count()) > 0
    if (!reached) {
      fail(`checkNwSpendOnScreen fail ${tag} round-clear boost=0`)
      await context.close()
      continue
    }
    await page.waitForTimeout(300)
    const clear = await readSpendNodes(page)
    const clearOk = `${tag} round-clear`
    let clearFailed = false
    for (const row of clear.nodes) {
      if (row.left < 8) {
        clearFailed = true
        fail(`checkNwSpendOnScreen fail ${clearOk} ${row.name} left=${row.left}`)
      }
      if (row.right > clear.innerWidth - 8) {
        clearFailed = true
        fail(`checkNwSpendOnScreen fail ${clearOk} ${row.name} right=${row.right}`)
      }
      if (row.clipped !== 0) {
        clearFailed = true
        fail(`checkNwSpendOnScreen fail ${clearOk} ${row.name} clipped=${row.clipped}`)
      }
      if (row.w < 44 || row.h < 44) {
        clearFailed = true
        fail(`checkNwSpendOnScreen fail ${clearOk} ${row.name} size=${row.w}x${row.h}`)
      }
      if (row.font > 0 && row.font < 13) {
        clearFailed = true
        fail(`checkNwSpendOnScreen fail ${clearOk} ${row.name} font=${row.font}`)
      }
      if (row.name === 'help' && row.rendered !== NW_SPEND_HELP_SOURCE) {
        clearFailed = true
        fail(`checkNwSpendOnScreen fail ${clearOk} help rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(NW_SPEND_HELP_SOURCE)}`)
      }
      if (row.name === 'spend' && row.before !== NW_SPEND_ICON) {
        clearFailed = true
        fail(`checkNwSpendOnScreen fail ${clearOk} spend icon=${JSON.stringify(row.before)}`)
      }
      if (row.blockers.length) {
        clearFailed = true
        fail(`checkNwSpendOnScreen fail ${clearOk} ${row.name} overlap=${row.blockers.join(',')}`)
      }
      if (!row.hitOk) {
        clearFailed = true
        fail(`checkNwSpendOnScreen fail ${clearOk} ${row.name} hit=0`)
      }
    }
    if (clear.nodes.filter((row) => row.name === 'spend').length < 1) {
      clearFailed = true
      fail(`checkNwSpendOnScreen fail ${clearOk} spend=0`)
    }
    if (clear.nodes.filter((row) => row.name === 'help').length < 1) {
      clearFailed = true
      fail(`checkNwSpendOnScreen fail ${clearOk} help=0`)
    }
    if (clear.gold !== 1) {
      clearFailed = true
      fail(`checkNwSpendOnScreen fail ${clearOk} gold=${clear.gold}`)
    }
    if (!clearFailed) {
      const spend = clear.nodes.find((row) => row.name === 'spend')
      const help = clear.nodes.find((row) => row.name === 'help')
      console.log(
        `checkNwSpendOnScreen ok ${clearOk} nodes=${clear.nodes.length} spend=${spend ? `${spend.left.toFixed(0)},${spend.right.toFixed(0)}` : 'missing'} help=${help ? `${help.left.toFixed(0)},${help.right.toFixed(0)}` : 'missing'} clipped=0 gold=1`,
      )
    }
    await context.close()
  }

  if (!only) {
    const hardSave = { ...SAVE, progress: { ...SAVE.progress, easyMode: false } }
    const hard = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
    })
    await hard.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: hardSave },
    )
    const hardPage = await hard.newPage()
    hardPage.on('pageerror', (error) => errors.push(`nw-spend hard ${error}`))
    await hardPage.goto('/?playtest=1')
    await hardPage.getByRole('button', { name: 'Hold the night' }).click()
    await hardPage.locator('.defend-board').waitFor()
    const hardRead = await hardPage.evaluate(() => ({
      easy: document.querySelectorAll('.defend-page.is-easy-watch').length,
      spend: document.querySelectorAll('.defend-clear-spend').length,
    }))
    if (hardRead.easy !== 0) fail(`checkNwSpendOnScreen fail hard easy-watch=${hardRead.easy}`)
    else console.log(`checkNwSpendOnScreen ok hard nodes=0 easy-watch=0 spend-hooks=${hardRead.spend}`)
    await hard.close()
  }

  for (const err of errors.slice(errorMark)) fail(`checkNwSpendOnScreen error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #949 Easy NW: type chips stay visible on official cam (375×667 gate + tall phones). */
const NW_LOVE_CHIP_FRAME_SIZES = [
  [375, 667],
  [375, 812],
  [390, 844],
  [412, 915],
]
const NW_LOVE_CHIP_ROUNDS = [18, 24]
const NW_LOVE_CHIP_TYPES = [
  { tool: 'love', label: 'Love' },
  { tool: 'logic', label: 'Logic' },
  { tool: 'reason', label: 'Reason' },
  { tool: 'science', label: 'Science' },
]

/** After jump, official cam shows Recenter and Begin (no tap yet). */
async function waitNwLoveChipCamReady(page, tag, round) {
  await assertGlyphCamera(page, `${tag} r${round} love-chip`)
  await page.locator('.nw-cam-recenter').waitFor({ timeout: 20_000 })
  await page.waitForFunction(() => {
    const go = document.querySelector('.defend-go')
    return go instanceof HTMLElement && go.getClientRects().length > 0
  })
  await page.waitForTimeout(250)
}

/** Official cam when Recenter exists; tablets may lack the control. */
async function waitNwUnlockToastCamReady(page, tag, round) {
  await assertGlyphCamera(page, `${tag} r${round} unlock-toast`)
  const recenter = page.locator('.nw-cam-recenter')
  if (await recenter.isVisible().catch(() => false)) {
    await recenter.waitFor({ state: 'visible', timeout: 20_000 })
  }
  await page.waitForFunction(() => {
    const go = document.querySelector('.defend-go')
    return go instanceof HTMLElement && go.getClientRects().length > 0
  })
  await page.waitForTimeout(250)
}

/** Live play treats Recenter as the official camera pan. */
async function snapNwLoveChipOfficialCam(page) {
  const recenter = page.getByRole('button', { name: 'Recenter map' })
  if (await recenter.count()) {
    await recenter.click()
    await page.waitForTimeout(250)
  }
  await page.evaluate(() => document.fonts?.ready)
  await page.waitForTimeout(250)
}

async function checkNwLoveChip(browser, port, errors) {
  const only = process.env.NW_LOVE_CHIP_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }
  const errorMark = errors.length
  const onlyRound = process.env.NW_LOVE_CHIP_ROUND

  for (const round of NW_LOVE_CHIP_ROUNDS) {
    if (onlyRound && onlyRound !== String(round)) continue
    const search = TYPE_LABEL_SEARCH.replace('nwRound=18', `nwRound=${round}`)
    for (const [width, height] of NW_LOVE_CHIP_FRAME_SIZES) {
      const tag = `${width}x${height}`
      if (only && only !== tag) continue
      const { context, page } = await openMap(browser, port, width, height, 'a2', {
        motion: false,
        search,
      })
      page.on('pageerror', (error) => errors.push(`nw-love-chip r${round} ${tag} ${error}`))
      await waitNwLoveChipCamReady(page, tag, round)
      await plantTypeLabelSeats(page, `${tag} r${round}`)
      await snapNwLoveChipOfficialCam(page)
      const snap = await page.evaluate(() => {
      const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      // Strict overlap: any shared horizontal and vertical span fails (>0 at 0.1px).
      const overlapPx = (a, b) => {
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        const ow = Math.round(Math.max(0, w) * 10) / 10
        const oh = Math.round(Math.max(0, h) * 10) / 10
        if (ow <= 0 || oh <= 0) return 0
        return Math.round(ow * oh * 10) / 10
      }
      const boxOf = (el) => {
        const r = el.getBoundingClientRect()
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
      }
      const paintOf = (el) => {
        const rect = el.getBoundingClientRect()
        let left = rect.left
        let right = rect.right
        let top = rect.top
        let bottom = rect.bottom
        const range = document.createRange()
        for (const child of el.childNodes) {
          if (child.nodeType !== 3 || !(child.textContent || '').trim()) continue
          range.selectNodeContents(child)
          for (const bit of range.getClientRects()) {
            if (bit.width <= 0 || bit.height <= 0) continue
            left = Math.min(left, bit.left)
            right = Math.max(right, bit.right)
            top = Math.min(top, bit.top)
            bottom = Math.max(bottom, bit.bottom)
          }
        }
        return { left, top, right, bottom, width: right - left, height: bottom - top }
      }
      const shown = (el) => {
        const style = getComputedStyle(el)
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
        const box = el.getBoundingClientRect()
        return box.width > 1 && box.height > 1
      }
      const labelVisible = (el) => {
        if (!shown(el)) return false
        if (el.matches('.defend-type-chip')) return true
        return paintOf(el).width > 1 && paintOf(el).height > 1
      }
      const chipType = (el) => {
        for (const part of el.classList) {
          if (part.startsWith('is-') && part.length > 3) return part.slice(3)
        }
        return ''
      }
      const viewW = window.innerWidth
      const viewH = window.innerHeight
      const hudEl = document.querySelector('.nw-hud')
      const hudPresent = hudEl instanceof Element && shown(hudEl)
      const headerEl = document.querySelector('header.topbar')
      const headerBox = headerEl instanceof Element && shown(headerEl) ? boxOf(headerEl) : null
      const headerPresent = Boolean(headerBox)
      const recenterEl = document.querySelector('.nw-cam-recenter')
      const recenterBox = recenterEl instanceof Element && shown(recenterEl) ? boxOf(recenterEl) : null
      const byType = {}
      for (const { tool, label } of [
        { tool: 'love', label: 'Love' },
        { tool: 'logic', label: 'Logic' },
        { tool: 'reason', label: 'Reason' },
        { tool: 'science', label: 'Science' },
      ]) {
        const hudBox = hudPresent ? boxOf(hudEl) : null
        const chips = [...document.querySelectorAll(`.defend-type-chip.is-${tool}`)]
        const svgs = [...document.querySelectorAll('text.defend-type-label')].filter((node) => norm(node.textContent) === label)
        const visChips = chips.filter(labelVisible)
        const visSvgs = svgs.filter(labelVisible)
        const rows = []
        for (const el of [...chips, ...svgs]) {
          if (!labelVisible(el)) continue
          const style = getComputedStyle(el)
          const source = norm(el.textContent)
          const clipped =
            el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 ? 1 : 0
          const rowBox = el.matches('.defend-type-chip') ? boxOf(el) : paintOf(el)
          const rowHdr = headerBox ? overlapPx(rowBox, headerBox) : null
          const rowHud = hudBox ? overlapPx(rowBox, hudBox) : null
          const rowRecenter = recenterBox ? overlapPx(rowBox, recenterBox) : null
          rows.push({
            kind: el.matches('.defend-type-chip') ? 'chip' : 'svg',
            source,
            rendered: source,
            font: parseFloat(style.fontSize) || 0,
            clipped,
            chromeHide: el.getAttribute('data-chrome-hide'),
            box: rowBox,
            hdr: rowHdr,
            hud: rowHud,
            recenter: rowRecenter,
            path:
              el.matches('.defend-type-chip') && el.getAttribute('data-chrome-hide') === 'yes'
                ? 'defend.css:3762-3764'
                : el.matches('.defend-type-chip')
                  ? 'DefendNightBoard.tsx:292'
                  : 'DefendNightActors.tsx:845',
          })
        }
        const loveChip = document.querySelector('.defend-type-chip.is-love')
        const loveBox = loveChip && shown(loveChip) ? boxOf(loveChip) : null
        const navBtns = [...document.querySelectorAll('button')].filter((node) =>
          /^(Home|Lock In|Settings)$/.test(norm(node.textContent)),
        )
        const chromeRects = [
          document.querySelector('.defend-go'),
          document.querySelector('.defend-continue'),
          ...document.querySelectorAll('.nw-rail .defend-ability, .nw-rail button'),
          ...document.querySelectorAll('button.defend-new-lamp'),
          ...document.querySelectorAll('.defend-clear-row button:not(.defend-continue)'),
        ]
          .filter((el) => el instanceof Element && shown(el))
          .map(boxOf)
        let hudOverlap = 0
        let chromeOverlap = 0
        let loveOverlap = 0
        let navOverlap = 0
        let headerOverlap = 0
        let recenterOverlap = 0
        let lampAnchorDy = null
        for (const chip of visChips) {
          const chipBox = boxOf(chip)
          if (hudBox) hudOverlap = Math.max(hudOverlap, overlapPx(chipBox, hudBox))
          if (headerBox) headerOverlap = Math.max(headerOverlap, overlapPx(chipBox, headerBox))
          if (recenterBox) recenterOverlap = Math.max(recenterOverlap, overlapPx(chipBox, recenterBox))
          for (const rect of chromeRects) {
            chromeOverlap = Math.max(chromeOverlap, overlapPx(chipBox, rect))
          }
          if (tool !== 'love' && loveBox) loveOverlap = Math.max(loveOverlap, overlapPx(chipBox, loveBox))
          for (const btn of navBtns) {
            navOverlap = Math.max(navOverlap, overlapPx(chipBox, boxOf(btn)))
          }
          const plotId = chip.getAttribute('data-chip-plot')
          const lampEl = plotId ? document.querySelector(`[data-clear-lamp="${plotId}"]`) : null
          if (lampEl && shown(lampEl)) {
            const lampBox = boxOf(lampEl)
            const chipCy = (chipBox.top + chipBox.bottom) / 2
            const lampCy = (lampBox.top + lampBox.bottom) / 2
            lampAnchorDy = Math.round((chipCy - lampCy) * 10) / 10
          }
        }
        byType[tool] = {
          label,
          visible: visChips.length + visSvgs.length,
          chip: visChips.length,
          svg: visSvgs.length,
          hudOverlap,
          chromeOverlap,
          loveOverlap,
          navOverlap,
          headerOverlap,
          recenterOverlap,
          lampAnchorDy,
          rows,
        }
      }
      const chipBoxes = [...document.querySelectorAll('.defend-type-chip')].filter(labelVisible).map((el) => ({ type: chipType(el), box: boxOf(el) }))
      const dockBoxes = [...document.querySelectorAll('.nw-docks button.defend-new-lamp, button.defend-new-lamp')].filter(shown).map(boxOf)
      const glyphBoxes = [...document.querySelectorAll('.defend-pad .defend-lamp-sprite, .defend-pad image.defend-type-mark')].filter(shown).map(boxOf)
      const goldCues = () => {
        let count = 0
        const gold = (value) => {
          const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
          let match
          while ((match = re.exec(value || ''))) {
            const r = Number(match[1])
            const g = Number(match[2])
            const b = Number(match[3])
            const a = match[4] === undefined ? 1 : Number(match[4])
            if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
          }
          return false
        }
        const chrome =
          '.defend-go, .defend-continue, .defend-raider.is-easy-cue .defend-raider-face, .defend-clear-spend, .defend-clear-help, .defend-tower-card, .lamp-upgrade-glyph .is-stroke'
        for (const el of document.querySelectorAll(chrome)) {
          if (!shown(el)) continue
          const style = getComputedStyle(el)
          const text = [...el.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
          const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
          if (gold(style.backgroundImage) || gold(style.backgroundColor) || gold(style.boxShadow) || (text && gold(style.color))) count += 1
        }
        return count
      }
      const blockers = []
      for (let i = 0; i < chipBoxes.length; i++) {
        for (let j = i + 1; j < chipBoxes.length; j++) {
          if (overlapPx(chipBoxes[i].box, chipBoxes[j].box) > 0) blockers.push(`chip-${chipBoxes[i].type}-chip-${chipBoxes[j].type}`)
        }
        for (const dock of dockBoxes) {
          if (overlapPx(chipBoxes[i].box, dock) > 0) blockers.push(`chip-${chipBoxes[i].type}-dock`)
        }
        for (const glyph of glyphBoxes) {
          if (overlapPx(chipBoxes[i].box, glyph) > 0) blockers.push(`chip-${chipBoxes[i].type}-glyph`)
        }
      }
      const zoom = document.querySelector('.nw-zoom')
      const zoomStyle = zoom instanceof HTMLElement ? getComputedStyle(zoom) : null
      const camPan = zoomStyle?.transform && zoomStyle.transform !== 'none' ? zoomStyle.transform : 'matrix(1,0,0,1,0,0)'
      const nwCam = new URLSearchParams(location.search).get('nwCam') || '0'
      return { byType, blockers, gold: goldCues(), viewW, viewH, hudPresent, headerPresent, camPan, nwCam }
    })
    if (!snap.hudPresent) {
      fail(`checkNwLoveChip fail r${round} ${tag} nw-hud=0`)
      await context.close()
      continue
    }
    if (!snap.headerPresent) {
      fail(`checkNwLoveChip fail r${round} ${tag} hdr=missing`)
      await context.close()
      continue
    }
    const gate667 = width === 375 && height === 667
    const frameMark = problems.length
    for (const { tool, label } of NW_LOVE_CHIP_TYPES) {
      const row = snap.byType[tool]
      if (!row) {
        fail(`checkNwLoveChip fail r${round} ${tag} ${tool} missing row`)
        continue
      }
      if (row.visible !== 1) {
        fail(`checkNwLoveChip fail r${round} ${tag} ${tool} visible=${row.visible} chip=${row.chip} svg=${row.svg}`)
        continue
      }
      if (row.chip > 0 && row.svg > 0) {
        fail(`checkNwLoveChip fail r${round} ${tag} ${tool} double chip=${row.chip} svg=${row.svg}`)
        continue
      }
      const painted = row.rows[0]
      if (!painted) {
        fail(`checkNwLoveChip fail r${round} ${tag} ${tool} painted=0`)
        continue
      }
      if (painted.rendered !== label) {
        fail(`checkNwLoveChip fail r${round} ${tag} ${tool} rendered=${JSON.stringify(painted.rendered)} source=${JSON.stringify(label)}`)
        continue
      }
      if (painted.clipped !== 0) {
        fail(`checkNwLoveChip fail r${round} ${tag} ${tool} clipped=${painted.clipped}`)
        continue
      }
      if (!(painted.font >= 13)) {
        fail(`checkNwLoveChip fail r${round} ${tag} ${tool} font=${painted.font}`)
        continue
      }
      let overlapBad = false
      for (const line of row.rows) {
        if (line.hdr > 0) {
          fail(`checkNwLoveChip fail r${round} ${tag} ${tool} hdr=${line.hdr}`)
          overlapBad = true
          break
        }
        if (line.hud > 0) {
          fail(`checkNwLoveChip fail r${round} ${tag} ${tool} hud=${line.hud}`)
          overlapBad = true
          break
        }
        if (line.recenter > 0) {
          fail(`checkNwLoveChip fail r${round} ${tag} ${tool} recenter=${line.recenter}`)
          overlapBad = true
          break
        }
      }
      if (overlapBad) continue
      const chipRow = row.rows.find((r) => r.kind === 'chip')
      const chipBox = chipRow?.box
      if (!chipBox) {
        fail(`checkNwLoveChip fail r${round} ${tag} slideTypeChip ${tool} chip=0`)
        continue
      }
      if (gate667) {
        if (chipRow.chromeHide === 'yes') {
          fail(`checkNwLoveChip fail r${round} ${tag} ${tool} chromeHide=yes`)
          continue
        }
        if (row.chromeOverlap > 0) {
          fail(`checkNwLoveChip fail r${round} ${tag} ${tool} chromeOverlap=${row.chromeOverlap}`)
          continue
        }
        if (tool === 'reason') {
          if (row.navOverlap > 0) {
            fail(`checkNwLoveChip fail r${round} ${tag} ${tool} navOverlap=${row.navOverlap}`)
            continue
          }
          if (row.loveOverlap > 0) {
            fail(`checkNwLoveChip fail r${round} ${tag} ${tool} loveOverlap=${row.loveOverlap}`)
            continue
          }
        }
      }
      const frameMargin = 2
      for (const line of row.rows) {
        const b = line.box
        if (b.left < frameMargin - 0.01 || b.right > snap.viewW - frameMargin + 0.01) {
          fail(
            `checkNwLoveChip fail r${round} ${tag} slideTypeChip ${tool} ${line.kind} box=${b.left.toFixed(1)},${b.top.toFixed(1)},${b.width.toFixed(1)},${b.height.toFixed(1)} frameW=${snap.viewW} cam=${snap.nwCam} pan=${snap.camPan}`,
          )
          overlapBad = true
          break
        }
      }
      if (overlapBad) continue
      const inView =
        chipBox.left >= frameMargin - 0.01 &&
        chipBox.top >= -0.5 &&
        chipBox.right <= snap.viewW - frameMargin + 0.01 &&
        chipBox.bottom <= snap.viewH + 0.5 &&
        chipBox.width > 1 &&
        chipBox.height > 1
      if (!inView) {
        fail(
          `checkNwLoveChip fail r${round} ${tag} slideTypeChip ${tool} box=${chipBox.left.toFixed(1)},${chipBox.top.toFixed(1)},${chipBox.width.toFixed(1)},${chipBox.height.toFixed(1)} viewport=${snap.viewW}x${snap.viewH} cam=${snap.nwCam} pan=${snap.camPan}`,
        )
        continue
      }
      if (chipRow.clipped !== 0) {
        fail(`checkNwLoveChip fail r${round} ${tag} slideTypeChip ${tool} clipped=${chipRow.clipped}`)
        continue
      }
      const paintedLine = row.rows[0]
      const hdrLog = paintedLine?.hdr ?? 0
      const hudLog = paintedLine?.hud ?? 0
      const recenterLog = paintedLine?.recenter ?? 0
      console.log(
        `checkNwLoveChip ok slideTypeChip ${tag} r${round} ${tool} box=${Math.round(chipBox.left)},${Math.round(chipBox.top)},${Math.round(chipBox.width)},${Math.round(chipBox.height)} inViewport=1 frameW=${snap.viewW} cam=${snap.nwCam} pan=${snap.camPan} hdr=${hdrLog} hud=${hudLog} recenter=${recenterLog}`,
      )
    }
    if (snap.blockers.length) {
      fail(`checkNwLoveChip fail r${round} ${tag} overlap=${snap.blockers.join(',')}`)
    }
    if (snap.gold !== 1) {
      fail(`checkNwLoveChip fail r${round} ${tag} gold=${snap.gold}`)
    }
    if (problems.length === frameMark) {
      const reasonRow = snap.byType.reason
      const reasonPainted = (reasonRow?.rows || []).filter((r) => r.kind === 'chip' || r.kind === 'svg')
      if (reasonPainted.length) {
        let union = { ...reasonPainted[0].box }
        for (const row of reasonPainted.slice(1)) {
          union = {
            left: Math.min(union.left, row.box.left),
            top: Math.min(union.top, row.box.top),
            right: Math.max(union.right, row.box.right),
            bottom: Math.max(union.bottom, row.box.bottom),
            width: 0,
            height: 0,
          }
        }
        union.width = union.right - union.left
        union.height = union.bottom - union.top
        const lampDy =
          reasonRow.lampAnchorDy === null || reasonRow.lampAnchorDy === undefined
            ? ''
            : ` lampDy=${reasonRow.lampAnchorDy}`
        console.log(
          `checkNwLoveChip ok r${round} ${tag} frame reason visible=1 box=${Math.round(union.left)},${Math.round(union.top)},${Math.round(union.width)},${Math.round(union.height)} inViewport=1 frameW=${snap.viewW} cam=${snap.nwCam} pan=${snap.camPan} hudOverlap=${reasonRow.hudOverlap || 0} hdr=${reasonRow.headerOverlap || 0} recenter=${reasonRow.recenterOverlap || 0} gold=1${lampDy}`,
        )
      }
    }
    await context.close()
    }
  }

  if (!only) {
    const hardSave = { ...SAVE, progress: { ...SAVE.progress, easyMode: false } }
    const hard = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 768, height: 1024 },
      deviceScaleFactor: 1,
    })
    await hard.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: hardSave },
    )
    const hardPage = await hard.newPage()
    hardPage.on('pageerror', (error) => errors.push(`nw-love-chip hard ${error}`))
    const hardSearch = '?playtest=1&nwSeed=2&nwMap=a2&nwRound=18&nwCam=1'
    await hardPage.goto(`/${hardSearch}`)
    await hardPage.getByRole('button', { name: 'Hold the night' }).click()
    await hardPage.locator('.defend-board').waitFor()
    await hardPage
      .waitForFunction(() => document.querySelectorAll('.defend-type-chip').length >= 2, { timeout: 25_000 })
      .catch(() => {})
    const hardRead = await hardPage.evaluate(() => {
      const chips = [...document.querySelectorAll('.defend-type-chip')]
      const bad = chips.filter((chip) => {
        if (chip.getAttribute('data-chip-park') || chip.getAttribute('data-label-park')) return true
        if ([...chip.attributes].some((attr) => /slide/i.test(attr.name))) return true
        return Boolean((chip.style.transform || '').trim())
      })
      const svg = [...document.querySelectorAll('text.defend-type-label')].filter((node) => {
        const box = node.getBoundingClientRect()
        return box.width > 1 && box.height > 1
      }).length
      return {
        easy: document.querySelectorAll('.defend-page.is-easy-watch').length,
        chips: chips.length,
        svg,
        slideChips: bad.length,
      }
    })
    if (hardRead.easy !== 0) fail(`checkNwLoveChip fail hard easy-watch=${hardRead.easy}`)
    else if (hardRead.chips < 2 && hardRead.chips + hardRead.svg < 2)
      fail(`checkNwLoveChip fail hard chips=${hardRead.chips} svg=${hardRead.svg}`)
    else if (hardRead.slideChips !== 0) fail(`checkNwLoveChip fail hard slideTypeChip=${hardRead.slideChips}`)
    else console.log(`checkNwLoveChip ok hard easy-watch=0 chips=${hardRead.chips}`)
    await hard.close()
  }

  for (const err of errors.slice(errorMark)) fail(`checkNwLoveChip error ${err}`)
  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #967 Easy first plant must not open the upgrade card. A touch tap does, on the parent. */
const PLANT_NO_CARD_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
  [768, 1024],
]
const PLANT_NO_CARD_SEARCH = '?playtest=1&nwSeed=2&nwMap=a2&nwRound=1&nwLamps=0&nwCam=1'

function plantNoCardRound(n) {
  return Math.round(n * 10) / 10
}

async function checkNwPlantNoCard(browser, port, errors) {
  const only = process.env.NW_PLANT_NO_CARD_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }

  const openEasy = async (width, height) => {
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      hasTouch: true,
      isMobile: width < 768,
    })
    await context.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: SAVE },
    )
    const page = await context.newPage()
    const label = `${width}x${height}`
    page.on('pageerror', (error) => errors.push(`plant-no-card ${label} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return
      const text = msg.text()
      if (text.includes('Encountered two children with the same key')) return
      errors.push(`plant-no-card ${label} ${text}`)
    })
    await page.goto(PLANT_NO_CARD_SEARCH)
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.locator('summary', { hasText: 'Developer' }).click()
    await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
    await page.locator('.defend-board').waitFor()
    if (await page.locator('[data-map-overlay]').count()) {
      await page.locator('[data-map="a2"]').click()
      await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
    }
    await page.locator('.defend-go').waitFor()
    await page.locator('.defend-plant-ground circle.is-first-seat').waitFor()
    return { context, page, label }
  }

  for (const [width, height] of PLANT_NO_CARD_SIZES) {
    const size = `${width}x${height}`
    if (only && only !== size) continue
    const { context, page, label } = await openEasy(width, height)
    await page.locator('[data-type="love"]').click()
    const before = await page.evaluate(() => {
      const round = (n) => n
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        if (r.width < 1 && r.height < 1) return null
        return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height), left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      }
      const seats = [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((el) => ({
        at: `${el.getAttribute('cx')},${el.getAttribute('cy')}`,
        ...box(el),
      }))
      return {
        begin: box(document.querySelector('.defend-go')),
        rail: box(document.querySelector('.nw-rail .defend-ability[data-type="love"]')),
        candle: box(document.querySelector('button.defend-candle-lamp')),
        seats,
      }
    })
    const seat = await page.evaluate(() => {
      const svg = document.querySelector('.defend-board')
      const ring = document.querySelector('.defend-plant-ground circle.is-first-seat')
      const ctm = svg?.getScreenCTM()
      if (!svg || !ring || !ctm) return null
      const p = svg.createSVGPoint()
      p.x = Number(ring.getAttribute('cx'))
      p.y = Number(ring.getAttribute('cy')) - 26
      const q = p.matrixTransform(ctm)
      return { x: q.x, y: q.y }
    })
    assert.ok(seat, `${label} first gold seat`)
    await page.touchscreen.tap(seat.x, seat.y)
    const sampled = await page.evaluate(async (pre) => {
      const gold = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        if (r.width < 1 && r.height < 1) return null
        return { x: r.x, y: r.y, w: r.width, h: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      }
      const nameOf = (el) => `${el?.tagName || 'none'}.${el?.getAttribute?.('class') || ''}`.replace(/\s+/g, ' ').trim().slice(0, 80)
      const overlap = (a, b) => {
        if (!a || !b) return 0
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        return w > 0 && h > 0 ? w * h : 0
      }
      const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      const cssText = (value) => {
        if (!value || value === 'none' || value === 'normal') return ''
        const first = /^"((?:\\.|[^"\\])*)"/.exec(value)
        return first ? first[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : ''
      }
      const selectorOf = (el) => {
        const tag = el.tagName.toLowerCase()
        const cls = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 4).join('.')
        return cls ? `${tag}.${cls}` : tag
      }
      const lineOf = (el) => {
        if (!el) return null
        const style = getComputedStyle(el)
        const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
        if (!directs.length) return null
        const source = norm(directs.map((child) => child.textContent).join(''))
        const range = document.createRange()
        const host = el.getBoundingClientRect()
        let rendered = ''
        for (const child of directs) {
          const raw = child.textContent
          for (let i = 0; i < raw.length; i += 1) {
            const ch = raw[i]
            if (!ch.trim()) {
              rendered += ch
              continue
            }
            range.setStart(child, i)
            range.setEnd(child, i + 1)
            let painted = false
            for (const bit of range.getClientRects()) {
              if (bit.width <= 0 || bit.height <= 0) continue
              if (bit.right > host.left - 1 && bit.left < host.right + 1 && bit.bottom > host.top - 1 && bit.top < host.bottom + 1) {
                painted = true
                break
              }
            }
            if (painted) rendered += ch
          }
        }
        return {
          name: selectorOf(el),
          overflow: style.overflow,
          scroll: el.scrollWidth,
          client: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
          rendered: norm(rendered),
          source,
        }
      }
      const linesFor = (el) => {
        if (!el) return []
        const host = el.getBoundingClientRect()
        const hostStyle = getComputedStyle(el)
        const pseudos = ['::before', '::after']
          .map((pseudo) => {
            const style = getComputedStyle(el, pseudo)
            const source = cssText(style.content).replace(/\s+/g, ' ').trim()
            if (!source) return null
            const painted =
              style.display !== 'none' &&
              style.visibility !== 'hidden' &&
              Number(style.opacity) > 0 &&
              parseFloat(style.fontSize) > 0 &&
              host.width > 1 &&
              host.height > 1
            return {
              name: `${selectorOf(el)}${pseudo}`,
              overflow: hostStyle.overflow,
              scroll: el.scrollWidth,
              client: el.clientWidth,
              scrollH: el.scrollHeight,
              clientH: el.clientHeight,
              rendered: painted ? source : '',
              source,
            }
          })
          .filter(Boolean)
        if (pseudos.length) return pseudos
        const text = lineOf(el)
        return text ? [text] : []
      }
      const hitOf = (el) => {
        if (!el) return 'missing'
        const rect = el.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) return 'missing'
        const node = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        if (!node) return 'none'
        if (node === el || el.contains(node)) return 'ok'
        return nameOf(node)
      }
      const read = () => {
        const root = document.querySelector('.defend-page')
        const chrome = 'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
        const names = !root
          ? []
          : [...root.querySelectorAll(chrome)]
              .filter((node) => !node.closest('.defend-nw-debug'))
              .filter((node) => {
                const rect = node.getBoundingClientRect()
                const style = getComputedStyle(node)
                return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
              })
              .filter((node) => {
                const style = getComputedStyle(node)
                const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
                const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
                return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow) || (text && gold(style.color))
              })
              .map((node) => nameOf(node))
        const rings = [...document.querySelectorAll('.defend-plant-ground circle')].filter((node) => {
          const rect = node.getBoundingClientRect()
          const style = getComputedStyle(node)
          if (rect.width <= 1 || rect.height <= 1 || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
          return gold(style.stroke) || gold(style.fill) || gold(style.filter)
        })
        const cardEl = document.querySelector('.defend-tower-card')
        const card = box(cardEl)
        const beginEl = document.querySelector('.defend-go')
        const railEl = document.querySelector('.nw-rail .defend-ability[data-type="love"]')
        const candleEl = document.querySelector('button.defend-candle-lamp')
        const lampEl = document.querySelector('.defend-clear-lamp')
        const seats = [...document.querySelectorAll('.defend-plant-ground circle.is-live')].map((el) => ({
          at: `${el.getAttribute('cx')},${el.getAttribute('cy')}`,
          ...box(el),
        }))
        let roadHits = 0
        let roadSamples = 0
        const road = document.querySelector('.defend-road')
        if (road?.getTotalLength && card) {
          const len = road.getTotalLength()
          const svg = road.ownerSVGElement
          const ctm = svg?.getScreenCTM()
          if (ctm) {
            const point = svg.createSVGPoint()
            for (let i = 0; i <= 24; i += 1) {
              const at = road.getPointAtLength((len * i) / 24)
              point.x = at.x
              point.y = at.y
              const q = point.matrixTransform(ctm)
              if (q.x < 1 || q.y < 1 || q.x > innerWidth - 1 || q.y > innerHeight - 1) continue
              roadSamples += 1
              const inside = q.x >= card.left && q.x <= card.right && q.y >= card.top && q.y <= card.bottom
              const top = document.elementFromPoint(q.x, q.y)
              if (inside || top?.closest?.('.defend-tower-card')) roadHits += 1
            }
          }
        }
        const seatCover = seats.reduce((sum, seat) => sum + (overlap(seat, card) > 0 ? 1 : 0), 0)
        const lines = [beginEl, ...document.querySelectorAll('button.defend-new-lamp')].flatMap((el) => linesFor(el))
        return {
          card: card ? 1 : 0,
          gold: names.length + rings.length,
          names,
          ignite: document.querySelectorAll('.defend-plant-ignite').length,
          sprites: document.querySelectorAll('.defend-lamp-sprite').length,
          begin: box(beginEl),
          rail: box(railEl),
          candle: box(candleEl),
          seats,
          hits: {
            begin: hitOf(beginEl),
            rail: hitOf(railEl),
            candle: hitOf(candleEl),
            lamp: hitOf(lampEl),
          },
          cover: {
            roadHits,
            roadSamples,
            seatCover,
            begin: overlap(box(beginEl), card),
            rail: overlap(box(railEl), card),
            candle: overlap(box(candleEl), card),
            lamp: overlap(box(lampEl), card),
          },
          lines,
        }
      }
      const frames = []
      const start = performance.now()
      await new Promise((resolve) => {
        const tick = () => {
          frames.push(read())
          if (performance.now() - start < 400) requestAnimationFrame(tick)
          else resolve()
        }
        requestAnimationFrame(tick)
      })
      return { frames, pre }
    }, before)
    const frames = sampled.frames
    assert.ok(frames.length >= 8, `${label} sampled ${frames.length} frames`)
    const planted = frames.every((frame) => frame.sprites >= 1)
    if (!planted) fail(`checkNwPlantNoCard fail ${label} sprites=0`)
    const cardCounts = [...new Set(frames.map((frame) => frame.card))]
    if (frames.some((frame) => frame.card !== 0)) fail(`checkNwPlantNoCard fail ${label} card=${cardCounts.join('|')}`)
    const goldCounts = [...new Set(frames.map((frame) => frame.gold))]
    const nameLabel = [...new Set(frames.flatMap((frame) => frame.names))].join(' | ') || '(none)'
    if (frames.some((frame) => frame.gold !== 1)) fail(`checkNwPlantNoCard fail ${label} gold=${goldCounts.join('|')} names=${nameLabel}`)
    if (!frames.some((frame) => frame.ignite > 0)) fail(`checkNwPlantNoCard fail ${label} ignite=0`)
    const rawDelta = (now, was) => {
      if (!now && !was) return 0
      if (!now || !was) return null
      return Math.max(Math.abs(now.x - was.x), Math.abs(now.y - was.y), Math.abs(now.w - was.w), Math.abs(now.h - was.h))
    }
    const worst = { begin: 0, rail: 0, candle: 0, seat: 0 }
    for (const frame of frames) {
      for (const key of ['begin', 'rail', 'candle']) {
        const delta = rawDelta(frame[key], before[key])
        if (delta == null) fail(`checkNwPlantNoCard delta ${label} missing ${key}`)
        else worst[key] = Math.max(worst[key], delta)
      }
      for (const seatBox of before.seats) {
        const now = frame.seats.find((item) => item.at === seatBox.at)
        if (!now) continue
        const delta = rawDelta(now, seatBox)
        if (delta != null) worst.seat = Math.max(worst.seat, delta)
      }
      const hit = frame.hits
      if (hit.begin !== 'ok' || hit.rail !== 'ok' || (before.candle && hit.candle !== 'ok') || hit.lamp !== 'ok') {
        fail(`checkNwPlantNoCard hit ${label} begin=${hit.begin} rail=${hit.rail} candle=${hit.candle} lamp=${hit.lamp}`)
      }
      const cover = frame.cover
      if (cover.roadHits > 0 || cover.seatCover > 0 || cover.begin > 0 || cover.rail > 0 || cover.candle > 0) {
        fail(
          `checkNwPlantNoCard cover ${label} road=${cover.roadHits}/${cover.roadSamples} seats=${cover.seatCover} begin=${cover.begin.toFixed(1)} rail=${cover.rail.toFixed(1)} candle=${cover.candle.toFixed(1)}`,
        )
      }
    }
    const fmt = (n) => (n === 0 ? '0' : plantNoCardRound(n).toFixed(1))
    const deltaLine = `checkNwPlantNoCard delta ${label} begin=${fmt(worst.begin)} rail=${fmt(worst.rail)} candle=${fmt(worst.candle)} seat=${fmt(worst.seat)}`
    console.log(deltaLine)
    if (worst.begin > 0.5 || worst.rail > 0.5 || worst.candle > 0.5 || worst.seat > 0.5) fail(deltaLine)
    const logged = new Set()
    let clipped = 0
    const last = frames[frames.length - 1]
    if (!last.lines.length) fail(`checkNwPlantNoCard line ${label} rendered="" source=""`)
    for (const frame of frames) {
      for (const row of frame.lines) {
        const note = `${row.name}|${row.rendered}|${row.source}|${row.scroll}|${row.client}|${row.scrollH}|${row.clientH}`
        if (!logged.has(note)) {
          logged.add(note)
          console.log(
            `checkNwPlantNoCard line ${label} ${row.name} overflow=${row.overflow} scroll=${row.scroll} client=${row.client} scrollH=${row.scrollH} clientH=${row.clientH} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`,
          )
        }
        if (row.rendered !== row.source) fail(`checkNwPlantNoCard line ${label} ${row.name} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`)
        if (row.scroll > row.client + 1 || row.scrollH > row.clientH + 1) clipped += 1
      }
    }
    if (clipped !== 0) fail(`checkNwPlantNoCard clip ${label} clipped=${clipped}`)
    else if (logged.size) console.log(`checkNwPlantNoCard clip ${label} clipped=0`)
    const localFail = problems.some((line) => line.includes(label))
    if (!localFail) {
      await page.waitForTimeout(200)
      const lamp = page.locator('.defend-clear-lamp').first()
      const lampBox = await lamp.boundingBox()
      assert.ok(lampBox, `${label} planted lamp has a tap box`)
      await page.touchscreen.tap(lampBox.x + lampBox.width / 2, lampBox.y + lampBox.height / 2)
      await page.locator('.defend-tower-card').waitFor({ timeout: 3000 })
      const opened = await page.locator('.defend-tower-card').count()
      if (opened !== 1) fail(`checkNwPlantNoCard fail ${label} tap card=${opened}`)
      else console.log(`checkNwPlantNoCard ok ${label} card=0 gold=1`)
    }
    await context.close()
  }

  if (!only) {
    const hardSave = {
      ...SAVE,
      progress: { ...SAVE.progress, easyMode: false, completed: ['ph-road'], dailyDates: ['2026-10-14'] },
    }
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      hasTouch: true,
      isMobile: true,
    })
    await context.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: hardSave },
    )
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`plant-no-card hard ${error}`))
    await page.goto('/?playtest=1')
    await page.getByRole('button', { name: 'Hold the night' }).click()
    await page.locator('.defend-board').waitFor()
    const empty = page.locator('.defend-pad:not(.is-planted)').first()
    assert.equal(await empty.count(), 1, 'Hard has an empty pad to plant')
    const box = await empty.boundingBox()
    assert.ok(box, 'Hard empty pad has a box')
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(200)
    const planted = await page.locator('.defend-pad.is-planted').count()
    const card = await page.locator('.defend-tower-card').count()
    if (planted < 1) fail('checkNwPlantNoCard fail hard plant sprites=0')
    // Hard has no clear-lamp button, so the plant click stays on the pad and the card stays shut.
    if (card !== 0) fail(`checkNwPlantNoCard fail hard plant card=${card}`)
    else console.log('checkNwPlantNoCard hard plant card=0')
    const pad = page.locator('.defend-pad.is-planted').last()
    const padBox = await pad.boundingBox()
    assert.ok(padBox, 'Hard planted lamp has a tap box')
    await page.waitForTimeout(200)
    await page.touchscreen.tap(padBox.x + padBox.width / 2, padBox.y + padBox.height / 2)
    await page.waitForTimeout(200)
    const tapped = await page.locator('.defend-tower-card').count()
    if (tapped !== 1) fail(`checkNwPlantNoCard fail hard tap card=${tapped}`)
    else console.log('checkNwPlantNoCard hard tap card=1')
    await context.close()
  }

  assert.equal(problems.length, 0, problems.join('\n'))
}

/** #968 Easy: a second empty seat moves the only lamp. The hop has to show that move. */
const LAMP_MOVE_SIZES = [
  [375, 667],
  [390, 844],
  [412, 915],
  [768, 1024],
]

async function checkNwLampMoveHop(browser, port, errors) {
  const only = process.env.NW_LAMP_MOVE_SIZE
  const problems = []
  const seen = new Set()
  const fail = (line) => {
    if (seen.has(line)) return
    seen.add(line)
    problems.push(line)
    console.log(line)
  }

  for (const [width, height] of LAMP_MOVE_SIZES) {
    const label = `${width}x${height}`
    if (only && only !== label) continue
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${port}/`,
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
      hasTouch: true,
      isMobile: width < 768,
    })
    await context.addInitScript(
      (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
      { key: STORAGE_KEY, save: SAVE },
    )
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`lamp-move ${label} ${error}`))
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return
      const text = msg.text()
      if (text.includes('Encountered two children with the same key')) return
      errors.push(`lamp-move ${label} ${text}`)
    })
    await page.goto(PLANT_NO_CARD_SEARCH)
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.locator('summary', { hasText: 'Developer' }).click()
    await page.getByRole('button', { name: 'Jump · Night Watch' }).click()
    await page.locator('.defend-board').waitFor()
    if (await page.locator('[data-map-overlay]').count()) {
      await page.locator('[data-map="a2"]').click()
      await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
    }
    await page.locator('.defend-go').waitFor()
    await page.locator('.defend-plant-ground circle.is-first-seat').waitFor()
    await page.locator('[data-type="love"]').click()
    const first = await page.evaluate(() => {
      const svg = document.querySelector('.defend-board')
      const ring = document.querySelector('.defend-plant-ground circle.is-first-seat')
      const ctm = svg?.getScreenCTM()
      if (!svg || !ring || !ctm) return null
      const p = svg.createSVGPoint()
      p.x = Number(ring.getAttribute('cx'))
      p.y = Number(ring.getAttribute('cy')) - 26
      const q = p.matrixTransform(ctm)
      return { x: q.x, y: q.y }
    })
    assert.ok(first, `${label} first gold seat`)
    await page.touchscreen.tap(first.x, first.y)
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.defend-lamp-sprite').length >= 1 &&
        document.querySelectorAll('.defend-pad.is-plant-ignite').length === 0,
      undefined,
      { timeout: 4000 },
    )
    const plan = await page.evaluate(() => {
      const svg = document.querySelector('.defend-board')
      const ctm = svg?.getScreenCTM()
      const pad = document.querySelector('.defend-pad.is-planted')
      const tr = pad?.getAttribute('transform') || ''
      const parsed = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)/.exec(tr)
      if (!svg || !ctm || !parsed) return null
      const ax = Number(parsed[1])
      const ay = Number(parsed[2])
      const screen = (x, y) => {
        const p = svg.createSVGPoint()
        p.x = x
        p.y = y
        const q = p.matrixTransform(ctm)
        return { x: q.x, y: q.y }
      }
      const old = screen(ax, ay)
      const margin = 16
      const onScreen = (point) => point.x > margin && point.y > margin && point.x < innerWidth - margin && point.y < innerHeight - margin
      let best = null
      for (const ring of document.querySelectorAll('.defend-plant-ground circle.is-live')) {
        const cx = Number(ring.getAttribute('cx'))
        const cy = Number(ring.getAttribute('cy'))
        if (Math.hypot(cx - ax, cy - ay) < 8) continue
        const at = screen(cx, cy)
        const lifted = screen(cx, cy - 26)
        let chosen = null
        for (const point of [at, lifted]) {
          if (!onScreen(point)) continue
          const node = document.elementFromPoint(point.x, point.y)
          if (!node?.closest?.('.defend-board')) continue
          if (node.closest('button, a, .nw-rail, .nw-docks, .topbar, .brand')) continue
          chosen = {
            point,
            hit: `${node.tagName}.${node.getAttribute('class') || ''}`.replace(/\s+/g, ' ').trim().slice(0, 80),
          }
          break
        }
        if (!chosen) continue
        const away = Math.hypot(cx - ax, cy - ay)
        if (!best || away > best.away) best = { cx, cy, at, tap: chosen.point, away, hit: chosen.hit }
      }
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      }
      const seats = [...document.querySelectorAll('.defend-plant-ground circle')].map((el) => ({
        at: `${el.getAttribute('cx')},${el.getAttribute('cy')}`,
        ...box(el),
      }))
      return {
        old,
        best,
        pad: { x: ax, y: ay },
        begin: box(document.querySelector('.defend-go')),
        rail: box(document.querySelector('.nw-rail .defend-ability[data-type="love"]')),
        docks: box(document.querySelector('.nw-docks')),
        cont: box(document.querySelector('.defend-continue')),
        candle: box(document.querySelector('button.defend-candle-lamp')),
        seats,
      }
    })
    assert.ok(plan?.best, `${label} second empty seat on screen`)
    await page.evaluate(() => {
      const state = { frames: [], done: false }
      window.__nwLampHopRun = state
      const gold = (value) => {
        const re = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/g
        let match
        while ((match = re.exec(value || ''))) {
          const r = Number(match[1])
          const g = Number(match[2])
          const b = Number(match[3])
          const a = match[4] === undefined ? 1 : Number(match[4])
          if (a >= 0.3 && r > 190 && g > 140 && b < 120 && r > b + 60 && g > b + 30) return true
        }
        return false
      }
      const box = (el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        if (r.width < 1 && r.height < 1) return null
        return { x: r.x, y: r.y, w: r.width, h: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      }
      const center = (rect) => (rect ? { x: rect.left + rect.w / 2, y: rect.top + rect.h / 2 } : null)
      const nameOf = (el) => `${el?.tagName || 'none'}.${el?.getAttribute?.('class') || ''}`.replace(/\s+/g, ' ').trim().slice(0, 80)
      const overlap = (a, b) => {
        if (!a || !b) return 0
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        return w > 0 && h > 0 ? w * h : 0
      }
      const hitOf = (el) => {
        if (!el) return 'absent'
        const rect = el.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) return 'absent'
        const node = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
        if (!node) return 'none'
        if (node.closest?.('[data-lamp-hop], .defend-lamp-hop, .defend-lamp-hop-puff')) return 'hop'
        if (node === el || el.contains(node)) return 'ok'
        return nameOf(node)
      }
      const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim()
      const cssText = (value) => {
        if (!value || value === 'none' || value === 'normal') return ''
        const first = /^"((?:\\.|[^"\\])*)"/.exec(value)
        return first ? first[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : ''
      }
      const selectorOf = (el) => {
        const tag = el.tagName.toLowerCase()
        const cls = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 4).join('.')
        return cls ? `${tag}.${cls}` : tag
      }
      const lineOf = (el) => {
        if (!el) return null
        const style = getComputedStyle(el)
        const directs = [...el.childNodes].filter((child) => child.nodeType === 3 && child.textContent && child.textContent.trim())
        if (!directs.length) return null
        const source = norm(directs.map((child) => child.textContent).join(''))
        const range = document.createRange()
        const host = el.getBoundingClientRect()
        let rendered = ''
        for (const child of directs) {
          const raw = child.textContent
          for (let i = 0; i < raw.length; i += 1) {
            const ch = raw[i]
            if (!ch.trim()) {
              rendered += ch
              continue
            }
            range.setStart(child, i)
            range.setEnd(child, i + 1)
            let painted = false
            for (const bit of range.getClientRects()) {
              if (bit.width <= 0 || bit.height <= 0) continue
              if (bit.right > host.left - 1 && bit.left < host.right + 1 && bit.bottom > host.top - 1 && bit.top < host.bottom + 1) {
                painted = true
                break
              }
            }
            if (painted) rendered += ch
          }
        }
        return {
          name: selectorOf(el),
          overflow: style.overflow,
          scroll: el.scrollWidth,
          client: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
          rendered: norm(rendered),
          source,
        }
      }
      const linesFor = (el) => {
        if (!el) return []
        const hostStyle = getComputedStyle(el)
        const pseudos = ['::before', '::after']
          .map((pseudo) => {
            const style = getComputedStyle(el, pseudo)
            const source = cssText(style.content).replace(/\s+/g, ' ').trim()
            if (!source) return null
            const host = el.getBoundingClientRect()
            const painted =
              style.display !== 'none' &&
              style.visibility !== 'hidden' &&
              Number(style.opacity) > 0 &&
              parseFloat(style.fontSize) > 0 &&
              host.width > 1 &&
              host.height > 1
            return {
              name: `${selectorOf(el)}${pseudo}`,
              overflow: hostStyle.overflow,
              scroll: el.scrollWidth,
              client: el.clientWidth,
              scrollH: el.scrollHeight,
              clientH: el.clientHeight,
              rendered: painted ? source : '',
              source,
            }
          })
          .filter(Boolean)
        if (pseudos.length) return pseudos
        const text = lineOf(el)
        return text ? [text] : []
      }
      const read = () => {
        const root = document.querySelector('.defend-page')
        const chrome =
          'button, .defend-abilities, .defend-boost, .defend-tower-card, .defend-path-pip, .nw-balloon-orb, .defend-wave, .defend-ability-stock'
        const names = !root
          ? []
          : [...root.querySelectorAll(chrome)]
              .filter((node) => !node.closest('.defend-nw-debug'))
              .filter((node) => {
                const rect = node.getBoundingClientRect()
                const style = getComputedStyle(node)
                return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0
              })
              .filter((node) => {
                const style = getComputedStyle(node)
                const text = [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())
                const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => style[`border${side}Width`] !== '0px' && gold(style[`border${side}Color`]))
                return gold(style.backgroundImage) || gold(style.backgroundColor) || border || gold(style.boxShadow) || (text && gold(style.color))
              })
              .map((node) => nameOf(node))
        const rings = [...document.querySelectorAll('.defend-plant-ground circle')].filter((node) => {
          const rect = node.getBoundingClientRect()
          const style = getComputedStyle(node)
          if (rect.width <= 1 || rect.height <= 1 || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
          return gold(style.stroke) || gold(style.fill) || gold(style.filter)
        })
        const hopNodes = [...document.querySelectorAll('[data-lamp-hop], .defend-lamp-hop-art, .defend-lamp-hop-puff circle')]
        for (const node of hopNodes) {
          const style = getComputedStyle(node)
          if (gold(style.stroke) || gold(style.fill) || gold(style.filter) || gold(style.backgroundColor)) names.push(nameOf(node))
        }
        const hopEl = document.querySelector('[data-lamp-hop]')
        const hopBox = box(hopEl)
        const beginEl = document.querySelector('.defend-go')
        const railEl = document.querySelector('.nw-rail .defend-ability[data-type="love"]')
        const railWrap = document.querySelector('.nw-rail')
        const docksEl = document.querySelector('.nw-docks')
        const contEl = document.querySelector('.defend-continue')
        const candleEl = document.querySelector('button.defend-candle-lamp')
        const pad = document.querySelector('.defend-pad.is-planted')
        const parsed = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)/.exec(pad?.getAttribute('transform') || '')
        const pieces = hopNodes.map((node) => box(node)).filter(Boolean)
        const chromeBoxes = [box(beginEl), box(railEl), box(railWrap), box(docksEl), box(contEl)].filter(Boolean)
        let cover = 0
        for (const piece of pieces) {
          for (const other of chromeBoxes) cover = Math.max(cover, overlap(piece, other))
        }
        const seats = [...document.querySelectorAll('.defend-plant-ground circle')].map((el) => ({
          at: `${el.getAttribute('cx')},${el.getAttribute('cy')}`,
          ...box(el),
        }))
        const lines = [beginEl, contEl, ...document.querySelectorAll('button.defend-new-lamp')].flatMap((el) => linesFor(el))
        return {
          hop: center(hopBox),
          hops: hopEl ? 1 : 0,
          gold: names.length + rings.length,
          names,
          card: document.querySelector('.defend-tower-card') ? 1 : 0,
          sprites: document.querySelectorAll('.defend-lamp-sprite').length,
          pad: parsed ? { x: Number(parsed[1]), y: Number(parsed[2]) } : null,
          begin: box(beginEl),
          rail: box(railEl),
          docks: box(docksEl),
          cont: box(contEl),
          candle: box(candleEl),
          seats,
          cover,
          hits: {
            begin: hitOf(beginEl),
            rail: hitOf(railEl),
            docks: hitOf(docksEl),
            cont: hitOf(contEl),
            candle: hitOf(candleEl),
          },
          lines,
        }
      }
      const start = performance.now()
      const tick = () => {
        state.frames.push(read())
        if (performance.now() - start < 700) requestAnimationFrame(tick)
        else state.done = true
      }
      tick()
    })
    await page.touchscreen.tap(plan.best.tap.x, plan.best.tap.y)
    await page.waitForFunction(() => window.__nwLampHopRun && window.__nwLampHopRun.done, undefined, { timeout: 4000 })
    const frames = await page.evaluate(() => window.__nwLampHopRun.frames)
    const dist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity)
    const last = frames[frames.length - 1]
    const moved = last?.pad && last.pad.x === plan.best.cx && last.pad.y === plan.best.cy ? 1 : 0
    const hopFrames = frames.filter((frame) => frame.hop)
    if (!hopFrames.length) {
      fail(`checkNwLampMoveHop fail ${label} hop=0 moved=${moved}`)
      await context.close()
      continue
    }
    if (moved !== 1) fail(`checkNwLampMoveHop fail ${label} lamp=${last?.pad ? `${last.pad.x},${last.pad.y}` : 'none'} seat=${plan.best.cx},${plan.best.cy}`)
    if (frames.some((frame) => frame.card !== 0)) fail(`checkNwLampMoveHop fail ${label} card=1`)
    const goldCounts = [...new Set(frames.map((frame) => frame.gold))]
    const nameLabel = [...new Set(frames.flatMap((frame) => frame.names))].join(' | ') || '(none)'
    if (frames.some((frame) => frame.gold !== 1)) fail(`checkNwLampMoveHop fail ${label} gold=${goldCounts.join('|')} names=${nameLabel}`)
    const firstHop = hopFrames[0].hop
    const endHop = hopFrames[hopFrames.length - 1].hop
    const span = dist(plan.old, plan.best.at)
    const traveled = dist(firstHop, endHop)
    if (dist(firstHop, plan.old) > 16) fail(`checkNwLampMoveHop fail ${label} start=${dist(firstHop, plan.old).toFixed(1)}`)
    if (dist(endHop, plan.best.at) > 16) fail(`checkNwLampMoveHop fail ${label} end=${dist(endHop, plan.best.at).toFixed(1)}`)
    if (!(traveled > span * 0.55)) fail(`checkNwLampMoveHop fail ${label} travel=${traveled.toFixed(1)} span=${span.toFixed(1)}`)
    if (hopFrames.length < 3) fail(`checkNwLampMoveHop fail ${label} frames=${hopFrames.length}`)
    const rawDelta = (now, was) => {
      if (!now && !was) return 0
      if (!now || !was) return null
      return Math.max(Math.abs(now.x - was.x), Math.abs(now.y - was.y), Math.abs(now.w - was.w), Math.abs(now.h - was.h))
    }
    const worst = { begin: 0, rail: 0, docks: 0, cont: 0, candle: 0, seat: 0 }
    for (const frame of frames) {
      for (const key of ['begin', 'rail', 'docks', 'cont', 'candle']) {
        const delta = rawDelta(frame[key], plan[key])
        if (delta == null) fail(`checkNwLampMoveHop delta ${label} missing ${key}`)
        else worst[key] = Math.max(worst[key], delta)
      }
      for (const seatBox of plan.seats) {
        const now = frame.seats.find((item) => item.at === seatBox.at)
        if (!now) continue
        const delta = rawDelta(now, seatBox)
        if (delta != null) worst.seat = Math.max(worst.seat, delta)
      }
      const hit = frame.hits
      if (hit.begin === 'hop' || hit.rail === 'hop' || hit.docks === 'hop' || hit.cont === 'hop' || hit.candle === 'hop') {
        fail(`checkNwLampMoveHop hit ${label} begin=${hit.begin} rail=${hit.rail} docks=${hit.docks} cont=${hit.cont} candle=${hit.candle}`)
      }
      if (hit.begin !== 'ok' || hit.rail !== 'ok') {
        fail(`checkNwLampMoveHop hit ${label} begin=${hit.begin} rail=${hit.rail} docks=${hit.docks} cont=${hit.cont} candle=${hit.candle}`)
      }
      if (hit.docks !== 'ok' && hit.docks !== 'absent') {
        fail(`checkNwLampMoveHop hit ${label} begin=${hit.begin} rail=${hit.rail} docks=${hit.docks} cont=${hit.cont} candle=${hit.candle}`)
      }
      if (hit.cont !== 'ok' && hit.cont !== 'absent') {
        fail(`checkNwLampMoveHop hit ${label} begin=${hit.begin} rail=${hit.rail} docks=${hit.docks} cont=${hit.cont} candle=${hit.candle}`)
      }
      if (plan.candle && hit.candle !== 'ok') {
        fail(`checkNwLampMoveHop hit ${label} begin=${hit.begin} rail=${hit.rail} docks=${hit.docks} cont=${hit.cont} candle=${hit.candle}`)
      }
      if (frame.cover > 0) fail(`checkNwLampMoveHop cover ${label} overlap=${frame.cover.toFixed(1)}`)
    }
    const fmt = (n) => (n === 0 ? '0' : n.toFixed(1))
    const deltaLine = `checkNwLampMoveHop delta ${label} begin=${fmt(worst.begin)} rail=${fmt(worst.rail)} docks=${fmt(worst.docks)} cont=${fmt(worst.cont)} candle=${fmt(worst.candle)} seat=${fmt(worst.seat)}`
    console.log(deltaLine)
    if (worst.begin > 0.5 || worst.rail > 0.5 || worst.docks > 0.5 || worst.cont > 0.5 || worst.candle > 0.5 || worst.seat > 0.5) fail(deltaLine)
    const logged = new Set()
    let clipped = 0
    if (!last?.lines?.length) fail(`checkNwLampMoveHop line ${label} rendered="" source=""`)
    for (const frame of frames) {
      for (const row of frame.lines) {
        const note = `${row.name}|${row.rendered}|${row.source}|${row.scroll}|${row.client}|${row.scrollH}|${row.clientH}`
        if (!logged.has(note)) {
          logged.add(note)
          console.log(
            `checkNwLampMoveHop line ${label} ${row.name} overflow=${row.overflow} scroll=${row.scroll} client=${row.client} scrollH=${row.scrollH} clientH=${row.clientH} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`,
          )
        }
        if (row.rendered !== row.source) fail(`checkNwLampMoveHop line ${label} ${row.name} rendered=${JSON.stringify(row.rendered)} source=${JSON.stringify(row.source)}`)
        if (row.scroll > row.client + 1 || row.scrollH > row.clientH + 1) clipped += 1
      }
    }
    if (clipped !== 0) fail(`checkNwLampMoveHop clip ${label} clipped=${clipped}`)
    else if (logged.size) console.log(`checkNwLampMoveHop clip ${label} clipped=0`)
    const localFail = problems.some((line) => line.includes(label))
    if (!localFail) console.log(`checkNwLampMoveHop ok ${label} hop=1 gold=1`)
    await context.close()
  }

  assert.equal(problems.length, 0, problems.join('\n'))
}


export async function checkPhoneFixes() {
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
  await server.listen()
  const address = server.httpServer?.address()
  const port = address && typeof address === 'object' ? address.port : 0
  assert.ok(port > 0, '1.4.478 phone server has a port')
  const browser = await launchBrowser()
  const errors = []
  try {
    if (process.env.NR905_ONLY === '1') {
      await checkNightRun905(browser, port, errors)
      return
    }
    if (process.env.NW_LEAK_ONLY === '1') {
      await checkLeakBanner(browser, port, errors)
      assert.equal(errors.join('\n'), '', '1.4.565 leak banner nights stay free of console errors')
      return
    }
    if (process.env.NW_COMPACT_ONLY === '1') {
      await checkCompactLampCard(browser, port, errors)
      assert.equal(errors.join('\n'), '', '1.4.574 compact lamp card nights stay free of console errors')
      return
    }
    if (process.env.GEM_HINT_ONLY === '1') {
      await checkGemHintSlot(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'hint slot nights stay free of console errors')
      return
    }
    if (process.env.EASY_MATCH_BOARD_ONLY === '1') {
      await checkEasyMatchBoardLayout(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'easy match board layout nights stay free of console errors')
      return
    }
    if (process.env.EASY_MATCH_STARS_ONLY === '1') {
      await checkMatchStarsThresholds(errors)
      await checkEasyMatchStars(browser, port, errors)
      await checkEasyMatchHomeStars(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'easy match stars nights stay free of console errors')
      return
    }
    if (process.env.NW_TABLET_BEGIN_ONLY === '1') {
      await checkTabletBeginGold(browser, port, errors)
      assert.equal(errors.join('\n'), '', '1.4.577 tablet Begin nights stay free of console errors')
      return
    }
    if (process.env.NW_OFFTOP_ONLY === '1') {
      await checkLampGlyph(browser, port, errors)
      assert.equal(errors.join('\n'), '', '1.4.578 off-top glyph nights stay free of console errors')
      return
    }
    if (process.env.EASY_ONE_GOLD_ONLY === '1') {
      await checkEasyOneGold(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'easy one-gold screens stay free of console errors')
      return
    }
    if (process.env.NW_DOCK_GOLD_ONLY === '1') {
      await checkNwDockGold(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'dock gold nights stay free of console errors')
      return
    }
    if (process.env.NW_TYPE_LABEL_ONLY === '1') {
      await checkNwTypeLabelChrome(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'type label nights stay free of console errors')
      return
    }
    if (process.env.NW_MAP05_RING_ONLY === '1') {
      await checkMap05CamOffRing(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'map05 camera-off ring nights stay free of console errors')
      return
    }
    if (process.env.NW_PLANT_IGNITE_ONLY === '1') {
      await checkNwPlantIgnite(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'plant ignite nights stay free of console errors')
      return
    }
    if (process.env.NW_ROUND_CHEER_ONLY === '1') {
      await checkNwRoundCheer(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'round cheer nights stay free of console errors')
      return
    }
    if (process.env.NW_WAVE_SURVIVED_ONLY === '1') {
      await checkNwWaveSurvivedClear(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'wave survived banner nights stay free of console errors')
      return
    }
    if (process.env.NW_PLANT_NO_CARD_ONLY === '1') {
      await checkNwPlantNoCard(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'plant no-card nights stay free of console errors')
      return
    }
    if (process.env.NW_LAMP_MOVE_ONLY === '1') {
      await checkNwLampMoveHop(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'lamp move hop nights stay free of console errors')
      return
    }
    if (process.env.NW_CANDLE_NAME_ONLY === '1') {
      await checkNwCandleName(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'candle name nights stay free of console errors')
      return
    }
    if (process.env.NW_PLANT_RING_ONCE_ONLY === '1') {
      await checkNwPlantRingOnce(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'plant ring once nights stay free of console errors')
      return
    }
    if (process.env.NW_STRIP_WORDS_ONLY === '1') {
      await checkNwStripWords(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'strip words nights stay free of console errors')
      return
    }
    if (process.env.GEM_SIGHT_CUE_ONLY === '1') {
      await checkGemSightCue(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'gem sight cue nights stay free of console errors')
      return
    }
    if (process.env.NW_SPEND_ON_SCREEN_ONLY === '1') {
      await checkNwSpendOnScreen(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'nw spend on screen nights stay free of console errors')
      return
    }
    if (process.env.NW_LOVE_CHIP_ONLY === '1') {
      await checkNwLoveChip(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'nw love chip nights stay free of console errors')
      return
    }
    if (process.env.NW_UNLOCK_TOAST_ONLY === '1') {
      await checkNwUnlockToastBanner(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'nw unlock toast banner nights stay free of console errors')
      return
    }
    if (process.env.NW_WAVE_BANNER_RAIL_ONLY === '1') {
      await checkNwWaveBannerRailClear(browser, port, errors)
      await checkNwWaveBannerHoldMutations(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'nw wave banner rail nights stay free of console errors')
      return
    }
    if (process.env.NW_LAMP_STACK_ONLY === '1') {
      await checkNwLampStackClear(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'nw lamp stack nights stay free of console errors')
      return
    }
    if (process.env.EASY_WIN_PRAISE_ONLY === '1') {
      await checkEasyWinPraise(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'easy win praise nights stay free of console errors')
      return
    }
    if (process.env.DIG_WIN_READABLE_ONLY === '1') {
      await checkDigWinReadable(browser, port, errors)
      assert.equal(errors.join('\n'), '', 'dig win readable nights stay free of console errors')
      return
    }
    if (process.env.NW_GLYPH_ONLY === '1' || process.env.NW_LABEL_ONLY === '1') {
      await checkLampGlyph(browser, port, errors)
      assert.equal(errors.join('\n'), '', '1.4.566 glyph nights stay free of console errors')
      return
    }
    await checkEasyOneGold(browser, port, errors)
    await checkGemHintSlot(browser, port, errors)
    await checkEasyMatchBoardLayout(browser, port, errors)
    await checkMatchStarsThresholds(errors)
    await checkEasyMatchStars(browser, port, errors)
    await checkEasyMatchHomeStars(browser, port, errors)
    await checkTabletBeginGold(browser, port, errors)
    await checkNightRun905(browser, port, errors)
    await checkLampGlyph(browser, port, errors)
    await checkCompactLampCard(browser, port, errors)
    await checkNwDockGold(browser, port, errors)
    await checkNwTypeLabelChrome(browser, port, errors)
    await checkMap05CamOffRing(browser, port, errors)
    await checkNwPlantIgnite(browser, port, errors)
    await checkNwRoundCheer(browser, port, errors)
    await checkNwWaveSurvivedClear(browser, port, errors)
    await checkNwPlantNoCard(browser, port, errors)
    await checkNwLampMoveHop(browser, port, errors)
    await checkNwCandleName(browser, port, errors)
    await checkNwPlantRingOnce(browser, port, errors)
    await checkNwStripWords(browser, port, errors)
    await checkDigWinReadable(browser, port, errors)
    await checkGemSightCue(browser, port, errors)
    await checkNwSpendOnScreen(browser, port, errors)
    await checkNwLoveChip(browser, port, errors)
    await checkNwUnlockToastBanner(browser, port, errors)
    await checkNwWaveBannerRailClear(browser, port, errors)
    await checkNwWaveBannerHoldMutations(browser, port, errors)
    await checkNwLampStackClear(browser, port, errors)
    if (process.env.NW_MAP_NOTE_ONLY !== '1') {
    for (const [width, height] of WIDTHS) {
      const context = await browser.newContext({
        baseURL: `http://127.0.0.1:${port}/`,
        viewport: { width, height },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
      })
      await context.addInitScript(
        (payload) => localStorage.setItem(payload.key, JSON.stringify(payload.save)),
        { key: STORAGE_KEY, save: SAVE },
      )
      const page = await context.newPage()
      page.on('pageerror', (error) => errors.push(`${width} ${error}`))
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`${width} ${msg.text()}`)
      })
      await openNight(page)
      await noScroll(page, `1.4.478 map sheet at ${width}`)
      const locked = page.locator('[data-map-locked="yes"]')
      assert.equal(await locked.count(), 5, `1.4.478 ${width} locks every map after Silver City`)
      const reasons = []
      for (let index = 0; index < 5; index += 1) {
        const reason = locked.nth(index).locator('[data-map-reason]')
        const text = (await reason.innerText()).replace(/\s+/g, ' ').trim()
        assert.equal(text.startsWith('Beat round 8 on ') && text.endsWith(' to unlock'), true, `1.4.478 ${width} lock line ${text}`)
        reasons.push(text)
        const seen = await reason.evaluate((node) => {
          const rect = node.getBoundingClientRect()
          return {
            clipped: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1,
            inView:
              rect.width > 8 &&
              rect.height > 8 &&
              rect.top >= -1 &&
              rect.left >= -1 &&
              rect.right <= window.innerWidth + 1 &&
              rect.bottom <= window.innerHeight + 1,
          }
        })
        assert.equal(seen.clipped, false, `1.4.478 ${width} reason is fully visible: ${text}`)
        assert.equal(seen.inView, true, `1.4.478 ${width} reason is on screen: ${text}`)
      }
      assert.equal(new Set(reasons).size, reasons.length, `1.4.478 ${width} each locked map has its own reason`)
      const overlap = await page.locator('[data-map-pick] button').evaluateAll((nodes) => {
        const boxes = nodes.map((node) => node.getBoundingClientRect())
        for (let i = 0; i < boxes.length; i += 1) {
          for (let j = i + 1; j < boxes.length; j += 1) {
            const a = boxes[i]
            const b = boxes[j]
            const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left)
            const tall = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
            if (wide > 1 && tall > 1) return true
          }
        }
        return false
      })
      assert.equal(overlap, false, `1.4.478 ${width} map pills do not cover each other`)
      await page.locator('[data-map="a2"]').click()
      await page.locator('[data-map-overlay]').waitFor({ state: 'detached' })
      await page.locator('#defend-plant-first').waitFor()
      await assertHeavenClear(
        page,
        `plant at ${width}x${height}`,
        height === 915 || height === 667 || height === 844 || (width === 768 && height === 1024)
          ? `nw-heaven-clear-${width}`
          : '',
      )
      await assertSparksStack(page, `plant at ${width}x${height}`)
      const reached = await page.evaluate(() => {
        const road = document.querySelector('.defend-board')
        if (!road) return false
        const box = road.getBoundingClientRect()
        const node = document.elementFromPoint(box.x + box.width * 0.42, box.y + box.height * 0.45)
        return Boolean(node?.closest?.('.defend-board')) && !node?.closest?.('[data-map-overlay]')
      })
      assert.equal(reached, true, `1.4.478 ${width} a pick clears the panel and taps reach the map`)
      await noScroll(page, `1.4.478 after the pick at ${width}`)

      await plantFour(page)
      await page.locator('.defend-go').click()
      await page.locator('.defend-page.is-easy-tap').waitFor()
      await assertHeavenClear(page, `wave at ${width}x${height}`)
      await assertReadoutClear(page, `wave at ${width}x${height}`)
      let beside = null
      const started = Date.now()
      while (Date.now() - started < 30_000 && !beside) {
        beside = await page.evaluate(findWalker, true)
        if (!beside) await page.waitForTimeout(200)
      }
      assert.ok(beside, `1.4.478 ${width} a walker stands in a lamp ring beside the icon`)
      await tapWalker(page, beside, `1.4.478 ${width} walker beside the lamp`)
      const iconAt = await page.evaluate(() => {
        const lamps = [...document.querySelectorAll('[data-lamp-icon]')]
        for (const lamp of lamps) {
          const box = lamp.getBoundingClientRect()
          if (box.width < 8 || box.height < 8) continue
          const x = box.x + box.width / 2
          const y = box.y + box.height / 2
          const node = document.elementFromPoint(x, y)
          if (node?.closest?.('[data-lamp-icon]') === lamp) return { x, y, id: lamp.getAttribute('data-clear-lamp') }
        }
        const first = lamps[0]
        const box = first?.getBoundingClientRect()
        const x = box ? box.x + box.width / 2 : 0
        const y = box ? box.y + box.height / 2 : 0
        const node = document.elementFromPoint(x, y)
        return {
          x,
          y,
          id: '',
          miss: `${node?.tagName ?? 'none'}.${node?.className?.toString?.() ?? ''}`.slice(0, 80),
        }
      })
      assert.ok(iconAt?.id, `1.4.478 ${width} the icon tap lands on the lamp (${iconAt?.miss ?? 'none'})`)
      await page.mouse.click(iconAt.x, iconAt.y)
      await page.locator('.defend-tower-card').waitFor()
      let outside = null
      const cardStarted = Date.now()
      while (Date.now() - cardStarted < 8_000 && !outside) {
        outside = await page.evaluate(findWalker, false)
        if (!outside) await page.waitForTimeout(200)
      }
      assert.ok(outside, `1.4.478 ${width} a walker outside the open card can be tapped`)
      await tapWalker(page, outside, `1.4.478 ${width} walker outside the card`)
      await page.locator(`[data-clear-lamp="${iconAt.id}"]`).click({ force: true })
      await page.locator('.defend-tower-card').waitFor({ state: 'detached' })

      await page.locator('.defend-page.is-boost').waitFor({ timeout: 70_000 })
      await noScroll(page, `1.4.478 clear bar at ${width}`)
      await assertHeavenClear(page, `round clear at ${width}x${height}`)
      await assertReadoutClear(page, `round clear at ${width}x${height}`)
      const sparks = await page.locator('.nw-balloon').getAttribute('aria-label')
      const sparkCount = Number((sparks ?? '').replace(/[^\d]/g, '') || '0')
      assert.ok(sparkCount < 5, `1.4.478 ${width} round 1 leaves fewer than 5 sparks (saw ${sparkCount})`)
      const before = await buttonRects(page)
      assert.ok(before.length >= 3, `1.4.478 ${width} the clear bar has its buttons`)
      await page.locator('[data-new-lamp="yes"]').click()
      await page.locator('[data-clear-note="yes"]').waitFor()
      const note = (await page.locator('.defend-clear-note').innerText()).trim()
      assert.match(note, /^Need \d+ sparks$/, `1.4.478 ${width} the clear bar says ${note}`)
      const noteBox = await page.locator('.defend-clear-note').boundingBox()
      assert.ok(noteBox && noteBox.y >= -1 && noteBox.x >= -1, `1.4.478 ${width} the spark note is on screen`)
      const after = await buttonRects(page)
      assert.equal(after.length, before.length, `1.4.478 ${width} the clear bar keeps its buttons`)
      for (const was of before) {
        const now = after.find((item) => item.name === was.name)
        assert.ok(now, `1.4.478 ${width} still has ${was.name}`)
        assert.ok(Math.abs(now.x - was.x) <= 1 && Math.abs(now.y - was.y) <= 1, `1.4.478 ${width} ${was.name} stays put`)
        assert.ok(Math.abs(now.w - was.w) <= 1 && Math.abs(now.h - was.h) <= 1, `1.4.478 ${width} ${was.name} keeps its size`)
      }
      await noScroll(page, `1.4.478 spark note at ${width}`)
      await context.close()
    }
    await check792bPlant(browser, port, errors)
    await check792bPlantCard(browser, port, errors)
    await check768CamOffEasyDragGuard(browser, port, errors)
    await check768WalkerTapProbe(browser, port, errors)
    await check868Map04HudWalkerTap(browser, port, errors)
    await check868HudStrip(browser, port, errors)
    await check792bWave(browser, port, errors)
    await check792bSurvived(browser, port, errors, 375, 667)
    await check792bSurvived(browser, port, errors, 390, 844)
    }
    await checkMapNote(browser, port, errors)
    await checkLeakBanner(browser, port, errors)
    await checkEasyWinPraise(browser, port, errors)
    assert.equal(errors.join('\n'), '', '1.4.478 phone nights stay free of console errors')
  } finally {
    await browser.close()
    await server.close()
  }
  console.log('check-phone-fixes: ok')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await checkPhoneFixes()
  const scoped = ['NW_LEAK_ONLY', 'NW_GLYPH_ONLY', 'NW_MAP_NOTE_ONLY', 'NW_LABEL_ONLY', 'NW_COMPACT_ONLY', 'GEM_HINT_ONLY', 'EASY_MATCH_BOARD_ONLY', 'EASY_MATCH_STARS_ONLY', 'NW_TABLET_BEGIN_ONLY', 'NW_OFFTOP_ONLY', 'NW_DOCK_GOLD_ONLY', 'EASY_ONE_GOLD_ONLY', 'NW_TYPE_LABEL_ONLY', 'NW_MAP05_RING_ONLY', 'NW_PLANT_IGNITE_ONLY', 'NW_ROUND_CHEER_ONLY', 'NW_WAVE_SURVIVED_ONLY', 'NW_PLANT_NO_CARD_ONLY', 'NW_LAMP_MOVE_ONLY', 'NW_CANDLE_NAME_ONLY', 'NW_PLANT_RING_ONCE_ONLY', 'GEM_SIGHT_CUE_ONLY', 'NW_SPEND_ON_SCREEN_ONLY', 'NW_LOVE_CHIP_ONLY', 'NW_UNLOCK_TOAST_ONLY', 'NW_WAVE_BANNER_RAIL_ONLY', 'NW_LAMP_STACK_ONLY', 'EASY_WIN_PRAISE_ONLY', 'DIG_WIN_READABLE_ONLY'].some((name) => process.env[name] === '1')
  if (!scoped) {
    // 1.4.567 (#843): the City scans job runs this file, so the Lock In check rides along. A miss fails the job.
    await import('./check-lockin-843.mjs')
    console.log('check-lockin-843 ok')
  }
}
