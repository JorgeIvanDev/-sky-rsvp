# FOUNDER_VISION — what the founder has decided

**PLAY ONLINE. MEET OFFLINE. Designed obsolescence, obsoleted.**

This is the canonical index of founder decisions. The verbatim constitution lives in
[`CNIDARIA-CONSTITUTION.md`](CNIDARIA-CONSTITUTION.md) and overrides everything here. Only the
founder's own words can add, change or remove a founder requirement. Engineers and agents record
those words; they never invent them.

## Provenance legend

| Tag | Meaning |
| --- | --- |
| **F** | The founder's own words: the constitution (adopted 2026-11-24) or the founder's messages in Claude sessions on 2026-11-24. |
| **F·H** | A founder preference reported second-hand by an earlier AI handoff, e.g. "the user loves this opening" (`NEXT-CHAT-HANDOFF.md`). Treated as approved; confirm it when convenient. |
| **F·C** | Founder approval recorded in commit messages or code comments by the build pipeline, e.g. "restore right-handled original logo", "Approved brand reveal". |
| **AI** | Proposed by an AI session. **Not approved** until the founder says so. Listed in the last section. |

## Identity and philosophy (F)

- CNIDARIA is a playful experiment connecting digital experiences with meaningful physical actions and human relationships. It is not a conventional social network, crypto app, fitness tracker or mobile game.
- **The game is the doorway. The human network is the product.**
- Make serious things feel like play: simple enough for a child, sophisticated underneath.
- Cypherpunk spirit: personal autonomy, voluntary participation, portable identity, privacy, independently verifiable actions. **No surveillance.**
- The founder owns creative direction. Engineering owns execution, reliability, security, testing.

## Long-term architecture (F)

**Physical action → evidence → verification → reputation → value.**

Someone performs an action, at a time and potentially a place, with evidence. Others may verify or
challenge it. Reputation accrues from verified actions. Value settles separately. The toss game is the
first experiment in this architecture. Self-reported sensor evidence is always distinguished from
independently verified physical actions.

## Current priority (F, 2026-11-24)

1. Ship the game and the complete human-to-human loop: invite → understand → accept → play → compare → connect.
2. Stabilize what exists before building anything new. Never sacrifice previously verified functionality for new functionality.
3. **No live blockchain settlement at this stage.** Wallets, CNT and lock-to-meet wait until gameplay and social loops are stable.
4. Every development session consults and updates the canonical documents (see `AGENTS.md`).

## Founder requirements

| ID | Requirement | Provenance | Enforced by |
| --- | --- | --- | --- |
| FV-01 | Preserve the original CNIDARIA artwork, reversible logo, playful personality and minimalist visual language. Never a SaaS dashboard, generic game template or crypto interface. | F | `constitution.test.mjs` |
| FV-02 | Cinematic title: dark abyss → Matrix fade → Natas coffee cup-to-jellyfish transformation → centered green heartbeat → unobstructed CNIDARIA wordmark → delayed appearance of **Start Game, Challenge a Friend and Options**. | F (2026-11-24) | `tests/title-*.test.mjs`, `title-regression.test.mjs` |
| FV-03 | The black and neon-green, Matrix-like code-rain opening is loved and must be kept. | F·H | same |
| FV-04 | Natas cup handle on screen-right; head-over-heels flip; jellyfish appendage and small eye on viewer right; original emblem on both sides, never an envelope. | F·C (`ee8792c`, `26dcf19`, title.html comments) | `tests/title-flip-regression.test.mjs` |
| FV-05 | **One original toss engine** across all gameplay modes (solo, Gauntlet inline, Gauntlet full page). Improve it only where evidence demonstrates a problem. | F (2026-11-24) | `tests/toss-engine-recovery.test.mjs`, motion suites |
| FV-06 | **No authentication before gameplay.** PLAY NOW works signed out; sign-in is only for challenging friends. | F (2026-11-24) | `tests/quick-play-entry.test.mjs`, `gauntlet-solo-visibility.test.mjs` |
| FV-07 | The toss must feel immediate, exciting, rewarding and competitive; reliable detection; understandable, credible scoring; the player wants another attempt. | F | motion suites |
| FV-08 | Encourage skill and controlled, safe movement, never reckless height or dangerous throws. | F | `constitution.test.mjs`, skill score |
| FV-09 | Recover the strongest historical flight, catch, rotation, height and scoring logic and adapt it to the web app. | F (2026-11-24) | `cnidaria-toss-analysis.mjs` |
| FV-10 | A challenge is a reason to communicate; an invitation brings people together; "I miss you" keeps its emotional simplicity; check-ins support consensual real-world meetings; the Hall of Fame celebrates genuine accomplishments; these feel connected, not like competing modules. | F | — |
| FV-11 | Invitation links must reveal what is being invited to; no nickname-only dead ends. Participation is required, winning is not. | F·H (`CNIDARIA_SOUL_AND_HANDOFF.md`) | `tests/signed-out-challenge-link.test.mjs` |
| FV-12 | Preserve existing scores, invitations, Google identities, links and Supabase data. No destructive migrations, fake leaderboard entries or weakened RLS. | F·H (`NEXT-CHAT-HANDOFF.md`) | `rsvp/*.test.mjs`, `RELEASE_GATES.md` |
| FV-13 | Natas becomes a living, playful host, not a generic customer-service chatbot. | F | — |
| FV-14 | Multilingual, including English and Spanish. | F·H (`CNIDARIA_SOUL_AND_HANDOFF.md`) | `cnidaria-i18n.test.mjs`, `natas-localization.test.mjs` |
| FV-15 | Mobile-first, Apple-simple navigation; normal actions never buried under nested screens. | F·H | `tests/title-mobile-entry.test.mjs` |
| FV-16 | **Nickname later.** No personal information is required before playing. A name is asked only to put a score on the Hall of Fame. | F (2026-11-30) | `tests/mobile-retry.test.mjs`, `tests/stage-experience.test.mjs` |
| FV-17 | **TOSS AGAIN** returns to a ready state that needs a deliberate activation; the engine never re-arms itself. | F (2026-11-30) | `tests/mobile-retry.test.mjs`, `tests/experience-state-machine.test.mjs` |
| FV-18 | **Friends play before signing in.** Authentication preserves their score, the challenge and their original intent. | F (2026-11-30) | `tests/journey-intent.test.mjs`, `scripts/browser/journey-gauntlet-play-first.cjs` |
| FV-19 | **"I miss you" is an independent social action** and never requires gameplay. | F (2026-11-30) | `tests/stage-experience.test.mjs`, `scripts/browser/journey-connect.cjs` |
| FV-20 | **Four moments: Arrive, Play, Result, Connect**, choreographed as one living organism. One canonical state machine; every event has a beginning, duration and conclusion; nothing appears prematurely, overlaps important information or competes for attention; no duplicate transitions, conflicting animations, stale states or interrupted journeys. Returning players can skip the cinematic; direct links bypass unnecessary intros; all modes share one motion evaluation and scoring; Natas complements rather than obstructs; developer diagnostics stay separate; existing features are preserved without cluttering play; prepare for the original sonic identity; previews are isolated, ad-free and never write production data. | F (2026-11-30) | `cnidaria-experience.mjs`, `tests/experience-state-machine.test.mjs`, `tests/stage-experience.test.mjs` |
| FV-21 | **The Hall of Fame scores both height and skill.** Skill includes spin and how far the phone travels from where it was thrown: "what if I throw it up and to the side, so I have to run and catch it? … And slide." Weights not yet chosen; "slide" not yet defined. | F (2026-12-21) | Not implemented; resolves the direction of R12 |

## Recorded creative direction, for later implementation (F, 2026-11-24)

Do not implement these during stabilization. Do not lose them.

- **Natas rotating status vocabulary**, shown while Natas is thinking or working:
  **Extrapolating · Entangling · Synapsing · Actualizing · Materializing · Converging · Resonating · Becoming**
- **Original sonic identity** for:
  - the cinematic introduction
  - gameplay
  - successful catches
  - records
  - verified meetings
- **Sound and visual effects form one coherent emotional experience**: they are composed together, not added as separate layers.

Status (2026-11-30): the Natas vocabulary now appears only in the stage's in-between beats (arming, flight, landing review, sent). The sonic identity has its architecture (`cnidaria-sound.mjs`: one named cue per moment, silent and off by default, unlocked by a tap) but no sounds; the founder's original compositions plug into those cues.

## AI suggestions awaiting a founder decision

These came from AI sessions. They may be in the code, but they are not founder-approved.

| Suggestion | Origin | Status |
| --- | --- | --- |
| Skill score weights (target 40 / catch 35 / spin 15 / flight 10), 1.5 ft target zone, 6.5 ft safe ceiling, credit capped at one flip | AI, 2026-11-24 (in response to FV-08/FV-09) | Shown locally on the result screen only; constants in `cnidaria-toss-analysis.mjs` |
| 20 g hard-impact gate (GoVid used 16 g) | AI, 2026-11-24, from labeled traces | Live in both engines; calibrate with more labeled iPhone traces |
| Hall of Fame and Gauntlet ranked by skill instead of height/airtime | AI | **Superseded** by FV-21 (height and skill together) |
| FV-21 guardrails: height points capped; sideways-travel points capped at a step or two (about 1.5 m) so nobody sprints; no credit for dives or slides on the ground; a hard landing or a drop scores 0; "clear space, soft ground" copy. Sideways travel estimated from the sideways push at launch × flight time, labeled a sensor estimate and calibrated with tape-measured iPhone throws before it ranks anyone | AI, 2026-12-21 | Proposed to the founder; not built. GoVid subtracted points for drift (`−6·drift`); FV-21 rewards it instead |
| Show only Start Game when the intro finishes | AI release manager, 2026-11-18 | **Superseded** by FV-02, which keeps all three buttons |
| Wallet-first architecture (`wallet-first-security.md`) | AI, 2026-11-03 | **Superseded** by the game-first direction in the constitution |
| GoVid score `30·height + 12·spin + 8·quality − 6·drift` | GoVid v0.9 (2025) | **Superseded**: rewards height without limit, against FV-08 |
| Event invitations unlock only after one toss attempt ("PLAY ONCE TO REVEAL & RSVP") | Build pipeline, 2026-11-03 | In production; consistent with FV-11 ("participation is required"), not explicitly re-approved |
| Dare head-to-head compares estimated height with a catch-like landing (the existing Gauntlet rule), with headlines YOU WIN THE DARE / DEAD EVEN / … STILL LEADS | AI, 2026-11-30 | In the stage; follows the existing rule rather than inventing one. Founder may prefer skill-based comparison (see R12) |
| Natas host lines ("Toss it low. Catch it soft. I'm watching.", "ACCESS DENIED, LOSER. No motion, no magic…") and result beat timings (count-up 650 ms, verdict 700, reason 1000, detail 1300, actions 1650) | AI, 2026-11-30 | In the stage; copy and timings live in `cnidaria-stage.mjs` and `TIMELINE` |
| A saved friend toss stays valid for 2 hours (challenge intent 24 hours) | AI, 2026-11-30 | `cnidaria-intent.mjs`; covers slow sign-ins without resurrecting old tosses |
| Gauntlet "Caught safely" stays unchecked after a saved toss is prefilled (existing honesty rule) | Existing rule, kept | Under the existing Gauntlet scoring an unchecked catch counts as 0; the player decides. Founder may want to revisit |
