# Night Run on Meta Quest

This folder is the store-readiness pack for **Night Run**, the Silver City night maze, as an installable Meta Quest app. Nothing here submits the app or creates a paid account.

Phone and desktop Night Run stay at:

`https://cphillippe.github.io/Silver-dollar-city/night-run/index.html`

Quest Browser / packaged start URL (opens Quest mode):

`https://cphillippe.github.io/Silver-dollar-city/night-run/index.html?quest=1`

Privacy policy (must stay live over HTTPS before Store submit):

`https://cphillippe.github.io/Silver-dollar-city/night-run/privacy.html`

Those Pages URLs work only after this change is on `main` and GitHub Pages has deployed.

## What was verified in code

Night Run (`public/night-run/index.html` + `quest.js`):

- No accounts, ads, analytics, or developer game server
- Progress stays in `localStorage` keys `nightrun.journal.v1` and `nightrun.progress.v1`
- WebXR head and controller poses are used only in the live session
- Sounds and optional `navigator.vibrate` stay on the device
- The public host still receives ordinary HTTPS requests for the maze files

The privacy page matches that. Silver City’s in-app `PRIVACY_POLICY_URL` is still the placeholder `https://example.com/silver-city-privacy` and is **not** the Night Run Store URL.

## Try it on a Quest 2 before packaging

1. Put on the Quest 2 and open **Browser**.
2. Go to `https://cphillippe.github.io/Silver-dollar-city/night-run/index.html?quest=1` after Pages deploy. Until then, use a local HTTPS preview of this branch.
3. Tap **Play in Quest**.
4. Left stick walks. Right stick snap-turns. Trigger uses the floating panel, pops a nearby robber, or lights a nearby lamp.
5. Artifact cards show Claim, Reason, and Source on the floating panel. The win card shows **Good job!**
6. **Home** ends VR and returns to Silver City Home.

Known limits:

- Star Tower cranks are still a 2D panel; VR shows the panel and its buttons
- GitHub project Pages cannot host Digital Asset Links at the origin root (see below)
- Store art and five 2560×1440 screenshots still have to be captured from a real headset session

## Packaging commands

Official path as of Meta’s 14 Dec 2026 docs: `@meta-quest/bubblewrap-cli` (`ovr-platform-util create-pwa` is the older tool).

```bash
node scripts/quest-pwa.mjs --check
node scripts/quest-pwa.mjs
```

Then, on Bill’s machine, after the manifest is live:

```bash
npm install --global @meta-quest/bubblewrap-cli
mkdir -p "$HOME/night-run-quest-pwa" && cd "$HOME/night-run-quest-pwa"
bubblewrap init --manifest=https://cphillippe.github.io/Silver-dollar-city/night-run/manifest.webmanifest --metaquest
```

Init choices:

- App mode: **immersive**
- Package id: `city.silver.nightrun.quest`
- Display: **standalone**
- Horizon Billing: **no**
- Signing: Bill’s own keystore, stored offline

```bash
keytool -list -v -keystore /path/to/your.keystore -alias android
bubblewrap fingerprint add <SHA256>
bubblewrap build
adb install -r app-release-signed.apk
```

Do not commit the keystore, passwords, or APK.

### Digital Asset Links

Meta requires `https://<origin>/.well-known/assetlinks.json`. For this site the origin is `https://cphillippe.github.io`, so the file must be:

`https://cphillippe.github.io/.well-known/assetlinks.json`

A file under `/Silver-dollar-city/.well-known/` is not enough. Bill must publish it from the `cphillippe.github.io` user-site repo, or put Night Run on a custom domain this project can serve. Template: `docs/quest-store/assetlinks.template.json`.

## Sideload on Quest 2

1. Turn on Developer Mode for the headset in the Meta Horizon phone app.
2. Connect the Quest 2 with USB and allow USB debugging.
3. Install Android platform tools so `adb devices` lists the headset.
4. `adb install -r app-release-signed.apk`
5. In the headset library, open **Unknown Sources** and launch Night Run.
6. Confirm it enters the maze, walls block walking, a clue card is readable, and Home / system exit leaves the session.

If the app opens a browser bar or fails to launch, Digital Asset Links did not verify.

## Store listing copy (draft)

Use these fields in Developer Dashboard. Do not add “VR”, prices, or other-platform headset names.

| Field | Draft |
| --- | --- |
| Name | Night Run |
| Short description | Walk a night maze, help the hurt man, and find hidden clues. |
| Long description | Night Run is a first-person maze from Silver City. Walk the night roads, help the hurt man, pay the innkeeper, and find hidden evidence clues. Each clue shows a claim, a reason, and a source. On Meta Quest you stand in the maze, look around, walk with the left stick, and snap-turn with the right stick. |
| Search keywords | maze, night, clues, Samaritan, Silver City |
| Category | Games |
| Pricing | Free |
| Privacy policy URL | `https://cphillippe.github.io/Silver-dollar-city/night-run/privacy.html` |
| Website URL | `https://cphillippe.github.io/Silver-dollar-city/night-run/index.html` |
| Support | Bill must supply a live support URL or email he owns |

### Age rating notes

Complete the IARC questionnaire in Dashboard. Suggested answers from the current build:

- Cartoon robbers and a hurt traveler; no gore
- No chat, no user-generated content, no ads, no in-app purchases
- Faith / Bible-story theme (Good Samaritan, Luke 10)
- Intended as a family maze; Bill still self-certifies the Store age group (Quest 2 is 13+)

## Required art sizes

From Meta’s asset design guidelines (updated 11 Dec 2026). Capture screenshots from the real app. Do not add logos or captions to screenshots.

| Asset | Size | Format |
| --- | --- | --- |
| Icon | 512×512 | 24-bit PNG, square corners, no transparency |
| Spatialized icon background | 512×512 | 24-bit PNG, solid |
| Spatialized icon foreground | 512×512 | 32-bit PNG, transparent |
| Hero cover | 3000×900 | 24-bit PNG |
| Cover landscape | 2560×1440 | 24-bit PNG |
| Cover square | 1440×1440 | 24-bit PNG |
| Cover portrait | 1008×1440 | 24-bit PNG |
| Mini landscape | 1080×360 | 24-bit PNG |
| Logo | up to 9000×1440 | 32-bit PNG, transparent |
| Screenshots | five unique, 2560×1440 | 24-bit PNG |
| Trailer (optional) | 16:9, 1080p–2K, ≤ 2 min | MP4 H.264/AAC |

PWA launcher icons already in the repo: `public/night-run/icons/icon-192.png`, `icon-512.png`, `icon-512-maskable.png`. Store cover art is not generated here; Bill still needs final branded covers with the exact title **Night Run**.

## VRC checklist

Source: [Meta Horizon Store VRC guidelines](https://developers.meta.com/vr/resources/publish-quest-req/), updated 15 Dec 2026. “Meet” means the current web/PWA build is aimed at the requirement. Headset review is still required.

### Packaging

| VRC | Required | Status |
| --- | --- | --- |
| Packaging.1 release manifest | Yes | Bubblewrap generates the Android manifest. Bill must set target SDK 34 as Meta’s packaging page says. |
| Packaging.2 APK signature v2 | Yes | `bubblewrap build` signs the APK. Bill keeps the key. |
| Packaging.3 no unsupported Android features | Yes | PWA wrapper; no extra device features requested by Night Run. |
| Packaging.4 supported SDK/engine | Yes | WebXR in Quest Browser / TWA. Confirm at submit time. |
| Packaging.5 size &lt; 1 GB | Yes | Maze assets are small. |
| Packaging.6 64-bit | Yes | Bubblewrap Quest package. Confirm the built APK. |

### Performance

| VRC | Required | Status |
| --- | --- | --- |
| Performance.1 refresh rate | Yes | Quest mode uses simple unlit meshes, no post-process, framebuffer scale 0.8. Must be measured on Quest 2 (72 Hz) with OVR Metrics. |
| Performance.3 head-tracked frames within 4 s or VR loader | Yes | Packaged immersive PWA auto-enters WebXR. First load still depends on hosting. Offline cache helps repeat launches. |

### Functional

| VRC | Required | Status |
| --- | --- | --- |
| Functional.1 install and run without crash | Yes | Needs sideload proof on Quest 2. |
| Functional.2 pause when OS pauses | Yes | Quest mode pauses the maze when the XR session is not visible. |
| Functional.3 not stuck | Yes | Dead-end cards, Home, and panel buttons. Star Tower crank drag is limited in VR. |
| Functional.4 do not lose user data | Yes | Progress is in localStorage; SW caches files. Clearing site data deletes progress, which the privacy page explains. |
| Functional.5 positional + orientation tracking | Yes | WebXR local-floor pose drives the camera. |
| Functional.6 no other-platform headsets/controllers | Yes | In-game art does not show other VR brands. Store art must follow the same rule. |
| Functional.9 reset forward orientation | Yes | Left menu / left stick click recenters. |
| Functional.12 multiple entitled users | Yes | Local save is per browser profile on the headset. |
| Functional.14 passthrough launch | Yes | Night Run is a dark maze, not a passthrough app. Confirm Dashboard launch setting. |

### Security, tracking, input

| VRC | Required | Status |
| --- | --- | --- |
| Security.2 minimum permissions | Yes | Night Run requests no extra Android permissions. Bubblewrap project must stay that way. |
| Tracking.1 sitting/standing/roomscale metadata | Yes | Standing + snap turn. Bill selects this in Dashboard. |
| Tracking.2 input modes | Yes | Touch controllers. Hands are not a supported input mode. |
| Input.4 focus-aware | Yes | Session visibility pause. Continue rendering while unfocused still needs a headset check. |
| Input.7 / Input.8 hand tracking | Yes if hands supported | Hands are not supported; controllers only. |

### Privacy, content, publishing, assets, ads

| VRC | Required | Status |
| --- | --- | --- |
| Privacy.1–4 policy URL, collection, use, deletion | Yes | Draft page is in the repo. It is live only after Pages deploy. Bill’s org must own the listing URL. |
| Privacy.5 data protection checks | Yes | Bill completes Dashboard data checks. |
| Content.1–2 content guidelines and matching metadata | Yes | Listing draft matches the maze. |
| Content.3 UGC reporting | Yes if UGC | No user-generated content. |
| Publishing.1 website URL | Yes | Night Run URL above. |
| Publishing.2–3 support / TOS if present | Yes | Bill supplies support. No TOS page yet. |
| Publishing.4–8 name, descriptions, keywords, Meta brand use | Yes | Draft copy above. Do not put Meta logos in the listing. |
| Asset.1 logo transparent | Yes | Bill’s store logo. |
| Asset.2 cover branding, no extra banners | Yes | Bill’s covers. |
| Asset.5 screenshots from the real app | Yes | Capture five Quest screenshots after sideload. |
| Asset.6 no other-platform hardware in assets | Yes | Same as Functional.6. |
| Asset.7 trailer ≤ 2 min | Yes if trailer | Optional. |
| Ads.1–7 | Yes | Night Run has no ads. |

Recommended items such as spatial audio, 85% render scale, and one-hand play are not claimed as done.

## Steps only Bill can do

1. Create or sign in to a Meta developer account and organization at [developers.meta.com](https://developers.meta.com/).
2. Accept the Developer Distribution Agreement if Dashboard asks.
3. Create the Night Run app in Developer Dashboard and note the Application ID.
4. Merge / deploy this work so the manifest, icons, privacy page, and maze are live on HTTPS.
5. Publish Digital Asset Links at the **origin root**.
6. Create and back up the signing keystore. Do not put it in git.
7. Run Bubblewrap, sideload, and play on the Quest 2.
8. Capture store art and five screenshots from that headset session.
9. Fill listing fields, IARC, age group, privacy URL, and support contact.
10. Upload the signed APK to a release channel, then submit for review when ready.

This repo does not create those accounts, upload a build, or submit the app.
