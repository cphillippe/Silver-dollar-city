#!/usr/bin/env node
/**
 * Packages Night Run as a Meta Quest APK with Meta's own @meta-quest/bubblewrap-cli.
 *
 *   node scripts/quest-pwa.mjs                       show the steps
 *   node scripts/quest-pwa.mjs project <folder>      write twa-manifest.json there
 *        [--keystore <file>] [--alias android] [--app-id <Horizon app id>] [--version 1]
 *   node scripts/quest-pwa.mjs patch <folder>        fix up the Android project after `bubblewrap update`
 *   node scripts/quest-pwa.mjs assetlinks <SHA-256>  print the Digital Asset Links file for a signing key
 *
 * It never creates, reads or prints a key or password, and never uploads anything.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const site = process.env.NIGHT_RUN_SITE || 'https://cphillippe.github.io/Silver-dollar-city/night-run/'
const packageId = 'city.silver.nightrun.quest'
const cli = '@meta-quest/bubblewrap-cli@1.24.1'
const targetSdk = 34
const minSdk = 32
const headsets = 'quest2|questpro|quest3|quest3s'

function outsideRepo(folder) {
  if (!folder) throw new Error('Name a folder outside this repo, such as ~/night-run-quest')
  const path = resolve(folder)
  if (!relative(root, path).startsWith('..')) throw new Error('Keep the Android project and signing key outside this repo')
  return path
}

function project(folder, options) {
  const path = outsideRepo(folder)
  const web = JSON.parse(readFileSync(join(root, 'public/night-run/manifest.webmanifest'), 'utf8'))
  const manifestUrl = new URL('manifest.webmanifest', site)
  const start = new URL(web.start_url, manifestUrl)
  const icon = (purpose) => new URL(web.icons.find((entry) => entry.sizes === '512x512' && entry.purpose === purpose).src, manifestUrl).href
  const version = Number(options.version)
  if (!Number.isInteger(version) || version < 1) throw new Error('--version must be a whole number, one higher for each upload')
  if (!/^\d+$/.test(options['app-id'])) throw new Error('--app-id is the number Meta shows for the app in the Developer Dashboard')
  const twa = {
    packageId,
    applicationId: options['app-id'],
    host: start.host,
    name: web.name,
    launcherName: web.short_name,
    display: web.display,
    orientation: web.orientation,
    themeColor: web.theme_color,
    themeColorDark: web.theme_color_dark,
    navigationColor: '#000000',
    backgroundColor: web.background_color,
    startUrl: start.pathname + start.search,
    fullScopeUrl: new URL(web.scope, manifestUrl).href,
    webManifestUrl: manifestUrl.href,
    iconUrl: icon('any'),
    maskableIconUrl: icon('maskable'),
    enableNotifications: false,
    splashScreenFadeOutDuration: 300,
    signingKey: { path: resolve(options.keystore || join(path, 'android.keystore')), alias: options.alias },
    appVersion: String(version),
    appVersionName: String(version),
    appVersionCode: version,
    fallbackType: 'customtabs',
    // The Supporter purchase, and the age check Meta requires of a Mixed Ages app. Bubblewrap only adds billing with alphaDependencies on.
    alphaDependencies: { enabled: true },
    features: { horizonBilling: { enabled: true, horizonOSAppMode: 'immersive' }, horizonPlatformSDK: { enabled: true } },
    isMetaQuest: true,
    horizonOSAppMode: 'immersive',
    fingerprints: [],
    additionalTrustedOrigins: [],
    minSdkVersion: minSdk,
  }
  mkdirSync(path, { recursive: true })
  const file = join(path, 'twa-manifest.json')
  writeFileSync(file, `${JSON.stringify(twa, null, 2)}\n`)
  console.log(`Wrote ${file}`)
  if (options['app-id'] === '0') console.log('No --app-id, so the Supporter purchase and age check will not work in this build. The game will.')
}

/** Bubblewrap 1.24.1 still targets SDK 32 for Quest and asks for hand tracking, which Night Run cannot be played with. */
function patch(folder) {
  const path = outsideRepo(folder)
  const edit = (file, changes) => {
    const full = join(path, file)
    let text = readFileSync(full, 'utf8')
    for (const [what, find, put, done] of changes) {
      if (done.test(text)) continue
      const next = text.replace(find, put)
      if (next === text) throw new Error(`${file}: could not set ${what}. Bubblewrap's template changed, so set it by hand.`)
      text = next
    }
    writeFileSync(full, text)
  }
  edit('app/build.gradle', [
    ['compile SDK', /compileSdkVersion \d+/, `compileSdkVersion ${targetSdk}`, new RegExp(`compileSdkVersion ${targetSdk}\\b`)],
    ['target SDK', /targetSdkVersion \d+/, `targetSdkVersion ${targetSdk}`, new RegExp(`targetSdkVersion ${targetSdk}\\b`)],
    ['64-bit only', /(defaultConfig\s*\{)/, `$1\n        ndk { abiFilters 'arm64-v8a' }`, /abiFilters 'arm64-v8a'/],
  ])
  edit('app/src/main/AndroidManifest.xml', [
    ['no hand tracking permission', /\s*<uses-permission android:name="com\.oculus\.permission\.HAND_TRACKING"\s*\/>/, '', /^(?![\s\S]*HAND_TRACKING)/],
    ['no hand tracking feature', /\s*<uses-feature\s+android:name="oculus\.software\.handtracking"[^>]*\/>/, '', /^(?![\s\S]*software\.handtracking)/],
    ['headset required', /(android\.hardware\.vr\.headtracking"\s+android:required=)"false"/, '$1"true"', /vr\.headtracking"\s+android:required="true"/],
    ['install location', /<manifest /, '<manifest android:installLocation="auto" ', /installLocation="auto"/],
    ['supported headsets', /(<application[\s\S]*?>)/, `$1\n        <meta-data android:name="com.oculus.supportedDevices" android:value="${headsets}" />`, /com\.oculus\.supportedDevices/],
    ['hidden from recents', /(<activity android:name="LauncherActivity")/, '$1\n            android:excludeFromRecents="true"', /LauncherActivity"\s+android:excludeFromRecents/],
  ])
  console.log(`Patched the Android project in ${path}: SDK ${targetSdk}, controllers only, ${headsets.replaceAll('|', ', ')}`)
}

function assetlinks(fingerprint = '') {
  const sha = fingerprint.toUpperCase()
  if (!/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(sha)) throw new Error('Pass the SHA-256 line from keytool, like 3B:06:…:8B')
  const links = JSON.parse(readFileSync(join(root, 'docs/quest-store/assetlinks.template.json'), 'utf8'))
  links[0].target.package_name = packageId
  links[0].target.sha256_cert_fingerprints = [sha]
  console.log(JSON.stringify(links, null, 2))
}

function steps() {
  console.log(`Night Run for Meta Quest, start to finish. Details: docs/quest-store/README.md

  npm install --global ${cli}
  node scripts/quest-pwa.mjs project ~/night-run-quest --app-id <App ID from Meta's Developer Dashboard>
  cd ~/night-run-quest

  # Once only. Keep this file and its password for ever: every update needs the same key.
  keytool -genkeypair -v -keystore android.keystore -alias android -keyalg RSA -keysize 2048 -validity 10000
  keytool -list -v -keystore android.keystore -alias android      # copy the SHA256 line

  # In this repo. Publish the output at ${new URL('/.well-known/assetlinks.json', site).href}
  node scripts/quest-pwa.mjs assetlinks <SHA256>

  # Back in ~/night-run-quest
  bubblewrap update --skipVersionUpgrade
  node <this repo>/scripts/quest-pwa.mjs patch ~/night-run-quest
  bubblewrap build
  adb install -r app-release-signed.apk
`)
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    keystore: { type: 'string' },
    alias: { type: 'string', default: 'android' },
    'app-id': { type: 'string', default: '0' },
    version: { type: 'string', default: '1' },
  },
})
const [command, target] = positionals
try {
  if (command === 'project') project(target, values)
  else if (command === 'patch') patch(target)
  else if (command === 'assetlinks') assetlinks(target)
  else steps()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
