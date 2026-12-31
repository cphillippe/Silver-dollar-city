#!/usr/bin/env node
/**
 * Night Run Quest mode: phone maze still plays, PWA files exist, mocked WebXR boots.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const manifest = JSON.parse(readFileSync(join(root, 'public/night-run/manifest.webmanifest'), 'utf8'))
assert.equal(manifest.name, 'Night Run')
assert.equal(manifest.display, 'standalone')
assert.match(manifest.start_url, /quest=1/)
assert.ok(manifest.icons.some((icon) => icon.sizes === '192x192'))
assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'))
assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'))
for (const rel of [
  'public/night-run/quest.js',
  'public/night-run/sw.js',
  'public/night-run/privacy.html',
  'public/night-run/icons/icon-192.png',
  'public/night-run/icons/icon-512.png',
  'public/night-run/icons/icon-512-maskable.png',
  'docs/quest-store/README.md',
  'docs/quest-store/assetlinks.template.json',
  'scripts/quest-pwa.mjs',
]) {
  assert.equal(existsSync(join(root, rel)), true, rel)
}

const privacy = readFileSync(join(root, 'public/night-run/privacy.html'), 'utf8')
assert.match(privacy, /Privacy Policy/)
assert.match(privacy, /nightrun\.journal\.v1/)
assert.match(privacy, /nightrun\.progress\.v1/)
assert.match(privacy, /does not send gameplay data/)

const night = readFileSync(join(root, 'public/night-run/index.html'), 'utf8')
assert.match(night, /rel="manifest" href="manifest.webmanifest"/)
assert.match(night, /quest\.js/)
assert.match(night, /serviceWorker\.register\('\.\/sw\.js'/)
assert.match(night, /script-src 'self'/)
assert.doesNotMatch(night, /id="questVr"/, 'Play in Quest button is injected only after WebXR probe')

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const address = server.httpServer?.address()
const port = address && typeof address === 'object' ? address.port : 0
assert.ok(port > 0)

const browser = await chromium.launch()
try {
  const phone = await browser.newPage({ viewport: { width: 375, height: 667 } })
  const phoneErrors = []
  phone.on('pageerror', (error) => phoneErrors.push(String(error)))
  await phone.goto(`http://127.0.0.1:${port}/night-run/index.html`)
  await phone.waitForFunction(() => window.NR && window.NR.S)
  assert.equal(await phone.locator('#questVr').count(), 0, 'phone Night Run hides Play in Quest')
  await phone.locator('#go').click()
  await phone.waitForTimeout(300)
  const painted = await phone.locator('#view').evaluate((canvas) => canvas.toDataURL().length)
  assert.ok(painted > 8000, `phone maze canvas looks drawn (${painted})`)
  assert.deepEqual(phoneErrors, [])
  await phone.close()

  const vr = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const vrErrors = []
  vr.on('pageerror', (error) => vrErrors.push(String(error)))
  await vr.addInitScript(() => {
    const session = {
      visibilityState: 'visible',
      renderState: {},
      inputSources: [],
      addEventListener() {},
      updateRenderState() {},
      requestReferenceSpace: async () => ({}),
      requestAnimationFrame() { return 1 },
      end: async () => {},
    }
    window.__QUEST_MOCK_SESSION = session
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: async (mode) => mode === 'immersive-vr',
        requestSession: async () => session,
      },
    })
  })
  await vr.goto(`http://127.0.0.1:${port}/night-run/index.html?quest=mock`)
  await vr.waitForFunction(() => window.NR && window.NR.S && window.QUEST)
  await vr.locator('#questVr').waitFor({ timeout: 5000 })
  assert.equal(await vr.locator('#questVr').textContent(), 'Play in Quest')
  await vr.locator('#questVr').click()
  await vr.waitForFunction(() => window.QUEST && window.QUEST.active)
  const moved = await vr.evaluate(() => {
    const s = window.NR.S
    s.paused = false
    s.px = 13.5
    s.py = 13.5
    s.x = 13
    s.y = 13
    const before = s.px
    window.QUEST.tryMove(0.2, 0)
    const afterOpen = s.px
    s.px = 13.5
    s.py = 13.5
    window.QUEST.tryMove(-20, 0)
    return { before, afterOpen, blocked: s.px }
  })
  assert.ok(moved.afterOpen > moved.before, 'Quest locomotion moves in an open corridor')
  assert.ok(moved.blocked > 12, 'Quest locomotion cannot walk through maze walls')
  assert.deepEqual(vrErrors, [])
  await vr.close()
} finally {
  await browser.close()
  await server.close()
}

console.log('check-quest-vr: ok')
