#!/usr/bin/env node
/**
 * Night Run Quest PWA packaging helper.
 * Uses Meta's official @meta-quest/bubblewrap-cli. Does not create, store, or
 * print signing keys. Does not upload or submit to the Horizon Store.
 *
 *   node scripts/quest-pwa.mjs            # print the packaging commands
 *   node scripts/quest-pwa.mjs --check    # verify local manifest + icons
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const manifestPath = join(root, 'public/night-run/manifest.webmanifest')
const liveManifest = 'https://cphillippe.github.io/Silver-dollar-city/night-run/manifest.webmanifest'
const liveStart = 'https://cphillippe.github.io/Silver-dollar-city/night-run/index.html?quest=1'
const privacy = 'https://cphillippe.github.io/Silver-dollar-city/night-run/privacy.html'

function check() {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const need = ['name', 'short_name', 'start_url', 'scope', 'display', 'icons']
  for (const key of need) {
    if (!manifest[key]) throw new Error(`manifest missing ${key}`)
  }
  if (manifest.display !== 'standalone' && manifest.display !== 'fullscreen') {
    throw new Error('manifest display must be standalone or fullscreen')
  }
  if (!String(manifest.start_url).includes('quest=1')) {
    throw new Error('start_url must open Night Run in Quest mode')
  }
  for (const icon of manifest.icons) {
    const rel = join(root, 'public/night-run', icon.src)
    if (!existsSync(rel)) throw new Error(`missing icon ${icon.src}`)
  }
  for (const rel of ['public/night-run/sw.js', 'public/night-run/quest.js', 'public/night-run/privacy.html']) {
    if (!existsSync(join(root, rel))) throw new Error(`missing ${rel}`)
  }
  console.log('quest-pwa check: ok')
}

function printHelp() {
  console.log(`Night Run Quest packaging (Meta Bubblewrap)

Live URLs (after this branch is on GitHub Pages):
  Maze:     ${liveStart}
  Manifest: ${liveManifest}
  Privacy:  ${privacy}

Do not commit keystores, passwords, or APKs. This script never uploads a build.

1. Host the PWA over HTTPS and confirm the manifest URL returns JSON.
2. Install Meta's CLI (Node 18+):
     npm install --global @meta-quest/bubblewrap-cli
     bubblewrap --version
3. Create an empty folder outside this repo, then init against the LIVE manifest:
     mkdir -p "$HOME/night-run-quest-pwa" && cd "$HOME/night-run-quest-pwa"
     bubblewrap init --manifest=${liveManifest} --metaquest
   Choose:
     App mode: immersive
     Package id: city.silver.nightrun.quest   (keep this id for every update)
     Display: standalone
     Horizon Billing: no
     Signing: create or reuse YOUR keystore; store it offline
4. Digital Asset Links (required; immersive launch fails without them):
     keytool -list -v -keystore /path/to/your.keystore -alias android
     bubblewrap fingerprint add <SHA256>
   Publish the generated assetlinks.json at the ORIGIN root:
     https://cphillippe.github.io/.well-known/assetlinks.json
   GitHub project Pages cannot serve that origin-root file from /Silver-dollar-city/.
   Put it in the cphillippe.github.io user-site repo, or use a custom domain
   whose /.well-known/assetlinks.json this project can host.
   A template lives at docs/quest-store/assetlinks.template.json.
5. Build:
     bubblewrap build
   Output: app-release-signed.apk
6. Sideload on a Quest 2 in developer mode:
     adb install -r app-release-signed.apk
   Open Unknown Sources in the headset library.

See docs/quest-store/README.md for the store checklist and Bill-only steps.
`)
}

const arg = process.argv[2]
if (arg === '--check') check()
else printHelp()
