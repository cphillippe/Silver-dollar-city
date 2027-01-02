/** Player-facing notes for Settings → What’s new. Add a row per pack or app drop. */
export interface ChangeNote {
  version: string
  title: string
  when: string
  items: string[]
}

const PLAYER_HIDDEN_TIER = /\bHard\b|\bMedium\b/
const PLAYER_HIDDEN_REFS = /^\s*Refs\b/i
const PLAYER_HIDDEN_DEV_ONLY = /Nothing changes for players yet\./i

/** Drop dev-only and tier lines — full history stays in CHANGELOG. */
export function playerVisibleChangeItems(items: string[]): string[] {
  return items.filter(
    (item) =>
      !PLAYER_HIDDEN_TIER.test(item) &&
      !PLAYER_HIDDEN_REFS.test(item) &&
      !PLAYER_HIDDEN_DEV_ONLY.test(item),
  )
}

/** Player-facing What's new titles — dev-only rows stay in CHANGELOG only. */
export function playerVisibleChangeTitle(title: string): string | null {
  if (/^Behind the scenes:/i.test(title)) return null
  return title
}

export const CHANGELOG: ChangeNote[] = [
  {
    version: '1.4.610',
    title: 'Night Run Quest thanks',
    when: '2026-12-31',
    items: [
      'The Meta Quest app is free, with an optional thank-you at the end.',
      'Hard stays the same.',
    ],
  },
  {
    version: '1.4.609',
    title: 'Night Run Quest jumps',
    when: '2026-12-31',
    items: [
      'On a Meta Quest, jump from spot to spot, or pick smooth walking in the menu.',
      'Hard stays the same.',
    ],
  },
  {
    version: '1.4.608',
    title: 'Night Run Quest mode',
    when: '2026-12-31',
    items: [
      'On a Meta Quest, Night Run can be played in VR. Phone and desktop stay the same.',
      'Hard stays the same.',
    ],
  },
  {
    version: '1.4.607',
    title: 'Behind the scenes: Easy Match star finish',
    when: '2026-12-14',
    items: [
      'Easy Match shows 1 to 3 stars on the end card and on the Home Match tile. Hard stays the same.',
      'Refs #1037.',
    ],
  },
  {
    version: '1.4.606',
    title: 'Easy Match board fits your phone',
    when: '2026-12-06',
    items: [
      'On Easy Match word search, the letter grid stays inside its card and clears the footer counter.',
      'Refs #1033.',
    ],
  },
  {
    version: '1.4.605',
    title: 'Behind the scenes: steadier NW wave banner shot-hold check',
    when: '2026-12-07',
    items: ['Nothing changes for players yet.', 'Refs #1035.'],
  },
  {
    version: '1.4.604',
    title: 'A cheer when you win',
    when: '2026-12-01',
    items: ['Win a Match game and you get a cheer.', 'Refs #1021.'],
  },
  {
    version: '1.4.603',
    title: 'Behind the scenes: steadier Home map check',
    when: '2026-12-01',
    items: ['Nothing changes for players yet.', 'Refs #921.'],
  },
  {
    version: '1.4.602',
    title: 'Behind the scenes: steadier Night Watch checks',
    when: '2026-11-30',
    items: ['Nothing changes for players yet.', 'Refs #1025.', 'Refs #1012.'],
  },
  {
    version: '1.4.601',
    title: 'Behind the scenes: Easy NW wave banner rail overlap guard',
    when: '2026-11-26',
    items: ['Nothing changes for players yet.', 'Refs #998.', 'Refs #1010.', 'Refs #1011.'],
  },
  {
    version: '1.4.600',
    title: 'Night Watch: unlock toast clear row',
    when: '2026-11-24',
    items: [
      'On Easy, the New map unlocked toast drops below the Wave survived banner when both show on a clear.',
      'Hard stays the same.',
      'Refs #998.',
    ],
  },
  {
    version: '1.4.599',
    title: 'Night Watch: Reason chip on tall phones',
    when: '2026-11-24',
    items: [
      'On Easy, the Reason type name chip stays inside the screen after you recenter the map, including on tall phones.',
      'Hard stays the same.',
      'Refs #949.',
    ],
  },
  {
    version: '1.4.598',
    title: 'Night Watch: wave clear banner',
    when: '2026-11-24',
    items: [
      'On Easy, the Wave survived banner sits lower so it clears the Sparks label and the on-map Reason chip when a wave clears.',
      'Hard stays the same.',
      'Refs #984.',
    ],
  },
  {
    version: '1.4.597',
    title: 'Night Watch: Love lamp name on screen',
    when: '2026-11-22',
    items: [
      'On Easy, every planted pillar lamp keeps its type name chip on screen, including Love at the upper seats.',
      'Chips slide off docks and Begin instead of vanishing when chrome would cover them.',
      'Hard stays the same.',
      'Refs #949.',
    ],
  },
  {
    version: '1.4.596',
    title: 'Night Watch: Spend and help on screen',
    when: '2026-11-22',
    items: [
      'On Easy, after a wave clears, the Spend spark and ? help buttons stay on the right edge of the phone screen where you can tap them.',
      'Hard stays the same.',
      'Refs #951.',
    ],
  },
  {
    version: '1.4.595',
    title: 'Match: Bonus Sight hint line',
    when: '2026-11-17',
    items: [
      'On Easy, the first time Bonus Sight rings a bonus word, a short line tells you it is a gift hint to find.',
      'The pine ring still shows on one unfound word and goes away on its own.',
      'Hard stays the same.',
      'Refs #965.',
    ],
  },
  {
    version: '1.4.594',
    title: 'Dig win: readable One more dig and Home',
    when: '2026-11-17',
    items: [
      'On Easy, after you uncover the tablets at Witness Square, the One more dig and Home buttons on the DUG! screen use light lettering you can read on the purple plate.',
      'The result lines sit with clear space above Lock In next.',
      'Hard stays the same.',
      'Refs #964.',
    ],
  },

  {
    version: '1.4.593',
    title: 'Night Watch: one plant ring per run and Far / Strong on the buy strip',
    when: '2026-11-17',
    items: [
      'On Easy, the white shockwave when you plant a lamp shows only the first time you plant on that run.',
      'On Easy, the short mid-wave buy strip next to your lamp says Far and Strong with the spark cost in plain words.',
      'Hard stays the same.',
      'Refs #959.',
      'Refs #950.',
    ],
  },

  {
    version: '1.4.592',
    title: 'Night Watch: the Candle gets a name on the clear screen',
    when: '2026-11-17',
    items: [
      'On Easy, when the Candle first shows on the clear screen, one line names it and says it costs 3 sparks.',
      'Hard stays the same.',
      'Refs #970.',
    ],
  },
  {
    version: '1.4.591',
    title: 'Night Watch: your one lamp hops to the next seat',
    when: '2026-11-16',
    items: [
      'On Easy, tapping another seat hops your one lamp over to it, and the empty lamp slot shakes.',
      'Hard stays the same.',
      'Refs #968.',
    ],
  },
  {
    version: '1.4.590',
    title: 'Night Watch: planting a lamp leaves the road clear',
    when: '2026-11-16',
    items: [
      'On Easy, planting a lamp leaves the road in view. Tap the lamp when you want its card.',
      'Hard stays the same.',
      'Refs #967.',
    ],
  },
  {
    version: '1.4.589',
    title: 'Night Watch: lamps cheer when a round clears',
    when: '2026-11-16',
    items: [
      'On Easy, your lamps hop and sparkle when you clear a round.',
      'Hard stays the same.',
      'Refs #962.',
    ],
  },
  {
    version: '1.4.588',
    title: 'Night Watch: lamp names easier to read',
    when: '2026-11-14',
    items: [
      'On Easy, the name under each lamp is a little larger so it stays readable on phones.',
      'Hard stays the same.',
      'Refs #949.',
    ],
  },
  {
    version: '1.4.587',
    title: 'Night Watch: one lamp name, off the buttons',
    when: '2026-11-14',
    items: [
      'On Easy, each lamp shows one name, and that name stays off Begin, Continue, the side buttons, and the hearts.',
      'Hard stays the same.',
      'Refs #949 and Refs #953.',
    ],
  },
  {
    version: '1.4.586',
    title: 'Night Watch: planting a lamp thumps and rings',
    when: '2026-11-14',
    items: [
      'On Easy, planting a lamp lands with a thump and a light ring.',
      'Hard stays the same.',
      'Refs #957.',
    ],
  },
  {
    version: '1.4.585',
    title: 'Night Watch: Begin stays still after a plant',
    when: '2026-11-13',
    items: [
      'On a tablet, Begin stays still after a lamp is planted.',
      'Hard stays the same.',
      'Refs #949.',
    ],
  },
  {
    version: '1.4.584',
    title: 'Night Watch: the gold seat stays clear of Candle',
    when: '2026-11-13',
    items: [
      'On Easy, the first gold seat stays clear of the Candle button.',
      'Hard stays the same.',
      'Refs #884.',
    ],
  },
  {
    version: '1.4.583',
    title: 'Night Watch: lamp names stay off the buttons',
    when: '2026-11-13',
    items: [
      'On Easy, a lamp name stays off Begin, Continue, the side buttons, and the hearts.',
      'Hard stays the same.',
      'Refs #949.',
    ],
  },
  {
    version: '1.4.582',
    title: 'Night Watch: one gold cue',
    when: '2026-11-12',
    items: [
      'On Easy, the new-lamp buttons beside Begin stay plain.',
      'An open lamp card keeps one gold action.',
      'Hard stays the same.',
      'Refs #924.',
    ],
  },
  {
    version: '1.4.581',
    title: 'Easy Home and Settings: one gold cue',
    when: '2026-11-11',
    items: [
      'Home keeps one gold next step. The porch ring uses the house cream.',
      'Settings keeps Open Profile gold. The picked theme uses the selected chip.',
      'Hard stays the same.',
      'Refs #916.',
    ],
  },
  {
    version: '1.4.580',
    title: 'Behind the scenes: Night Run turn check waits for the turn to finish',
    when: '2026-11-11',
    items: [
      'Nothing changes for players yet.',
      'Refs #946.',
    ],
  },
  {
    version: '1.4.579',
    title: 'Easy word search: the hint clears the letters',
    when: '2026-11-11',
    items: [
      'On a short phone, the hint sits clear of the letters.',
      'Hard stays the same.',
      'Refs #899.',
    ],
  },
  {
    version: '1.4.578',
    title: 'Night Watch: a lamp off the map hides its mark',
    when: '2026-11-11',
    items: [
      'A lamp scrolled off the map takes its mark with it.',
      'Hard stays the same.',
      'Refs #932.',
    ],
  },
  {
    version: '1.4.577',
    title: 'Night Watch: Begin stays grey on a tablet',
    when: '2026-11-11',
    items: [
      'On a tablet, Begin stays grey until a lamp is planted.',
      'Hard stays the same.',
      'Refs #884.',
    ],
  },
  {
    version: '1.4.576',
    title: 'Night Watch: the lamp card shows the full reason',
    when: '2026-11-10',
    items: [
      'On a phone, the lamp card shows the full reason.',
      'Hard stays the same.',
      'Refs #940.',
    ],
  },
  {
    version: '1.4.575',
    title: 'Easy word search: the hint stays above the letters',
    when: '2026-11-10',
    items: [
      'Word search: the hint stays above the letters.',
      'Hard stays the same.',
      'Refs #899.',
    ],
  },
  {
    version: '1.4.574',
    title: 'Night Watch: the lamp card stays short on a phone',
    when: '2026-11-09',
    items: [
      'On a phone, the lamp card is shorter, so the lamp mark stays on the map.',
      'Hard stays the same.',
      'Refs #933.',
    ],
  },
  {
    version: '1.4.573',
    title: 'Night Watch: a neighbour name stays off the lamp mark',
    when: '2026-11-09',
    items: [
      'Opening a lamp keeps a neighbour name off the lamp mark.',
      'When the screen has no clear spot, the card shows its own copy of the mark.',
      'Hard stays the same.',
      'Refs #923.',
    ],
  },
  {
    version: '1.4.572',
    title: 'Night Run: fair robbers, a safe lamp and easy turns',
    when: '2026-11-06',
    items: [
      'Night Run: a tap on a robber always pops it. That tap never costs a heart.',
      'One hit costs one heart and moves you back one square. Then you get a short safe moment.',
      'After Try again at a lamp, robbers wait before they chase you.',
      'The Find goal and the small map stay on one goal you can reach until you get there.',
      'A quick tap on Turn turns you. Hold Turn to turn slowly.',
      'Wait for green goes away as soon as the button says GO!',
      'Hard stays the same.',
      'Refs #793.',
    ],
  },
  {
    version: '1.4.571',
    title: 'Night Watch: the lamp mark and the card stay clear of neighbour lamps (1.4.571)',
    when: '2026-11-03',
    items: [
      'The lamp mark now draws above the names and badges of the lamps around it, so a neighbour label never hides it.',
      'The upgrade card keeps off the lamps and names around the open lamp, off the New lamp buttons and off the name of its own lamp. On a tight screen with no clear spot, the card shows its own copy of the mark.',
      'During a wave the small buy card stays above the bottom row. A lamp with nothing left to buy shows no empty card.',
      'Refs #923.',
    ],
  },
  {
    version: '1.4.570',
    title: 'Night Watch: the upgrade card never covers the lamp mark (1.4.570)',
    when: '2026-11-03',
    items: [
      'The upgrade card now moves aside so the lamp mark stays in view, and it stays above the bottom bar: it never covers Begin the watch, the side bar lamps or the clear buttons.',
      'On a tight screen with no clear spot, the card shows its own copy of the mark.',
      'The little gold pointer on the card keeps clear of the lamp mark too.',
      'The pointer hides when the card sits beside the lamp.',
      'Refs #923.',
    ],
  },
  {
    version: '1.4.569',
    title: 'Night Watch: the upgrade card never covers the lamp mark',
    when: '2026-11-03',
    items: [
      'The upgrade card now keeps a little space between itself and the lamp mark.',
      'On a tight screen the card shows its own copy of the mark, so you never lose it.',
      'The Bright button no longer glows gold.',
      'The orange lines are a touch brighter again.',
      'Refs #923.',
    ],
  },
  {
    version: '1.4.568',
    title: 'Night Watch: the lamp mark draws on and stays clear',
    when: '2026-11-03',
    items: [
      'A new piece of the lamp mark now draws on, line by line.',
      'The upgrade card no longer sits on top of the lamp mark.',
      'The mark stays on the board, even for a lamp near the top.',
      'The orange lines are brighter and easier to see.',
      'Refs #923.',
    ],
  },
  {
    version: '1.4.567',
    title: 'Easy Lock In: remember first, then why',
    when: '2026-11-02',
    items: [
      'Lock In now asks for the main idea before it shows it.',
      'A wrong card now costs a try, and you see why before the next pick.',
      'The wrong cards are true story details now.',
      'Continue after Lock In goes straight Home.',
      'A line you already kept gets a quick review, not the same game.',
      'Refs #843.',
    ],
  },
  {
    version: '1.4.566',
    title: 'Night Watch: a lamp mark grows with each upgrade',
    when: '2026-11-02',
    items: [
      'A planted lamp shows a small mark that grows as you upgrade it.',
      'Refs #923',
    ],
  },
  {
    version: '1.4.565',
    title: 'Night Watch: the leak line stays under the note',
    when: '2026-11-01',
    items: [
      'Night Watch: the leak line stays under the new-map note.',
      'Refs #910.',
    ],
  },
  {
    version: '1.4.564',
    title: 'Easy word search: tap letters one by one, or slide',
    when: '2026-11-01',
    items: [
      'Word search: tap letters one by one, or slide.',
      'Refs #912',
    ],
  },
  {
    version: '1.4.563',
    title: 'Night Watch: the new-map note stays on top',
    when: '2026-11-01',
    items: [
      'Night Watch: the new-map note now stays on top.',
      'Word search: the hint sits above the letters.',
      'Lock In still shows a saved line.',
      'Refs #910.',
      'Refs #899.',
      'Refs #900.',
    ],
  },
  {
    version: '1.4.562',
    title: 'Easy Night Watch: the new-map note stays on screen',
    when: '2026-10-30',
    items: [
      'Easy: after round 8, the new-map note stays on screen.',
      'Home shows Far Hills once that map is open.',
      'Refs #749.',
    ],
  },
  {
    version: '1.4.561',
    title: 'Easy word search: a tiny wiggle no longer picks a letter',
    when: '2026-10-30',
    items: [
      'A small slip of your finger no longer picks a letter. A real tap does, and a line tells you what to do next.',
      'Hard stays the same.',
      'Refs #881',
    ],
  },
  {
    version: '1.4.560',
    title: 'Easy Home: the porch fits, and Build this shows a house',
    when: '2026-10-30',
    items: [
      'East porch fits on the phone.',
      'Home words are at least 13 pixels tall.',
      'Build this only raises a look you can see, and the map stays on that place.',
      'Star lamps wait until four stars, then light up in one tap.',
      'Refs #817.',
      'Refs #885.',
    ],
  },
  {
    version: '1.4.559',
    title: 'Easy Home: the gold ring sits on the ground by the house',
    when: '2026-10-29',
    items: [
      'On the phone map, the gold ring around the next house sits on the ground so you can see it.',
      'Hard stays the same.',
      'Refs #817.',
    ],
  },
  {
    version: '1.4.558',
    title: 'Easy Night Watch: the next map opens after round 8',
    when: '2026-10-29',
    items: [
      'Easy: the next Night Watch map now opens after round 8.',
      'Refs #749.',
    ],
  },
  {
    version: '1.4.557',
    title: 'Behind the scenes: Quick Review grades the beat that ran',
    when: '2026-10-29',
    items: [
      'Nothing changes for players yet.',
      'Refs #841.',
    ],
  },
  {
    version: '1.4.556',
    title: 'Easy lines: forgiven debt, and Christ holds all things',
    when: '2026-10-29',
    items: [
      'The debt line now says: God forgives us a huge debt. So we forgive others.',
      'The order line now says: Christ made all things, and he holds them together.',
      'Medium and Hard claims stay as they are.',
      'Refs #873',
    ],
  },
  {
    version: '1.4.555',
    title: 'Easy Night Watch: walk-in taps, tablet drags, pace chip in HUD',
    when: '2026-10-29',
    items: [
      'The first walker on each wave can be tapped as soon as it steps onto the map — no silent wait while it is already visible.',
      'On a wide tablet with the camera off, dragging across the board no longer plants lamps or fires stray shots; quick taps still work.',
      'The pace chip sits in the top HUD bar; the HUD pass-through keeps the map, Sparks balloon, and lamp rail visible when the camera is on.',
      'Easy only.',
      'Refs #756.',
      'Refs #768.',
    ],
  },
  {
    version: '1.4.554',
    title: 'Behind the scenes: Easy Home Read quick review queue',
    when: '2026-10-29',
    items: [
      'Nothing changes for players yet.',
      'Refs #842.',
    ],
  },
  {
    version: '1.4.553',
    title: 'Night Run: the Just Right Gate',
    when: '2026-10-28',
    items: [
      'Night Run has a new Star Tower gate with three cranks.',
      'Find six crank parts in the other districts. A gold path and the Parts pill show the way.',
      'Turn each crank to just right. The pond, the star and the sprout wake up.',
      'Try one, then find all three at once. Then let luck try.',
      'No hearts are lost at the gate.',
      'The Journal adds Just Right with its sources.',
      'Refs #793.',
    ],
  },
  {
    version: '1.4.552',
    title: 'Easy: cleaner settings and easier-to-read type',
    when: '2026-10-28',
    items: [
      'Settings and What’s new stay free of developer notes on a normal link.',
      'Easy text on Home, Settings, Lock In, Match, and early lessons is at least 13 pixels tall.',
      'Match bonus messages stay above the letter grid on small phones without overlapping cells.',
      'Refs #871.',
    ],
  },
  {
    version: '1.4.551',
    title: 'Easy road maze: pass-by no longer helps; replay shows the new map right away',
    when: '2026-10-28',
    items: [
      'The maze now counts the hurt man only when you stop beside him, and a new road shows right away.',
      'After you help him, dragging to the inn shows One more road right away — no extra tap on the win card.',
      'Drag or tap the road — the hint says both.',
      'Hard stays the same.',
      'Refs #877',
    ],
  },
  {
    version: '1.4.550',
    title: 'Easy Match: bonus words that start a story word score on release',
    when: '2026-10-28',
    items: [
      'Releasing a drag on SEE, SHE, TUNE, THIN, or other real bonus words that start a story word scores BONUS +50 instead of Miss −25.',
      'After that bonus, dragging the full story word still awards Story word! +100.',
      'A short release that only prefixes a chip word still clears with no penalty.',
      'Hard stays the same.',
      'Refs #870.',
    ],
  },
  {
    version: '1.4.549',
    title: 'Easy Story Creek: road maze drags follow your finger around corners',
    when: '2026-10-28',
    items: [
      'On Easy, dragging on the blue pawn walks the open road toward your finger — through turns and along straight corridors.',
      'A long straight drag moves one tile per step for the full distance; dragging past a dead end stops on the last road tile.',
      'Tapping the next road tile still moves one step, the same as before.',
      'Refs #861.',
    ],
  },
  {
    version: '1.4.548',
    title: 'Behind the scenes: groundwork for quick review cards on saved ideas',
    when: '2026-10-28',
    items: [
      'Nothing changes for players yet.',
      'Refs: Bill 2026-10-25 7:50 AM CT, review mix (Memory Coach).',
    ],
  },
  {
    version: '1.4.547',
    title: 'Easy Lock In: empty tab stays on Lock In',
    when: '2026-10-27',
    items: [
      'When nothing is waiting to lock, the Lock In tab shows “Nothing to lock in yet.” with one gold Home button — it never opens Run.',
      'The empty-state Home button uses the same solid gold primary style as Lock In next on a Match win.',
      'If Read is available, a plain Read link opens Today’s Trail; otherwise the screen stays Home-only.',
      'When a line is ready to lock, Lock In still opens that hold as before.',
      'Refs #858.',
    ],
  },
  {
    version: '1.4.546',
    title: 'Easy Match: skip WINE and SMOKE as bonus extras',
    when: '2026-10-27',
    items: [
      'Easy word search no longer plants or scores WINE or SMOKE as common bonus words.',
      'Refs #753.',
    ],
  },
  {
    version: '1.4.545',
    title: 'Easy Match: STEP drag scores; board stays put during pops',
    when: '2026-10-27',
    items: [
      'Releasing a drag on STEP scores the bonus instead of a miss when STEPS is still on the board.',
      'Combo and bonus banners no longer stretch the hint band and drop the letter grid.',
      'Hard stays the same.',
      'Refs #855.',
    ],
  },
  {
    version: '1.4.544',
    title: 'Easy Match: score pops stay above the board',
    when: '2026-10-27',
    items: [
      'Combo stamps and bonus banners show in the hint band above the grid instead of covering letters.',
      'The letter board sits centered in the play area between dock and score.',
      'A wrong drag still lets you swipe the next word; a short bonus no longer steals letters from a story word you are still spelling.',
      'The win screen fits the phone without side or inner scrollbars.',
      'Hard stays the same.',
      'Refs #855.',
    ],
  },
  {
    version: '1.4.543',
    title: 'Easy Match: tap words work again on the letter board',
    when: '2026-10-26',
    items: [
      'Tap each letter in order to spell a word — the path stays until the word scores.',
      'Dragging through a long lesson word no longer scores a short bonus by mistake.',
      'The board stays put after your first find, with square cells and room for the whole grid.',
      'Refs: Bill 2026-10-26 1:43 PM CT (Art Director\'s chat): fix that game; Match UI spec.',
    ],
  },
  {
    version: '1.4.542',
    title: 'Easy Night Watch: Heaven sign, Recenter, edge rings',
    when: '2026-10-26',
    items: [
      'In camera mode the Heaven sign hides while it touches the lamp column instead of sliding under your finger.',
      'Recenter and edge pans behave reliably after fast drags that hit the map edge.',
      'The gold first-seat ring stays fully on screen at narrow widths without moving where you tap to plant.',
      'Hard stays the same.',
      'Refs #818.',
    ],
  },
  {
    version: '1.4.541',
    title: 'Easy Match: final picture cards',
    when: '2026-10-26',
    items: [
      'Picture cards in Easy Match now show final art instead of placeholder icons.',
      'Hard stays the same.',
    ],
  },
  {
    version: '1.4.540',
    title: 'Easy Night Watch: camera follow and edge arrow fixes',
    when: '2026-10-26',
    items: [
      'The gold ring stays off the Sparks and Candle column and wholly on screen, or the edge arrow points the way.',
      'The edge arrow sits tight to the screen edge with a dark outline so it reads on the gold road.',
      'During the wave, follow keeps up after you pan, arrow taps cannot freeze the camera, and the walker arrow hides once half the face is visible.',
      'Hard stays the same.',
      'Refs #834.',
    ],
  },
  {
    version: '1.4.539',
    title: 'Easy-facing labels on Settings and Journal',
    when: '2026-10-26',
    items: [
      'Settings Reading stays on the Easy walk with no mode switch on screen.',
      'Journal score line shows points only.',
      "What's new skips internal tier notes when you read the list.",
      'Refs: Bill 2026-10-24 decision.',
    ],
  },
  {
    version: '1.4.538',
    title: 'Easy Night Watch: the map camera keeps the cues in view',
    when: '2026-10-26',
    items: [
      'Before your first lamp, the gold ring moves to an open seat you can see, or a gold arrow at the screen edge points the way.',
      'That arrow sits on the edge, away from the map art, and a tap on it always works.',
      'During the wave, the map eases toward the glowing walker when it is off screen, and the edge arrow points the way if you are still touching the map.',
      'Hard stays the same.',
      'Refs #834.',
    ],
  },
  {
    version: '1.4.537',
    title: 'Easy Find the gems: purple board and plain words',
    when: '2026-10-25',
    items: [
      'The picture sits big on grape purple, with cream line cards that fit the words.',
      'Drag the picture to the line that matches it — and one gold ring shows which picture to move.',
      'A miss says which line to try; your score reads like 0 of 3 matched.',
      'Hard stays the same.',
      'Refs #848.',
    ],
  },
  {
    version: '1.4.536',
    title: 'Easy: clearer words on a few lessons',
    when: '2026-10-26',
    items: [
      'Some why lines now match what the Bible and sources actually say — apostles, James, Colossians, Isaiah, and the sky lesson.',
      'Hard stays the same.',
      'Refs #845.',
    ],
  },
  {
    version: '1.4.535',
    title: "Easy Father's run: the story fills the screen",
    when: '2026-10-24',
    items: [
      "The run scene is tall again on a phone, with the hired-hand speech on a short parchment card.",
      'Mercy! and the fail hint read as cream pills over the sky.',
      'The hug uses the feast still full-bleed; Hold is the one gold cue while you run.',
      'Hard stays the same.',
    ],
  },
  {
    version: '1.4.534',
    title: 'Night Watch: the gold cue follows you to the map corners',
    when: '2026-10-24',
    items: [
      'Pan to a corner before your first lamp and the gold ring stays on a seat you can see. If every open seat is off screen, one small gold arrow points to the nearest.',
      'Begin the watch always starts the night after a pan, once.',
      'Hard stays the same.',
      'Refs #834.',
    ],
  },
  {
    version: '1.4.533',
    title: 'Night Watch: one gold spot before your first lamp',
    when: '2026-10-24',
    items: [
      'Before you plant, the Candle button waits in the quiet purple look, so the gold ring on the map is the only gold to follow.',
      'It turns gold again once your first lamp is down.',
      'Hard stays the same.',
      'Refs #818, Refs #834.',
    ],
  },
  {
    version: '1.4.532',
    title: 'Night Watch: the first seat shows, and lamp taps always work',
    when: '2026-10-24',
    items: [
      'Before your first lamp, the one gold seat is now always on screen.',
      'A tap on a lamp opens its card anywhere on the map, even near the top or bottom. The map only slides when you drag.',
      'Hard stays the same.',
      'Refs #818, Refs #834.',
    ],
  },
  {
    version: '1.4.531',
    title: 'A bigger Night Watch map you can slide',
    when: '2026-10-24',
    items: [
      'On a phone in Easy, the Night Watch map is bigger, so lamp seats and walker faces are easier to tap.',
      'Slide the map with a finger to look around. A quick tap still plants a lamp or pops a walker.',
      'The Recenter button brings the map back to where the night starts.',
      'Hard stays the same.',
      'Refs #818.',
    ],
  },
  {
    version: '1.4.530',
    title: 'More words to find, and a Gem Jar',
    when: '2026-10-22',
    items: [
      'On Easy word search, more everyday words, plurals and Bible names count as extras.',
      'Every board hides 3 or 4 words from the lesson story. A Story word! is worth +100. Other extras are worth +50.',
      'On the win screen, your points fill a Gem Jar. It only goes up, and Lock In next never waits for it.',
      'The first win unlocks Bonus Sight. More jar steps unlock Combo Spark and Big Word. The jar tips over and shows each new skill.',
      'The Journal shows your Gem Jar total.',
      'The MATCHED! glow is white, the +50 banner is green, and the Story word! pop is a dark pill. Gold stays on the one tap cue.',
      'Night Watch shows one gold ring on the first open seat until you plant a lamp. Begin the watch on Home no longer has a gold border.',
      'The share card footer says Silver City.',
      'Hard stays the same.',
      'Refs #827.',
    ],
  },
  {
    version: '1.4.529',
    title: 'Easy Home and Night Watch, tidied up',
    when: '2026-10-22',
    items: [
      'On Easy, the Home map hides its rough bits: the white fallback plates and the stray lamp dots. The gate and Pages faces no longer crowd the porch.',
      'On Easy, the tablet dig has no clock. Take your time.',
      'Night Watch waits to show open seats until you pick a lamp, and the plant card stays off Begin.',
      'Night Watch names each lamp by its house, so a screen reader can tell them apart.',
      'Wave survived! stays up a little longer. The Sparks count and the speed chip are easier to read.',
      'The Hard maze pawn glows green again.',
      'Luke 24:11 now says an idle tale, as in the RSV.',
      'Hard stays the same.',
      'Refs #792.',
    ],
  },
  {
    version: '1.4.528',
    title: 'Easy Lock In shows where to slide',
    when: '2026-10-22',
    items: [
      'On Easy, Lock In shows one gold arrow to the main idea. The card you hold glows while you slide.',
      'Home says Start your first road once.',
      'A word search first letter has a dark ring, so it shows on bright tiles.',
      'On a small phone, MATCHED! keeps Home on the screen.',
      'On Easy, lesson 3 says Set just right and uses luck in the wrong answers.',
      'Night Watch keeps the City of Heaven sign clear of the lamp buttons.',
      'The website update lands on the first reload.',
      'Hard stays the same.',
      'CI: pin City scans to ubuntu-24.04 (ubuntu-latest moved to 26.04 / Java 25 broke Gradle)',
      'Refs #792.',
    ],
  },
  {
    version: '1.4.527',
    title: 'A bigger Home map you can slide',
    when: '2026-10-21',
    items: [
      'On a phone in Easy, the Home map is bigger and opens on your road. Slide it left and right to see every place you have opened.',
      'The Center button brings you back to your house. Unfinished places stay out of view.',
      'Hard stays the same.',
      'Refs #817.',
    ],
  },
  {
    version: '1.4.526',
    title: 'Walkers walk onto the map',
    when: '2026-10-21',
    items: [
      'On Easy, each Night Watch walker walks in from past the edge of the map, through its candy arch.',
      'For its first moment on the map, at most 0.84 s, a walker cannot be tapped. A tap there plants or opens the lamp under it.',
      'Hard stays the same.',
      'Refs #756 · Refs #653 · Refs #820',
    ],
  },
  {
    version: '1.4.525',
    title: 'A candy arch where they come in',
    when: '2026-10-21',
    items: [
      'On Easy, each Night Watch map shows a candy arch where the road comes in.',
      'Hard stays the same.',
      'Refs #756.',
    ],
  },
  {
    version: '1.4.524',
    title: 'Easy misses teach, then move on',
    when: '2026-10-21',
    items: [
      'A first miss shows a hint from the reason. Try again is the gold button.',
      'A second miss shows the line, then Continue moves on.',
      'The road maze pawn glows blue. The goal pulse stays the one gold.',
      'A straight drag on the road moves one tile per cell.',
      'A word search starts with Try a full straight word and a gold first letter.',
      'Lock In says Slide the card that shows why.',
      'LOCKED! is a silver stamp. Continue is the only gold.',
      'While an update banner shows, Start Easy stays the only gold.',
      'Find the gems clears Wrong. Tap this one when the pair matches.',
      'Hard stays the same.',
      'Refs #791.',
      'Refs #757.',
    ],
  },
  {
    version: '1.4.523',
    title: 'Easy Run is hold to run',
    when: '2026-10-21',
    items: [
      'On Easy, hold the pad and he runs. Each glow dashes on its own.',
      'The first try says Hold to run! Later tries say the same.',
      'The last line says Last line! Run! A miss says Almost! He finished first.',
      'Keep going starts him close. One short hold still has to win.',
      'Hard stays the same.',
      'Refs #797.',
    ],
  },
  {
    version: '1.4.522',
    title: 'Share the town link',
    when: '2026-10-21',
    items: [
      'Sharing a morning sends the Silver City link.',
      'An older phone install can get the newer app.',
      'Hard stays the same.',
      'Refs #808.',
    ],
  },
  {
    version: '1.4.521',
    title: 'The Founder\'s Lamp is a gift',
    when: '2026-10-20',
    items: [
      'If you open Silver City by January 6, 2027, the Founder\'s Lamp is yours.',
      'A walk you already saved keeps that gift from its first days.',
      'Settings lets you pick Classic or Founder\'s Lamp.',
      'Home thanks you once.',
      'Hard stays the same.',
      'Refs #737.',
    ],
  },
  {
    version: '1.4.520',
    title: 'Find the gems keeps the picture',
    when: '2026-10-20',
    items: [
      'Find the gems keeps a picture when you tap its line or drag the picture onto the line.',
      'On the first day, Read stays for tomorrow. One gold step opens.',
      'Story Creek and the father run show who and where on a phone.',
      'The website picks up a new copy on the next open. Play does not ask.',
      'A word-search bonus shows the word you just found. A miss drag clears.',
      'On Play, Coming soon streets are easier to tap and sit clear of the edge.',
      'The Play shop stays off, so that build does not declare billing.',
      'Hard stays the same.',
      'Refs #809.',
      'Refs #784.',
    ],
  },
  {
    version: '1.4.519',
    title: 'The Play copy of Silver City is stored on the phone',
    when: '2026-10-20',
    items: [
      'The Play copy of Silver City is stored on the phone.',
      'Settings includes a privacy link.',
      'The shop waits. Paid streets on the map say Coming soon.',
      'Hard stays the same.',
      'Refs #806.',
    ],
  },
  {
    version: '1.4.518',
    title: 'Lesson 3 says the world is set just right',
    when: '2026-10-20',
    items: [
      'On Easy, lesson 3 says the world is set just right for life. God made it that way on purpose.',
      'Hard stays the same.',
      'Refs #793.',
    ],
  },
  {
    version: '1.4.517',
    title: 'Night Watch shows the dark-tap line',
    when: '2026-10-20',
    items: [
      'On Easy, a dark-face tap says Tap the glowing face where you can see it. The playtest line stays up and clear of the glowing face.',
      'Hard stays the same.',
      'Refs #802 · Refs #748',
    ],
  },
  {
    version: '1.4.516',
    title: 'Easy first run shows the next step',
    when: '2026-10-20',
    items: [
      'Easy first run: the maze shows where to go and the tile next to the hurt man counts. Night Watch waits for day 2. Home moves on after lesson 5.',
      'Hard stays the same.',
      'Refs #791.',
    ],
  },
  {
    version: '1.4.515',
    title: 'Night Watch misses you can trust',
    when: '2026-10-20',
    items: [
      'On Easy, a tap far from every walker is not a miss. A tap on a dark face, the fog, or the road beside a walker still counts.',
      'A dark-face tap pulses the glowing face. In the fog the line says Wait till he leaves the fog.',
      'Hard stays the same.',
      'Refs #748.',
    ],
  },
  {
    version: '1.4.514',
    title: 'Word search: the board stays whole on the MATCHED! screen',
    when: '2026-10-20',
    items: [
      'On Easy, the word search board stays whole on the MATCHED! screen. Every letter stays visible.',
      'Hard stays the same.',
      'Refs #794.',
    ],
  },
  {
    version: '1.4.513',
    title: 'A second share tap copies the line',
    when: '2026-10-20',
    items: [
      'On Easy, a second tap on Share this line while the share sheet is still opening copies the line and says Copied. Paste it to a friend.',
      'The first tap still opens the share sheet once. A closed sheet stays quiet.',
      'Hard stays the same.',
      'Refs #786.',
    ],
  },
  {
    version: '1.4.512',
    title: 'Mend holds the crown longer',
    when: '2026-10-19',
    items: [
      'On Easy, Mend arms a crown hold for 12 seconds. If the crown arrives while that hold is armed, the crown is held once.',
      'The walker shield stays 4 seconds. A small crown glow shows while the crown hold is armed.',
      'Hard nights stay the same.',
      'Refs #760 #785.',
    ],
  },
  {
    version: '1.4.511',
    title: 'Drag the card that shows why',
    when: '2026-10-19',
    items: [
      'On Easy, Lock In says Drag the card that shows why.',
      'Every card gives the same small wiggle. No card is singled out.',
      'The why line keeps the tail of the g on a phone.',
      'The creed win keeps the cards under that line.',
      'Hard stays the same.',
      'Refs #782.',
    ],
  },
  {
    version: '1.4.510',
    title: 'A grey seat stays empty',
    when: '2026-10-19',
    items: [
      'On Easy Night Watch, a grey seat refuses the plant. The line says Too far from the road. Plant closer to the path.',
      'A green seat plants. A tap on a house or the road says Plant on open ground.',
      'Hard nights stay the same. Refs #759.',
    ],
  },
  {
    version: '1.4.509',
    title: 'One plain next move',
    when: '2026-10-19',
    items: [
      'On Easy, the second miss shows Run again in dark ink beside Keep going.',
      'The run pad says Hold, then Tap, one word at a time.',
      'Walking into the hurt man counts as helping him.',
      'Lock In pulses the first card and says Drag the card until you drag one.',
      'Home names the word search Find the words, and the next place shows after you finish.',
      'Hard stays the same.',
      'Refs #783 #780 #781 #782 #767.',
    ],
  },
  {
    version: '1.4.508',
    title: 'Share from the app',
    when: '2026-10-19',
    items: [
      'On Easy, Share this line opens the Android share sheet. The button stays plain, and Home stays the gold step.',
      'On the website, Share this line still shares, then copies the line if sharing is unavailable.',
      'A closed share sheet stays quiet. Hard stays the same.',
    ],
  },
  {
    version: '1.4.507',
    title: 'The crown tells you',
    when: '2026-10-19',
    items: [
      'On Easy rounds 20 and 25, an active Mend holds that crown once. It steps back along the road, keeps its health, and costs no heart.',
      'With no shield, hearts fall one at a time. The line says The crown got through! The loss says The crown reached the gate.',
      'Hard nights stay the same.',
    ],
  },
  {
    version: '1.4.506',
    title: 'A run you can finish',
    when: '2026-10-19',
    items: [
      'On Easy, the father run uses a wider glow and plain words. The second miss offers Keep going as the gold button.',
      'Run again is a filled gold button and stays on the run. Lock In says You got it, then Continue goes Home.',
      'A first road says Start your first road. Home copy follows the gold step. Read on the first day says tomorrow.',
      'Refs #771 #772 #762.',
    ],
  },
  {
    version: '1.4.505',
    title: 'Say it back',
    when: '2026-10-19',
    items: [
      'On Easy, Say this tomorrow includes a card you can share. The button stays quiet, and Home stays the gold step.',
      'The James bone box lesson starts with Paul and Josephus, then the inscription leading experts judge genuine.',
      'Hard stays the same.',
    ],
  },
  {
    version: '1.4.504',
    title: 'Dead seats stay empty',
    when: '2026-10-19',
    items: [
      'On Easy, while a lamp card is armed, seats that reach the road turn green and seats that do not turn grey. The ring on your finger matches that reach.',
      'A grey seat does not take a lamp. It says Too far from the road. Plant closer to the path.',
      'Begin, with a lamp that cannot reach the road, says Your lamp can\'t reach the road and pulses that lamp. Hard nights stay the same.',
    ],
  },
  {
    version: '1.4.503',
    title: 'One gold step',
    when: '2026-10-19',
    items: [
      'On Easy, one filled gold button is the next step. A replay stays quiet, and Home on a word-search win stays readable.',
      'A first walk opens the road, then the father, then fine-tuning. Read is the gold step on a later day.',
      'Night Watch waits until the first Lock In. The tip box is off. Settings opens on Reading.',
    ],
  },
  {
    version: '1.4.502',
    title: 'Tap the house first',
    when: '2026-10-18',
    items: [
      'On Easy, tap a house to choose it. A gold ring shows, and Build this raises that house.',
      'Tap the same house again to open it. Tap the empty map to clear the choice.',
      'New neighbors stand on the map. Hard stays the same.',
    ],
  },
  {
    version: '1.4.501',
    title: 'Far and Strong marks',
    when: '2026-10-17',
    items: [
      'On Easy, the two buys in the open-lamp strip each wear a small mark, so Far and Strong are not the same words in two colors.',
      'The strip stays off the road, off the walkers, and off Still and Mend. Hard nights keep their full card.',
    ],
  },
  {
    version: '1.4.500',
    title: 'A short buy',
    when: '2026-10-17',
    items: [
      'On Easy, while walkers are moving, an open lamp is a short strip beside the road. It shows the buy and its cost.',
      'That strip stays off the road, off the walkers, and off Still and Mend. Hard nights keep their full card.',
    ],
  },
  {
    version: '1.4.499',
    title: 'Quiet Paths',
    when: '2026-10-17',
    items: [
      'On Easy, Paths stays on the rail for anyone reading the screen, and it does not show.',
      'A locked pace chip does not take a tap. The 3, 2, 1 stays a big digit you can see.',
      'Still and Mend stay large enough to tap. Hard nights keep their words and their layout.',
    ],
  },
  {
    version: '1.4.498',
    title: 'A big count in the sky',
    when: '2026-10-17',
    items: [
      'On Easy, the 3, 2, 1 is a big digit in the open sky. It does not take a tap.',
      'Still and Mend are small icons you can still tap. When a round is clear, the shop is icons and Continue is the one big button.',
      'The gold button says Begin. Hard nights keep their words and their layout.',
    ],
  },
  {
    version: '1.4.497',
    title: 'Icons, not pills',
    when: '2026-10-16',
    items: [
      'On Easy, the 3, 2, 1 count sits in the open sky so you can read it.',
      'Before the wave, Candle, Bell, Incense, and Cross are small icons with a cost. Begin stays along the bottom. A planted lamp still opens.',
      'Easy drops the round, pace, skill, and planted-count words. Pace is a small icon you can still tap.',
      'Hard nights keep their words and their layout.',
    ],
  },
  {
    version: '1.4.496',
    title: 'A count before the wave',
    when: '2026-10-15',
    items: [
      'On Easy, Begin and Continue count 3, 2, 1. Walkers step out when the count ends.',
      'When a round holds, Easy shows Wave survived and the round number.',
      'During a wave, the idle yellow lamp range line stays off. A shot, the bell, and incense still show, and the line comes back while you place a lamp.',
      'Hard nights start and clear as before.',
    ],
  },
  {
    version: '1.4.495',
    title: 'Quiet level tags',
    when: '2026-10-15',
    items: [
      'During a wave, the map no longer prints F2 S1 or Strong 1 on the lamps.',
      'Those tags come back while you plant and when the round is clear.',
      'Hard nights keep their old tags.',
    ],
  },
  {
    version: '1.4.494',
    title: 'Crowns take the last stretch slower',
    when: '2026-10-15',
    items: [
      'On Easy, the round 20 and round 25 crowns walk slower on the last stretch of the road.',
      'A tap still has to land while that crown is glowing. Lamps still do not cut it.',
      'Hard nights, and the earlier rounds, keep their old step.',
    ],
  },
  {
    version: '1.4.493',
    title: 'A shorter lead boss',
    when: '2026-10-15',
    items: [
      'On Easy, the round 10 boss has a shorter health bar. Lamps and a few taps bring it down.',
      'With no taps, that boss still leaves.',
      'Hard nights, and the other rounds, keep their old health.',
    ],
  },
  {
    version: '1.4.492',
    title: 'Lamps meet the road',
    when: '2026-10-15',
    items: [
      'On Easy, a city lamp that already reaches the road keeps that reach. Science on the bench can shoot.',
      'Reason reaches a little farther, so that lamp meets the road too.',
      'Hard nights keep the old reach.',
    ],
  },
  {
    version: '1.4.491',
    title: 'A shorter crown',
    when: '2026-10-15',
    items: [
      'The round 25 crown has a shorter health bar. Taps still bring it down.',
      'Lamps still do not cut that crown. It still takes a long run of taps.',
      'Rounds 1 through 24 stay as they were, including the round 20 crown.',
    ],
  },
  {
    version: '1.4.490',
    title: 'The cross',
    when: '2026-10-15',
    items: [
      'After round 12, Easy can plant one Cross beside the lamps.',
      'Lamps near the Cross wait a little less between shots. The Cross itself does not fire.',
      'The card says: The cross helps us remember Jesus died and rose for us. Hebrews 12:2, RSV.',
    ],
  },
  {
    version: '1.4.489',
    title: 'Quiet names',
    when: '2026-10-15',
    items: [
      'During a wave, the map no longer prints Love, Logic, Reason, or Science on the lamps.',
      'Those names come back while you plant and when the round is clear.',
    ],
  },
  {
    version: '1.4.488',
    title: 'Quieter wave',
    when: '2026-10-15',
    items: [
      'During a wave, lamp names and the dotted rings stay off the map.',
      'Candle, Bell, and Incense wait on the clear. The wave does not show those buys.',
      'Filled steps and the next step on a lamp card share one shape.',
      'The right-hand lamp badges stay off during a wave.',
    ],
  },
  {
    version: '1.4.487',
    title: 'Late taps',
    when: '2026-10-15',
    items: [
      'Rounds 20 through 25 send more walkers, and more of them are thick.',
      'The round 20 and round 25 crowns ignore lamp shots. Taps bring them down, and the last crown stays up for a long while.',
      'A playtest link logs where each walker first appears.',
    ],
  },
  {
    version: '1.4.486',
    title: 'The next step',
    when: '2026-10-15',
    items: [
      'During a wave, a lamp shows the steps you already bought and the next one you can buy.',
      'The Lock In reminder comes back when the wave is over.',
    ],
  },
  {
    version: '1.4.485',
    title: 'One more step',
    when: '2026-10-15',
    items: [
      'After round 15, a finished lamp can take one more step. Strong 5 hits harder. Far 2 reaches farther.',
      'The sparks that used to sit in the bank at the end of the night buy that step.',
    ],
  },
  {
    version: '1.4.484',
    title: 'Snap waits',
    when: '2026-10-15',
    items: [
      'Story Snap is put away for now. The lamp lesson still opens as Match.',
      'Home does not show a Snap button. The next step is still there.',
      'The street link on Hard stays. Nothing blank is left where Snap was.',
    ],
  },
  {
    version: '1.4.483',
    title: 'Map list up front',
    when: '2026-10-15',
    items: [
      'On Easy, the map list is on screen before the night starts. Each locked map says which map to beat.',
      'A lamp on the clear bar sits above Candle and Spend, including on a wide phone.',
    ],
  },
  {
    version: '1.4.482',
    title: 'Taps land',
    when: '2026-10-15',
    items: [
      'A tap on a walker still lands after Incense is planted. Inside the cloud it hurts a little more.',
      'A walker in front of a lamp takes the tap. The lamp icon still opens when the walker is not on it.',
      'Before the night starts, the map list sits on top. Each locked map says why.',
      'Later rounds keep more walkers on the road, including fast ones.',
      'Picking a lamp on the clear bar keeps Spend in place. The Candle button stays tappable.',
    ],
  },
  {
    version: '1.4.481',
    title: 'Snap on the line',
    when: '2026-10-15',
    items: [
      'On Easy, SNAP lights only while the card is on the line.',
      'The hand points at the line. It does not cover your stars. Stars start empty until you snap.',
      'After the story opens, One more snap waits, so a second tap does not start over.',
    ],
  },
  {
    version: '1.4.479',
    title: 'Your turn to snap',
    when: '2026-10-15',
    items: [
      'On Easy, the hand shows the snap more slowly. Then it waits for your tap.',
      'A beat that flies past with no tap is not a miss.',
      'The open story has one Lock In next button. Stars show how many snaps you locked.',
    ],
  },
  {
    version: '1.4.478',
    title: 'Phone night',
    when: '2026-10-15',
    items: [
      'Before the night starts, the maps sit on their own panel. A locked map says which map to beat.',
      'Need sparks stays in its own spot, so the round-clear buttons do not jump.',
      'A walker next to a lamp can still be tapped. The lamp icon still opens its card.',
      'A walker in the incense cloud can still be tapped. The incense card opens while you plant and while you shop, and stays shut during a wave.',
      'The incense cloud is brighter, so it shows on the purple map.',
    ],
  },
  {
    version: '1.4.477',
    title: 'A hand shows the snap',
    when: '2026-10-15',
    items: [
      'On Easy, a miss says try again. Your score stays.',
      'When the story opens, it stays until you tap Lock In next. The pictures, the line, and your score stay on the card.',
      'The first snap shows a hand, then it is your turn.',
    ],
  },
  {
    version: '1.4.476',
    title: 'Silas stands on the square',
    when: '2026-10-15',
    items: [
      'On Easy, the creed story shows Silas and Witness Square while you put the pictures in order.',
      'When the story is set, it says you are with Silas at Witness Square.',
      'The road pictures keep most of the card. The words under them stay whole.',
    ],
  },
  {
    version: '1.4.475',
    title: 'Incense',
    when: '2026-10-15',
    items: [
      'After round 9 clears, Easy can plant Incense for 8 sparks. You can plant one. Hard does not get it.',
      'A tap inside the cloud hurts a little more. The cloud does not shoot.',
      'The card says: Rising smoke reminds us our prayers rise to God. Ps 141:2, RSV.',
    ],
  },
  {
    version: '1.4.473',
    title: 'Later nights get busy',
    when: '2026-10-14',
    items: [
      'From round 11, a busy night sends more people. Some run, and some are thick.',
      'A tap still hurts a walker. Only a boss can shrug.',
      'A quiet night still loses. A night that spends its sparks goes past round 10.',
    ],
  },
  {
    version: '1.4.472',
    title: 'Taps keep landing',
    when: '2026-10-14',
    items: [
      'From round 7, a tap on a walker keeps hurting them. A thick walker does not shrug.',
      'Later rounds send more walkers, and more of them are fast or thick. The round 10 boss still shrugs.',
      'Only that boss says Shrugs!',
    ],
  },
  {
    version: '1.4.471',
    title: 'One sentence, a place, a steady press',
    when: '2026-10-14',
    items: [
      'On Easy, Reason and Ought use one sentence in the header and in the line you keep. Your mind works because God gives it light. God wrote right and wrong on your heart.',
      'The creed play names Silas and Witness Square.',
      'Father’s run keeps the same Hold button while it glows. A press in that glow still counts.',
    ],
  },
  {
    version: '1.4.470',
    title: 'The creed win fits',
    when: '2026-10-14',
    items: [
      'On a phone, the Witness Square creed win stays on the screen. The pictures keep their height, and the first why choice is in view.',
      'Come and rest asks why the line is true before Say this tomorrow. The kept line is the one you already had.',
    ],
  },
  {
    version: '1.4.469',
    title: 'The bell slows by a fifth',
    when: '2026-10-14',
    items: [
      'A planted bell slows walkers in its ring by 20%, then 30%, then 35%. A second bell does not stack.',
      'A bell and a map slow together never take more than 40% off the walk.',
      'Playtest map02 opens Far Hills. map03 through map06 open those maps. A wrong name says Map not found.',
    ],
  },
  {
    version: '1.4.468',
    title: 'Map tricks that work',
    when: '2026-10-14',
    items: [
      'Peppermint gates slow walkers who pass through them.',
      'Caramel pools slow walkers, and the road is pale so dark faces show.',
      'A lamp on the Far Hills hilltop reaches farther.',
      'From round 5, a blueberry pops into two little berries when it falls.',
      'Licorice fog is a pale cloud.',
    ],
  },
  {
    version: '1.4.467',
    title: 'A bell slows the road',
    when: '2026-10-14',
    items: [
      'After round 6 clears, Easy nights can plant a Bell for 6 sparks. It stays locked through round 6.',
      'The bell slows walkers in its ring by 20%, then 30%, then 35%. It does not hurt them.',
      'The card says: A bell calls people to stop and pray. Ps 95:6, RSV.',
    ],
  },
  {
    version: '1.4.466',
    title: 'A spark for the middle rounds',
    when: '2026-10-14',
    items: [
      'Clearing rounds 7, 8, and 9 pays one extra spark. The clear box says +1 spark.',
      'When the round 10 boss shrugs off a tap, the face says Shrugs!',
      'After a lamp path is full, Bright costs 15 sparks and that lamp shoots a little faster.',
    ],
  },
  {
    version: '1.4.465',
    title: 'A face tap counts once',
    when: '2026-10-14',
    items: [
      'A tap on the glowing face counts as a hit. A tap off that glow counts as one miss.',
      'Rapid taps stay on the board. The page keeps moving.',
      'When the night wins, the line says the night won and the round you reached, with Try again.',
      'Upgrade opens during a wave, so Strong can be bought while walkers are out.',
      'Upgrade also opens before Begin, from the lamp on the map or from its card.',
      'Round 25 brings the boss in, including a jumped build.',
    ],
  },
  {
    version: '1.4.464',
    title: 'Walkers keep their pace',
    when: '2026-10-14',
    items: [
      'A normal Night Watch leaves the walkers moving. The test panel stays off the board.',
      'That panel shows on a playtest link, or when the developer switch is on for this visit.',
      'Begin, before any lamp is planted, pulses Plant a lamp first when you tap it. A picked lamp card marks open ground with a soft glow, and the cards hold still.',
      'A tap on open ground plants the lamp, including ground under the map list.',
      'The night road loads on every entry, including the developer jump.',
      'Open ground takes a lamp. The road, the houses, and the features stay clear.',
      'The first lamp is free. Sparks stay for the lamps that come after.',
    ],
  },
  {
    version: '1.4.462',
    title: 'The round 10 boss shrugs',
    when: '2026-10-13',
    items: [
      'The round 10 boss stops taking taps after four hits. The lamps have to finish that bar.',
      'A built night still brings the boss down. Four plain lamps, and a single lamp, do not.',
      'Round 5 is unchanged. A busy tapper holds it, and a night with no taps still loses it.',
    ],
  },
  {
    version: '1.4.461',
    title: 'Round 5 lights every walker',
    when: '2026-10-13',
    items: [
      'On round 5 every walker on the road glows and can be tapped. A walker cannot slip through in the dark.',
      'The first tap on a tough walker opens a little more of its bar. Later taps stay at one, and the lamps are unchanged.',
      'A busy tapper holds round 5. A night with no taps still loses round 5.',
    ],
  },
  {
    version: '1.4.460',
    title: 'The round 5 boss takes a tap',
    when: '2026-10-12',
    items: [
      'A tap on the crowned face hurts the round 5 boss again. The crown and the portrait are that walker, whichever head it wears.',
      'Walkers on the road together still wear different heads. A fast walker keeps the blue rim, a tough walker keeps the heavy shoulders, and the boss keeps the crown.',
      'A night with no taps still loses round 5.',
    ],
  },
  {
    version: '1.4.459',
    title: 'The road shows different people',
    when: '2026-10-12',
    items: [
      'Walkers on the road at the same time wear different heads. A new one takes a head nobody else is wearing.',
      'Each round steps further through the portraits, so one round is not the same one or two faces, and a night keeps changing the cast.',
      'A fast walker still has the blue rim, a tough walker still has the heavy shoulders, and a boss still wears the crown.',
    ],
  },
  {
    version: '1.4.458',
    title: 'A row of three hits harder',
    when: '2026-10-11',
    items: [
      'Three candles in a row hit walkers about a fifth harder, and two in a row hit a little harder. A boss in the first six rounds still takes the lone hit, so a zero-tap row still loses round 5.',
      'After those early bosses, a row of three reaches a little farther, so the cluster covers more of the road.',
      'The card still says a small candle is a sign of a prayer for someone.',
    ],
  },
  {
    version: '1.4.457',
    title: 'A seeded night shoots',
    when: '2026-10-11',
    items: [
      'A playtest seed no longer holds the lamps. They shoot on the same clock as a normal night.',
      'Two seeds can show different walkers. A normal night still ignores the seed.',
      'A row still does not put its extra on a boss in the first six rounds, on the shot or a splash. A zero-tap row still loses round 5.',
      'The card still says a small candle is a sign of a prayer for someone.',
    ],
  },
  {
    version: '1.4.456',
    title: 'The same night can be played twice',
    when: '2026-10-11',
    items: [
      'A playtest night can take a seed, so the same taps meet the same walkers. A normal night ignores that seed.',
      'A row still does not put its extra on a boss in the first six rounds, on the shot or a splash. A zero-tap row still loses round 5.',
      'With light taps, a row still lasts longer than the same candles set apart, and it deals more.',
      'The card still says a small candle is a sign of a prayer for someone.',
    ],
  },
  {
    version: '1.4.455',
    title: 'A row follows the finger',
    when: '2026-10-11',
    items: [
      'While you drag a candle, the ghost snaps onto a row spot from your finger, about a thumb away. If the first candle covers that spot, the ghost takes the nearest open seat beside it.',
      'A row hits walkers a little harder. The round 5 boss does not get that extra, so a zero-tap row still loses the round.',
      'The card still says a small candle is a sign of a prayer for someone.',
    ],
  },
  {
    version: '1.4.454',
    title: 'A row still meets the round 5 boss',
    when: '2026-10-11',
    items: [
      'A row of candles keeps its rate and still clears more of the road than the same candles set apart.',
      'On the round 5 boss that extra tempo is capped, so a zero-tap row still loses the round. The boss takes at least as much as candles set apart, and the walkers take more.',
      'While you drag, the ghost snaps onto a row spot when you are close. The row mark sits clear of the Candle control.',
      'The card still says a small candle is a sign of a prayer for someone.',
    ],
  },
  {
    version: '1.4.453',
    title: 'The strip keeps its width',
    when: '2026-10-11',
    items: [
      'Easy story wins keep the same picture width while you answer and after you answer. The scrollbar no longer nudges the strip or Home.',
    ],
  },
  {
    version: '1.4.452',
    title: 'A candle sits beside the road',
    when: '2026-10-11',
    items: [
      'A level I candle on the lip of the road reads Good, and the next candle can sit beside it. While you drag, the ghost says Row x2 or Row x3 and slides toward that spot.',
      'The row wears one mark. Three candles in that row hold a couple of rounds longer than the same three set apart. Six candles still end an Easy night in the middle rounds.',
      'The card still says a small candle is a sign of a prayer for someone.',
    ],
  },
  {
    version: '1.4.451',
    title: 'The first choice stays up',
    when: '2026-10-11',
    items: [
      'On a phone, the first follow-up choice sits on the screen under a shorter Home bar. The verse padding and the Great job line take less room.',
      'After you answer, the page returns to the top so Settings stays in view. A tall phone keeps one width, with the follow-up fitting and no sideways jump.',
    ],
  },
  {
    version: '1.4.450',
    title: 'A candle row shows',
    when: '2026-10-11',
    items: [
      'Candles in a row glow between each other and wear a Row mark. One candle alone shows neither. The mark appears before you plant.',
      'A row hits harder than the same candles set apart. Six candles still leave an Easy night in the middle rounds.',
      'The card says a small candle is a sign of a prayer for someone. It opens after round 3 on the cottages, and the card leaves the map in view.',
    ],
  },
  {
    version: '1.4.449',
    title: 'Story wins keep their pictures',
    when: '2026-10-11',
    items: [
      'Easy story wins keep the pictures, the story-set line, and the stars after you answer. The verse stays above Home. The rest of a long follow-up can scroll.',
    ],
  },
  {
    version: '1.4.448',
    title: 'Pack checks follow the index',
    when: '2026-10-11',
    items: [
      'The lesson count follows the pack index, and the trail line on Settings is the one the shop check looks for. Those checks run with the city scans.',
    ],
  },
  {
    version: '1.4.447',
    title: 'A row of small candles',
    when: '2026-10-11',
    items: [
      'From round 3, Easy nights can plant a cheap candle stand. It is a short light, and a row of them covers more of the road. Six is the most.',
      'The candle has no power of its own. It helps people pray and remember God. The hit on the road is only a game effect.',
      'Each maze stays locked until the round 10 boss on the map before it falls. The new-map note sits clear of the speed button, and the map names fit.',
      'Licorice fog is smaller and stays off the first bend. A pop there pays one spark.',
      'Blueberry berries wait until round 5 to split. The little ones pay no sparks.',
    ],
  },
  {
    version: '1.4.446',
    title: 'Three more stories get pictures',
    when: '2026-10-11',
    items: [
      'The porch lamp, Older than the letter, and Trust needs a ground show real pictures on Easy.',
      'The Easy win line explains hard Bible words above the verse. The Bible words stay the same.',
    ],
  },
  {
    version: '1.4.444',
    title: 'Night checks stay in step',
    when: '2026-10-11',
    items: [
      'Night Watch plays the same. The city checks follow the notes later nights already used, and a new miss cannot hide behind an older one.',
    ],
  },
  {
    version: '1.4.443',
    title: 'More walkers, and each maze has a trick',
    when: '2026-10-10',
    items: [
      'The mazes send more walkers, up to five on the road at once. A pop pays half a spark, so the extra walkers do not buy the lamps twice as fast.',
      'Far Hills has a hilltop that sees farther. Peppermint has candy-cane dashes. Caramel has sticky pools. Licorice hides faces in fog, and lamps still hit them. Blueberry berries pop into two little ones.',
      'Peppermint and Caramel keep the early walker count. A pop there pays a little more than half a spark, so an ordinary good spot can reach round 8 and a careful spot still lasts about as long. Beat round 10 and a note names the map that just opened.',
    ],
  },
  {
    version: '1.4.442',
    title: 'Five mazes after the cottages',
    when: '2026-10-10',
    items: [
      'Easy nights go A2, Far Hills, Peppermint Pass, Caramel Canyon, Licorice Woods, then Blueberry Bog.',
      'Beat round 10 on a map and the next one opens. Holding all 25 rounds on A2 still shows the Far Hills play screen.',
      'The new Far Hills replaces the first one. Walkers take every road. A night with no upgrades stops around round 7, and a spender lasts a shorter night as the mazes get harder.',
    ],
  },
  {
    version: '1.4.441',
    title: 'The Far Hills is a place you can play',
    when: '2026-10-10',
    items: [
      'Hold an Easy night through round 25, then Play starts The Far Hills. A2 is still there when you want the cottages.',
      'The hills use the same 25 rounds. The walkers are a little tougher, so a night with no upgrades still stops around round 8, and a spender reaches round 17.',
      'The lesson button keeps Android Back on the night.',
    ],
  },
  {
    version: '1.4.440',
    title: 'Lock In opens a bonus lamp step',
    when: '2026-10-10',
    items: [
      'Steps I, II, and III still cost sparks only. With no Lock In lessons, a lamp still stops at Far 1 and Strong 3.',
      'Three lessons of the same kind open one bonus step on that lamp. Love lessons open the Love lamp. Logic, Reason, and Science work the same way.',
      'A locked step says Learn in Lock In to unlock, shows a lock and the lamp name, and a button opens those lessons. Back to the night returns you.',
    ],
  },
  {
    version: '1.4.439',
    title: 'Jump lamps sit on good ground',
    when: '2026-10-10',
    items: [
      'A playtest jump plants the four lamps on open ground the ghost calls Good, spread along the road.',
      'Mend opens as a small note, the same way Still does. It does not cover the road or stop the walkers.',
    ],
  },
  {
    version: '1.4.438',
    title: 'The road lights up where a lamp can reach',
    when: '2026-10-10',
    items: [
      'While you place a lamp, the road inside the ring glows. The note says Good, Some, or Too far.',
      'Far step 1 reaches the road from a seat beside it. A seat in the corner still says Too far.',
      'With no upgrades, tapping stops around round 8. A spender clears round 10 and reaches the late teens. Round 25 is the thick boss, and it takes every lamp at Far 1 and Strong 3.',
      'Pulling a lamp gives back the sparks you spent on it, and the upgrades go with it.',
    ],
  },
  {
    version: '1.4.437',
    title: 'Strong lamps finish the thick walkers',
    when: '2026-10-10',
    items: [
      'From round 7, a Strong 3 lamp finishes a thick walker after the taps shrug. A lamp that was never upgraded still lets that walker through. Rounds 1 to 6 are unchanged.',
      'With no upgrades, an active tapper stops around round 8. A spender who buys Love to Strong 3 clears round 10 and reaches the middle teens.',
      'The round 15, 20, and 25 bosses now fall to that same Strong 3 lamp plus a few taps. A playtest jump plants the lamps and the upgrades that spender would already own.',
      'The loss screen shows three empty hearts.',
    ],
  },
  {
    version: '1.4.436',
    title: 'The glow moves after a shrug',
    when: '2026-10-10',
    items: [
      'After a thick walker or a late boss shrugs, the glow moves to the next walker. A tap on that walker counts. Lamps still hurt the one that shrugged.',
      'At a round clear, tap any planted lamp or its card. The upgrade tree opens above the bar.',
      'Hearts stay at three. Still shows as a small note before Begin, so the first walker is not covered.',
    ],
  },
  {
    version: '1.4.435',
    title: 'The round 5 boss takes a tap',
    when: '2026-10-10',
    items: [
      'A tap on the boss counts, even when another walker is ahead of it. The boss glows while it is on the road.',
      'Rounds 1 to 6 keep the same walkers as before. A thick walker still shrugs only from round 7, and a boss only from round 15.',
      'The first walker shows up in the picture within a few seconds.',
    ],
  },
  {
    version: '1.4.434',
    title: 'A boss that walks off ends the night',
    when: '2026-10-10',
    items: [
      'On a boss round, the round clears only when the boss is down. If the boss reaches the exit, the night ends.',
      'Round 5’s boss still loses health to a tap and to a lamp. A tap on the big crown still lands.',
      'Other walkers still cost at most two hearts in a round.',
      'After four taps, a thick walker shrugs. The next tap bounces off.',
    ],
  },
  {
    version: '1.4.433',
    title: 'The round clear stays out of the city',
    when: '2026-10-10',
    items: [
      'After a round, a short bar has Continue, New lamp, and Spend. Spend opens the skills. A question mark holds the long note.',
      'A lamp card opens by that lamp and does not sit on the bar. The city stays visible. Continue still starts the next round.',
      'The phone app version moves with the town. An older install can see Update available. A town change by itself does not.',
    ],
  },
  {
    version: '1.4.432',
    title: 'A finished line brings you Home',
    when: '2026-10-10',
    items: [
      'After you lock a line in, you land on Home. The saved-lines page opens only when you tap Lock In.',
      'That page has a Home button, so you can leave it.',
    ],
  },
  {
    version: '1.4.431',
    title: 'Easy lines name the speaker and God',
    when: '2026-10-10',
    items: [
      'On the Samaritan win, the neighbor line sits above Jesus said. Jesus’ words stay “Go and do likewise.”',
      'Why Gate Easy lines name God: your mind works because God gives it light, and God wrote right and wrong on your heart.',
      'The creed gloss says the Twelve are the twelve followers Jesus chose. The last picture says Peter, then the Twelve, saw him.',
    ],
  },
  {
    version: '1.4.430',
    title: 'Lamps finish the thick walkers',
    when: '2026-10-10',
    items: [
      'A glowing tap still pops and hurts a normal walker. From round 7, a thick walker only loses a little to taps. From round 15, the boss does the same. Lamps have to finish them.',
      'Strong step 3 and the Far steps hit harder, so a built watch can clear the late bosses. One lamp and taps alone cannot bring those bosses down.',
      'Round 5 stays the same. Hard is unchanged.',
      'The little gold name on the road is gone. The sparks star stays fully on the phone.',
    ],
  },
  {
    version: '1.4.429',
    title: 'The phone icon is the city coin',
    when: '2026-10-10',
    items: [
      'The app icon on the phone is the silver coin with the town, the lamp, and the cross.',
    ],
  },
  {
    version: '1.4.428',
    title: 'Story Strip words a child can say',
    when: '2026-10-09',
    items: [
      'Easy story wins explain heavy laden, likewise, and the Twelve above the Bible line. The Bible words stay the same.',
      'A wrong answer says pretty words, or that the people who saw him had no names.',
      'Come and rest, and the other Easy daily stories, ask you to tap the main idea you kept.',
    ],
  },
  {
    version: '1.4.427',
    title: 'Boss rounds pay a small bonus',
    when: '2026-10-09',
    items: [
      'Every fifth round still brings in the big walker with Boss! The walker keeps the gold crown, the wide red coat, and the long health bar.',
      'Clearing that round pays 2 extra sparks. The clear panel says Boss down +2 sparks. Losing the round pays nothing.',
      'Spending sparks and tapping can clear the later boss rounds. Standing still still loses round 5. Hard is unchanged.',
    ],
  },
  {
    version: '1.4.426',
    title: 'The phone download stays up',
    when: '2026-10-09',
    items: [
      'The Android download stays available while a new app file is put in its place.',
    ],
  },
  {
    version: '1.4.425',
    title: 'The phone app opens the live town',
    when: '2026-10-09',
    items: [
      'On the Android app, a new story shows the next time you open it.',
      'When the phone app itself is newer, a small note says Update available. Tap it, then install.',
    ],
  },
  {
    version: '1.4.424',
    title: 'Night Watch glowing taps land',
    when: '2026-10-09',
    items: [
      'A tap on the glowing walker counts. Walkers behind it no longer cover that tap. A nick still pays no sparks. Sparks still come from a walker you turn.',
      'Round 5’s boss stays the shorter bar. A playtest link shows hits, misses, tap damage, and that boss bar. Kids do not see the line.',
    ],
  },
  {
    version: '1.4.423',
    title: 'Story Strip wins fit the phone',
    when: '2026-10-09',
    items: [
      'Easy story wins on a phone keep the follow-up on the screen. The strip and the quote sit a little shorter so you can reach every choice.',
      'After you answer, Say this tomorrow shows the line you kept.',
      'The Good Samaritan win on a tall screen lets the pictures grow so the empty band under the choices goes away.',
    ],
  },
  {
    version: '1.4.422',
    title: 'Story Strip uses plain words',
    when: '2026-10-09',
    items: [
      'Easy story cards say a law teacher, badly hurt, a priest and a helper, and felt sorry and helped.',
      'Easy lines about what Paul passed on say a short list of what Christians believe. The Bible quote stays the same, and a line above it says Peter and the old holy writings.',
    ],
  },
  {
    version: '1.4.421',
    title: 'Night Watch Easy round 5 boss and clear-panel taps',
    when: '2026-10-09',
    items: [
      'Round 5’s boss is a thinner teaching bar. Lamps alone still lose that round. A few glowing taps and one Strong step hold it. Steady taps with no upgrades clear it. Later bosses stay as thick as they were.',
      'Far is blue with a reach mark. Strong is orange with a hit mark. The color stays when the buy says Need. The two buys sit farther apart, and one tap still buys.',
      'Empty space on the round-clear panel lets a tap through to a planted lamp. Continue is still the only control that starts the next round.',
      'A new skill shows when the round starts, before the walkers step out, and it stays off the clear panel. Got it does not start the round.',
    ],
  },
  {
    version: '1.4.420',
    title: 'Come and rest fills the phone',
    when: '2026-10-09',
    items: [
      'Come and rest, the three-picture story, uses a tall portrait. The pictures grow into the height of the phone, Peek and Shuffle stay under the cards, and Home stays on the screen when the story is set.',
      'The four-picture and five-picture stories stay the same size.',
    ],
  },
  {
    version: '1.4.419',
    title: 'Night Watch walkers keep their own faces',
    when: '2026-10-09',
    items: [
      'Walkers on the road together wear different heads. The circle shows the whole portrait, picked from twelve pictures, and a later wave uses the same pick, so 3× shows the same heads as 1×.',
      'Fast keeps the blue rim, Tough keeps the orange bulk, and the boss keeps the crimson mantle and gold crown. Hits and health stay the same.',
    ],
  },
  {
    version: '1.4.418',
    title: 'Night Watch lamp lands on the finger',
    when: '2026-10-09',
    items: [
      'A dragged lamp lands on the fingertip. The ghost and the planted lamp sit in the same place.',
      'Too far from the road uses the same reach as a shot. A later step is named only when that step is the first one that hits the road. The note stays on the screen at phone and tablet width.',
      'Between waves, tapping a planted lamp card opens its paths. The buy button spends the sparks, and one tap on it still buys.',
    ],
  },
  {
    version: '1.4.417',
    title: 'Night Watch Easy boss rounds',
    when: '2026-10-09',
    items: [
      'Every fifth round, one big walker steps in. A gold banner says Boss! once. The walker is a wide crimson shape with a gold crown and a long red health bar, so a phone can tell it apart without a word on the walker.',
      'Round 5’s boss is the teaching one. Lamps alone still lose that round. A few glowing taps and one harder lamp hold it.',
      'From round 13, the walkers and the later bosses push back. Buying lamps and steps still reaches round 20, and a heart drops on the way. A glowing tap stays one flat hit. 3× is the same night, faster.',
    ],
  },
  {
    version: '1.4.416',
    title: 'Easy press, same idea, taller strip',
    when: '2026-10-09',
    items: [
      'Father’s run keeps one Hold button for the whole glow. Let go — press now stays on that same button, and the tap area is a little larger so a phone press lands.',
      'On Easy, Reason and Ought say the same idea in the header and in the main idea: the mind you already trust needs a real ground, and rocks cannot write the law you already trust.',
      'On a tall phone, Easy story-strip cards and slots grow with the screen and Peek and Shuffle sit under the cards. A name chip hides when the caption already says that name.',
    ],
  },
  {
    version: '1.4.415',
    title: 'Night Watch Easy plant at a clear',
    when: '2026-10-09',
    items: [
      'At a round clear, New lamp is a button. Tap it and then tap the road, or drag it onto the road. The panel shrinks, the ring and the red spots show, and planting spends 5 sparks. The clear panel comes back. The next round starts when you tap Continue.',
      'On a loss, empty hearts stay empty. A full bar does not flash +1 heart.',
    ],
  },
  {
    version: '1.4.414',
    title: 'Story strip faces stay apart',
    when: '2026-10-09',
    items: [
      'On Easy, the small Samaritan and creed pictures name Jesus and the priest. The crop and the name sit on that person: Jesus’ hair, or the priest’s headpiece.',
      'The Good Samaritan win lines sit in a shorter band. Under the pictures, the neighbor line is plain, and Jesus’ words are only “Go and do likewise.”',
    ],
  },
  {
    version: '1.4.413',
    title: 'Night Watch Easy flat taps',
    when: '2026-10-09',
    items: [
      'A tap on the glowing face is one flat hit. It does not grow when the lamp gets stronger. Fast and plain walkers still drop in a tap or two. Tough walkers soak those taps and need the lamps.',
      'Lamps alone still lose round 5. A light tapper with one harder-hitting lamp holds that round. Steady tapping without buying stops in the middle rounds. Buying each break reaches the later rounds.',
      '3× runs the same night faster. Lamps, walkers, spawns, and the leak grace share one clock.',
    ],
  },
  {
    version: '1.4.412',
    title: 'Night Watch Easy live prove',
    when: '2026-10-09',
    items: [
      'Rounds from 5 on send more walkers with thicker health, including tough ones. Lamps alone lose round 5. Tapping without upgrades walls around round 8. Buying lamps and steps reaches the later rounds.',
      'A glowing Fast walker keeps a blue rim and speed ticks, and a glowing Tough walker keeps an orange ring, so the type still reads. Pulling a lamp asks first and says how many sparks come back. On a tablet the map stays on the screen, and the Far Hills card sits in the middle.',
    ],
  },
  {
    version: '1.4.411',
    title: 'Night Watch Easy fast and tough walkers',
    when: '2026-10-09',
    items: [
      'From round 4, some walkers are fast: slim, leaning, with blue motion streaks, and a short health bar. A lamp that reaches farther catches them.',
      'From round 7, bulky dark walkers step a little slower and take many more hits. A stronger lamp brings them down, and turning one pays an extra spark.',
    ],
  },
  {
    version: '1.4.410',
    title: 'Night Watch Easy R5 tap value + R6–R7 curve',
    when: '2026-10-09',
    items: [
      'On Easy, a tap on the glowing face hits twice as hard. Round 5 walks faster, so lamps alone lose that round and taps can hold it.',
      'Each round you clear gives one heart back, up to three, with a small +1 ♥. One bad round does not empty the next.',
    ],
  },
  {
    version: '1.4.409',
    title: 'Night Watch Easy tap fairness + heart pacing',
    when: '2026-10-09',
    items: [
      'On Easy, only the glowing face takes a tap. Any other tap says Tap the glowing face. It does not spend a heart, let a walker through, or slow the lamps.',
      'A leak still costs one heart. The next short moment is free, and one round can spend at most two hearts, so one bad moment cannot empty the bar.',
    ],
  },
  {
    version: '1.4.408',
    title: 'Night Watch lamps hold the middle rounds',
    when: '2026-10-09',
    items: [
      'Tapping a lamp step buys it on the first tap. Continue waits if that tap is still landing.',
      'On Easy, a walker who finishes the road costs one heart. The night ends when the hearts are gone. You see One got through! and the heart drop, and the loss line shows the hearts left.',
      'Rounds 7 to 12 are a little softer, so the lamps do more of the killing and a spender can keep going through them.',
    ],
  },
  {
    version: '1.4.407',
    title: 'Night Watch round jump needs a playtest flag',
    when: '2026-10-09',
    items: [
      'A link opens Easy round 25 only when that same link says playtest=1, or when Night Watch debug freeze is on in Settings. Any other link starts at round 1.',
    ],
  },
  {
    version: '1.4.406',
    title: 'Night Watch opens the Far Hills',
    when: '2026-10-09',
    items: [
      'When Easy Night Watch holds through round 25, a new place is unlocked. The Far Hills show as a coming-soon card, and Home takes you back. Hard nights are unchanged.',
      'After that night, Home marks Night Watch with a small Far Hills badge.',
    ],
  },
  {
    version: '1.4.405',
    title: 'Night Watch lamps grow on two paths',
    when: '2026-10-09',
    items: [
      'Easy lamps have two paths, Far and Strong, with three steps each. Far reaches farther. Strong hits harder. One path can go to three. The other stops at one. Steps cost 3, then 6, then 12 sparks, so a lamp is not finished in the early rounds.',
      'Round 6 needs a second step on either path. Tap a planted lamp between rounds to buy a step. Hard still upgrades one step at a time.',
    ],
  },
  {
    version: '1.4.404',
    title: 'Night Watch Easy runs 25 rounds',
    when: '2026-10-09',
    items: [
      'Easy Night Watch runs 25 rounds. The first six are unchanged. Later rounds bring more walkers and more health, and the walk stays readable. Every fourth round eases off a little.',
      'From round 15, several Level III lamps and all four planted lamps are what hold the road. The map says Round 12 of 25. A miss tells you the round you reached. When round 25 holds, the night held.',
    ],
  },
  {
    version: '1.4.403',
    title: 'Story strip pictures grow',
    when: '2026-10-09',
    items: [
      'Easy order pictures take more of each card, in the slots, the tray, and the win. On the Samaritan road, the win words are easier to read, and the last picture is the inn, where the helper pays for the man’s care.',
    ],
  },
  {
    version: '1.4.402',
    title: 'Night Watch Easy runs six rounds',
    when: '2026-10-09',
    items: [
      'Easy Night Watch is six rounds. Each round brings a few more walkers, a little more speed, and a little more health. Rounds 1 to 4 stay winnable with Level I lamps. Round 5 is tight unless you tap. Round 6 needs a lamp at Level II.',
      'The map says Round 3 of 6. When the sixth round holds, the night held.',
    ],
  },
  {
    version: '1.4.401',
    title: 'Story strip pictures fill the card',
    when: '2026-10-09',
    items: [
      'Easy order pictures sit larger on the card, and every win caption keeps its period. The last win card is the same height as the others. The Samaritan road’s last picture is new, so the asking and the helping are easy to tell apart.',
    ],
  },
  {
    version: '1.4.400',
    title: 'Night Watch Easy sparks buy more',
    when: '2026-10-09',
    items: [
      'On Easy, a lamp costs 3 sparks to reach II and 6 to reach III. Every lamp pays the same price for the same step. Wave 1 cannot raise both free lamps to the top.',
      'After Begin, drag or tap another lamp onto open ground. That lamp costs 5 sparks. The ghost turns red on the road and houses, and the ring is the real reach. Lamps planted before Begin stay free.',
      'A dragged lamp lands under the finger. Too far from the road stays on the screen.',
    ],
  },
  {
    version: '1.4.399',
    title: 'Story strip words stay whole',
    when: '2026-10-09',
    items: [
      'Easy order captions keep each word whole, in the slots and on the win. The Samaritan road uses cut-out pictures like the other stories, so faces stay whole. The win strip is shorter so the Home button stays on the phone.',
    ],
  },
  {
    version: '1.4.397',
    title: 'Story strip hints wait for a miss',
    when: '2026-10-09',
    items: [
      'Easy order puzzles glow the next card only after two misses on that step, then the glow clears when you place it. Five-frame slots use a short line you can read. Tray cards stay picture-sized when only a few are left. Samaritan pictures fill the card the same way, with the role in bold.',
    ],
  },
  {
    version: '1.4.395',
    title: 'Story strip Easy is easier to see',
    when: '2026-10-09',
    items: [
      'Easy order puzzles glow the right card after two misses, with a gold ring and a lift. A wrong tap wiggles farther and flashes red. Picture faces stay whole in the tray and on the strip, and five-frame slots keep a short caption. The start button says Order the story. A playtest link can open one puzzle without unlocking the street.',
    ],
  },
  {
    version: '1.4.394',
    title: 'Order puzzles become picture panels',
    when: '2026-10-08',
    items: [
      'Easy order puzzles are a story strip. Numbered jigsaw slots sit on top. Every remaining picture waits in the tray, face up, with its caption. Tap the panel that comes next. A right panel snaps in. A wrong one wiggles back. After two misses the right card glows. On a win the strip stays, then a short RSV verse card. Hard adds one extra card and a Check order button.',
    ],
  },
  {
    version: '1.4.393',
    title: 'Night Watch walkers enter at the gate',
    when: '2026-10-08',
    items: [
      'Walkers step in at the gate. A level I lamp near the road can still pop a walker. A lamp set back says Reaches at Level II or Reaches at Level III when a stronger lamp would reach the road. Too far from the road shows only when even level III cannot reach. The lamp card says the same thing. Tapping a planted lamp while walkers are out does not count as a miss.',
    ],
  },
  {
    version: '1.4.392',
    title: 'Night Watch lamps show when they reach the road',
    when: '2026-10-08',
    items: [
      'Easy Night Watch paints the ring gold when a lamp can reach the yellow road, and lights that stretch of road. A lamp too far away turns the ring amber and says Too far from the road. You can still plant it. A level I lamp reaches a little farther, so one near the road can pop a walker. A gold dot marks the spot the lamp will land.',
    ],
  },
  {
    version: '1.4.391',
    title: 'Night Watch lamps drag onto the map',
    when: '2026-10-08',
    items: [
      'Easy Night Watch lets you drag Love, Logic, Reason, or Science onto open ground. The lamp and its ring follow your finger and turn red over the road, a house, or the cards. Letting go on red puts the lamp back and spends nothing. A short tap still picks a card, then a tap on open ground plants it. Begin stays pale until a lamp is planted, then turns solid gold.',
    ],
  },
  {
    version: '1.4.390',
    title: 'Night Watch lamps plant on open ground',
    when: '2026-10-08',
    items: [
      'Easy Night Watch lets you tap Love, Logic, Reason, or Science, then tap open ground to plant that lamp. The road, houses, trees, water, and the buttons stay blocked. A blocked tap shows a red lamp and does not plant. The ring you see is the ring that hits. Begin still stays pale until a lamp is planted, then turns solid gold.',
    ],
  },
  {
    version: '1.4.389',
    title: 'Night Watch Begin waits for a lamp',
    when: '2026-10-08',
    items: [
      'With no lamps planted, Begin the watch is pale and says Plant a lamp first. The lamp cards give a small nudge. After a lamp is planted, Begin is solid gold and starts the watch.',
    ],
  },
  {
    version: '1.4.388',
    title: 'Night Watch Upgrade waits for a spark',
    when: '2026-10-07',
    items: [
      'When you have no sparks, Upgrade is grey and says Need a spark. Love, Logic, Reason, and Science do not say Tap until you have a spark to spend.',
    ],
  },
  {
    version: '1.4.387',
    title: 'Night Watch hides the stuck diamond',
    when: '2026-10-07',
    items: [
      'Easy Night Watch no longer shows a diamond that stays at 0. Each lamp still shows its gold 1, and sparks still show on the star.',
    ],
  },
  {
    version: '1.4.386',
    title: 'Night Watch upgrades the lamp you opened',
    when: '2026-10-07',
    items: [
      'Between waves, Upgrade spends a spark on the lamp you just opened. After Love levels, opening Logic and tapping Upgrade levels Logic.',
    ],
  },
  {
    version: '1.4.385',
    title: 'Night Watch face taps hit',
    when: '2026-10-07',
    items: [
      'Easy Night Watch counts a tap on the glowing face. That walker takes the hit and can pop. Wrong shows only when the tap misses the face, and it fades.',
    ],
  },
  {
    version: '1.4.384',
    title: 'Night Watch can lose a heart',
    when: '2026-10-07',
    items: [
      'Easy Night Watch drops a heart when a walker finishes the road. When the hearts are gone, the night ends and you can try again. A lamp far from the yellow road, such as Witness Square, no longer pops the whole wave by itself.',
    ],
  },
  {
    version: '1.4.383',
    title: 'Night Watch Begin stays clear',
    when: '2026-10-07',
    items: [
      'Easy Night Watch keeps Begin the watch easy to read until the first lamp is planted. It fades after that plant. The Sparks count stays clear of the walker name.',
    ],
  },
  {
    version: '1.4.382',
    title: 'Night Watch porch paths are candy',
    when: '2026-10-07',
    items: [
      'Easy Night Watch shows thick candy paths from the cottage porches to the yellow road. Pink, lilac, and mint sweets sit on white icing so the paths are easy to see on a phone.',
    ],
  },
  {
    version: '1.4.381',
    title: 'Night Watch can run at 3×',
    when: '2026-10-07',
    items: [
      'Easy Night Watch adds a speed control. The night starts at normal speed. It shows Locked until wave 3. Then it shows 1× and Available. Tap it and it shows 3× Active. Tap again to go back to 1×.',
    ],
  },
  {
    version: '1.4.380',
    title: 'Night Watch skills recharge',
    when: '2026-10-07',
    items: [
      'Easy Night Watch skills open one at a time. Still freezes the walkers. Mend fills your hearts and holds the gate. Tap a skill when it says TAP. It recharges after you use it. The first time a skill opens, a short card tells you what it does.',
    ],
  },
  {
    version: '1.4.379',
    title: 'Night Watch phone map uses the screen',
    when: '2026-10-07',
    items: [
      'Easy Night Watch on a phone drops the purple frame so the map fills the screen. Walker names shrink to one small line. Love, Logic, Reason, and Science show as icons. The wave count sits on the map.',
    ],
  },
  {
    version: '1.4.378',
    title: 'Night Watch plants all four from the first wave',
    when: '2026-10-07',
    items: [
      'Easy Night Watch lets you plant Love, Logic, Reason, and Science from the first wave. Each type shows 1 until you set it on its own gold ring. Pull puts that 1 back when another ring is open. The glowing face is only for walkers.',
    ],
  },
  {
    version: '1.4.377',
    title: 'Night Watch towers are Love, Logic, Reason, and Science',
    when: '2026-10-07',
    items: [
      'Easy Night Watch plants the four sidebar types: Love, Logic, Reason, and Science. Each one has its own color and icon. Planting uses that type’s one slot. Pull puts the slot back. Sparks still raise it from I to II or III.',
    ],
  },
  {
    version: '1.4.376',
    title: 'Night Watch walkers spawn spaced',
    when: '2026-10-07',
    items: [
      'Easy Night Watch walkers enter spaced along the road. The first face stays ahead. Later faces come in behind it, so you can read each one.',
    ],
  },
  {
    version: '1.4.375',
    title: 'Night Watch lamp levels up',
    when: '2026-10-07',
    items: [
      'Upgrade on a planted lamp plays a short burst. The lamp grows brighter, the level steps from I to II or II to III, and the spark spend shows −1✦.',
    ],
  },
  {
    version: '1.4.374',
    title: 'Night Watch lamp card can pull',
    when: '2026-10-07',
    items: [
      'The lamp upgrade card has a small trash control. Pull takes that lamp off the road. The last lamp stays.',
    ],
  },
  {
    version: '1.4.373',
    title: 'Night Watch lamp upgrade card',
    when: '2026-10-06',
    items: [
      'Tap a planted lamp to open its upgrade card. The next level and spark cost sit above a gold Upgrade button. Range and damage go up. Pull is a small trash control.',
    ],
  },
  {
    version: '1.4.372',
    title: 'Night Watch shows the walker to tap',
    when: '2026-10-06',
    items: [
      'The walker to tap glows with a gold ring and a bouncing arrow. Other walkers stay quieter. Lamps still shoot with a beam, a flash, and a spark.',
    ],
  },
  {
    version: '1.4.371',
    title: 'Night Watch shots you can see',
    when: '2026-10-06',
    items: [
      'When a lamp shoots, its range circle turns solid, a bright beam reaches the walker, and the face flashes. The pop and spark stay.',
    ],
  },
  {
    version: '1.4.370',
    title: 'Night Watch lamps fight on their own',
    when: '2026-10-06',
    items: [
      'Planted lamps shoot walkers in range. A hit flashes, a pop shows when a walker falls, and a spark lands.',
    ],
  },
  {
    version: '1.4.369',
    title: 'Easy Keep/Toss keeps long words whole',
    when: '2026-10-06',
    items: [
      'Easy Keep/Toss sorted cards wrap on spaces. A long word like guaranteed stays in one piece.',
    ],
  },
  {
    version: '1.4.368',
    title: 'Easy story lines stay whole on a phone',
    when: '2026-10-06',
    items: [
      'Easy story lines stay whole on a phone. The short story wraps so you can read every line.',
    ],
  },
  {
    version: '1.4.367',
    title: 'Home top bar stays readable on a phone',
    when: '2026-10-06',
    items: [
      'Home top bar stays readable on a phone.',
    ],
  },
  {
    version: '1.4.366',
    title: 'Run fail hint is easier to read',
    when: '2026-10-06',
    items: [
      'Run fail hint is easier to read.',
    ],
  },
  {
    version: '1.4.365',
    title: 'Star lamps show up after you build',
    when: '2026-10-06',
    items: [
      'Star lamps show up after you build. The map lights the next lamps, and Build It says what changed.',
    ],
  },
  {
    version: '1.4.364',
    title: 'Phone checks the Easy walk',
    when: '2026-10-06',
    items: [
      'Phone checks keep the Easy walk honest.',
    ],
  },
  {
    version: '1.4.363',
    title: 'Quiet pause waits until Home',
    when: '2026-10-06',
    items: [
      'A quiet pause shows only after you finish and get Home.',
    ],
  },
  {
    version: '1.4.362',
    title: 'Easy Lock In keeps the line you locked',
    when: '2026-10-06',
    items: [
      'Easy Lock In: the right why shows LOCKED!, then Say this tomorrow for that line. A quiet pause waits until after that line.',
    ],
  },
  {
    version: '1.4.361',
    title: 'Easy Lock In stacks the locked cards',
    when: '2026-10-06',
    items: [
      'Easy Lock In: LOCKED! sits above the cards on a phone. The why you kept and the main idea stay readable. Nothing covers the words.',
    ],
  },
  {
    version: '1.4.360',
    title: 'Easy win screen shows the next step',
    when: '2026-10-06',
    items: [
      'Easy Match road: after Helped!, the win card shows the line you kept, and Lock In next is a label you can read.',
    ],
  },
  {
    version: '1.4.359',
    title: 'Easy maze stays under a fast thumb',
    when: '2026-10-06',
    items: [
      'Easy Match road: quick taps keep the blue walker on the path. The board stays still instead of jumping or sticking.',
    ],
  },
  {
    version: '1.4.358',
    title: 'Easy Match stays at the inn',
    when: '2026-10-06',
    items: [
      'Easy Match: stepping onto the inn shows Helped! and ends the road. The round does not jump back to Find the hurt man.',
    ],
  },
  {
    version: '1.4.357',
    title: 'Easy Home shows what to do next',
    when: '2026-10-05',
    items: [
      'Easy Home numbers the trail: 1 Read, then 2 Match, then 3 Lock In. The gold button is the one to tap. Read comes first when today’s story is still open. Lock In waits until Match is done.',
    ],
  },
  {
    version: '1.4.356',
    title: 'Easy Keep/Toss first miss stays honest',
    when: '2026-10-05',
    items: [
      'Easy Keep/Toss: the first miss, with Toss empty and a line still on the card, says that line is not sorted yet. “A line is in the wrong bin” shows only when a line is sitting in the wrong bin.',
    ],
  },
  {
    version: '1.4.355',
    title: 'Easy Lock In stays with the proof',
    when: '2026-10-05',
    items: [
      'Easy Lock In no longer opens the Hurt Man maze. Lock In shows the line you just kept — main idea, why, and from — or the next beat when that beat is not the mercy road. Match still starts the road when that story is the one to play.',
    ],
  },
  {
    version: '1.4.354',
    title: 'Easy Keep/Toss names an unfinished line',
    when: '2026-10-05',
    items: [
      'Easy Keep/Toss: when Toss is empty and a line is still on the card, the note says that line is not sorted yet. “Those bins still mix” shows only when a line is sitting in the wrong bin.',
    ],
  },
  {
    version: '1.4.353',
    title: 'Easy Lock In why choices stay still',
    when: '2026-10-05',
    items: [
      'Easy Lock In “Tap why this is true”: on a phone the why choices stay put so a thumb can hit them. Toss, lock, and press still play.',
    ],
  },
  {
    version: '1.4.352',
    title: 'Hold to run ignores the phone menu',
    when: '2026-10-05',
    items: [
      'Easy Father Dash: holding Hold to run starts the run. A long press no longer opens the browser menu or selects the words on the button.',
    ],
  },
  {
    version: '1.4.351',
    title: 'Easy Lock In matches the story hold',
    when: '2026-10-05',
    items: [
      'After a sort walk (seed and soil): Lock In main-idea choices and why-blast now rehearse the same claim and reason you learned on the story — not the shorter sort tile lines.',
    ],
  },
  {
    version: '1.4.350',
    title: 'Easy Match ends after HELPED!',
    when: '2026-10-05',
    items: [
      'Story Creek road Match: when you reach the inn and see HELPED!, the maze grid closes and the win takeaway and Lock In button show — no fresh “Find the hurt man” board under the stamp.',
    ],
  },
  {
    version: '1.4.349',
    title: 'Night Watch debug freeze for playtests',
    when: '2026-10-05',
    items: [
      'Settings → Developer: Night Watch debug freeze (playtests). When on, Easy Night Watch starts each wave paused so walkers hold still while you read the side cue and tap the glowing face. Resume walkers / Pause walkers on the board. Default off — kids never see it unless a playtester turns it on.',
    ],
  },
  {
    version: '1.4.348',
    title: 'Night Watch porch lamp reaches the road',
    when: '2026-10-03',
    items: [
      'Easy Night Watch counts lamp range from the East porch seat out to the yellow road, so a walker in front of that lamp can take Love taps again. Walkers still down at the gate stay out of reach — no map-wide Love shot.',
    ],
  },
  {
    version: '1.4.347',
    title: 'Night Watch lamps respect range',
    when: '2026-10-03',
    items: [
      'Easy Night Watch only damages walkers that are close enough to the lamp or power you use. A far walker on the road is out of reach until it walks into range. Bill: “They can be attacked from anywhere.” That is fixed here.',
    ],
  },
  {
    version: '1.4.346',
    title: 'Night Watch faces lose the chevron',
    when: '2026-10-03',
    items: [
      'Easy Night Watch no longer puts a yellow triangle on the walker you should tap. The left list and the small tap pop still show who to hit. Fixes #489.',
    ],
  },
  {
    version: '1.4.345',
    title: 'Night Watch walkers stay one size',
    when: '2026-10-03',
    items: [
      'Night Watch faces on the road stay the same size while they walk. They do not start tiny and pop big on a tall phone. Fixes #488.',
    ],
  },
  {
    version: '1.4.344',
    title: 'Night Watch skills look like choices',
    when: '2026-10-03',
    items: [
      'After a wave, Still and Mend show as two big skill buttons you can tap. Love on the right glows Tap when it can take a spark. Fixes #493.',
    ],
  },
  {
    version: '1.4.343',
    title: 'Night Watch towers can level up',
    when: '2026-10-03',
    items: [
      'After a wave, tap a planted lamp or Love on the right rail. Each spark raises it to II or III. Fixes #491.',
    ],
  },
  {
    version: '1.4.342',
    title: 'Night Watch lets you plant lamps',
    when: '2026-10-03',
    items: [
      'Easy Night Watch opens with a plant step: tap gold rings on the map to add lamps, then tap Begin the watch. Fixes #492.',
    ],
  },
  {
    version: '1.4.341',
    title: 'More candy on the Home map',
    when: '2026-10-02',
    items: [
      'Easy Home: Star lamps, Sky Watch, and Meaning Ridge get candy map pictures as they grow, like the other lots on the map.',
    ],
  },
  {
    version: '1.4.340',
    title: 'Win verse you can read',
    when: '2026-10-02',
    items: [
      'After Father hugs you or the road says HELPED!, the Yes line and Bible bit are dark ink on cream so you can read them on your phone. Fixes #480.',
    ],
  },
  {
    version: '1.4.339',
    title: 'Remove ads stays on Home',
    when: '2026-10-02',
    items: [
      'After Lock In or Match, the quiet pause’s Remove ads button no longer drops you on Settings. It closes the pause, keeps you on Home, and says Remove ads · Coming with stores. Continue the trail still works. Fixes #475.',
    ],
  },
  {
    version: '1.4.338',
    title: 'Walk before Build It',
    when: '2026-10-02',
    items: [
      'On Easy Home, gold Build this only shows when a raise is really ready. If you still need today’s story, the dock sends you to Read today’s story — you do not pay to build; you finish the walk first. Fixes #438.',
    ],
  },
  {
    version: '1.4.337',
    title: 'Build It actually builds',
    when: '2026-10-02',
    items: [
      'On Easy Home, Build this now raises the building you earned — the map shows the next look instead of sending you to Walk. Fixes #438.',
    ],
  },
  {
    version: '1.4.336',
    title: 'Easy trail gets its own home',
    when: '2026-10-02',
    items: [
      'The Easy trail now lives in its own home. It works the same as before: a new line starts with Match, Lock In helps you keep it, then you go back Home for the next line. Fixes #476.',
    ],
  },
  {
    version: '1.4.335',
    title: 'Lock In gets its own home',
    when: '2026-10-02',
    items: [
      'Lock In now lives in its own home. It works the same as before: after Match teaches a line, Lock In helps you keep it, then you go back Home. A new line still starts with Match. Fixes #476.',
    ],
  },
  {
    version: '1.4.334',
    title: 'Father run gets its own home',
    when: '2026-10-01',
    items: [
      'Father run now lives in its own home. It plays the same as before: hold to run, press the glow, hug before the speech is done. Father run is still a Match game. Fixes #476.',
    ],
  },
  {
    version: '1.4.333',
    title: 'Match games get one home',
    when: '2026-10-01',
    items: [
      'Every Easy Match game now sits on one list: gem Match, Father run, road maze, Creed merge, source dig, and story snap. Each one plays the same as before, and Father run is still a Match game. Fixes #476.',
    ],
  },
  {
    version: '1.4.332',
    title: 'Easy Trail frame',
    when: '2026-10-01',
    items: [
      'Easy Trail has a frame of empty shelves for Match, Father, and Lock In. The games play the same. Those homes come later. Fixes #476.',
    ],
  },
  {
    version: '1.4.331',
    title: 'Night Watch health bar stays thin',
    when: '2026-10-01',
    items: [
      'The health line under each Night Watch walker is a thin bar, so it does not ride along as a big sticker while they move. Fixes #472.',
    ],
  },
  {
    version: '1.4.330',
    title: 'Night Watch tap stays small',
    when: '2026-10-01',
    items: [
      'Tapping a Night Watch face plays a short pop and a turn toward heaven. The face on the road stays small. Fixes #469.',
    ],
  },
  {
    version: '1.4.329',
    title: 'Night Watch Still and Mend',
    when: '2026-10-01',
    items: [
      'After a Night Watch wave, spend a spark on Still or Mend. During the next wave, Still freezes the walkers for a moment and Mend gives one heart back, up to three. The last wave still needs a stronger tool. Fixes #463.',
    ],
  },
  {
    version: '1.4.328',
    title: 'Night Watch five waves',
    when: '2026-10-01',
    items: [
      'One night is five waves. Clear a wave, spend sparks, then tap Continue for the next. Wave 5 is faster and tougher, so Love I leaks until a tool is raised. Each new walker tells a short story once in the side list. Fixes #462. Fixes #464.',
    ],
  },
  {
    version: '1.4.327',
    title: 'Night Watch towers upgrade',
    when: '2026-10-01',
    items: [
      'Night Watch Love, Logic, Reason, and Science show I, II, or III on the rail. Turning a walker earns a spark. After the wave, tap an unlocked tool to spend a spark and raise it. II and III reach farther and hit harder. Sparks are for this night only. Fixes #461',
    ],
  },
  {
    version: '1.4.326',
    title: 'Night Watch side roster',
    when: '2026-10-01',
    items: [
      'Night Watch kind names and taunts sit in a list on the left, so the road stays clear and the faces stay easy to see. Tap the face still marks who to tap. Fixes #460',
    ],
  },
  {
    version: '1.4.325',
    title: 'Night Watch enemy varieties',
    when: '2026-10-01',
    items: [
      'Night Watch walks all six kinds in one wave: Accuser, Cold Heart, Mockery, Tempter, Despair, and Whisper. The kind name by each face is big enough to read on a phone. Fixes #452',
    ],
  },
  {
    version: '1.4.324',
    title: 'Night Watch enemies remaining',
    when: '2026-10-01',
    items: [
      'Night Watch shows how many enemies are still left in the wave. The count starts at the wave total and drops each time a walker turns toward heaven, down to none left. Easy reads TAP N left. Hard reads N left · TAP. Fixes #453',
    ],
  },
  {
    version: '1.4.323',
    title: 'Night Watch HP bar',
    when: '2026-10-01',
    items: [
      'Each Night Watch walker has a gold HP bar under the face. The bar shrinks on a matching hit and empties when the walker turns toward heaven. Easy and Hard both show it. Fixes #451',
    ],
  },
  {
    version: '1.4.322',
    title: 'Night Watch walker portraits',
    when: '2026-10-01',
    items: [
      'Night Watch bad guys wear their own faces again. Cold Heart, Accuser, Tempter, Despair, Whisper, and Mockery each show a different portrait, so Easy is not one shared dark blob. Tap the face still marks who to tap. Fixes #450',
    ],
  },
  {
    version: '1.4.321',
    title: 'Match board stays planted',
    when: '2026-10-01',
    items: [
      'After you find the first word on Match, the letter grid stays in the same place and the same size. Letters you have not found look the same as they did before. Only the trail you just found pops. The word dock keeps its height, so the board does not jump. Fixes #443',
    ],
  },
  {
    version: '1.4.320',
    title: 'Easy restart keeps Match and Dig',
    when: '2026-10-01',
    items: [
      'After Start over, Home offers the open line’s Match game first. Gem Match is the arcade, and when the trail reaches a dig line that same Match opens Source Dig. Lock In quizzes wait until that game is finished, and a fresh walk does not reuse lines already marked taught. Fixes #448',
    ],
  },
  {
    version: '1.4.319',
    title: 'Easy show-it — Who helped?',
    when: '2026-10-01',
    items: [
      'Easy Learn for the mercy road (ph-road) plays a short show-it clip, then asks who helped with three pictures: the hurt man, someone walking past, and the helper. The helper opens Match. A wrong picture shakes so you can try again. Other Easy lessons keep the short story card. Fixes #439',
    ],
  },
  {
    version: '1.4.318',
    title: 'Easy Match person and place variety',
    when: '2026-10-01',
    items: [
      'Easy Match boards rotate keepers and places so the person and the spot change from board to board. Lark Banner, Ruth Quill, Leah Lamp, and the other keepers each hold the line where that story lives — Quiet Stoop, Creed Bench, Lamp Lane, Seed Field, and the rest — while the lesson words stay true. Fixes #444',
    ],
  },
  {
    version: '1.4.316',
    title: 'Night Watch enemy HP',
    when: '2026-10-01',
    items: [
      'Night Watch walkers now take more than one matching hit before they turn toward heaven. Tiny gold pips under each face show how many hits are left. On Easy most walkers need 2 taps (Despair needs 3), and every tap still counts. On Hard, quick walkers need 2, middle ones 3, and Despair 4; a weak tool still only pushes a walker back. Map, road, and the Love / Logic / Reason / Science dock are unchanged.',
    ],
  },
  {
    version: '1.4.315',
    title: 'Night Watch whole locked A2 plate',
    when: '2026-09-30',
    items: [
      'Night Watch now shows the whole painted A2 map instead of a landscape slice of it: all five candy cottages, the full winding yellow road, the golden gate, and the money-balloon corner. Walkers come in through the painted gate and follow the yellow road up to the top cottage, and the lamp lots sit on open ground beside the road. The Love / Logic / Reason / Science dock still floats on the right. Fixes #418',
    ],
  },
  {
    version: '1.4.314',
    title: 'Night Watch C&C float over map',
    when: '2026-09-30',
    items: [
      'Night Watch hands the map the full width: the right Love / Logic / Reason / Science dock now floats as a see-through cutaway over the map’s right edge instead of reserving its own column, so the purple strip beside the map is gone. The four buttons stay tappable, the money balloon, coin read, corner docks, and whole-map fit stay as they were. Fixes #418',
    ],
  },
  {
    version: '1.4.313',
    title: 'Night Watch compact chrome — map gets the space',
    when: '2026-09-30',
    items: [
      'Night Watch gives the map the room: the helper sticker, miss toast, plant button, tips, and the try-again card now float small on the stage’s bottom-left corner instead of stacking under it, Easy drops the “Night Watch / Tap the dark face.” title (the HUD and the on-map “Tap the face.” cue already teach it) and the duplicate tip line, so the stage takes that height. Whole-map fit and the right Love / Logic / Reason / Science rail stay as they were. Fixes #418',
    ],
  },
  {
    version: '1.4.312',
    title: 'Night Watch whole plate visible — undo zoom crop',
    when: '2026-09-30',
    items: [
      'Night Watch shows the whole candy map again: the board keeps the full stage under the chrome HUD beside the right C&C rail, but the map now fits inside it (cottages, the full yellow road, and the gate all at once) instead of zooming in on one cottage. Purple edges fill any leftover stage; walkers, lamps, and tap cues use the same fit so they stay on the road. Fixes #418',
    ],
  },
  {
    version: '1.4.311',
    title: 'Night Watch playfield full-bleed under chrome',
    when: '2026-09-30',
    items: [
      'Night Watch playfield fills the phone: the board takes every px under the chrome HUD beside the right C&C rail (no more short letterbox and empty purple below), the candy map cover-crops edge-to-edge around the yellow road, and walkers, lamps, and tap cues ride the same crop so they stay on the road. Fixes #418',
    ],
  },
  {
    version: '1.4.310',
    title: 'Night Watch UiShell — right C&C + chrome HUD',
    when: '2026-09-30',
    items: [
      'Night Watch UiShell: Love / Logic / Reason / Science dock now stands as a compact right rail beside the board (no bottom 2×2), purple chrome HUD bar carries hearts, TAP count, and an insight coin, and a left star balloon reads your existing stars — map-first, no new economy. Fixes #418',
    ],
  },
  {
    version: '1.4.309',
    title: 'Night Watch Map+Path — walkers on the A2 yellow road',
    when: '2026-09-30',
    items: [
      'Night Watch: walkers follow the painted yellow road centerline on the A2 map plate (bottom-edge entry, S-curve, top-edge exit); the jagged neon road overlay is gone and lot seats sit beside the painted road (#418)',
    ],
  },
  {
    version: '1.4.308',
    title: 'Night Watch ENEMIES — dark path walkers',
    when: '2026-09-30',
    items: [
      'Easy Night Watch: dark-face walkers on the soft TD path via the enemies module (Parts face when registered), with RAID_CAST taunts on each walker; the tap cue stays on path walkers, not a lone HTML face-circle (#418)',
    ],
  },
  {
    version: '1.4.307',
    title: 'Night Watch tower lamps on pads',
    when: '2026-09-30',
    items: [
      'Night Watch planted lots show idle and firing lamp tower sprites on their pads — soft TD plant toys only. Fixes #418',
    ],
  },
  {
    version: '1.4.306',
    title: 'Night Watch PARTS — sprite registry',
    when: '2026-09-30',
    items: [
      'Night Watch PartsModule: lot, lamp (idle/firing), and dark walker face cutouts live in src/assets/defend/ with registry fallbacks — soft TD play unchanged (#418)',
    ],
  },
  {
    version: '1.4.305',
    title: 'Night Watch A2 yellow road path',
    when: '2026-09-30',
    items: [
      'Night Watch: walker polyline and lot seats follow the A2 candy plate road — sharp gate turn, upper-left finish clear of the bush (#418)',
    ],
  },
  {
    version: '1.4.304',
    title: 'Night Watch A2 map plate',
    when: '2026-09-30',
    items: [
      'Fixes #418: Night Watch Easy board — A2 candy playfield plate paints under the soft-TD road and towers (MAP hop)',
    ],
  },
  {
    version: '1.4.303',
    title: 'Night Watch frame',
    when: '2026-09-30',
    items: [
      'Night Watch plays the same on Easy: the board now runs through its own frame, map, road, parts, lamp, and walker modules so new art and walkers can land one at a time (#418)',
    ],
  },
  {
    version: '1.4.302',
    title: 'Easy Night Watch little wave on path',
    when: '2026-09-27',
    items: [
      'Easy Night Watch: 2–3 dark walkers on the soft TD path with faces and taunts; tap walkers on the road (TAP juice kept). Bill redirect / Fixes #418',
    ],
  },
  {
    version: '1.4.301',
    title: 'Night Watch Phase 2 hop 1 — Easy TAP juice',
    when: '2026-09-27',
    items: [
      'Easy Night Watch: successful TAP pops squash, heaven-lift spark, gold + flash, and Combo ×2 from the second hit (Fixes #418)',
    ],
  },
  {
    version: '1.4.300',
    title: 'Easy Night Watch TAP Phase 1 taunt',
    when: '2026-09-27',
    items: [
      'Easy Night Watch: mid-wave TAP face shows walker kind label and short taunt on the cue bubble, with tap teach kept below (Fixes #418 residual)',
    ],
  },
  {
    version: '1.4.299',
    title: 'Easy Night Watch unpark',
    when: '2026-09-27',
    items: [
      'Easy: Night Watch opens from Home again so Phase 1 prove can run on Easy (Fixes #418 residual)',
    ],
  },
  {
    version: '1.4.298',
    title: 'Night Watch Phase 1 fantasy reskin',
    when: '2026-09-27',
    items: [
      'Night Watch: prayer-watch chrome, dark fantasy walker faces and short taunts, quiet Guardian · Messenger sticker (Fixes #418)',
    ],
  },
  {
    version: '1.4.297',
    title: 'Easy Dig tap verse ref reveals RSV text',
    when: '2026-09-27',
    items: [
      'Easy Dig: tap a Bible reference to read the RSV words in-app on parchment, with a quiet RSV line and optional Open full to BibleGateway (Fixes #416)',
    ],
  },
  {
    version: '1.4.296',
    title: 'Easy Samaritan less-is-more + smash + route variety',
    when: '2026-09-27',
    items: [
      'Easy Samaritan: earthen road tiles, square cells, and contain faces so the hurt man is not crushed; traveler token until you help (Fixes #414, Fixes #412)',
      'Easy Samaritan: rotate three authored road layouts so the first step is not always right (Fixes #413)',
    ],
  },
  {
    version: '1.4.295',
    title: 'Father Dash HOLD TO RUN cream void fill',
    when: '2026-09-27',
    items: [
      'Easy Father Dash: end #382 bottom auto-margin on the HOLD dock and grow run-speech so HOLD TO RUN sits without a cream void below (Fixes #406)',
    ],
  },
  {
    version: '1.4.294',
    title: 'Easy Lock In miss-teach cream void residual',
    when: '2026-09-27',
    items: [
      'Easy Lock In: restore flex fill on the miss-teach journal → recall-gate chain after #380 collapse so Main idea · why-true · From · Try again fill the portrait instead of leaving a cream void below (Fixes #405)',
    ],
  },
  {
    version: '1.4.293',
    title: 'Easy Lock In miss-teach cream void fill',
    when: '2026-09-27',
    items: [
      'Easy Lock In: grow why-blast.is-miss-teach + center why-miss-teach so Main idea · why-true · From · Try again fill the portrait instead of leaving a cream void below (Fixes #405)',
    ],
  },
  {
    version: '1.4.292',
    title: 'Easy Lock In quiz cream void fill',
    when: '2026-09-27',
    items: [
      'Easy Lock In: grow live quiz why-blast + center why-arena so claim · chips fill the portrait instead of leaving a cream void below (Fixes #379)',
    ],
  },
  {
    version: '1.4.291',
    title: 'Easy Match teach-dock unclamp',
    when: '2026-09-27',
    items: [
      'Easy Match: drop the 72px teach-dock clamp on phone portrait so LociStamp claim + WHO/WHERE/IDEA/KEEP chips stack with a readable gap instead of overlapping the prompt (Fixes #404)',
    ],
  },
  {
    version: '1.4.290',
    title: 'Easy Story Snap pad arcade squish invent',
    when: '2026-09-27',
    items: [
      'Easy Story Snap: finger-down squish + soft gold glow on the live SNAP pad (scale 0.94, translateY 3px) — invent Fun/Clear · Shot wake',
    ],
  },
  {
    version: '1.4.289',
    title: 'Easy LociStamp arcade squish invent',
    when: '2026-09-27',
    items: [
      'Easy pressable loci stamps: finger-down squish (scale 0.92, rotate -3deg) + soft gold glow on press — invent Fun/Clear climb toward Shot wake',
    ],
  },
  {
    version: '1.4.288',
    title: 'Easy City streets button arcade press invent',
    when: '2026-09-27',
    items: [
      'Easy Home street list: street buttons squish on press (scale 0.94, translateY 2px, brightness dip) — invent Fun/Clear climb toward Shot wake',
    ],
  },
  {
    version: '1.4.287',
    title: 'Easy Learn story-dock arcade punch invent',
    when: '2026-09-27',
    items: [
      'Easy Learn Short story: unlock CTA squish on press (scale 0.94, translateY 3px, inset shadow, brightness bump) — invent Fun/Clear climb toward Shot wake',
    ],
  },
  {
    version: '1.4.286',
    title: 'Easy Sort bin gulp press invent',
    when: '2026-09-27',
    items: [
      'Easy Sort: Keep/Toss bins squish on press (scale 0.94, translateY 3px, brightness dip) — invent Fun/Clear climb toward Shot wake',
    ],
  },
  {
    version: '1.4.285',
    title: 'Easy Sort tile arcade squish invent',
    when: '2026-09-27',
    items: [
      'Easy Sort: live sort tiles squish on finger-down (scale 0.92, inset press shadow); gone tiles unchanged — invent Fun/Clear climb toward Shot wake',
    ],
  },
  {
    version: '1.4.284',
    title: 'Easy Lock In why-chip tactile press invent',
    when: '2026-09-27',
    items: [
      'Easy Lock In mid-quiz: why-chips squish on finger-down (scale 0.92, inset press shadow) with float animation paused while held; gone, toss, win, and miss-teach unchanged — invent Fun/Clear climb toward Shot wake',
    ],
  },
  {
    version: '1.4.283',
    title: 'Easy Samaritan maze road-tile arcade press invent',
    when: '2026-09-27',
    items: [
      'Easy Samaritan road maze: finger-down arcade squish on walkable road tiles only (scale 0.92, inset press shadow); rock cells unchanged — invent Fun/Clear climb toward Shot wake',
    ],
  },
  {
    version: '1.4.282',
    title: 'Easy Father Hold-to-Run arcade spring invent',
    when: '2026-09-27',
    items: [
      'Easy Father Dash: HOLD TO RUN pad presses deeper while held (scale 0.96, translateY 6px) with a soft brightness bump; glow window adds pink drop-shadow — invent Fun/Clear climb toward Shot wake',
    ],
  },
  {
    version: '1.4.281',
    title: 'Easy Match gem tactile press invent',
    when: '2026-09-27',
    items: [
      'Easy Match: finger-down arcade squish on gem cells (scale 0.92); selected (.is-sel) and match-burst (.is-burst) cells keep their existing pop and burst — invent Fun/Clear climb toward Shot wake',
    ],
  },
  {
    version: '1.4.280',
    title: 'Easy Father Dash: ≤720 close tall residual cream gap (Fixes #382)',
    when: '2026-09-27',
    items: [
      'Fixes #382: Easy Father Dash on ≤720 / phone portrait — pack the timing rail and HOLD TO RUN with a modest gap so the massive empty cream band between slider and CTA is gone, including layout viewports taller than the 920 cap (Shot 270 residual after cream floors 257/266; opaque cream floors stay; leftover cream may sit below the dock; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.279',
    title: 'Easy Samaritan HURT MAN/HELP pill contrast',
    when: '2026-09-27',
    items: [
      'Easy Samaritan mid-play: HURT MAN and HELP beat pills use dark ink on light yellow got/now chips so labels stay readable (Fixes #381)',
    ],
  },
  {
    version: '1.4.278',
    title: 'Easy Lock In miss-teach: HUD peel restores one LOCK IN label',
    when: '2026-09-27',
    items: [
      'Easy Lock In miss-teach on phone portrait: WhyBlast HUD peel had hidden both LOCK IN eyebrows — outer section label shows again (exactly one; inner duplicate stays hidden per 1.4.277) (Fixes #380; follow-up prove A)',
    ],
  },
  {
    version: '1.4.277',
    title: 'Easy Lock In miss-teach: ≤720 nested framing collapse',
    when: '2026-09-27',
    items: [
      'Easy Lock In miss-teach on phone portrait: one LOCK IN label, a single cream card without triple nested borders, and Try again sits right under the From line instead of across a giant empty gap (Fixes #380; cream floors from earlier peels stay)',
    ],
  },
  {
    version: '1.4.276',
    title: 'Easy Manage sheet: ≤720 smooth header fade',
    when: '2026-09-27',
    items: [
      'Easy Manage sheet on phone portrait: scrolling cards fade smoothly under the solid header instead of getting cut in half, with the hidden scrollbar and last TOOL padding kept (other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.275',
    title: 'Easy Manage sheet: ≤720 header scroll mask',
    when: '2026-09-27',
    items: [
      'Easy Manage sheet on phone portrait: scrolling cards fade behind a solid header plate so the title stays readable, and the hidden scrollbar plus last TOOL padding stay (other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.274',
    title: 'Easy Manage sheet: ≤720 hide scrollbar + fix clip',
    when: '2026-09-27',
    items: [
      'Easy Manage sheet on phone portrait: the card list hides the default web scrollbar and still swipes, and the last TOOL card can scroll fully into view (other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.273',
    title: 'Easy Star lamps Manage sheet: ≤720 kid-clear copy',
    when: '2026-09-26',
    items: [
      'Easy Star lamps Manage sheet on phone portrait: the job says more room here for ideas you kept, the next line says catch twelve stars or keep a night, PLACE shows Remember instead of repeating the title, and the subtitle is Juniper’s street light. The head-to-job gap tightens slightly (other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.272',
    title: 'Easy Lock In hub: ≤720 close empty purple void (Fixes #384)',
    when: '2026-09-26',
    items: [
      'Fixes #384: Easy Lock In hub on ≤720 / phone portrait — stored-lines list opens by default and the journal body fills with an opaque cream floor so claim, why, and from sit under the head instead of a collapsed row over a purple void, including layout viewports taller than the 920 cap (hub list only; the quiz path is unchanged; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.271',
    title: 'Easy Match: ≤720 close tall residual cream gap (Fixes #378)',
    when: '2026-09-26',
    items: [
      'Fixes #378: Easy Match gem-search letter grid and Mercy road board on ≤720 / phone portrait — pack the objective strip toward the tile grid (stage flex-start, no vertical centering of the content-sized board) so the dead cream band between the tabs and the grid shrinks, including layout viewports taller than the 920 cap (Shot 270 residual after Match cream-floor peel 1.4.262; cream floor stays under the grid; found counter stays readable; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.270',
    title: 'Easy one-more win-end dock: ≤720 arcade punch tall-phone juice (Shot wake)',
    when: '2026-09-26',
    items: [
      'Easy Match / Snap / Lock In win-end on ≤720 / phone portrait: extend win-end dock compress still at max-height 720px across max-height 920px and taller layout viewports, and punch the one-more / continue button arcade-loud — claim stays readable and the win stamp is not crowded (invent Fun/Clear · Shot wake version; Hold win continue stays on the 268 punch; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.269',
    title: 'Easy Story Snap: ≤720 residual juice tall-phone punch',
    when: '2026-09-26',
    items: [
      'Easy Story Snap on ≤720 / phone portrait: extend HUD peel 182 strip · chip compress across max-height 920px and taller layout viewports, and punch the snap CTA plus score · miss juice arcade-loud without crowding the snap board (invent Fun/Clear; continuation of Story Snap HUD 241; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.268',
    title: 'Easy Hold dock: ≤720 arcade punch tall-phone juice',
    when: '2026-09-26',
    items: [
      'Easy Hold (Story Creek HOLD) on ≤720 / phone portrait: extend HUD peel 156 dock compress across max-height 920px and taller layout viewports, and punch the Hold dock CTA plus timing juice (score · miss · LOCKED) arcade-loud on the cream plate — claim stays readable (invent Fun/Clear; continuation of Hold HUD 242; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.267',
    title: 'Easy Manage sheet: ≤720 close purple bar / misalign (Fixes #367)',
    when: '2026-09-26',
    items: [
      'Fixes #367: Easy Manage lot sheet on ≤720 / phone portrait — full-width sheet bottom (stretch · width 100% · square bottom edge · opaque plate · safe-area padding inside) and the leftover purple belt is removed so the bottom-right is the sheet, not a darker bar or cutout, including layout viewports taller than the 920 cap (Shot 260 residual after Manage black-void peel 1.4.258; map peek above stays; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.266',
    title: 'Easy Father Dash: ≤720 close tall residual purple void (Fixes #366)',
    when: '2026-09-26',
    items: [
      'Fixes #366: Easy Father Dash timing-rail chrome on ≤720 / phone portrait — opaque cream app-body + play shell + cream HOLD TO RUN dock (no purple-gold gradient · dark ink on caption and speech · rail stays readable · dock pinned to the cream floor) so leftover between the slider and HOLD TO RUN is intentional cream floor, including layout viewports taller than the 920 cap (Shot 260 residual after Father cream peel 1.4.257; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.265',
    title: 'Easy Samaritan: ≤720 close tall residual purple void (Fixes #365)',
    when: '2026-09-26',
    items: [
      'Fixes #365: Easy Samaritan / road maze chrome on ≤720 / phone portrait — opaque cream app-body + play shell + solid maze-stage and maze-board plate (no purple-gold gradient · match-score pinned to the cream floor) so leftover between the HUD, board, and footer is intentional cream floor, including layout viewports taller than the 920 cap (Shot 260 residual after Samaritan cream peel 1.4.256; road tiles and target chips stay readable; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.264',
    title: 'Easy Lock In feedback: ≤720 close tall residual purple void (Fixes #364)',
    when: '2026-09-26',
    items: [
      'Fixes #364: Easy Lock In miss-teach feedback chrome on ≤720 / phone portrait — opaque cream app-body + journal miss-teach shell + solid recall-gate feedback plate (no purple-gold gradient · dark ink on claim and reason · Try again pinned to the cream floor · horizontal overflow pin so content stays in viewport) so leftover below feedback is intentional cream floor, including layout viewports taller than the 920 cap (Shot 260 residual after Lock In feedback cream peel 1.4.255; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.263',
    title: 'Easy Lock In quiz: ≤720 close tall residual purple void (Fixes #363)',
    when: '2026-09-26',
    items: [
      'Fixes #363: Easy Lock In live quiz chrome on ≤720 / phone portrait — opaque cream app-body + journal rehearse shell + solid recall-gate quiz plate (no purple-gold gradient · dark ink on claim and gold-outline options) so leftover below the quiz card is intentional cream floor, including layout viewports taller than the 920 cap (Shot 260 residual after Lock In quiz cream peel 1.4.254; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.262',
    title: 'Easy Match: ≤720 close tall residual purple void (Fixes #362)',
    when: '2026-09-26',
    items: [
      'Fixes #362: Easy Match gem-search / Story Creek letter grid on ≤720 / phone portrait — opaque cream app-body + play shell + solid gem-scroll/stage (no purple-gold gradient · found-counter pinned to the cream floor) so leftover between the grid and the counter is intentional cream floor, including layout viewports taller than the 920 cap (Shot 260 residual after Match cream peel 1.4.253; letter tiles stay readable; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.261',
    title: 'Easy Learn: ≤720 close tall residual purple void (Fixes #361)',
    when: '2026-09-26',
    items: [
      'Fixes #361: Easy Learn Short Story / Story Creek teach chrome on ≤720 / phone portrait — full-bleed cream app-body + is-teach shell + solid recall-gate teach card (no purple-gold gradient · dark ink on claim / reason / source · Help-on-the-road dock pinned to the cream floor) so leftover below the lesson is intentional cream floor, including layout viewports taller than the 920 cap (Shot 260 residual after Learn cream peel 1.4.252; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.260',
    title: 'Easy Creed Claim merge: ≤720 HUD deepen tall-phone juice (Shot wake)',
    when: '2026-09-26',
    items: [
      'Easy Creed Claim merge (is-claim-merge) on ≤720 / phone portrait: deepen HUD peel 181 so score · next · mini · ladder dots · Drop chip compress thin on tall phones — bowl + Drop stay loud (invent Fun/Clear · Shot wake version; continuation of Creed HUD hide 233 + fill/dock 220; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.259',
    title: 'Easy panel-blast / SNAG: ≤720 board-first HUD + tall-phone SNAG juice',
    when: '2026-09-26',
    items: [
      'Easy panel-blast / SNAG bonus (GemSearch is-panel-blast) on ≤720 / phone portrait: extend board-first HUD peel so how + teach-say hide and teach-dock / LociStamp / chips / score compress thin, plus punch BONUS! +100 SNAG overlay arcade-loud on the cream board with gold bonus-pts — dock · board · SNAG · CTA stay clear on tall phones (invent Fun/Clear; continuation of panel-blast board-first HUD peel 168 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.258',
    title: 'Easy Manage sheet: ≤720 close tall-phone black void / bottom cutout (Fixes #350)',
    when: '2026-09-26',
    items: [
      'Fixes #350: Easy Manage lot sheet on ≤720 / tall phone portrait — opaque body:has floor + visual-viewport pin (100dvh · min-height 100svh) + bottom-only opaque ::after belt + opaque gold sheet plate (safe-area · slightly taller max-height) so the bottom of the portrait is intentional purple sheet chrome, not a dead black void / cutout under the sheet (Shot 250 residual after Manage width peel 1.4.230; map peek above stays; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.257',
    title: 'Easy Father Dash: ≤720 close tall-phone rail→CTA purple void residual (Fixes #349)',
    when: '2026-09-26',
    items: [
      'Fixes #349: Easy Father Dash timing-rail chrome on ≤720 / tall phone portrait — paint opaque cream app-body + .play.is-father-run shell + solid cream run plate (no purple-gold gradient bleed · warm run-scene · cream HOLD TO RUN dock pinned to cream floor) so leftover rail→CTA is intentional cream floor, not a dead purple band (Shot 250 residual after Father cream peel 1.4.250; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.256',
    title: 'Easy Samaritan: ≤720 close tall-phone purple voids + top clip residual (Fixes #348)',
    when: '2026-09-26',
    items: [
      'Fixes #348: Easy Samaritan / road maze chrome on ≤720 / tall phone portrait — paint opaque cream app-body + .play.is-road-maze shell + solid cream maze-stage / warm maze-board (no purple-gold gradient bleed · cream match-score / CTA dock pinned to cream floor · top pad so HUD stays in viewport) so leftover above/below the board is intentional cream floor, not dead purple voids or top clip (Shot 250 residual after Samaritan cream peel 1.4.249; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.255',
    title: 'Easy Lock In feedback: ≤720 close tall-phone purple void + left clip residual (Fixes #347)',
    when: '2026-09-26',
    items: [
      'Fixes #347: Easy Lock In miss-teach feedback chrome on ≤720 / tall phone portrait — paint opaque cream app-body + miss-teach shell + solid recall-gate plate (no purple-gold gradient · cream CTA dock pinned to cream floor · horizontal overflow pin so content stays in viewport) so leftover below feedback is intentional cream floor, not a dead purple band or left-edge clip (Shot 250 residual after Lock In feedback cream peel 1.4.248; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.254',
    title: 'Easy Lock In quiz: ≤720 close tall-phone purple void residual (Fixes #346)',
    when: '2026-09-26',
    items: [
      'Fixes #346: Easy Lock In live quiz chrome on ≤720 / tall phone portrait — paint opaque cream app-body + live-quiz shell + solid recall-gate plate (no purple-gold gradient · cream CTA dock pinned to cream floor) so leftover below the quiz is intentional cream floor, not a dead purple band under the stack (Shot 250 residual after Lock In quiz cream peel 1.4.247; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.253',
    title: 'Easy Match: ≤720 close tall-phone purple void residual (Fixes #345)',
    when: '2026-09-26',
    items: [
      'Fixes #345: Easy Match gemSearch / picture-deal chrome on ≤720 / tall phone portrait — paint opaque cream app-body + play shell + solid gem-scroll/stage plate (no purple-gold gradient bleed · warm board · cream match-score / CTA dock pinned to cream floor) so leftover below the grid is intentional cream floor, not a dead purple band under the stack (Shot 250 residual after Match cream peel 1.4.246; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.252',
    title: 'Easy Learn: ≤720 close tall-phone purple void residual (Fixes #344)',
    when: '2026-09-26',
    items: [
      'Fixes #344: Easy Learn Meaning Ridge cream-pill / teach-gate chrome on ≤720 / tall phone portrait — paint opaque cream app-body + is-teach shell + solid teach-gate plate (no recall-gate purple-gold gradient · cream Find-the-gems dock pinned to cream floor) so leftover below the lesson is intentional cream floor, not a dead purple band under the stack (Shot 250 residual after Learn cream peel 1.4.245; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.251',
    title: 'Easy Home: Learn / Lock In dock button contrast (Fixes #343)',
    when: '2026-09-26',
    items: [
      'Fixes #343: Easy Home dock Match · Learn · Lock In coach pills — force cream parchment labels + full opacity + clearer gold lip on dusk purple fill so Learn / Lock In are readable (Shot 250 Home fail: dark text on dark dock; Match is-now gold highlight stays; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.250',
    title: 'Easy Father Dash: ≤720 close tall-phone rail→CTA purple void residual (Fixes #336)',
    when: '2026-09-26',
    items: [
      'Fixes #336: Easy Father Dash timing-rail chrome on ≤720 / tall phone portrait — paint opaque cream parchment play plate + warm run-scene (dark ink · warm speech card · HOLD TO RUN dock pinned to cream floor) so leftover rail→CTA fill is intentional cream surface, not a dead purple band under the timing rail (Shot 240 residual after Father Dash tall-void peel 1.4.240; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.249',
    title: 'Easy Samaritan: ≤720 close tall-phone voids above/below board residual (Fixes #335)',
    when: '2026-09-26',
    items: [
      'Fixes #335: Easy Samaritan / Story Creek road maze on ≤720 / tall phone portrait — paint cream parchment maze-stage plate + warm maze-board plate (denser stretch · match-score / cta-dock pinned to cream floor) so leftover fill is intentional cream board stage, not purple voids above/below the board (Shot 240 residual after Samaritan tall-void peel 1.4.239; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.248',
    title: 'Easy Lock In feedback: ≤720 close tall-phone bottom-half purple void residual (Fixes #334)',
    when: '2026-09-26',
    items: [
      'Fixes #334: Easy Lock In miss-teach feedback on ≤720 / tall phone portrait — paint parchment cream recall-gate plate (transparent why-miss-teach · dark ink · denser stretch · Try-again dock pinned to cream floor) so leftover fill is cream-inside-card, not a dead purple band under the stack (Shot 240 residual after Lock In feedback tall-void peel 1.4.238; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.247',
    title: 'Easy Lock In quiz: ≤720 close tall-phone bottom-half purple void residual (Fixes #333)',
    when: '2026-09-26',
    items: [
      'Fixes #333: Easy Lock In live mid-question quiz on ≤720 / tall phone portrait — paint parchment cream recall-gate plate (dark ink · denser why-arena stretch · CTA dock pinned to cream floor) so leftover fill is cream-inside-card, not a dead purple band under the quiz (Shot 240 residual after Lock In quiz tall-void peel 1.4.237; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.246',
    title: 'Easy Match: ≤720 close tall-phone grid→footer purple void residual (Fixes #332)',
    when: '2026-09-26',
    items: [
      'Fixes #332: Easy Match gemSearch / picture-deal on ≤720 / tall phone portrait — paint cream parchment gem-scroll·stage · warm board plate · denser grid stretch (and match-grid cream plate on picture-deal) so leftover fill is intentional cream board stage, not a dead purple band between grid and footer (Shot 240 residual after Match tall-void peel 1.4.236; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.245',
    title: 'Easy Learn: ≤720 close tall-phone bottom purple void residual (Fixes #331)',
    when: '2026-09-26',
    items: [
      'Fixes #331: Easy Learn cream-pill on ≤720 / tall phone portrait — paint parchment teach-gate cream plate (dark ink · triad space-between + row pad · Find-the-gems dock pinned to cream floor) so leftover fill is cream-inside-card, not a dead purple band under the CTAs (Shot 240 residual after Learn tall-void peel 1.4.235; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.244',
    title: 'Easy Sort: ≤720 close board-first HUD on tall phone',
    when: '2026-09-26',
    items: [
      'Easy Sort on ≤720 / phone portrait: extend board-first HUD peel so how + hint hide and lead clamps thin — Keep·Toss · bank · bins stay clear on tall phones (invent Fun/Clear; continuation of Sort board-first HUD peel 183 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.243',
    title: 'Easy Sequence / Build: ≤720 close board-first HUD on tall phone',
    when: '2026-09-26',
    items: [
      'Easy Sequence / Build on ≤720 / phone portrait: extend board-first HUD peel so how + hint hide and lead clamps thin — board · slots · bank · CTA stay clear on tall phones (invent Fun/Clear; continuation of Sequence/Build board-first HUD peel 171 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.242',
    title: 'Easy Hold: ≤720 close HUD peel on tall phone',
    when: '2026-09-26',
    items: [
      'Easy Hold on ≤720 / phone portrait: extend HUD peel so outer eyebrow + quiet From hide and arena · next-tap · chips stay clear — no buried claim on tall phones (invent Fun/Clear; continuation of Hold arena-first HUD peel 170 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.241',
    title: 'Easy Story Snap: ≤720 close HUD peel on tall phone',
    when: '2026-09-26',
    items: [
      'Easy Story Snap on ≤720 / phone portrait: extend HUD peel so eyebrow + who·where hide and stage · strip · pad stay clear — no buried pad on tall phones (invent Fun/Clear; continuation of Story Snap HUD peel 182 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.240',
    title: 'Easy Father Dash: ≤720 close tall-phone rail→CTA purple void (Fixes #319)',
    when: '2026-09-26',
    items: [
      'Fixes #319: Easy Father Dash timing-rail on ≤720 / tall phone portrait — strengthen fill 229 (ancestor height 100% chain on app-body · puzzle page, play overflow hidden, run-scene flex 1 1 0 absorb leftover, speech→rail compress, cta-dock position static + margin-top 0 + clear sticky blur plate) so HOLD TO RUN packs tight to the rail without a massive purple band (Shot 230 residual after Father Dash peel 1.4.229; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.239',
    title: 'Easy Samaritan: ≤720 close tall-phone voids above/below board (Fixes #318)',
    when: '2026-09-26',
    items: [
      'Fixes #318: Easy Samaritan / Story Creek road maze on ≤720 / tall phone portrait — strengthen fill 228 (height 100% chain, maze-stage · maze-board flex 1 1 0 absorb leftover, drop aspect-ratio / max-height caps, cta-dock position static) so board fills portrait without large dead purple bands above/below (Shot 230 residual after Samaritan voids peel 1.4.228 + invent HUD 1.4.234; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.238',
    title: 'Easy Lock In feedback: ≤720 close tall-phone bottom-half purple void (Fixes #317)',
    when: '2026-09-26',
    items: [
      'Fixes #317: Easy Lock In miss-teach feedback on ≤720 / tall phone portrait — strengthen fill 227 (height 100% chain, why-miss-teach flex 1 1 0 absorb leftover, cta-dock position static + margin-top auto) so feedback card + Try again fill portrait without a large dead purple band under the stack (Shot 230 residual after Lock In feedback bottom-half peel 1.4.227; live quiz / win-end / other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.237',
    title: 'Easy Lock In quiz: ≤720 close tall-phone bottom-half purple void (Fixes #316)',
    when: '2026-09-26',
    items: [
      'Fixes #316: Easy Lock In live mid-question quiz on ≤720 / tall phone portrait — strengthen fill 226 (height 100% chain, why-arena flex 1 1 0 absorb leftover, cta-dock position static + margin-top auto) so quiz card + choices fill portrait without a large dead purple band under the card (Shot 230 residual after Lock In quiz bottom-half peel 1.4.226; miss-teach / win-end / other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.236',
    title: 'Easy Match: ≤720 close tall-phone bottom-half purple void (Fixes #315)',
    when: '2026-09-26',
    items: [
      'Fixes #315: Easy Match on ≤720 / tall phone portrait — strengthen fill 232 picture-deal + fill 225 gemSearch (height 100% chain, match-grid / gem-scroll·stage·board flex 1 1 0 absorb leftover, status follows grid, cta-dock position static + margin-top auto) so Match board + status fill portrait without a large dead purple band under the UI (Shot 230 residual after Match bottom-third peel 1.4.225 + invent picture-deal 1.4.232; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.235',
    title: 'Easy Learn: ≤720 close tall-phone bottom-half purple void (Fixes #314)',
    when: '2026-09-26',
    items: [
      'Fixes #314: Easy Learn cream-pill on ≤720 / tall phone portrait — strengthen fill 224 (height 100% chain, held-triad space-evenly intentional spacing, Find-the-gems dock position static + margin-top auto) so Learn content + CTAs fill portrait without a large dead purple band under the stack (Shot 230 residual after Learn bottom-half peel 1.4.224; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.234',
    title: 'Easy Story Creek: ≤720 close maze HUD peel on tall phone',
    when: '2026-09-26',
    items: [
      'Easy Story Creek road maze on ≤720 / phone portrait: extend HUD peel so who·where kicker · thumbs · caption hide and maze-beats + board stay clear — no buried board on tall phones (invent Fun/Clear; continuation of Story Creek maze HUD peel 175 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.233',
    title: 'Easy Creed: ≤720 close Claim merge HUD peel on tall phone',
    when: '2026-09-26',
    items: [
      'Easy Creed Claim merge on ≤720 / phone portrait: extend HUD peel so who·where kicker + ladder rung names hide and bowl · Drop stay clear — no buried bowl on tall phones (invent Fun/Clear; continuation of Creed merge HUD peel 181 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.232',
    title: 'Easy Match: ≤720 close fill + score→CTA purple void on tall phone',
    when: '2026-09-26',
    items: [
      'Easy Match (picture · main idea deal) on ≤720 / phone portrait: extend fill + score→CTA so match-grid absorbs free space and score · Next CTA pack tight — no large purple void under the score / before the dock on tall phones (invent Fun/Clear; continuation of Match fill 184 / score→CTA 207 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.231',
    title: 'Easy Lock In win-end: ≤720 close fill + triad→Home purple void on tall phone',
    when: '2026-09-26',
    items: [
      'Easy Lock In win-end (StoredLine · SAY THIS TOMORROW · TownReturn Home) on ≤720 / phone portrait: extend fill + triad→Home so after-win shell / stored-line absorb free space and claim·reason·source · Home pack tight — no large purple void under the triad / before Home on tall phones (invent Fun/Clear; continuation of Lock In win-end fill 185 / triad→Home 208 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.230',
    title: 'Easy Manage sheet: ≤720 close width cutout / exposed purple (Fixes #302)',
    when: '2026-09-26',
    items: [
      'Fixes #302: Easy Manage lot sheet on ≤720 / phone portrait — edge-to-edge width (stretch align · 100vw · max-width none · zero side margin) so the gold sheet spans the viewport without awkward cutout / exposed purple bars beside it (Shot 220 residual after Manage peek / hub chrome peels; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.229',
    title: 'Easy Father Dash: ≤720 close timing-rail→CTA purple void (Fixes #301)',
    when: '2026-09-26',
    items: [
      'Fixes #301: Easy Father Dash timing-rail on ≤720 / phone portrait — strengthen fill so play overflow hidden · run-scene flex 1 1 0 absorbs free space and cta-dock is position static with margin-top 0 — no massive purple void between the timing rail and HOLD TO RUN / LET GO on tall phones (Shot 220 residual after Father Dash peel 1.4.216; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.228',
    title: 'Easy Samaritan: ≤720 close voids above/below board (Fixes #300)',
    when: '2026-09-26',
    items: [
      'Fixes #300: Easy Samaritan (Story Creek road maze) on ≤720 / phone portrait — extend fill 191 + board→CTA 201 across max-height 920px so maze-stage · maze-board absorb free space and cta-dock does not steal it — no large purple voids above/below the board on tall phones (Shot 220 residual after Story Creek fill 1.4.191; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.227',
    title: 'Easy Lock In feedback: ≤720 close bottom-half purple void (Fixes #299)',
    when: '2026-09-26',
    items: [
      'Fixes #299: Easy Lock In feedback on ≤720 / phone portrait — extend miss-teach shell fill 195 + pad-zero 213 across max-height 920px so app-body · journal · rehearse-anchor · recall-gate · why-miss-teach absorb free space, zero residual phone-safe padding, and pin Try again — no massive purple void across the bottom half of the card on tall phones (Shot 220 residual after Lock In feedback peel 1.4.213; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.226',
    title: 'Easy Lock In quiz: ≤720 close bottom-half purple void (Fixes #298)',
    when: '2026-09-26',
    items: [
      'Fixes #298: Easy Lock In quiz on ≤720 / phone portrait — extend quiz shell fill 194 + pad-zero 212 across max-height 920px so app-body · journal · rehearse-anchor · recall-gate absorb free space and zero residual phone-safe padding — no massive purple void across the bottom half of the card on tall phones (Shot 220 residual after Lock In quiz peel 1.4.212; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.225',
    title: 'Easy Match: ≤720 close bottom-third purple void (Fixes #297)',
    when: '2026-09-26',
    items: [
      'Fixes #297: Easy Match gemSearchGrid on ≤720 / phone portrait — extend leftover-height fill 211 + grid→footer fill 193 across max-height 920px so gem-scroll · stage · board absorb free space and status follows the grid — no massive purple void across the bottom third of the card on tall phones (Shot 220 residual after Match leftover-height peel 1.4.211; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.224',
    title: 'Easy Learn: ≤720 close bottom-half purple void (Fixes #296)',
    when: '2026-09-26',
    items: [
      'Fixes #296: Easy Learn cream-pill on ≤720 / phone portrait — tighten fill 215 (zero app-body / teach-gate bottom pad, flex 1 1 0 on page · card · held-triad, EasyBack pin, dock margin-top auto) so Learn content + CTAs fill portrait without a large dead purple band under the stack (Shot 220 residual after Learn CTA void peel 1.4.215; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.223',
    title: 'Easy Story Snap: ≤720 close fill + pad→CTA purple void on tall phone',
    when: '2026-09-25',
    items: [
      'Easy Story Snap on ≤720 / phone portrait: extend fill + pad→CTA so snap-stage absorbs free space and snap pad · CTA pack tight — no large purple void under the pad on tall phones (invent Fun/Clear; continuation of Story Snap fill 197 / pad→CTA 209 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.222',
    title: 'Easy Sequence: ≤720 close fill + stones→result purple void on tall phone',
    when: '2026-09-25',
    items: [
      'Easy Sequence order on ≤720 / phone portrait: extend fill + stones→result so order bank / stone tiles absorb free space and pack tight to ResultPanel — no large purple void under the stones on tall phones (invent Fun/Clear; continuation of Sequence fill 186 / stones→result 205 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.221',
    title: 'Easy Build: ≤720 close fill purple void on tall phone',
    when: '2026-09-25',
    items: [
      'Easy Build Argument on ≤720 / phone portrait: extend deal + free-place fill so slots · bank · Check lock absorb free space — no large purple void under the lock / bank on tall phones (invent Fun/Clear; continuation of Build deal fill 187 / free-place 203 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.220',
    title: 'Easy Creed: ≤720 close fill + bowl→CTA purple void on tall phone (Shot wake)',
    when: '2026-09-25',
    items: [
      'Easy Creed merge on ≤720 / phone portrait: extend fill + dock-margin so score · ladder · bowl absorb free space and pack tight to the CTA — no large purple void under the bowl on tall phones (invent Fun/Clear · Shot wake hop — CoS wakes Shot after merge; continuation of Creed fill 192 / dock 200 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.219',
    title: 'Easy Link: ≤720 close fill + choices→CTA purple void on tall phone',
    when: '2026-09-25',
    items: [
      'Easy Link on ≤720 / phone portrait: extend fill + dock-margin so clue · picture choices absorb free space and pack tight to the CTA — no large purple void under the choice column on tall phones (invent Fun/Clear; continuation of Link fill 188 / dock 199 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.218',
    title: 'Easy Sort: ≤720 close fill purple void on tall phone',
    when: '2026-09-25',
    items: [
      'Easy Sort Keep·Toss on ≤720 / phone portrait: extend fill so play + bank seats / bins absorb free space — no large purple void under the bins on tall phones (invent Fun/Clear; continuation of Sort fill 198 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.217',
    title: 'Easy Hold: ≤720 close hud→arena purple void',
    when: '2026-09-25',
    items: [
      'Easy Hold (WhyBlast Lock In live) on ≤720 / phone portrait: extend fill + dock-margin + hud→arena gap tighten so next-tap · claim · chips · CTA pack tight — no large purple void between hud and arena on tall phones (invent Fun/Clear; continuation of Hold fill 190 / dock 202 / hud 210 ≤720 family; other Easy / Shot peels untouched)',
    ],
  },
  {
    version: '1.4.216',
    title: 'Easy Father Dash: ≤720 close timing-rail→CTA purple void',
    when: '2026-09-25',
    items: [
      'Easy Father Dash timing-rail on ≤720 / phone portrait: extend speech→rail + pad compress so the timing rail and LET GO CTA pack tight — no large purple void between them (Fixes #283; continuation of Father Dash fill/dock / Creek HOLD 214 phone-portrait family; do not touch other Shot 210 issues)',
    ],
  },
  {
    version: '1.4.215',
    title: 'Easy Learn: ≤720 close CTA purple void beneath cream-pill',
    when: '2026-09-25',
    items: [
      'Easy Learn cream-pill (Short story · LociStamp · HeldTriad · CTAs) on ≤720 / phone portrait: extend fill so is-teach + easy-story-card grow and held-triad absorbs free space — no large purple void beneath the CTAs (Fixes #280; continuation of Learn held-clear fill 206; do not touch other Shot 210 issues)',
    ],
  },
  {
    version: '1.4.214',
    title: 'Easy Story Creek speech: ≤720 close slider→HOLD purple void',
    when: '2026-09-25',
    items: [
      'Easy Story Creek speech / hold on ≤720 phone portrait: extend fill + dock-margin so the timing slider and HOLD TO RUN pack tight — no large purple void between them (Fixes #272; continuation of the earlier speech-hold dock peel; do not touch other Shot 200 issues)',
    ],
  },
  {
    version: '1.4.213',
    title: 'Easy Lock In feedback: ≤720 close bottom purple void',
    when: '2026-09-25',
    items: [
      'Easy Lock In feedback / miss teach on ≤720px tall: pack the residual phone-safe bottom padding so Main idea · Why this is true · From · Try again reach the lower portrait edge without a dead purple band (Fixes #275; continuation of the earlier feedback shell peel; do not touch other Shot 200 issues)',
    ],
  },
  {
    version: '1.4.212',
    title: 'Easy Lock In quiz: ≤720 close lower-third purple void',
    when: '2026-09-25',
    items: [
      'Easy Lock In mid-question quiz on ≤720px tall: pack the residual phone-safe bottom padding so the quiz card and choices reach the lower portrait edge without a dead purple band (Fixes #274; continuation of the earlier quiz shell peel; do not touch other Shot 200 issues)',
    ],
  },
  {
    version: '1.4.211',
    title: 'Easy Match: ≤720 close grid→status purple void',
    when: '2026-09-25',
    items: [
      'Easy Match letter grid on ≤720px tall: restore the board fill after the later art-tight square override so the grid and bottom status counter pack tight — no large purple void (Fixes #273; continuation of Match grid→footer #250 / 1.4.193; do not touch other Shot 200 issues)',
    ],
  },
  {
    version: '1.4.210',
    title: 'Easy Hold: ≤720 close hud→arena purple gap',
    when: '2026-09-25',
    items: [
      'Easy Hold (WhyBlast Lock In live) on ≤720px tall: tighten why-blast + why-arena + hud gaps so next-tap · claim · chips pack tight — no purple band between the hud and the arena (Snap/Match dock-margin family · invent Fun/Clear; Shot wake version; after Hold fill 1.4.190 / dock 1.4.202; Snap2 209 / StoredLine 208 / Match 207 / Learn 206 / Sequence 205 / Father 204 / Build 203 / Story Creek 201 / Creed 200 / Link 199 / Sort 198 peels untouched)',
    ],
  },
  {
    version: '1.4.209',
    title: 'Easy Story Snap: ≤720 close pad→CTA purple gap',
    when: '2026-09-25',
    items: [
      'Easy Story Snap on ≤720px tall: zero cta-dock margin-top + tighten play gap so Hold pad · score · next-tap dock pack tight — no purple band between the pad and the dock (Link/Creed/Creek/Hold/Match dock-margin family · invent Fun/Clear; after grow-play peel 1.4.197; StoredLine 208 / Match 207 / Learn 206 / Sequence 205 / Father 204 / Build 203 / Hold 202 / Story Creek 201 / Creed 200 / Link 199 / Sort 198 peels untouched)',
    ],
  },
  {
    version: '1.4.208',
    title: 'Easy Lock In win-end: ≤720 close triad→Home purple gap',
    when: '2026-09-25',
    items: [
      'Easy Lock In win-end (StoredLine · TownReturn) on ≤720px tall: tighten after-win + held-triad gaps so Main idea · Why · From · Home CTA pack tight — no purple band between the triad and Home (Father/Hold dock-margin family · invent Fun/Clear; after win-end fill 1.4.185; Match 207 / Learn 206 / Sequence 205 / Father 204 / Build 203 / Hold 202 / Story Creek 201 / Creed 200 / Link 199 / Sort 198 / Story Snap 197 / letter-grid 193 peels untouched)',
    ],
  },
  {
    version: '1.4.207',
    title: 'Easy Match: ≤720 close score→CTA purple gap',
    when: '2026-09-25',
    items: [
      'Easy Match (picture · main idea deal) on ≤720px tall: zero cta-dock margin-top so match-score · Next CTA pack tight — no purple band between the score and the gold dock (Link/Creed/Creek/Hold dock-margin family · invent Fun/Clear; after Match fill 1.4.184; Learn 206 / Sequence 205 / Father 204 / Build 203 / Hold 202 / Story Creek 201 / Creed 200 / Link 199 / Sort 198 / Story Snap 197 / Match letter-grid 193 / Lock In 194·195 peels untouched)',
    ],
  },
  {
    version: '1.4.206',
    title: 'Easy Learn: ≤720 fill held-clear purple void',
    when: '2026-09-25',
    items: [
      'Easy Learn (Short story · HeldTriad Main idea · Why · From) on ≤720px tall: grow is-teach + easy-story-card, stretch held-triad, zero dock margin so claim·reason·source + Match CTA fill the portrait — no empty purple under the dock (Lock In win-end / Father dock-margin family · invent Fun/Clear; after Learn compress 1.4.162 / stamp 177; Sequence 205 / Father 204 / Build 203 / Hold 202 / Story Creek 201 / Creed 200 / Link 199 / Sort 198 / Story Snap 197 / Match 193 / Lock In 194·195 peels untouched)',
    ],
  },
  {
    version: '1.4.205',
    title: 'Easy Sequence: ≤720 close stones→result purple gap',
    when: '2026-09-25',
    items: [
      'Easy Sequence (Samaritan order) on ≤720px tall: tighten play gap + zero ResultPanel margin/compact teach padding so stone bank · miss teach pack tight — no purple band between the stones and the result card (Father/Hold dock-margin family · invent Fun/Clear; after Sequence fill 1.4.186; Father 204 / Build 203 / Hold 202 / Story Creek 201 / Creed 200 / Link 199 / Sort 198 / Story Snap 197 / Match 193 / Lock In 194·195 peels untouched)',
    ],
  },
  {
    version: '1.4.204',
    title: 'Easy Father: ≤720 close speech→rail purple gap',
    when: '2026-09-25',
    items: [
      'Easy Father Dash on ≤720px tall: zero run-speech / run-rail margins + tighten gap/padding so scene · speech · rail · pad pack tight — no thin purple band between the speech card and the timing rail (Father dock-margin family · invent Fun/Clear; after fill 1.4.189 / dock 1.4.196; Build 203 / Hold 202 / Story Creek 201 / Creed 200 / Link 199 / Sort 198 / Story Snap 197 / Match 193 / Lock In 194·195 / Samaritan peels untouched)',
    ],
  },
  {
    version: '1.4.203',
    title: 'Easy Build: ≤720 fill free-place purple void',
    when: '2026-09-25',
    items: [
      'Easy Build Argument free-place (non-deal) on ≤720px tall: grow play shell + stretch slot-list / bank tiles + zero build-lock margin so slots · bank · Check lock fill the gold card — no empty purple void under the lock (Match 1.4.184 / Sort 1.4.198 / Sequence 1.4.186 fill family · invent Fun/Clear; deal fill 1.4.187 untouched; Hold 202 / Story Creek 201 / Creed 200 / Link 199 / Sort 198 / Story Snap 197 / Match 193 / Lock In 194·195 / Father 196 / Samaritan peels untouched)',
    ],
  },
  {
    version: '1.4.202',
    title: 'Easy Hold: ≤720 close chips→CTA purple gap',
    when: '2026-09-25',
    items: [
      'Easy Hold (Lock In WhyBlast live arena) on ≤720px tall: zero cta-dock margin-top so why-arena flex fill absorbs the portrait — no empty purple void between the chips and the next-tap dock (Father 1.4.196 / Link 1.4.199 / Creed 1.4.200 / Story Creek 1.4.201 dock-margin family · invent Fun/Clear; after Hold fill 1.4.190 left 4px/8px margin; quiz 194 / miss 195 / Story Creek 201 / Creed 200 / Link 199 / Sort 198 / Story Snap 197 / Match 193 / Father 196 / Build / Samaritan peels untouched)',
    ],
  },
  {
    version: '1.4.201',
    title: 'Easy Story Creek: ≤720 close board→CTA purple gap',
    when: '2026-09-25',
    items: [
      'Easy Story Creek (Samaritan road maze) on ≤720px tall: zero cta-dock margin-top so maze-board flex fill absorbs the portrait — no empty purple void between the board · score and the Hold / Again dock (Father 1.4.196 / Link 1.4.199 / Creed 1.4.200 dock-margin family · invent Fun/Clear; after Story Creek fill 1.4.191 left auto margin stealing free space; Creed 200 / Link 199 / Sort 198 / Story Snap 197 / Match 193 / Lock In 194·195 / Hold / Build / Samaritan peels untouched)',
    ],
  },
  {
    version: '1.4.200',
    title: 'Easy Creed: ≤720 close bowl→CTA purple gap',
    when: '2026-09-25',
    items: [
      'Easy Creed merge on ≤720px tall: zero cta-dock margin-top so merge-bowl flex fill absorbs the portrait — no empty purple void between the bowl · ladder and the Hold / One more dock (Father 1.4.196 / Link 1.4.199 dock-margin family · invent Fun/Clear · Shot wake version; after Creed fill 1.4.192 left auto margin stealing free space; Sort 198 / Story Snap 197 / Link 199 / Match 193 / Lock In 194·195 / Hold / Story Creek / Build / Samaritan peels untouched)',
    ],
  },
  {
    version: '1.4.199',
    title: 'Easy Link: ≤720 close choices→CTA purple gap',
    when: '2026-09-25',
    items: [
      'Easy Link on ≤720px tall: zero link-dock margin-top so link-col flex fill absorbs the portrait — no empty purple void between the picture choices and the bottom dock (Father 1.4.196 dock-margin family · invent Fun/Clear; after Link fill 1.4.188 left auto margin stealing free space; Sort 198 / Story Snap 197 / Match 193 / Lock In 194·195 / Hold / Creed / Story Creek / Build / Samaritan peels untouched)',
    ],
  },
  {
    version: '1.4.198',
    title: 'Easy Sort: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Sort on ≤720px tall: grow play shell + stretch bank seats / bins so Keep·Toss fill the gold card — no empty purple void under the bins (Match 1.4.184 / Story Snap 1.4.197 / Creed 1.4.192 fill family · invent Fun/Clear; board-first 1.4.183 untouched; Story Snap 197 / Match 193 / Lock In 194·195 / Father 196 / Hold / Creed / Story Creek / Build / Link / Samaritan peels untouched)',
    ],
  },
  {
    version: '1.4.197',
    title: 'Easy Story Snap: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Story Snap on ≤720px tall: grow play shell + stretch snap-stage so strip · stage · pad fill the gold card — no empty purple void under the Hold pad (Match 1.4.184 / Creed 1.4.192 / Story Creek 1.4.191 fill family · invent Fun/Clear; HUD peel 1.4.182 / compress 1.4.152 / teach-omit 1.4.163 untouched; Match 193 / Lock In 194·195 / Father 196 / Hold / Creed / Story Creek / Sort / Build / Link / Samaritan peels untouched)',
    ],
  },
  {
    version: '1.4.196',
    title: 'Easy Father: ≤720 close slider→CTA purple gap',
    when: '2026-09-25',
    items: [
      'Easy Father timing on ≤720px tall: zero cta-dock margin-top so run-scene flex fill absorbs the portrait — no large empty purple void between the timing slider and the Hold pad (Fixes #253 · Shot 1.4.190 / 07-father; after Father fill 1.4.189 left auto margin stealing free space; do not pack #250 / #251 / #252; HUD peel 173 / speech thin 154 / Match 193 / Lock In 194·195 / Creed / Story Creek / Hold / Link / Build / Samaritan / Sort / Snap peels untouched)',
    ],
  },
  {
    version: '1.4.195',
    title: 'Easy Lock In feedback: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Lock In feedback / miss teach on ≤720px tall: grow journal rehearse shell + stretch why-miss-teach so Main idea · why-true · From · Try again fill the portrait — no massive empty purple void across the bottom third (Fixes #252 · Shot 1.4.190 / 05-easy-lockin-miss; still fail after win-end StoredLine #239 / 1.4.185; do not pack #250 / #251 / #253; quiz 1.4.194 / Hold arena 1.4.190 / Match 1.4.193 / Creed / Story Creek / Samaritan / Sort / Snap / Build / Link / Dash peels untouched)',
    ],
  },
  {
    version: '1.4.194',
    title: 'Easy Lock In quiz: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Lock In quiz (WhyBlast mid-question) on ≤720px tall: grow journal rehearse shell + stretch recall-gate quiz card so claim · chips fill the portrait — no massive empty purple void across the bottom third (Fixes #251 · Shot 1.4.190 / 04-easy-lockin; after Hold arena stretch 1.4.190 / chrome 1.4.170·156; do not pack #252 / #253; win-end 1.4.185 / Match 1.4.193 / Creed / Story Creek / Samaritan / Sort / Snap / Build / Link / Dash peels untouched)',
    ],
  },
  {
    version: '1.4.193',
    title: 'Easy Match: ≤720 fill grid→footer purple void',
    when: '2026-09-25',
    items: [
      'Easy Match (letter grid) on ≤720px tall: grow play shell + stretch gem-scroll / gem-stage / gem-board so dock · grid · score fill the portrait — no empty purple void between letter grid and footer (Fixes #250 · Shot 1.4.190 / 03-easy-match; still fail after picture-deal #238 / 1.4.184; how/say peel 1.4.168 untouched; do not pack #251 Lock In / #252 Lock In miss / #253 Father; Creed 192 / Story Creek 191 / Hold / Link / Build / Samaritan / Sort / Snap peels untouched)',
    ],
  },
  {
    version: '1.4.192',
    title: 'Easy Creed merge: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Creed merge on ≤720px tall: grow play shell + stretch merge-bowl so score · ladder · bowl fill the gold card — no empty purple void under the bowl (Match 1.4.184 / Story Creek 1.4.191 fill family · invent Fun/Clear; HUD peel 1.4.181 / bowl-first 1.4.159 untouched; Match / Lock In / Samaritan / Sort / Snap / Story Creek / Hold / Build Argument / Link / Father Dash peels untouched)',
    ],
  },
  {
    version: '1.4.191',
    title: 'Easy Story Creek: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Story Creek (Samaritan road maze) on ≤720px tall: grow play shell + stretch maze-stage / maze-board so beats · board fill the gold card — no empty purple void under the board (Match 1.4.184 / Hold 1.4.190 fill family · invent Fun/Clear; HUD peel 1.4.175 untouched; Match / Lock In / Samaritan Sequence / Sort / Snap / Creed / Hold / Build Argument / Link / Father Dash peels untouched)',
    ],
  },
  {
    version: '1.4.190',

    title: 'Easy Hold: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Hold (Lock In WhyBlast) on ≤720px tall: grow why-blast shell + stretch arena chip rows so claim · chips fill the gold card — no empty purple void under the CTA (Match 1.4.184 / Father Dash 1.4.189 fill family · invent Fun/Clear; arena-first 1.4.170 / win-end 1.4.185 untouched; Match / Samaritan / Sort / Snap / Creed / Build Argument / Link / Father Dash peels untouched)',
    ],
  },
  {
    version: '1.4.189',
    title: 'Easy Father Dash: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Father Dash on ≤720px tall: grow play shell + stretch run-scene so scene · speech · Hold pad fill the gold card — no empty purple void under the pad (Match 1.4.184 / Link 1.4.188 fill family · invent Fun/Clear; HUD peel 1.4.173 untouched; Match / Lock In / Samaritan / Sort / Snap / Creed / Build Argument / Link peels untouched)',
    ],
  },
  {
    version: '1.4.188',
    title: 'Easy Link: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Link (Connections) on ≤720px tall: grow play shell + stretch wizard picture seats so clue · choices fill the gold card — no empty purple void under the deal (Match 1.4.184 / Build Argument 1.4.187 fill family · invent Fun/Clear; Match / Lock In / Samaritan / Sort / Snap / Creed / Build Argument peels untouched)',
    ],
  },
  {
    version: '1.4.187',
    title: 'Easy Build Argument: ≤720 fill purple void',
    when: '2026-09-25',
    items: [
      'Easy Build Argument on ≤720px tall: grow play shell + stretch slot seats / two-choice bank so the gold card fills — no empty purple void under the deal (Sequence order 1.4.186 fill family · invent Fun/Clear; Sequence how-peel 1.4.171 untouched)',
    ],
  },
  {
    version: '1.4.186',
    title: 'Easy Samaritan: ≤720 fill top-cluster purple void',
    when: '2026-09-25',
    items: [
      'Easy Samaritan / Sequence order on ≤720px tall: grow play shell + stretch order stones so the gold card fills — no bottom-half empty purple void (Fixes #240; Shot 1.4.180 · invent Fun/Clear; Sequence how-peel 1.4.171 untouched)',
    ],
  },
  {
    version: '1.4.185',
    title: 'Easy Lock In: ≤720 fill win-end purple void',
    when: '2026-09-25',
    items: [
      'Easy Lock In win-end / feedback on ≤720px tall: grow SAY THIS TOMORROW card + after-win shell so Home CTA fills the portrait — no bottom-third empty purple void (Fixes #239; Shot 1.4.180 · invent Fun/Clear; miss teach 1.4.161 / arena 1.4.170 untouched)',
    ],
  },
  {
    version: '1.4.184',
    title: 'Easy Match: ≤720 fill empty purple card',
    when: '2026-09-25',
    items: [
      'Easy Match (picture · main idea) on ≤720px tall: grow deal grid + stretch cards so the play shell fills — no half-empty purple void (Fixes #238; Shot 1.4.180 · invent Fun/Clear; gem crossword 1.4.168 untouched)',
    ],
  },
  {
    version: '1.4.183',
    title: 'Easy Sort: ≤720 board-first',
    when: '2026-09-25',
    items: [
      'Easy Sort on ≤720px tall: hide how + hint chrome; clamp lead so Keep·Toss + bins stay above fold (Sequence/Build 1.4.171 / Match 1.4.168 ≤720 family; invent Fun/Clear)',
    ],
  },
  {
    version: '1.4.182',
    title: 'Easy Story Snap: ≤720 HUD peel',
    when: '2026-09-25',
    items: [
      'Easy Story Snap on ≤720px tall: hide title eyebrow + who·where so stage · strip · pad stay above fold (complements 1.4.152 compress + 1.4.163 teach-omit; Father 1.4.173 / maze 1.4.175 / Creed 1.4.181 hide-kicker family; invent Fun/Clear)',
    ],
  },
  {
    version: '1.4.181',
    title: 'Easy Creed merge: ≤720 HUD peel',
    when: '2026-09-25',
    items: [
      'Easy Creed merge on ≤720px tall: hide who·where kicker + ladder rung names; tiny score so candy bowl + Drop chip stay above fold (complements 1.4.159 bowl-first; Father 1.4.173 / maze 1.4.175 hide-kicker family; invent Fun/Clear)',
    ],
  },
  {
    version: '1.4.180',
    title: 'Easy Manage: empty-lot header + compact sheet',
    when: '2026-09-25',
    items: [
      'Easy Manage empty lot: keep AppShell header (1.4.167 is-manage-open over-hid); compact Place·Person·Tool row + Build this sheet so map stays readable (Fixes #232; map framing remains Map-owned)',
    ],
  },
  {
    version: '1.4.179',
    title: 'Easy Home: map fills the phone',
    when: '2026-09-26',
    items: [
      'Easy Home on a tall phone: the valley fills the screen (sky above, meadow below) so the whole map stays visible without dark purple letterbox bands (Fixes #217)',
    ],
  },
  {
    version: '1.4.178',
    title: 'Witness Square candy hall',
    when: '2026-09-26',
    items: [
      'Easy Home: Witness Square uses Pack A candy webp art for the construction frame, finished hall, and evening glow — geometric SVG hall stays only when the image is missing (Fixes #213)',
    ],
  },
  {
    version: '1.4.177',
    title: 'Easy Learn: claim pill contrast',
    when: '2026-09-25',
    items: [
      'Easy Learn LociStamp / claim pill: dark ink on cream stamp + wrap full main-idea (no white-on-cream truncate mid-sentence; Samaritan “shows mercy” intact; Fixes #231)',
    ],
  },
  {
    version: '1.4.175',
    title: 'Easy Story Creek maze: ≤720 HUD peel',
    when: '2026-09-25',
    items: [
      'Easy Story Creek (Samaritan road) on ≤720px tall: hide kicker · story-beat thumbs · caption HUD; keep Hurt/Help/Inn beats; tiny score so board stays above fold (complements 1.4.153 compress + 1.4.143 how-dedupe; Father 1.4.173 / Match/Hold/Sequence ≤720 family; invent Fun/Clear)',
    ],
  },
  {
    version: '1.4.173',
    title: 'Easy Father Dash: ≤720 HUD peel',
    when: '2026-09-25',
    items: [
      'Easy Father Dash on ≤720px tall: hide kicker · story-beat thumbs · caption HUD; tiny score so scene + speech + Hold pad stay above fold (complements 1.4.154 speech thin; Match/Hold/Sequence ≤720 family; invent Fun/Clear)',
    ],
  },
  {
    version: '1.4.171',
    title: 'Easy Sequence: ≤720 board-first',
    when: '2026-09-25',
    items: [
      'Easy Sequence / BuildArgument on ≤720px tall: hide how + hint chrome; clamp lead so stone board + primary CTA stay above fold (Match 1.4.168 / Hold 1.4.170 ≤720 family; invent Fun/Clear)',
    ],
  },
  {
    version: '1.4.170',
    title: 'Easy Lock In: ≤720 arena-first',
    when: '2026-09-25',
    items: [
      'Easy Lock In (WhyBlast) on ≤720px tall: hide outer Saved eyebrow + quiet From under claim so chips · Main idea · next-tap stay above fold (complements 1.4.156 thin + 1.4.161 miss PlainTalk; invent Fun/Clear)',
    ],
  },
  {
    version: '1.4.168',
    title: 'Easy Match: ≤720 board-first',
    when: '2026-09-25',
    items: [
      'Easy Match gem/crossword on ≤720px tall: hide how + teach-say chrome; tiny LociStamp/chips so letter board + Lock In CTA stay above fold (Hub/Snap/Father/Learn ≤720 family; invent Fun/Clear)',
    ],
  },
  {
    version: '1.4.167',
    title: 'Easy Manage: Hub chrome compress when open',
    when: '2026-09-25',
    items: [
      'Easy Manage open: hub gets is-manage-open — hide topbar + Easy Home dock so map+sheet read as one overlay (not Hub header · void · map · sheet; Fixes #220; letterbox stays #217; Witness candy Map 1.4.166)',
    ],
  },
  {
    version: '1.4.165',
    title: 'Easy Manage: peek sheet + portrait dedupe',
    when: '2026-09-25',
    items: [
      'Easy Manage bottom sheet: ~42dvh peek so map stays readable; one Mercy portrait (PERSON tile); drop Manage-vs-Walk eyebrow clash + density wall (Fixes #220)',
    ],
  },
  {
    version: '1.4.164',
    title: 'Easy Home: Build It gift wrap',
    when: '2026-09-25',
    items: [
      'Easy Home Build It gift: allow 2-line wrap — drop nowrap + ellipsis so ready gift shows “Tap it, then Build this.” beside the gold button (Fixes #214)',
    ],
  },
  {
    version: '1.4.163',
    title: 'Story Snap: drop Learn-lead teach reprint',
    when: '2026-09-25',
    items: [
      'Easy Story Snap play: omit STORY_SNAP_TEACH Learn-lead reprint on all heights — pad · strip · gate teach the mechanic; quiet who·place stays; ≤720 peel from #189 kept (Fixes #209)',
    ],
  },
  {
    version: '1.4.162',
    title: 'Learn: short-story ≤720 peel',
    when: '2026-09-25',
    items: [
      'Easy Learn short-story on ≤720px tall: tiny LociStamp · hide GemMark · clamp teach-reason · thin HeldTriad so gold Match CTA stays above fold (Hub/Snap/Father ≤720 family; 1.4.160 already omitted who/where; Fixes #208)',
    ],
  },
  {
    version: '1.4.161',
    title: 'Lock In: miss teach drop PlainTalk stack',
    when: '2026-09-25',
    items: [
      'Easy Lock In miss teach: badge + Main idea · Why · From + Try again only — omit PlainTalk teach stack so short phones are not a scroll wall (Clear density; Fixes #207)',
    ],
  },
  {
    version: '1.4.160',
    title: 'Easy Learn: one who·where surface',
    when: '2026-09-25',
    items: [
      'Easy Learn: LociStamp hero alone carries place · person · idea — omit .easy-who-where row so Clear teach does not echo who/where twice before HeldTriad (Fixes #206)',
    ],
  },
  {
    version: '1.4.159',
    title: 'Creed merge: short-phone bowl-first',
    when: '2026-09-25',
    items: [
      'Easy Creed merge on ≤720px tall: thin story-kicker · merge-hud · merge-ladder so the candy bowl owns the phone — Drop chip stays readable (Story Snap / maze ≤720 family; Fixes #205)',
    ],
  },
  {
    version: '1.4.158',
    title: 'Easy Source Dig: one how line',
    when: '2026-09-25',
    items: [
      'Easy Source Dig: omit digHunt .sort-how — Scrub tablets · timer · SOURCE_DIG_HINT already teach scrub (Clear family with Maze 1.4.143 / Father 1.4.144 / Creed merge 1.4.147; Fixes #204)',
    ],
  },
  {
    version: '1.4.157',
    title: 'Easy Home: snap/merge/dig whisper short',
    when: '2026-09-25',
    items: [
      'Easy Home dock whisper: snapHome / mergeHome / digHome are short next-step (“One more snap/merge/dig”) — no full snapHunt/mergeHunt/digHunt how reprint (completes maze/run #192 family; Fixes #203)',
    ],
  },
  {
    version: '1.4.156',
    title: 'Lock In: short-phone arena thin',
    when: '2026-09-25',
    items: [
      'Easy Lock In (WhyBlast) on ≤720px tall: thin HUD · chips · claim so the arena keeps the phone — miss teach stays readable (Story Snap ≤720 family; Fixes #193)',
    ],
  },
  {
    version: '1.4.155',
    title: 'Easy Home: short next-step whisper',
    when: '2026-09-25',
    items: [
      'Easy Home dock whisper: mazeHome / runHome are short next-step (“One more road/run”) — no full mazeHunt/runHunt how reprint on taller phones (play how-dedupe 1.4.143/144 stay; Fixes #192)',
    ],
  },
  {
    version: '1.4.154',
    title: 'Father run: short-phone speech thin',
    when: '2026-09-25',
    items: [
      'Easy Father run on ≤720px tall: compress hired-hand speech chrome (kicker · line · bar · count) so pad + timer stay readable without scrolling (keep timer; Fixes #191)',
    ],
  },
  {
    version: '1.4.153',
    title: 'Samaritan road: default board-first',
    when: '2026-09-25',
    items: [
      'Easy Samaritan road default Find/walk: peel help-phase chrome compress onto default play — thumbs · caption · beats thin so the board keeps the phone (board-first after how-dedupe 1.4.143; Fixes #190)',
    ],
  },
  {
    version: '1.4.152',
    title: 'Story Snap: short-phone teach thin',
    when: '2026-09-25',
    items: [
      'Easy Story Snap on ≤720px tall: pad owns how (quiet Tap-when hint off); snap-teach stays a thin strip so the lane keeps the phone (maze help-phase family; Fixes #189)',
    ],
  },
  {
    version: '1.4.151',
    title: 'BuildArgument: one how line on Easy',
    when: '2026-09-25',
    items: [
      'Easy BuildArgument: skip redundant premise .sort-how when PuzzleHint/lead already teach — one–two chrome lines (Clear family with Sort how 1.4.138 / lead≈hint 1.4.145; Fixes #188)',
    ],
  },
  {
    version: '1.4.150',
    title: 'Easy Home: Match-first coach',
    when: '2026-09-25',
    items: [
      'Easy Home cold coach: Match → Learn → Lock In — “now” highlights Match (real next play); Learn stays a re-read, not a false first step (Fixes #187)',
    ],
  },
  {
    version: '1.4.149',
    title: 'Cold Start Easy: Home before Match',
    when: '2026-09-25',
    items: [
      'Cold Start Easy: Welcome → Easy Home (palace map + Learn→Match→Lock In coach) before Match — reopen of 1.4.112 KEEP→link routing (Fixes #186)',
    ],
  },
  {
    version: '1.4.148',
    title: 'Challenge: one title line on Easy',
    when: '2026-09-25',
    items: [
      'Easy ChallengeScreen (area Sort·Sequence): hide puzzle-title — match LinkScreen Easy null title so only PuzzleLead shows on short phones (Clear family with Link Easy title; Fixes #185)',
    ],
  },
  {
    version: '1.4.147',
    title: 'Creed merge: one how line',
    when: '2026-09-25',
    items: [
      'Easy creed merge: omit redundant Drop/Smash .sort-how — Drop chip · smash hint · ladder already teach the bowl (Clear family with Samaritan maze 1.4.143 / Father run 1.4.144; Fixes #184)',
    ],
  },
  {
    version: '1.4.146',
    title: 'Sequence: one lead line on Easy',
    when: '2026-09-25',
    items: [
      'Easy Sequence: skip PuzzleHint when it near-dupes PuzzleLead Keep/Toss (fg-reason / fg-ground) — one task line above tap-the-next-stone steps (Clear family with Sort lead≈hint 1.4.145)',
    ],
  },
  {
    version: '1.4.145',
    title: 'Sort: one lead line on Easy',
    when: '2026-09-25',
    items: [
      'Easy Sort: skip PuzzleHint when it near-dupes PuzzleLead Keep/Toss (fg-order / fg-ought) — one task line; .sort-how still off when hint text exists (Clear family with Match/Sort how dedupe 1.4.137/138)',
    ],
  },
  {
    version: '1.4.144',
    title: 'Father run: one how line',
    when: '2026-09-25',
    items: [
      'Easy Father run: omit redundant Hold/glow .sort-how — run-pad, miss toast, and story-caption already teach the dash (Clear family with Samaritan maze 1.4.143 / Match·Sort how dedupe)',
    ],
  },
  {
    version: '1.4.143',
    title: 'Samaritan road: one how line',
    when: '2026-09-25',
    items: [
      'Easy Samaritan road: omit redundant mazeHunt .sort-how — maze-beats · story-caption · score already teach Find · Help · Inn (Clear family with Match/Sort how dedupe 1.4.137/138)',
    ],
  },
  {
    version: '1.4.142',
    title: 'Lock In: one claim-pick cue',
    when: '2026-09-25',
    items: [
      'Easy Lock In claim-pick: drop stacked Main idea teach-chip above next-tap — one action cue (“Tap the main idea you kept”) after Learn triad 1.4.140 + Lock In Main idea labels 1.4.139/141',
    ],
  },
  {
    version: '1.4.141',
    title: 'Lock In: live Main idea label',
    when: '2026-09-25',
    items: [
      'Easy Lock In why-blast: label the live arena claim Main idea (same Clear family as miss teach 1.4.139 + Learn HeldTriad 1.4.140) so play reads Main idea · tap why — not a bare claim card until you miss',
    ],
  },
  {
    version: '1.4.140',
    title: 'Learn: one Main idea · why · From triad',
    when: '2026-09-25',
    items: [
      'Easy Learn: drop orphan “The main idea you will keep” claim above HeldTriad — one full triad Main idea · Why this is true · From (Clear family with Lock In miss 1.4.139)',
    ],
  },
  {
    version: '1.4.139',
    title: 'Lock In: miss teach Main idea · why · From',
    when: '2026-09-25',
    items: [
      'Easy Lock In miss teach: one miss badge (sheet only — no HUD dup); claim line labeled Main idea so teach reads Main idea · Why this is true · From (Clear family with Match/Sort how dedupe)',
    ],
  },
  {
    version: '1.4.138',
    title: 'Sort: one how line on Easy',
    when: '2026-09-25',
    items: [
      'Easy Sort: keep PuzzleHint teach line; skip redundant Keep/Toss .sort-how when the easy hint shows (one how line — Clear family with Match 1.4.137)',
    ],
  },
  {
    version: '1.4.137',
    title: 'Match: one how line on Easy',
    when: '2026-09-25',
    items: [
      'Easy Match: dedupe PuzzleHint when it repeats EASY.matchHow — keep a single .sort-how line (daily-gems, daily-lantern, daily-door, ph-seeds)',
    ],
  },
  {
    version: '1.4.136',
    title: 'Home map: plant Easy folk + soften candy roads',
    when: '2026-09-25',
    items: [
      'Easy Home: folk lift/nudge onto Pack A candy seats (East porch, gate, lookout) — portraits lowered, purple seat ovals hidden on Easy',
      'Easy Home: hide SVG street/creek overlays when candy map-bg already paints valley paths; hard trail keeps whisper-tan connectors',
    ],
  },
  {
    version: '1.4.135',
    title: 'Home map plate fix: candy image fill + folk portraits',
    when: '2026-09-25',
    items: [
      'Pack A candy plots: stylesheet fill:none !important on .city-plot-img so SVG image viewports no longer paint light plates through cutout alpha (Pages, East porch)',
      'TownFolk and welcome folk: replaced foreignObject HTML Avatar with clipped SVG portrait images (walker pattern) — no rectangular chrome behind circular faces',
    ],
  },
  {
    version: '1.4.134',
    title: 'Flatten memory-palace map bg under plot seats',
    when: '2026-09-25',
    items: [
      'Home map background replaced with flattened candy valley plate — continuous grass under hollow, gate, and porch seats (0% brown dirt cake at anchors)',
      'Pack A plot cutouts and 1.4.133 CSS cascade fix unchanged; streets, creek, plots, and HeavenCity stay SVG overlays',
    ],
  },
  {
    version: '1.4.133',
    title: 'Clean candy cascade fix: no plates, no gold rings',
    when: '2026-09-25',
    items: [
      'Home map: candy plot killers moved after is-built/is-lit/is-next stage rules so fill/stroke/filter no longer paint white plates through cutout alpha',
      'Pack A (porch, gate, journal, hollow): hit circles and ready rings no longer inherit gold stroke; next halo softens on easy Pack A lots',
      'PlotImageArt belt-and-suspenders fill="none" stroke="none" on candy raster images',
    ],
  },
  {
    version: '1.4.132',
    title: 'Clean candy Home: Pack A cutouts + memory-palace bg',
    when: '2026-09-25',
    items: [
      'Easy-trail Pack A (porch, gate, journal, hollow) plot webps replaced with clean candy cutouts — building only, no dirt cake or floating grass pads (Bill lock)',
      'Home map background: geometric SVG hills/sky replaced with candy memory-palace valley plate; streets, creek, plots, and HeavenCity stay SVG overlays',
      'Candy plot glow rings removed — bg owns ground, lit/next selection no longer paints cheap yellow halos on raster plots',
    ],
  },
  {
    version: '1.4.131',
    title: 'Pack A true alpha + map overlay fix',
    when: '2026-09-25',
    items: [
      'Easy-trail Pack A plot webps replaced with true RGBA alpha cutouts — no white plates behind porch, gate, journal, or hollow',
      'Home map: grey/dark mid-map overlay blob fixed — group fill/stroke/filter no longer paints on candy raster plots',
      'Lit/next glow scoped to the plot image instead of the SVG group bounding box',
    ],
  },
  {
    version: '1.4.130',
    title: 'Home map candy plot images',
    when: '2026-09-25',
    items: [
      'Easy-trail Pack A: porch, gate, journal, and hollow use slight-iso candy webp art on the Home map — phone-big landmarks',
      'SVG side-elevation fallback kept for bench, lamps, observatory, lookout, and empty/staked lots',
      'Hit circles, tags, sparks, and TownFolk unchanged',
    ],
  },
  {
    version: '1.4.129',
    title: 'Samaritan HELP contain',
    when: '2026-09-25',
    items: [
      'HELP phase: hurt + Help pill stay inside the cell — no gold-arena clip; one affordance (skip duplicate you face on help cue)',
      'HELP phase chrome compress — beat row + thumbs shrink so the board fills the phone',
      'Caption uses maze teach line (“Stop. Help the hurt man.”) during HELP, not walk-past panel text',
    ],
  },
  {
    version: '1.4.128',
    title: 'Cursor hop guardrails / peel map',
    when: '2026-09-25',
    items: [
      '`.cursor/rules/cursor-hop-efficiency.mdc` — agents open peeled modules first (CityPlotArt, gemSearchGrid, cityModel, scoped CSS)',
      'No gameplay change — Dig/Hard/NW/Town/stores/Match/Lock In parked',
    ],
  },
  {
    version: '1.4.127',
    title: 'TS peels for cheap hops',
    when: '2026-09-25',
    items: [
      'Peel CityMap plot/SVG art → city/CityPlotArt.tsx; shell (camera, beats, mind-map) stays in CityMap (~726 LOC)',
      'Peel gemSearch grid placement/fill/snap → gemSearchGrid.ts; puzzle orchestration + MATCH_CHIPS stay in gemSearch.ts',
      'Peel city model math → cityModel.ts; city.ts keeps storage re-exports — Dig/Hard/NW/Town/stores/Match/Lock In parked',
    ],
  },
  {
    version: '1.4.126',
    title: 'CSS peels + scoped tests',
    when: '2026-09-24',
    items: [
      'Peel match/city/defend/maze/gem/sortHold/welcome/win sheets from tip index.css — Keep Manage denser (1.4.122–124) + Samaritan road flush (1.4.125)',
      'Scoped npm test / test:* via run-checks + readAppCss so peeled CSS stays visible to asserts',
      'Infra only — Dig/Hard/NW/Town/stores/Match/Lock In parked',
    ],
  },
  {
    version: '1.4.125',
    title: 'Samaritan road flush on phone',
    when: '2026-09-24',
    items: [
      'Easy Samaritan road / Mercy · Story Creek: maze board fills ~390px play width (kill dvh width-cap gutters); bigger tiles + actors',
      'Bigger HURT MAN / HELP / INN beat faces; compress how/kicker/thumbs/caption chrome so the board gets the space',
      'Gold/purple Easy chrome + walk/Help/hurt-man path from 1.4.110/116 kept — Dig/Hard/NW/Town/stores/Home Manage/Match/Lock In parked',
    ],
  },
  {
    version: '1.4.124',
    title: 'Manage sheet keeps map visible',
    when: '2026-09-24',
    items: [
      'Easy Manage: bottom sheet (~half phone) so the Home candy map stays visible above — no opaque wall over the lot',
      'Light scrim only; skip the one-shot zoom pulse while Manage is open so the map does not move under a hidden card',
      'PLACE·PERSON·MAIN IDEA stay compact from 1.4.122; Dig/Hard/NW/Town/stores/Match/Lock In/Road maze parked',
    ],
  },
  {
    version: '1.4.123',
    title: 'Lock In miss recovery',
    when: '2026-09-24',
    items: [
      'Easy Lock In miss: wrong why-chip opens a compact teach sheet (claim · why-true · From source) with Try again — chip stays gone, one-more juice on retry; Dig/Hard/NW/Town/stores/Home/Match parked',
      'Easy RecallGate teach after two misses: Try again returns to the reason ask instead of ending the Hold cold',
      'Phone ~390: compress empty Easy Hold / why-arena chrome so miss teach fits without sparse gaps',
    ],
  },
  {
    version: '1.4.122',
    title: 'Manage tight + whole map visible',
    when: '2026-09-24',
    items: [
      'Easy Manage lot sheet: compress empty padding so PLACE·PERSON·MAIN IDEA hug content (side-by-side Place+Person); Walk CTA stays big — Dig/Match/Home layout parked',
      'Easy Home full-viewport map: show the entire map (preserveAspectRatio meet / contain letterbox) instead of cover-slice crop that hid edges',
      'Map zoom juice: Build this / tap lot / upgrade briefly zooms toward that place, then settles back to the full map — not a sticky crop',
    ],
  },
  {
    version: '1.4.121',
    title: 'Home map fills the phone',
    when: '2026-09-24',
    items: [
      'Easy Home: map is the whole-screen surface under the purple/gold menu; Build It + Match/Lock In sit in a thin bottom dock overlay — no mid-page card, no stacked button columns shrinking the map; Dig/Hard/stores stay parked',
    ],
  },
  {
    version: '1.4.120',
    title: 'Home Build It · big map',
    when: '2026-09-24',
    items: [
      'Easy Home: Build It is a real card (gift + Build this opens the next lot); map is the hero (~62vh); Match/Lock In/Learn stay compact; Extra streets packs stay parked off Easy Home; map overlays quieter',
    ],
  },
  {
    version: '1.4.119',
    title: 'Match flush grid',
    when: '2026-09-24',
    items: [
      'Easy Match letter board: tiles stay flush in straight columns and rows on phone width — no overlap or jagged gaps between candy cells',
    ],
  },
  {
    version: '1.4.118',
    title: 'Easy menu consistent',
    when: '2026-09-24',
    items: [
      'Easy chrome: Home · Lock In · Settings top menu everywhere after Welcome; ← Home always lands on Home; compact matching header on Home/Settings/Learn/Match/Lock In; Reset this Easy walk plainly named in Settings',
    ],
  },
  {
    version: '1.4.117',
    title: 'Lock In win stays',
    when: '2026-09-24',
    items: [
      'After the correct why-chip: LOCKED! and the gold chip stay visible, Keep scrolls into view, and the Hold beat continues on its own — no hunting for a vanished win',
    ],
  },
  {
    version: '1.4.116',
    title: 'Hurt man works',
    when: '2026-09-24',
    items: [
      'Samaritan road: tap the hurt man walks one step toward him (no full teleport); after find, a Help label sits on his cell so the mercy beat completes',
    ],
  },
  {
    version: '1.4.115',
    title: 'Easy Match phone polish',
    when: '2026-09-24',
    items: [
      'Easy Match on a short phone: the teach dock stays a thin strip so the candy board keeps the swipe, the loci sheet hands the next finger back to the letters, find / BONUS / +1000 each land as one punch, and after Matched! Lock In next is the loud button',
    ],
  },
  {
    version: '1.4.114',
    title: 'Match crossword perfect',
    when: '2026-09-23',
    items: [
      'Easy Match: short-phone teach dock keeps the board swipe plane; loci sheet dismiss hands the next finger to the board; find / BONUS / dock +1000 each get one punch; teach chips plant before fill; after Matched! Lock In next is the loud CTA',
    ],
  },
  {
    version: '1.4.113',
    title: 'Welcome Easy-only',
    when: '2026-09-23',
    items: [
      'Welcome hides Hard and Easy/Hard twin toggles — one Start Easy message (reasons to believe); Hard stays in Settings only',
    ],
  },
  {
    version: '1.4.112',
    title: 'Start Easy · Learn → Match → Lock In',
    when: '2026-09-23',
    items: [
      'New-user Easy trail: Welcome primary CTA is Start Easy (Hard stays quiet); Easy Home shows a Learn → Match → Lock In coach strip under the map until Match ready and the line is held',
    ],
  },
  {
    version: '1.4.111',
    title: 'Home is a memory palace',
    when: '2026-09-23',
    items: [
      'Easy Home: town map is the primary visual (person · place · idea); Match / Lock In / Learn sit under the map — Night Watch and Hard town chrome stay parked',
    ],
  },
  {
    version: '1.4.110',
    title: 'Real Samaritan road maze',
    when: '2026-09-23',
    items: [
      'Samaritan road: tap/swipe/arrows move one open-road step at a time — no far-tap auto-walk; walls matter; Hurt → Help → Inn stays the mercy walk',
    ],
  },
  {
    version: '1.4.109',
    title: 'Perfect Match · Easy teach chips',
    when: '2026-09-22',
    items: [
      'Match teach: every Easy shelf lesson has authored who/where/idea/keep MATCH_CHIPS + a kid say sentence — Perfect Match teaching unit, not claim-token scrape; Why Gate keep/sky scenes stay (no creek filler off Story Creek)',
    ],
  },
  {
    version: '1.4.108',
    title: 'Freemium chrome polish',
    when: '2026-09-22',
    items: [
      'Freemium chrome polish: Support, Shop, and soft pause copy keep the earn path clear while stores stay parked',
    ],
  },
]

/** Resolve What’s new copy for a version (falls back to newest). */
export function latestChange(version: string): ChangeNote {
  const note = CHANGELOG.find((item) => item.version === version) ?? CHANGELOG[0]
  if (!note) {
    return { version, title: 'Easy core trail', when: '', items: [] }
  }
  return note
}
