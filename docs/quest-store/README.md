# Night Run on Meta Quest

Everything needed to turn **Night Run**, the Silver City night maze, into an installable Meta Quest app and submit it. Nothing here submits the app, creates an account, or costs money. **[Bill's step-by-step guide](dashboard-guide.md)** covers the Meta dashboard.

**How it earns:** the whole game is free in VR, with nothing locked. In the app installed from the Store, the finish screen may offer one optional $4.99 **Supporter** purchase. The phone, desktop and browser versions never show it.

| | URL (works once this is on `main` and Pages has deployed) |
| --- | --- |
| Quest mode | `https://cphillippe.github.io/Silver-dollar-city/night-run/index.html?quest=1` |
| Privacy policy | `https://cphillippe.github.io/Silver-dollar-city/night-run/privacy.html` |
| Phone and desktop maze, unchanged | `https://cphillippe.github.io/Silver-dollar-city/night-run/index.html` |

## Play it in the Quest Browser

1. On the Quest 2, open **Browser** and go to the Quest mode URL.
2. Press **Play in Quest** and allow VR.

| Control | What it does |
| --- | --- |
| Left stick | Push forward to aim, let go to jump. With **Smooth walk** picked in the menu: walk |
| Right stick left/right | Turn 45° (30° in the menu) |
| Right stick up/down | Scroll a long card |
| Trigger | Press a button on a card, or tap a robber, lamp, gate or cracked wall. Hold it to aim a jump |
| B or Y | Menu: map, journal, comfort choices, start over, Home. The Store app also has Restore purchases |
| Press a stick in | Face forward again |

One controller is enough: its stick moves and turns. Hands can press buttons but cannot move, so the game asks for controllers.

Leaving VR in the Browser goes to Silver City Home. In the installed app, Home goes to Night Run's own first screen, because Silver City is outside the app and would open in a separate browser window.

## The Supporter purchase

The code is in `public/night-run/quest.js`. `SUPPORTER_SKU` there must match the add-on's SKU in Meta's dashboard: `night_run_supporter`.

- It appears only over the **Good job** card, at most once per finish, and never for someone who already has it. **No thanks** closes it and everything carries on as before.
- The perk is a gold Supporter badge in the Journal and a thank-you line on the finish screen. Nothing else changes.
- Meta's own window takes the payment and shows the final price.
- The badge is remembered on the headset. It stays through lost connections and store errors. It goes only when the store is reachable, knows the product, and says this account does not own it, as after a refund.
- If the store is missing, offline or unknown, the card does not appear and the game plays on.

### Meta's rules on tips and donations

Read on 31 December 2026: [App Policies](https://developers.meta.com/horizon/policy/app-policies/) (updated 9 December 2026), [Content Guidelines](https://developers.meta.com/horizon/policy/content-guidelines/) (2 December 2026), the Developer Distribution Agreement (9 April 2025) and Meta's add-on pages.

- **None of them mentions tips, donations, charity or fundraising**, either to allow or to forbid them. So a pure tip has no written permission to point to.
- Policy 1.1.1 says any in-app purchase in a Store app must use Meta's own purchase system. Links to Ko-fi, PayPal or similar would break that.
- Agreement section 4.5 asks for clear notice of each charge and the buyer's express consent.
- Meta sells consumable, durable and subscription items. There is no donation type.

So this is sold as an ordinary durable item with a real, permanent perk. Keep the words **support** and **thank-you**. Do not call it a donation or charity, or suggest it is tax-deductible. This is a reading of the published rules, not Meta's approval. Review decides, and [Developer Support](https://developers.meta.com/horizon/support/) can confirm it beforehand.

### Ages and parents

- The app is self-certified as **Mixed Ages** (10 to 12, and 13 and up). Meta then requires the app to ask for the account's age group at every launch, and it does. The answer is not saved.
- Children of 10 to 12 are never shown the purchase. Meta's parent controls apply to their accounts as well.
- The card tells anyone under 18 to ask a parent or guardian first.
- If the age check fails, the game still plays and the card can still appear. Meta says not to block people when the check fails, and its own parent approval still applies.
- Meta does not allow apps aimed at children under 10. Keep that age out of the listing and the artwork.
- From 1 January 2027 Meta adds more detailed age groups for California. Its pages say the current ones keep working. No web version of the new ones was documented when this was written.

## Build the app

Uses Meta's own tool, `@meta-quest/bubblewrap-cli` 1.24.1. It needs Node, and it offers to download its own Java 17 and Android tools the first time. `node scripts/quest-pwa.mjs` prints these steps.

**1. Describe the app.** The folder must be outside this repo.

```bash
npm install --global @meta-quest/bubblewrap-cli@1.24.1
bubblewrap doctor
node scripts/quest-pwa.mjs project ~/night-run-quest --app-id <App ID>
```

The App ID is the number Meta shows after you create the app. Without it the game still builds and plays, but purchases and the age check will not work. The script turns on Meta's billing and platform parts in Bubblewrap. Meta labels the billing part alpha.

**2. Make the signing key, once.** Back up the file and the password. Every update must use the same key, and a lost key cannot be replaced. Never commit it.

```bash
cd ~/night-run-quest
keytool -genkeypair -v -keystore android.keystore -alias android -keyalg RSA -keysize 2048 -validity 10000
keytool -list -v -keystore android.keystore -alias android
```

**3. Publish Digital Asset Links.** Print the file from this repo with the SHA256 line from step 2:

```bash
node scripts/quest-pwa.mjs assetlinks <SHA256>
```

It must be served at `https://cphillippe.github.io/.well-known/assetlinks.json`, the root of the site, and that address is empty today. This repo can only publish under `/Silver-dollar-city/`. [Part 6 of the guide](dashboard-guide.md#6-publish-the-asset-links-file-needs-your-approval) has the exact steps for Bill to approve. With a custom domain, set `NIGHT_RUN_SITE` when running step 1.

**Without this file the installed app will not open.**

**4. Build.** The site must already be live, because the tool downloads the manifest and icons from it.

```bash
cd ~/night-run-quest
bubblewrap update --skipVersionUpgrade
node <this repo>/scripts/quest-pwa.mjs patch ~/night-run-quest
bubblewrap build
```

`patch` is needed because Bubblewrap 1.24.1 targets Android SDK 32 on Quest, where the Store wants 34, and it asks for a hand-tracking permission the game does not use. It also keeps only the 64-bit half of Meta's library.

For each later upload, run step 1 again with the same App ID and `--version 2`, `3` and so on, then step 4. Changes to the game itself reach the installed app through the website without a new build.

## Sideload it on a Quest 2

1. In the Meta Horizon phone app, turn on **Developer Mode** for the headset. This needs a Meta developer account.
2. Connect the headset by USB and accept **Allow USB debugging** inside it.
3. Install Android platform tools. `adb devices` should list the headset.
4. `adb install -r ~/night-run-quest/app-release-signed.apk`
5. In the headset, open the app library, filter by **Unknown Sources**, and open **Night Run**.

If it does not open, or a browser bar shows, the asset links file is missing or has the wrong fingerprint.

## What has been tested, and what has not

`node scripts/check-quest-vr.mjs` plays Quest mode in IWER, Meta's emulator of a Quest 2. It covers teleporting, smooth walking, turning, walls, leaning into walls, clues, gates, cracked walls, the evidence chain, Star Tower cranks, robbers, being hit, the menu, pausing, winning, leaving, one controller, the installed-app launch and offline play. The APK steps above, with billing on, were also run through to a signed build with a throwaway key and a made-up App ID against a local copy of the site.

**The purchase has only been tested against a stand-in for Meta's store.** That covers playing free, No thanks, buying, closing the store, a failed payment, restoring, being offline, a refund, and each age group. Real billing needs Bill's account and a build in a test channel. [Part 8 of the guide](dashboard-guide.md#8-test-it-on-your-headset-before-submitting) lists what to check there. Meta does not say clearly that its purchase window opens over a running VR game, so look at that first.

**Nothing has run on a real headset yet.** Check these there:

- [ ] Steady 72 fps, using OVR Metrics Tool. Look hardest at the hub, the long corridors, and an open Star Tower card
- [ ] The teleport arc is easy to aim, and the fade feels right
- [ ] Teleporting, smooth walking and turning feel comfortable for ten minutes
- [ ] The smallest text on the clue, journal and Star Tower cards is easy to read
- [ ] The drawn controllers and pointing rays line up with the real ones
- [ ] B/Y, stick press, triggers and vibration all work
- [ ] Playing seated and standing both give a sensible eye height
- [ ] The Meta button pauses the game, and it carries on afterwards
- [ ] Taking the headset off and putting it back on
- [ ] Holding the Meta button to recentre
- [ ] Sound plays
- [ ] The installed app opens straight into VR, including with Wi-Fi off after the first run

## Store listing draft

| Field | Draft |
| --- | --- |
| Name | Night Run |
| Short description | Walk a giant night maze, help the hurt man, and find hidden clues. Free to play. Love it? Support the makers with a one-time $4.99 thank-you. |
| Long description | Step into a giant maze at night. Follow the glowing roads, light the lamps, dodge robbers, and find the hurt man who needs your help. Hidden in dead ends and behind cracked walls are clues from history. Each one gives a claim, a reason and a source, so you can check it yourself. Use what you find to open reason gates, build evidence chains and turn the cranks of the Star Tower. Built for families, with snap turning, comfort settings and one-controller play. No ads and no extra account.<br><br>Free to play. Love it? Support the makers with a one-time $4.99 thank-you. It adds a gold Supporter badge to your Journal and a thank-you on the finish screen. Nothing in the game is locked. Night Run is also free to play on a phone or computer at the website below. |
| Search keywords | maze, night, clues, puzzle, family, Bible, Good Samaritan, history |
| Category | Games |
| Price | Free, with one optional in-app purchase: Night Run Supporter, $4.99, durable |
| Play modes | Sitting, Standing |
| Input | Touch controllers |
| Headsets | Quest 2, Quest Pro, Quest 3, Quest 3S |
| Internet | Needed for the first run, and to buy or restore Supporter |
| Comfort | Comfortable suggested: teleport and snap turning by default, smooth walking optional |
| Website | The phone and desktop URL above |
| Privacy policy | The privacy URL above |
| Support | **Bill to supply** an email or page |

### Age rating and age group

These are two separate forms. Suggested answers from what the game does today:

- **IARC rating questionnaire**: mild cartoon peril (masked robbers with clubs who take a gem or bump the player, and an injured traveller; no blood). Religious theme. **Yes** to in-app purchases: one fixed item, nothing random. No chat, user content, ads, gambling or location.
- **Self-certified age group**: required, and Bill's decision. Quest 2 and 3 allow ages 10 and up with parent-managed accounts; only the original Quest and Quest Pro start at 13. A family maze fits **Mixed ages**, and the age check it requires is built in. Meta does not allow apps for children under 10. "Children (under 13)" would rule out the purchase, because those apps cannot use Meta's platform features.
- **Data Use Checkup**: in-app purchases and user age group. Wording is in [part 5 of the guide](dashboard-guide.md#5-data-use-checkup).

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

Ready: `public/night-run/icons/icon-512.png` meets the store Icon row (512×512, 24-bit, square corners). Everything else in the table is still to be made, with the exact title **Night Run** on the covers.

## VRC checklist

From Meta's [Virtual Reality Check guidelines](https://developers.meta.com/vr/resources/publish-quest-req/), updated 15 December 2026. **Met** means shown by a test or by inspecting the built APK. **Headset** means built for it but only a real Quest can prove it. **Bill** means it waits on an account, artwork or decision.

### Required

| VRC | Status | Why |
| --- | --- | --- |
| Packaging.1 release manifest | Met | Inspected: SDK 34, minimum 32, VR launcher category, supported headsets, hidden from recents, automatic install location. Meta's upload tool makes the final check |
| Packaging.2 signature v2 | Met | The test build verified with v2 and v3 signatures |
| Packaging.3 no unsupported Android features | Met | Only head tracking is required |
| Packaging.4 supported SDK | Met | Meta's current Bubblewrap release and WebXR in the Quest Browser |
| Packaging.5 under 1 GB | Met | APK is about 3 MB |
| Packaging.6 64-bit | Met | The only native code is Meta's library, in its 64-bit form |
| Performance.1 refresh rate | **Headset** | Asks for 72 Hz. One wall mesh, a few draw calls per eye, no post-processing. Not measured |
| Performance.3 graphics within 4 seconds, or a loading indicator | **Headset** | Opens straight into the maze, and from saved files after the first run |
| Functional.1 no crashes or freezes | **Headset** | No errors in a full emulated playthrough |
| Functional.2 pause on request | Met | Robbers, traps and walking stop whenever the session is not in front |
| Functional.3 never stuck | Met | Every card has a way out, and the menu always offers Start over and Home |
| Functional.4 no lost data | Met | Clues, gates, stars and settings are saved as they happen. The current walk restarts, as on the phone |
| Functional.5 position and orientation tracking | Met | Real steps and leaning move the view; a head inside a wall sees black |
| Functional.6 no other platforms' hardware | Met | None in the game |
| Functional.9 reset forward | Met | Press a stick in, use the menu, or hold the Meta button |
| Functional.12 several users | **Headset** | Saves belong to each headset account's own browser data |
| Functional.14 passthrough launch | Does not apply | Night Run cannot launch in passthrough |
| Security.2 minimum permissions | Met | The patched APK asks for three, all added by Meta's billing part: internet, network state and Wi-Fi state |
| Tracking.1 play modes | **Bill** | Select Sitting and Standing |
| Tracking.2 input modes | **Bill** | Select Touch controllers only |
| Input.4 focus aware | Met | Keeps drawing, hides controllers and ignores input behind a system menu |
| Input.7, Input.8 hand tracking | Does not apply | Not offered. If controllers are put down, the game waits and asks for them |
| Privacy.1 policy URL | **Bill** | The page is ready and goes live with the site. It must be managed by Bill's organization |
| Privacy.2–4 collection, use, deletion | Met | Checked against the code, including the purchase and the age check; a test fails if the game saves something the page does not list |
| Privacy.5 data protection checks | **Bill** | Completed in the Dashboard |
| Content.1–2 content and matching metadata | Met | The draft describes only what is in the game. Meta decides |
| Content.3 user content reporting | Does not apply | No user content |
| Publishing.1 website | Met once live | |
| Publishing.2 support link | **Bill** | |
| Publishing.3 terms of service | Does not apply | None, and only checked if present |
| Publishing.4–8 names, descriptions, keywords, brands | Met | Draft above; no Meta brand names in it |
| Asset.1, 2, 5, 6, 9 artwork | **Bill** | Not made yet |
| Asset.7 trailer under 2 minutes | Does not apply | Trailer is optional |
| Ads.1–7 | Does not apply | No ads |
| Streaming.2–4 | Does not apply | Nothing is streamed |

### Recommended

Done: Functional.10 no head-locked menus, Accessibility.1 playable without sound, Accessibility.4 one controller, Accessibility.7 turning without moving the head, Accessibility.8 teleporting, Accessibility.9 playable from a fixed position. Not done: Audio.1 spatial sound, Accessibility.5 brightness setting, Accessibility.6 color blindness options, Input.1 menu button (the Browser keeps it; B and Y open the menu instead).

## What only Bill can do

[The guide](dashboard-guide.md) has every step for the Meta side. In short:

1. Play it on the Quest 2 and work through the headset list above.
2. Merge the pull request so the privacy page and the new game file go live.
3. Create the Meta developer account, verify it, and add the bank details and W-9.
4. Create the app and the `night_run_supporter` add-on at $4.99, and complete the Data Use Checkup.
5. Create the signing key and back it up.
6. Approve and publish the asset links file at the root of the site.
7. Build with the App ID, upload to a test channel, and test a purchase there.
8. Supply a support email or page, the store artwork and five headset screenshots.
9. Complete the rating form and age group, then submit for review.
