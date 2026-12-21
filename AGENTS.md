# Working on CNIDARIA (humans, Claude, hourly automation, any agent)

**PLAY ONLINE. MEET OFFLINE.** The game is the doorway. The human network is the product.

## 0. Session protocol (mandatory for every session, human or agent)

**At the start**, read these canonical documents before touching code:

1. [`docs/CNIDARIA-CONSTITUTION.md`](docs/CNIDARIA-CONSTITUTION.md): the founder's text.
2. [`docs/FOUNDER_VISION.md`](docs/FOUNDER_VISION.md): founder decisions with provenance, kept separate from AI suggestions.
3. [`docs/VERIFIED_FEATURES.md`](docs/VERIFIED_FEATURES.md): what actually works, with evidence levels.
4. [`docs/KNOWN_REGRESSIONS.md`](docs/KNOWN_REGRESSIONS.md): what broke before and the tests that guard it.
5. [`docs/RELEASE_GATES.md`](docs/RELEASE_GATES.md): what must pass before shipping, including the physical iPhone checklist.
6. [`docs/ROADMAP.md`](docs/ROADMAP.md) and [`docs/PROJECT_HISTORY.md`](docs/PROJECT_HISTORY.md): where we are going and how we got here.

**At the end**, update them:

- New founder words → `FOUNDER_VISION.md`, tagged **F**. Your own ideas go in its "AI suggestions" table, never in the requirements.
- Any status change → `VERIFIED_FEATURES.md`, with date and evidence level. Code existing is never evidence.
- Any regression found or fixed → `KNOWN_REGRESSIONS.md`, with cause, evidence and guard test.
- Notable history (merges, abandoned work, recovered code) → `PROJECT_HISTORY.md`.

**Never sacrifice previously verified functionality to introduce new functionality.** If a change breaks a **Working** feature, stop: fix it or record it as a regression before continuing.

## 1. Order of authority

1. **[`docs/CNIDARIA-CONSTITUTION.md`](docs/CNIDARIA-CONSTITUTION.md)**: the founder's vision. It overrides everything below, generic best practice, and any automation prompt.
2. [`docs/FOUNDER_VISION.md`](docs/FOUNDER_VISION.md) and this file: founder decisions, and how they apply to this codebase.
3. [`docs/WORK-OPERATING-SYSTEM.md`](docs/WORK-OPERATING-SYSTEM.md), [`docs/CNIDARIA_SOUL_AND_HANDOFF.md`](docs/CNIDARIA_SOUL_AND_HANDOFF.md), [`docs/NEXT-CHAT-HANDOFF.md`](docs/NEXT-CHAT-HANDOFF.md), [`docs/REPOSITORY-GUIDE.md`](docs/REPOSITORY-GUIDE.md).

If a lower document conflicts with the constitution, follow the constitution and report the conflict.

## 2. Who decides what

- **The founder owns creative direction**: product definition, names, artwork, tone, scoring rules, and which experiences exist.
- **Engineering owns execution**: reliability, security, privacy, testing and implementation quality.
- Do not rename CNIDARIA or Natas, discard history, or change the product's direction. When a fix would require a product decision, **stop and propose it**. Do not ship it.
- When uncertain, **preserve the original experience and simplify the implementation**.

## 3. What the constitution means here

**Identity and visuals**
- Keep `assets/cnidaria-original-logo.svg` and its reverse face `assets/cnidaria-jellyfish-green.svg`. The flip between them in the `title.html` intro is the reversible logo. Its transformation and duality are identity, not decoration.
- Keep the cinematic black/neon-green code-rain intro, its timing, and the playful voice. No SaaS dashboards, generic game templates or crypto-style interfaces.
- Natas is a playful host, never a customer-service bot. Don't write copy like "How can I help you today?"

**The phone toss** (`index.html`, `cnidaria-motion-core.mjs`, `cnidaria-game-result.mjs`)
- Detection must be reliable and **fail closed**: corrupt, gapped, overflowed or incomplete traces never produce a score.
- Scoring must be understandable and credible. Encourage **skill and controlled, safe movement**. Never add incentives, copy or visuals that reward reckless height or dangerous throws.
- Keep safety copy visible and keep retries fast: the player should want another attempt.

- Hard landings (≥ 20 g, `HARD_IMPACT_MS2`) fail closed in both engines. Grading lives in `cnidaria-toss-analysis.mjs`. It never decides or verifies a catch, and the verdict must never depend on it loading.

**Evidence** (the open action primitive)
- An action is: someone, a time, maybe a place, and evidence. Others may verify or challenge it, and value settles separately.
- Label **self-reported sensor evidence** separately from **independently verified physical actions**, in data, APIs and UI. Today every toss is sensor-reported. Keep `handCatchVerified:false` and the "unverified" labels until real independent verification exists.

**Human connection**
- Challenges, invitations, "I miss you", check-ins and the Hall of Fame are one connected journey (invite → understand → accept → play → compare → connect), not competing modules.
- Keep "I miss you" emotionally simple: no extra fields, gates or upsells on that path.
- Never break existing invitation links, RSVP tokens, challenge URLs or stored scores.

**Privacy and autonomy** (no surveillance)
- Location is only for consensual, real-world meetings: opt-in, per meeting, minimal precision, never stored as trails. Today check-ins are simulated and labeled so (`meeting-checkin.html`). Keep that label until real verification exists.
- No third-party analytics, fingerprinting or tracking scripts without founder approval. No secrets or private keys in browser code.
- Participation is voluntary. Playing solo needs no account. Sign-in is only for challenging friends.

**Economics**
- Wallets, CNT and lock-to-meet are optional extensions. They must never block or complicate play, and never take priority over enjoyable, working gameplay.

## 4. Open founder decisions (do not resolve unilaterally)

These are conflicts between current code and the constitution, found 2026-11-24. They need the founder's direction before anyone changes them. They are also tracked in `docs/FOUNDER_VISION.md` (AI suggestions) and `docs/KNOWN_REGRESSIONS.md` (R11, R12).

**Progress (2026-11-24, at the founder's direction):** the web game now shows a local **skill score** (`cnidaria-toss-analysis.mjs`): target zone, GoVid catch quality, up to one flip and clean free fall. Extra height never adds points, and nothing above 6.5 ft earns target credit. Pass/fail, the leaderboard payload and the server ranking are unchanged. Items 1–2 still need a reviewed Supabase migration before rankings can use skill. **2026-12-21:** the founder decided the Hall of Fame scores height and skill together, with skill including spin and sideways travel (FV-21). Weights are still the founder's to choose.

1. **Hall of Fame ranks by raw height.** `index.html` orders `cnidaria_leaderboard` by `best` (max `height_ft`), so higher throws always rank higher. This conflicts with "skill and controlled, safe movement rather than reckless height". The per-attempt target is already modest (`target()` = 3–5 ft).
2. **Gauntlet winner is longest airtime.** `direct-challenge.html` compares `airtime_ms`. Same tension.
3. **GoVid (iOS) score is dominated by height**: `30*height + 12*spin + 8*quality - 6*drift`, with height capped at 20 m.

## 5. Engineering workflow

- Inspect before editing. Hourly automation may have changed `main` since your last read.
- Every behavior change gets a regression test. Keep commits small and descriptive.
- Run the full suite before pushing:
  ```sh
  node --test *.test.mjs tests/*.test.mjs tests/*.test.cjs rsvp/*.test.mjs wallet/*.test.mjs
  node tests/motion-regression.js && node tests/engine-sanity.js
  ```
  CI runs the same suite on every push in `.github/workflows/full-regression.yml`.
- Report honestly: committed ≠ deployed ≠ verified on a real iPhone. Say **verified**, **unverified** or **blocked**.
