#!/usr/bin/env node
/**
 * Scoped check runner — thin hops use a subset; `npm test` still runs all.
 * Usage: node scripts/run-checks.mjs <scope>
 * Scopes: all | quick | core | dig | arcade | city | commerce | css | juice
 * quick = browser-free checks + check-city static asserts (CITY_SKIP_SIMS=1, set only here). npm test and CI run `all`.
 * Phone Easy play-through is `npm run test:e2e` (not a scope here).
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const strip = ['--experimental-strip-types']

/** @type {Record<string, { embed?: boolean, checks: Array<string | { script: string, env?: Record<string, string> }> }>} */
const SCOPES = {
  // Full suite (same order as historical npm test)
  all: {
    embed: true,
    checks: [
      { script: 'check-dates.mjs', env: { TZ: 'America/Chicago' } },
      { script: 'check-dates.mjs', env: { TZ: 'UTC' } },
      'check-progress.mjs',
      'check-save.mjs',
      'check-quick-review.mjs',
      'check-learning.mjs',
      'check-packs.mjs',
      'check-gem-search.mjs',
      'check-gem-jar.mjs',
      'check-why-blast.mjs',
      'check-lockin-843.mjs',
      'check-father-run.mjs',
      'check-road-maze.mjs',
      'check-maze-drag-live.mjs',
      'check-claim-merge.mjs',
      'check-source-dig.mjs',
      'check-story-snap.mjs',
      'check-debug-plays.mjs',
      'check-panel-blast.mjs',
      'check-android-shell.mjs',
      'check-home-porch.mjs',
      'check-city-scans.mjs',
      'check-phone-fixes.mjs',
      'check-incense-lamps.mjs',
      'check-commerce.mjs',
      'check-play-shop.mjs',
      'check-founders-lamp.mjs',
      'check-launch-809.mjs',
      'check-share-card.mjs',
    ],
  },
  // Fast static checks for pre-PR use. The only scope that sets CITY_SKIP_SIMS; `all` runs every sim.
  quick: {
    embed: true,
    checks: [
      { script: 'check-dates.mjs', env: { TZ: 'America/Chicago' } },
      { script: 'check-dates.mjs', env: { TZ: 'UTC' } },
      'check-progress.mjs',
      'check-save.mjs',
      'check-learning.mjs',
      'check-packs.mjs',
      'check-gem-search.mjs',
      'check-why-blast.mjs',
      'check-father-run.mjs',
      'check-road-maze.mjs',
      'check-claim-merge.mjs',
      'check-source-dig.mjs',
      'check-debug-plays.mjs',
      'check-panel-blast.mjs',
      'check-android-shell.mjs',
      'check-commerce.mjs',
      'check-share-card.mjs',
      { script: 'check-city.mjs', env: { CITY_SKIP_SIMS: '1' } },
    ],
  },
  // Save / progress / learning / dates — no arcade or city mega-check
  core: {
    embed: true,
    checks: [
      { script: 'check-dates.mjs', env: { TZ: 'America/Chicago' } },
      { script: 'check-dates.mjs', env: { TZ: 'UTC' } },
      'check-progress.mjs',
      'check-save.mjs',
      'check-quick-review.mjs',
      'check-learning.mjs',
    ],
  },
  // Dig content packs + source-dig + pack catalog
  dig: {
    embed: true,
    checks: ['check-packs.mjs', 'check-source-dig.mjs'],
  },
  // Arcade / Match-adjacent play modes (skips check-city 2.8k)
  arcade: {
    embed: true,
    checks: [
      'check-gem-search.mjs',
      'check-gem-jar.mjs',
      'check-why-blast.mjs',
      'check-lockin-843.mjs',
      'check-father-run.mjs',
      'check-road-maze.mjs',
      'check-claim-merge.mjs',
      'check-panel-blast.mjs',
      'check-debug-plays.mjs',
    ],
  },
  // City map / lots / mind-map (expensive alone)
  city: {
    embed: true,
    checks: ['check-city-scans.mjs', 'check-phone-fixes.mjs', 'check-incense-lamps.mjs'],
  },
  // Store/ads/support locks (stores PARKED — still validates parked state)
  commerce: {
    embed: true,
    checks: ['check-commerce.mjs', 'check-share-card.mjs'],
  },
  // CSS peels: scripts that readFileSync index.css (and match sheet after peel)
  // CSS peels: checks that readAppCss / assert peeled selectors (commerce tip-drift stays in commerce scope)
  css: {
    embed: false,
    checks: [
      'check-claim-merge.mjs',
      'check-road-maze.mjs',
      'check-gem-search.mjs',
      'check-gem-jar.mjs',
      'check-debug-plays.mjs',
    ],
  },
  // Alias: Match / Support juice hops
  juice: {
    embed: false,
    checks: ['check-claim-merge.mjs', 'check-gem-search.mjs', 'check-gem-jar.mjs'],
  },
}

function run(cmd, args, env = {}) {
  const result = spawnSync(cmd, args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  })
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

const scopeName = (process.argv[2] || 'all').toLowerCase()
const scope = SCOPES[scopeName]
if (!scope) {
  console.error(
    `Unknown scope "${scopeName}". Use one of: ${Object.keys(SCOPES).join(', ')}`,
  )
  process.exit(2)
}

console.log(`run-checks: scope=${scopeName}`)

// The version label the app shows must be the version package.json ships.
const appVersion = /export const APP_VERSION = '([^']+)'/.exec(readFileSync(join(root, 'src/config/app.ts'), 'utf8'))?.[1]
const pkgVersion = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
if (scopeName === 'all' || scopeName === 'core' || scopeName === 'quick') {
  if (appVersion !== pkgVersion) {
    console.error(`run-checks: APP_VERSION ${appVersion} !== package.json version ${pkgVersion}`)
    process.exit(1)
  }
}

if (scope.embed) {
  run(process.execPath, [join(root, 'scripts/embed-packs.mjs')])
}

const timings = []
for (const item of scope.checks) {
  const script = typeof item === 'string' ? item : item.script
  const env = typeof item === 'string' ? {} : item.env || {}
  console.log(`→ ${script}${env.TZ ? ` (TZ=${env.TZ})` : ''}${env.CITY_SKIP_SIMS ? ' (no sims)' : ''}`)
  const t0 = Date.now()
  run(process.execPath, [...strip, join(root, 'scripts', script)], env)
  const secs = (Date.now() - t0) / 1000
  timings.push([`${script}${env.TZ ? ` (TZ=${env.TZ})` : ''}`, secs])
  console.log(`  ${script} ${secs.toFixed(1)}s`)
}

if (scopeName === 'quick') {
  console.log('run-checks: timings')
  for (const [name, secs] of timings) console.log(`  ${secs.toFixed(1).padStart(6)}s  ${name}`)
  console.log(`  ${timings.reduce((sum, [, secs]) => sum + secs, 0).toFixed(1).padStart(6)}s  total`)
}

console.log(`run-checks: scope=${scopeName} OK`)
