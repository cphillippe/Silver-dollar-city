#!/usr/bin/env node
/**
 * One-command update: bump the version everywhere, add the changelog row, regenerate the embedded
 * packs, run a check scope, then build.
 *
 *   node scripts/ship-update.mjs --title "..." --item "One line." [--item "Another."] [--version 1.4.604]
 *        [--scope quick|core|css|arcade|city|commerce|dig|juice|all|none] [--no-build] [--dry]
 *
 * Default version = patch + 1. Default scope = quick. CI still runs the full suite.
 * Edits: package.json, package-lock.json, src/config/app.ts, public/shell.json, src/content/packs/*.xml
 *        (appVersion), a NEW top row in src/content/changelog.ts, the hard-coded APP_VERSION asserts in
 *        scripts/check-*.mjs, and the newest-row assert in scripts/check-city.mjs.
 * Regenerates src/content/packEmbedded.ts through scripts/embed-packs.mjs.
 * Never edits a shipped changelog row. Never touches docs/. Never commits or pushes.
 * --dry lists the files it would edit and writes nothing.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const flag = (name) => args.includes(`--${name}`)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback
}
const items = args.flatMap((a, i) => (a === '--item' && args[i + 1] ? [args[i + 1]] : []))
const title = opt('title', '')
const dry = flag('dry')
if (!title || items.length === 0) {
  console.error('ship-update: need --title "..." and at least one --item "..."')
  process.exit(2)
}

const rel = (p) => join(root, p)
const read = (p) => readFileSync(rel(p), 'utf8')
const writes = []
function edit(p, fn) {
  if (p === 'docs' || p.startsWith('docs/')) throw new Error(`ship-update: refuses to edit ${p}`)
  const before = read(p)
  const after = fn(before)
  if (after === before) throw new Error(`ship-update: no change in ${p}`)
  writes.push([p, after])
}

const pkg = JSON.parse(read('package.json'))
const old = pkg.version
const [ma, mi, pa] = old.split('.').map(Number)
const next = opt('version', `${ma}.${mi}.${pa + 1}`)
const parts = next.split('.').map(Number)
if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) throw new Error(`bad version ${next}`)
if (next === old) throw new Error(`version ${next} is already current`)
const code = parts[0] * 100000 + parts[1] * 1000 + parts[2]
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
const when = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date())

edit('package.json', (s) => s.replace(`"version": "${old}"`, `"version": "${next}"`))
edit('package-lock.json', (s) => {
  const lock = JSON.parse(s)
  lock.version = next
  lock.packages[''].version = next
  return `${JSON.stringify(lock, null, 2)}\n`
})
edit('src/config/app.ts', (s) => s.replace(`APP_VERSION = '${old}'`, `APP_VERSION = '${next}'`))
edit('public/shell.json', (s) => {
  const shell = JSON.parse(s)
  if (shell.versionCode >= code) throw new Error(`shell versionCode ${shell.versionCode} >= ${code}`)
  return s.replace(/"versionCode":\s*\d+/, `"versionCode": ${code}`)
})
for (const name of readdirSync(rel('src/content/packs')).filter((n) => n.endsWith('.xml')).sort()) {
  const p = `src/content/packs/${name}`
  if (read(p).includes(`appVersion="${old}"`)) edit(p, (s) => s.replace(`appVersion="${old}"`, `appVersion="${next}"`))
}
edit('src/content/changelog.ts', (s) => {
  const anchor = 'export const CHANGELOG: ChangeNote[] = [\n'
  if (!s.includes(anchor)) throw new Error('changelog anchor missing')
  if (s.includes(`version: '${next}'`)) throw new Error(`changelog already has ${next}`)
  const row = `  {\n    version: ${q(next)},\n    title: ${q(title)},\n    when: ${q(when)},\n    items: [\n${items
    .map((it) => `      ${q(it)},`)
    .join('\n')}\n    ],\n  },\n`
  return s.replace(anchor, anchor + row)
})

const pinLine = `assert.equal(APP_VERSION, '${old}')`
const newestPair = new RegExp(
  `assert\\.equal\\(APP_VERSION, '${esc(old)}'\\)\\nassert\\.equal\\(CHANGELOG\\[0\\]\\.version, '${esc(old)}', '${esc(old)} is the newest row'\\)\\n`,
)
const positional = /^(assert\.equal\(CHANGELOG\[)([1-9]\d*)(\]\.version, )/gm
for (const name of readdirSync(rel('scripts')).filter((n) => /^check-.*\.mjs$/.test(n)).sort()) {
  const p = `scripts/${name}`
  const src = read(p)
  if (name === 'check-city.mjs') {
    if (!newestPair.test(src)) throw new Error('ship-update: check-city newest-row pin not found')
    edit(p, (s) =>
      s
        // A new top row pushes every positional CHANGELOG[N] pin down one slot.
        .replace(positional, (_m, a, n, b) => `${a}${Number(n) + 1}${b}`)
        .replace(
          newestPair,
          `assert.equal(APP_VERSION, '${next}')\nassert.equal(CHANGELOG[0].version, '${next}', '${next} is the newest row')\n` +
            `assert.ok(CHANGELOG.some((note) => note.version === '${next}'), '${next} changelog row')\n` +
            `assert.doesNotMatch(latestChange('${next}').items.join('\\n'), /Fixes #|Closes #|Resolves #/, '${next} changelog avoids GitHub close keywords')\n` +
            `assert.equal(CHANGELOG[1].version, '${old}', '${old} follows the newest row')\n`,
        ),
    )
  } else if (src.includes(pinLine)) {
    edit(p, (s) => s.split(pinLine).join(`assert.equal(APP_VERSION, '${next}')`))
  }
}

console.log(`ship-update: ${old} -> ${next} (versionCode ${code}, when ${when})`)
for (const [p] of writes) console.log(`  edit ${p}`)
console.log('  regen src/content/packEmbedded.ts (scripts/embed-packs.mjs)')
if (dry) {
  console.log('ship-update: --dry, nothing written')
  process.exit(0)
}
for (const [p, body] of writes) writeFileSync(rel(p), body, 'utf8')

function run(cmd, cmdArgs) {
  const t = Date.now()
  const r = spawnSync(cmd, cmdArgs, { cwd: root, stdio: 'inherit' })
  console.log(`ship-update: ${[cmd.split('/').pop(), ...cmdArgs].join(' ')} ${((Date.now() - t) / 1000).toFixed(1)}s`)
  if (r.status !== 0) process.exit(r.status ?? 1)
}
run(process.execPath, [rel('scripts/embed-packs.mjs')])
const scope = opt('scope', 'quick')
if (scope !== 'none') run(process.execPath, [rel('scripts/run-checks.mjs'), scope])
if (!flag('no-build')) run('npm', ['run', 'build', '--silent'])
console.log('ship-update: done. Review `git diff`, add hop-specific asserts, commit, open the PR.')
