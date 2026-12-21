# KNOWN_REGRESSIONS — what broke, why, and what guards it now

Every regression gets an entry, a cause (commit when known), evidence, and a guard test.
A regression is **fixed** only when the fix is verified with evidence, not when code is committed.
Rendered evidence comes from `scripts/browser/` (headless Chromium, iPhone 13 viewport) unless noted.

| ID | Regression | Cause | Evidence | Status | Guard |
| --- | --- | --- | --- | --- | --- |
| R1 | Natas cup **popped** into the jellyfish in one frame instead of flipping | `2b3739d` (2026-11-18) re-enabled `natasSomersault` with `!important`; `!important` transforms masked it and the running animation suppressed the 0.8 s transition | Flip angle jumped from 0° to 180° in one frame; restored sweep measured frame by frame | **Fixed** `1bb3357` (Chromium); iPhone Safari unverified | `tests/title-flip-regression.test.mjs` |
| R2 | Cup handle moved to screen-left in the normal intro | `2b3739d` reset `.natas-coffee` to `transform:none` | Frames vs in-game emblem and invitation intro (both handle-right) | **Fixed** `1bb3357` | same |
| R3 | After START the game stayed **inside the title page's iframe** (URL stuck on `title.html`); sign-in, history and invitation links ran in a child frame | Iframe promotion added on 2026-11-17 (`beb549f` crossfade lineage); PR #1 diagnosed it but was never merged | Browser: top-level URL stayed `/title.html` after START; after fix it lands on `/index.html?play=1` at top level | **Fixed** `31e2d78` (port of PR #1). iPhone Safari unverified | `tests/title-top-level-navigation.test.mjs`, `title-regression.test.mjs` |
| R4 | Signed-out friend opening a challenge link saw **"Loading invitation…" forever** | Invite preview only runs with a session | Browser before/after; OAuth `redirect_to` carries `?challenge=` | **Fixed** `4dcbea4` | `tests/signed-out-challenge-link.test.mjs` |
| R5 | **Couch landing credited as a catch** when the cushion absorbed the phone without a rebound | No impact-magnitude limit; labeled trace 2026-11-11T05:12 shows `reportedCatchDetected: true` on a couch bounce | Synthetic and live-engine end-to-end: credited before, rejected after | **Fixed** `9e2878b` (20 g gate) | `tests/toss-engine-recovery.test.mjs` |
| R6 | 11 tests failing on `main` (stale text matches; a V8 `Math.hypot` assumption) | Deliberate UI/engine changes on 2026-11-17/18 without updating tests; CI only ran path-filtered subsets | `node --test` on `63122de`: 9 + 2 failures | **Fixed** `b0c36df`; `full-regression.yml` added (`078cad5`) | full suite on every push |
| R7 | Hall of Fame stuck on **"Loading scores…"** on iPhone | Initialization failure and backgrounded Safari tabs | 2026-11-17 fixes `7129f94`, `04d6483`. Re-verified 2026-11-24 against live Supabase (read-only): 15 ranked players; offline shows "Could not refresh" plus retry | **Fixed** (Chromium); iPhone unverified | `tests/title-navigation.test.mjs` (watchdog) |
| R8 | PLAY NOW redirected into the title cinematic | Bare `index.html` → `title.html` redirect | Fixed `8c316d7` (2026-11-17). Re-verified: lands on `index.html?play=1`, no redirect | **Fixed** | `tests/quick-play-entry.test.mjs`, `gauntlet-*` |
| R9 | Solo play hidden until a challenge was accepted (**hidden gameplay**) | Gauntlet gated the play section | Fixed `74be153` (2026-11-17). Re-verified signed-out inline engine | **Fixed** | `gauntlet-solo-visibility.test.mjs` |
| R10 | **JavaScript initialization error**: an unclosed `try` stopped the whole game script from parsing | Gauntlet handoff edit | Fixed `dba5d02` (2026-11-17). Re-verified: 0 page errors on all 11 pages | **Fixed** | `tests/engine-sanity.js` |
| R11 | Shared engine (`replayObserved`, used by the Gauntlet collector) **rejects the user-labeled real hand catch** as "prolonged post-impact impacts"; the live engine accepted it | Real hands keep the phone above 16 m/s² for ~300 ms while decelerating; the 120 ms cluster rule assumed spikes | Labeled excerpt 2026-11-11T19:06:44 | **Open**: needs full labeled traces before loosening an existing rule | — |
| R13 | Natas's floating badge bounced across the screen above everything and covered result text | `62c222b` (2026-11-11) "Float CNIDARIA logo above all panels" | Preview screenshot 2026-11-30: badge over the skill line | **Fixed** on the four-moments branch: Natas takes a host position per state and leaves while the result scrolls; overlap check finds no intersections | `tests/stage-experience.test.mjs` |
| R14 | A solo pass said "RSVP UNLOCKED." when no invitation existed | Original solo copy reused for invitations | Full-journey frame 2026-11-30 | **Fixed**: solo pass says TARGET MET and that a hand catch cannot be verified | full suite |
| R12 | Hall of Fame ranks raw height; the live #1 is a **23.5 ft** "toss" | Ranking by `best` (max `height_ft`); an unverified sensor value | Live read 2026-11-24 | **Open**: founder direction given 2026-12-21 (FV-21: height and skill together); weights and migration pending | — |

## Investigated historical concerns

| Concern | Finding |
| --- | --- |
| **Missing drop detection** | The web engine never had a dedicated drop/crash outcome; GoVid did ("Crashed"). Drops were only rejected indirectly (premature impact, rebound, no settle). **Recovered**: ≥ 20 g impacts now fail as "Hard impact: likely a surface landing. Cushion the catch" (R5). |
| **Disappearing height / spin / score metrics** | Web height and peak spin (°/s) never disappeared from the UI. GoVid's panel (height, spin revolutions, drift, catch quality, score) was never ported to the web. **Recovered** 2026-11-24 as the result-screen skill line: skill, catch quality, landing, flips. GoVid's drift proxy was not imported (it measured the catch, not drift). |
| **Duplicate components** | Three intros: `title.html` (canonical), `index.html#titleScreen` (dormant, `?intro=1` only), `direct-challenge.html#abyss-intro` (incoming-challenge reveal, active). Motion rules exist in the live `index.html` engine, the shared `cnidaria-motion-core.mjs` (Gauntlet collector) and the legacy `tests/motion-regression.js`; R11 shows they can disagree. Two invitation systems: event RSVP (`index.html` + `rsvp/`) and direct challenges (`direct-challenge.html`); they are intentionally separate (FV-11), with no unified inbox. |
| **Broken GPS permissions** | **Not reproducible in these repositories.** No commit in any of the four repositories ever used `navigator.geolocation` or iOS location APIs. Location check-ins are simulated and labeled (`meeting-checkin.html`); Hunt Mode GPS checkpoints are math only (`hunt-checkpoints.mjs`). If this happened in another codebase, record its source here. |
| **Conflicting wallet implementations** | Four unconnected prototypes: BIP39 vault (`wallet/vault.mjs`, no page uses it), BIP32 master key (Node-only tests), Natas wallet-link nonce protocol (server-only), CNT off-chain ledger (`cnt-core.mjs`, simulated). `wallet-first-security.md` conflicts with the game-first constitution. **No live funds anywhere.** Leave untouched until the founder resumes economics. |
| **Hidden gameplay** | Three episodes, all fixed: PLAY NOW redirect (R8), solo play gated by accepted challenge (R9), Start invisible during intro (`09eb50f`, then intentionally delayed until the cinematic completes, FV-02). |
| **JavaScript initialization errors** | R10, plus the Hall of Fame watchdog for initialization failures (R7). All 11 pages load with 0 page errors (2026-11-24). |
| **Broken navigation** | R3 (iframe trap), R8 (PLAY NOW redirect), short-screen scrolling fixes (`0933a06`, `56206ae`), direct-play route after refresh (`7999832`). |

## Rules

- Never weaken or delete a test to make a build pass. When an assertion pinned a defect (R3), replace it with the corrected contract and say so in the commit.
- Each new regression: add a row, a guard test, and update `VERIFIED_FEATURES.md`.
