# PROJECT_HISTORY — how CNIDARIA got here

Facts come from git history and repository files. Dates are commit dates. "AI" means a session
of the hourly build pipeline or a chat assistant; founder statements are tagged as in
[`FOUNDER_VISION.md`](FOUNDER_VISION.md).

## Repositories

| Repository | Role | History | Status |
| --- | --- | --- | --- |
| `JorgeIvanDev/-sky-rsvp` | **The product**: web game, Gauntlet, invitations, Hall of Fame, Natas, Supabase schema. GitHub Pages: `jorgeivandev.github.io/-sky-rsvp/` | 1,089 commits on `main`, 2026-10-24 → 2026-11-18. Branch `repair/safari-top-level-navigation` (PR #1, open). Session branch `claude/cnidaria-vision-constitution-2ub5gx`. | Active |
| `JorgeIvanDev/GoVid` | SwiftUI iOS toss prototype "powered by Cnidaria". Core Motion `TossEngine` v0.9 with catch/crash classifier, height, spin, drift, catch quality and score. | 6 commits, all 2025-09-23; `dev` = `main`. | Dormant. Its engine ideas were recovered into the web app on 2026-11-24. |
| `JorgeIvanDev/cnidaria-oneqr` | Next.js non-custodial "one QR, many chains" donation page. | 4 commits, 2025-09-15/16. | Dormant; not part of the game loop. |
| `ValerieFH/Cnidiria-BE` | Express/MongoDB backend for a 2022 job-posting team project ("seekers and posters"); `pg-setup` branch tried Postgres. | 38 commits, 2022-09-29 → 2023-02-20. | **Unrelated to the game.** Only the name is similar. No motion, game or CNIDARIA code in any commit. |

## `-sky-rsvp` timeline

| Dates | Phase | Landmarks |
| --- | --- | --- |
| 2026-10-24/25 | **Genesis** | `7793a5b` "20-foot motion challenge RSVP website". Catch heuristic, 12 ft mercy mode, arm → flight → result → retry state machine (`34f62e2`). Target lowered one foot per failure (`f6a547a`). Public Supabase leaderboard and nickname scores (`69f724a`). |
| 2026-11-03 | **Invitations** | Playable challenge invitations, RSVP choices, calendar invites (`2b54730`, `7692a7e`). Same day: BIP39/BIP32 wallet-first architecture doc and isolated vault prototype (`a4f5b38`, `f75bea7`). |
| 2026-11-04 → 11-09 | **RSVP security and event rooms** | Atomic consumption design, private host inbox, event room, Hall of Fame, potluck and chat migrations `001`–`009`. Many security regression suites. |
| 2026-11-10 → 11-13 | **Motion hardening; Natas, CNT, multiplayer** | Motion replay CI. Natas agent core and nonce-bound wallet-link protocol (2026-11-12). CNT off-chain ledger, meeting check-in and multiplayer meeting beta (2026-11-13; an AI audit reports two accounts completed a meeting). Google OAuth beta. Direct challenge batch 1. |
| 2026-11-14 → 11-16 | **Gauntlet and fail-closed motion** | Active match selection, polling, rematch, kindness challenge modes. Motion engine rejects sensor gaps, duplicate timestamps, overflow, sparse post-impact coverage. |
| 2026-11-17 | **Biggest day (183 commits)** | Cinematic `title.html`: somersault keyframes (`ee8792c`) replaced by the proven rotateX transition (`7062086`), invitation intro, Matrix curtain (`bab28e3`), iframe crossfade (`beb549f`). Gauntlet uses the original engine; PLAY NOW bypasses the title (`8c316d7`); solo play no longer needs an accepted challenge (`74be153`). Hall of Fame stuck-loading fixes (`7129f94`, `04d6483`). Critical script-parse fix (`dba5d02`). PR #1 opened for the Safari iframe trap. |
| 2026-11-18 | **Title geometry; stopping point** | Start hidden until the cinematic completes (`a108579`). The flip-axis "unification" `2b3739d` caused the flip pop and handle regression (fixed 2026-11-24). Heartbeat centering and tentacle clearance (`2c62f72`, `5f5b04d`, `a36da65`). Collector end-to-end tests (`4b1acff`, `a1670b3`). Release audit `63122de`: **not visually approved, not QA-cleared**. |
| 2026-11-30 | **Four moments** (branch `claude/cnidaria-four-moments`, stacked on PR #2) | Founder decisions: nickname later, play before sign-in with preserved intent, independent I miss you, four-moment choreography. Canonical state machine, stage for Play/Result/Connect, toss dares, Gauntlet play-first, sound-cue architecture, preview sandbox and ad-free preview build. |
| 2026-11-30 | **Vercel previews** (PR #3, `aea65b2`) | The founder declined a Vercel token and connected Vercel to GitHub instead. `vercel.json` pins the sandboxed build; the build refuses to finish unless the sandbox is the first script on every page and Google sign-in is unreachable. A simulation showed that a blank dashboard would have deployed `main` unsandboxed, so the dashboard build command and Ignored Build Step are documented as required. |
| 2026-12-16 | **Preview live** | Vercel deployed PR #3 (`ac0e9b9`) to https://cnidaria-preview.vercel.app on 2026-11-30; `main` and PR #2 were never built there. Verified headless on the live URL: sandbox active on all 11 pages, only Hall of Fame reads reached Supabase, full journey with 0 errors. |
| 2026-12-21 | **First real-iPhone test** | A tester played the preview: the flow was clear and dares worked, but every catch read "no catch" and MORE on the result did nothing. Causes: the 350 ms settle rule from `bf64ceb` (2026-11-15, also on `main`) rejected cushioned catches, including the founder's labeled catch; the result overlay hid the MORE view. Fixed in PR #3 (R15, R16); on-device re-test pending. |
| 2026-11-24 | **Constitution, recovery, stabilization** (this branch) | Founder constitution adopted. 11 stale tests repaired; full regression CI. GoVid rotation, landing grade and hard-crash gate recovered. Title flip and handle restored. Title CSS consolidated with proof. PR #1 ported. Signed-out challenge dead end fixed. Canonical documents created. |

## Abandoned, dormant and superseded implementations

| Implementation | Where | Status | Recovered? |
| --- | --- | --- | --- |
| GoVid Core Motion `TossEngine` v0.9 | `GoVid/Govid/CnidariaTossApp.swift` | Dormant iOS prototype | **Yes**: rotation integration, contact/peak landing classifier, catch quality and hard-crash rule, adapted in `cnidaria-toss-analysis.mjs` and the 20 g gate. The height timer and height-dominated score were **not** imported (inaccurate, and against FV-08). |
| Three.js title screen inside the game | `index.html` `#titleScreen` | Dormant: only shown with `index.html?intro=1`; bare `index.html` redirects to `title.html` | No; `title.html` is canonical |
| `natasSomersault`, `natasTurn`, `holdThenFlip` keyframes and the squid "creature" artwork (`.natas-creature`, `.natas-front`, `.natas-arm`, eyes, blink) | `title.html` CSS | Superseded by the original emblem flip; removed as dead CSS on 2026-11-24 | No (founder chose the original emblem) |
| Invitation envelope glyph on the flip's back | `title.html` | Superseded: "original CNIDARIA emblem on both sides, never an envelope" | No |
| Iframe promotion after START | `title.html` | Removed 2026-11-24: it trapped the game in a child frame | Replaced by top-level handoff (PR #1) |
| BIP39 recovery-phrase vault, BIP32 master key | `wallet/vault.mjs`, `wallet/bip32-node.mjs` | Abandoned prototypes: tests only, no page uses them | No; wait for the founder's go-ahead (no live settlement now) |
| Nonce-bound Natas wallet-link protocol | `natas-wallet-auth.mjs`, migration `20261112235000` | Server-side foundation; not connected to any UI | No |
| CNT off-chain ledger, lock-to-meet demo | `cnt-core.mjs`, `cnt-lab.html`, `meeting-checkin.html` | Local simulation, clearly labeled | No |
| Legacy calibration replay | `tests/motion-regression.js` | Older copy of the replay rules, still run by CI as a calibration check | n/a |

## Branches and pull requests

- **PR #1** `repair/safari-top-level-navigation` (opened 2026-11-18, open, unmerged). It moves the game to the top-level page after the cinematic. Its test file never parsed (an unescaped parenthesis). Ported with a test fix in `31e2d78`; PR #1 can be closed once this branch merges.
- **PR #2** `claude/cnidaria-vision-constitution-2ub5gx` (opened 2026-11-30, open, awaiting founder approval): the 2026-11-24 stabilization (constitution, test repair, engine recovery, title fixes, canonical docs). Companion documentation PRs: GoVid #1 and cnidaria-oneqr #1. Branches were pushed on 2026-11-30, after GitHub write access was granted; the earlier 403s came from missing GitHub App write access, not from the code.
- **GoVid `dev`** is identical to `main`. **Cnidiria-BE `pg-setup`** is a 2022 Postgres experiment for the unrelated job board.

## Handoff and audit documents

| Document | Date | Author | Use today |
| --- | --- | --- | --- |
| `CNIDARIA-CONSTITUTION.md` | 2026-11-24 | Founder | **Canonical** |
| `FOUNDER_VISION.md`, `PROJECT_HISTORY.md`, `KNOWN_REGRESSIONS.md`, `VERIFIED_FEATURES.md`, `ROADMAP.md`, `RELEASE_GATES.md` | 2026-11-24 → | Maintained every session | **Canonical** |
| `NEXT-CHAT-HANDOFF.md` | 2026-11-17 | AI, from founder conversations | Historical; founder preferences extracted into FOUNDER_VISION (F·H) |
| `CNIDARIA_SOUL_AND_HANDOFF.md` | 2026-11-17 | AI, from founder conversations | Historical; same |
| `WORK-OPERATING-SYSTEM.md`, `REPOSITORY-GUIDE.md` | 2026-11-17 | AI | Current process docs, subordinate to AGENTS.md |
| `RELEASE-MANAGER.md` | 2026-11-17/18 | AI release manager | Historical audit log; superseded by RELEASE_GATES.md |
| `engineering-audit-2026-11-13.md`, `five-workstream-execution.md`, `2026-11-14-20-TASK-SPRINT.md`, `gauntlet-engine-integration-audit.md` | 2026-11-13/14 | AI | Historical |
| `wallet-first-security.md`, `cnt-token-design.md`, `cnt-backend-contract.md`, `NATAS-INTEGRATION.md` | 2026-11-03 → 11-13 | AI | Design records for later phases; wallet-first is superseded |
| `rsvp/*.md`, `event-*.md`, `participation-security-threat-model.md`, `google-oauth-beta.md`, `multiplayer-*.md`, `enable-rsvps.md` | 2026-11-03 → 11-13 | AI | Security and feature contracts; still relevant |
