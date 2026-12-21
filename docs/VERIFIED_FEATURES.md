# VERIFIED_FEATURES — what actually works, and how we know

**A feature is never "working" because its source code exists.** Every status needs evidence.

## Status vocabulary

| Status | Meaning |
| --- | --- |
| **Working** | Verified end to end with evidence level A or B, on the platform noted. |
| **Partially working** | Some paths verified; named paths broken or unverified. |
| **Broken** | Verified to fail. |
| **Untested** | Code and maybe unit tests exist, but no end-to-end evidence this cycle. |
| **Abandoned** | Kept in the repository but not used by any user flow. |
| **Planned** | Founder- or AI-proposed, not built. |

## Evidence levels

| Level | Evidence |
| --- | --- |
| **A** | Physical iPhone Safari or real users, with a screenshot, trace export or data record. |
| **B** | Rendered browser automation (headless Chromium, iPhone 13 viewport) via `scripts/browser/`, with screenshots or measured DOM state. Simulated sensors where motion is involved. |
| **C** | Automated unit or static tests only. |
| **D** | Source exists; nothing else. |

**First level-A evidence: a tester on a real iPhone, 2026-12-21** (preview `ac0e9b9`): the flow was clear and dares worked; catches and MORE on the result were broken (R15, R16). Every other row still needs the physical
checklist in [`RELEASE_GATES.md`](RELEASE_GATES.md).

## Features (last verified 2026-11-24, branch `claude/cnidaria-vision-constitution-2ub5gx`)

### Entry and title

| Feature | Status | Evidence | Not yet verified |
| --- | --- | --- | --- |
| Cinematic title: abyss → cup rises → head-over-heels flip → jellyfish with centered heartbeat → wordmark → Start / Challenge / Options appear together at 10.8 s (5.8 s returning) | **Working** | B: frame sequence; mascot, heartbeat and wordmark share center x=195/390; menu opacity 0 until `intro-complete`, then 1; 0 page errors | WebKit rendering of 3D backface, glow and timing on iPhone |
| Reduced-motion title | **Working** | B: final jellyfish and menu visible immediately, no animation | iOS Reduce Motion setting |
| Invitation intro (`title.html?next=invitation-preview`) → REVEAL INVITATION | **Working** | B: kicker, flip without second cup face, top-level landing on `direct-challenge.html?preview=1` | iPhone |
| START → Matrix curtain → game at top level | **Working** | B: curtain frames; top-level `index.html?play=1` ~2.9 s after tap; no white flash | iPhone, bfcache/back button |
| Title CSS consolidation (36.5 → 19.6 KB) | **Working** | B: 0 computed-style differences (15 states × 4 viewports × 2 motion), 11 seeked frames pixel-identical | — |
| Three.js title inside the game (`index.html?intro=1`) | **Abandoned** (dormant) | D | — |

### Four-moment experience (branch `claude/cnidaria-four-moments`, verified 2026-11-30)

| Feature | Status | Evidence | Not yet verified |
| --- | --- | --- | --- |
| One continuous journey: cinematic → START → curtain → stage → toss → result → dare → TOSS AGAIN | **Working** (simulated) | B: `journey-full.cjs` video and 16 frames; state history in canonical order; 0 page errors | iPhone Safari timing, haptics of the transition |
| Play on one screen: TAP TO ARM asks permission and arms in one tap; ready, arming, armed, flight and landing each have their own copy, button and Natas pose | **Working** (A, real iPhone 2026-12-21: the tester always knew what to do next) | B: `journey-play-result.cjs` frames; state machine history | The real iOS permission prompt inside the tap |
| Result beats (height counts up, verdict, reason, detail, actions); actions inert until revealed; Natas in the corner and hidden while scrolling | **Working** | B: frames at each beat; overlap check found no Natas/text intersections | Small iPhones (SE) |
| TOSS AGAIN returns to ready and waits for a deliberate tap | **Working** | B + C | — |
| Name later: Hall of Fame name asked only after a catch-like toss | **Working** (sandbox) | B: name saved, confirmation shown, the POST answered by the sandbox | A real post from the live site |
| Toss dares: send, open straight into the dare, play without account, head-to-head headline, REMATCH | **Working** (A: sent from a real iPhone, 2026-12-21) | A: tester "challenge a friend did work"; B: `journey-connect.cjs` A→B | Real share sheet and Messages link previews |
| "I miss you" without gameplay: from MORE, title Options, dares, results and `#compose=miss`; incoming card replies without playing | **Working** | B: recipient replied "I miss you too, Mom!" with no toss | Native share sheet |
| Gauntlet play-first: PLAY FIRST signed out → stage → LOCK IN → sign-in → ACCEPT & REVIEW → prefilled form → explicit submit | **Working** (mocked backend) | B: `journey-gauntlet-play-first.cjs` on a production-identical origin with every backend call mocked; submit body carried the saved 1050 ms | Real Google sign-in on Safari and the real RPCs |
| Returning players get the short intro across visits | **Working** | B: menu at 5.8 s on the second visit | — |
| MORE library behind the stage; diagnostics need `?debug=1` | **Partially working**: MORE from the result screen did nothing on an iPhone (A, 2026-12-21, R16); fixed in PR #3 (B) | B: MORE frame, result MORE → MORE → BACK; C: CSS/debug guards | iPhone after the fix |
| Preview sandbox: backend writes answered locally off production | **Working** | B: sandbox log showed the blocked POST; C: `tests/sound-and-sandbox.test.mjs` | — |
| Vercel preview deployments: https://cnidaria-preview.vercel.app (`vercel.json`, `scripts/preview/build.mjs`) | **Working** (headless; verified 2026-12-16) | B, on the live deployment of `ac0e9b9`: `/preview.json` names the commit; preview headers served; adversarial run on all 11 pages: only `GET cnidaria_leaderboard` reached Supabase, a network-level safety net caught 0 writes, no third-party hosts (no Vercel toolbar); `journey-full.cjs` ran the canonical state history with 0 page errors. Vercel never built `main` or PR #2 (no Vercel status on their commits). C: `tests/preview-deploy.test.mjs` | Opening it on an iPhone (level A) |
| Sonic identity cues | **Planned** (architecture ready, silent) | C | Original sounds |

### Toss engine (one engine: `index.html` `motion()`; Gauntlet inline and full page load the same page)

| Feature | Status | Evidence | Not yet verified |
| --- | --- | --- | --- |
| Launch, free-fall flight, height from time of flight | **Working** (simulated) | B: synthetic devicemotion tosses through the live page; C: motion suites | Real sensors, Safari 60 Hz timing, height vs tape measure |
| Catch-like verdict: settle observed for 350 ms to 1 s, rebound rejection, fail-closed gaps | **Broken on iPhone 2026-12-21** (A: every real catch read "no catch", R15); fix in PR #3, **unverified on device** | A: tester; B, C: labeled real catch now credited | A real catch credited on an iPhone; couch and bed drops still rejected |
| 20 g hard-impact gate (drop/surface landing) | **Working** (simulated) | B: couch landing → "Hard impact (26.9 g)"; C: before/after tests | Firm real catches at 5 ft; ±8 g accelerometers on older iPhones |
| Flips (integrated rotation), landing grade, catch quality, skill score line | **Working** (simulated) | B: "SKILL 70/100 · CATCH 4.9/10 CUSHIONED · 1.1 FLIPS"; history and trace export include it | Real gyro units and saturation; whether the line is legible and fun |
| Same engine inside the Gauntlet iframe | **Working** (desktop) | B: iframe loads `/index.html?play=1` with the engine | Motion permission inside an iframe on iOS |
| Shared replay (`replayObserved`) agrees with the live engine on real catches | **Broken** for one labeled real catch | R11 | Needs full labeled traces |

### Gauntlet and friends

| Feature | Status | Evidence | Not yet verified |
| --- | --- | --- | --- |
| Signed-out PLAY NOW (no authentication before gameplay) | **Working** | B: PLAY NOW precedes sign-in, opens `index.html?play=1` top level, Enable Motion present | iPhone |
| Signed-out challenge link | **Working** | B: explains sign-in, PLAY NOW hint, Accept/Decline disabled; OAuth `redirect_to` keeps `?challenge=` | Real Google round trip |
| Invitation demo preview (`direct-challenge.html?preview=1`) | **Working** | B | — |
| Google sign-in round trip, session persistence, sign-out | **Untested** | C: OAuth contract tests | Real accounts on Safari |
| Create / share / accept / decline a direct challenge; score submission; rematch; archive | **Untested** this cycle | C: `direct-challenge*.test.mjs`, `gauntlet-*.test.mjs` | Two real accounts, two phones |
| Hall of Fame live read | **Working** | B: live read-only GET, 15 ranked players | iPhone foreground/background |
| Hall of Fame offline fallback | **Working** | B: "Could not refresh: Failed to fetch" + retry | — |
| Score posting to Hall of Fame | **Untested** this cycle | Writes deliberately blocked during verification; C | Real toss on iPhone |
| Hall of Fame ranks genuine skill | **Broken** by design choice | R12: ranks raw height (live #1 = 23.5 ft) | Founder decision |

### Connection

| Feature | Status | Evidence | Not yet verified |
| --- | --- | --- | --- |
| "I miss you" dare link: create, open, see message, reply button | **Working** | B: recipient sees "Jorge misses Mom!", message, ACCEPT THE TOSS DARE, reply | Native share sheet, Messages/WhatsApp preview |
| Event invitations: create, reveal after one attempt, RSVP, host dashboard | **Partially working** | F·H: real Thanksgiving invitations in use; CI live RSVP smoke workflow exists; not re-run this cycle (production writes) | Full flow on iPhone |
| Event room, potluck, chat | **Untested** | C: schema and authorization tests | Real hosts and guests |
| Location check-in for real meetings | **Planned** | Simulated only (`meeting-checkin.html`) | — |

### Prototypes and later phases

| Feature | Status | Evidence |
| --- | --- | --- |
| Hunt Mode | **Untested** prototype (local only) | Loads, 0 errors; C |
| Natas assistant | **Untested** prototype | Loads, 0 errors; C (intents, multilingual safety) |
| Natas living host, status vocabulary | **Planned** | FOUNDER_VISION |
| Sonic identity | **Planned** | FOUNDER_VISION |
| CNT lab, lock-to-meet demo | **Untested** prototype (simulated) | Loads, 0 errors; C |
| Multiplayer meeting beta | **Untested** this cycle | 2026-11-13 AI audit reports two accounts completed a meeting (unverified claim) |
| Wallet vault, BIP32, wallet-link protocol | **Abandoned** prototypes | C only; no UI |
| GoVid iOS app | **Untested** | Needs Xcode and an iPhone |
| cnidaria-oneqr donation page | **Untested** | Not built this cycle |

## Update rules

- Change a status only with evidence, and write the date and evidence level.
- Never downgrade a **Working** feature to ship something new. If a change breaks one, stop and fix it, or record a regression.
- Promote to level A only with a physical-device artifact.
