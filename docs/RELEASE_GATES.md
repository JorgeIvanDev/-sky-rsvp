# RELEASE_GATES — what must be true before anything ships

A release is **blocked** until every applicable gate passes, with evidence recorded in
`VERIFIED_FEATURES.md`. Committed ≠ deployed ≠ working on an iPhone.

## G0 — Constitution and documents

- [ ] Change respects `CNIDARIA-CONSTITUTION.md` and `FOUNDER_VISION.md`; no AI suggestion presented as founder-approved.
- [ ] `KNOWN_REGRESSIONS.md`, `VERIFIED_FEATURES.md`, `ROADMAP.md` updated for what changed.
- [ ] `node --test constitution.test.mjs tests/canonical-docs.test.mjs` passes.

## G1 — Automated tests (every push, CI `full-regression.yml`)

```sh
node --test *.test.mjs tests/*.test.mjs tests/*.test.cjs rsvp/*.test.mjs wallet/*.test.mjs
node tests/motion-regression.js && node tests/engine-sanity.js
```

- [ ] 0 failures. No test weakened, skipped or deleted to pass (see the KNOWN_REGRESSIONS rules).

## G2 — Rendered browser checks (`scripts/browser/`, headless Chromium, iPhone 13 viewport)

- [ ] `play-loop.cjs`: 0 page errors on every page; signed-out PLAY NOW opens the engine top level; Gauntlet inline engine loads; Hall of Fame shows rows and has an offline retry. Read-only.
- [ ] `title-sequence.cjs` long, short, reduced motion and invitation: menu hidden until the cinematic completes; mascot, heartbeat and wordmark centered and not overlapping.
- [ ] `flip-probe.cjs`: the flip sweeps through intermediate angles (no single-frame pop).
- [ ] `start-handoff.cjs`: START and REVEAL land on top-level pages.
- [ ] `toss-smoke.cjs`: cushioned synthetic toss credited and graded; couch-strength landing fails with "Hard impact".
- [ ] Any `title.html` CSS edit: `css-equivalence/css-verify.cjs` shows 0 unintended differences.
- [ ] `journey-full.cjs`, `journey-play-result.cjs`, `journey-connect.cjs`, `journey-gauntlet-play-first.cjs`: state history in canonical order, no Natas/text overlap, 0 page errors, no production writes.

## G3 — Data safety

- [ ] No destructive migrations, mass deletes, fake leaderboard rows or weakened RLS.
- [ ] Verification never writes production data (intercept non-GET backend calls).
- [ ] Existing invitation URLs, challenge tokens, Google identities and scores still resolve.
- [ ] No secrets or private keys in browser code; no trackers; no continuous location.

## G4 — Deployment

- [ ] Exact-SHA GitHub Actions results checked, including failures; Pages deployment succeeded for that SHA.
- [ ] Live `title.html`, `index.html?play=1` and `direct-challenge.html` serve the new revision.
- [ ] Previews (Vercel project `cnidaria-preview`): the PREVIEW · NOTHING IS SAVED badge shows, `/preview.json` names the expected commit, and `main` is never deployed there (dashboard build command plus Ignored Build Step, see `scripts/preview/README.md`). GitHub Pages stays the live application.

## G5 — Physical iPhone Safari checklist (cannot be done in the cloud)

Record device model, iOS version, date, and a screenshot or trace export for each item.

**Title and navigation**
- [ ] Cinematic plays smoothly: abyss, cup rises with handle on the right, head-over-heels flip, jellyfish with centered heartbeat, wordmark clear of tentacles, then Start / Challenge / Options together.
- [ ] Short intro on return; iOS Reduce Motion shows the finished screen immediately; SKIP works.
- [ ] START: Matrix curtain, then the game at top level (address bar shows `index.html?play=1`); Back behaves sensibly.
- [ ] Small screens (iPhone SE / mini) can scroll to every title link.

**Toss engine (padded area, phone held securely, never thrown at people)**
- [ ] Safari motion permission prompt: Allow, Deny, then retry after denial.
- [ ] Permission and play inside the Gauntlet inline iframe, and in full page.
- [ ] 3 ft and 5 ft cushioned hand catches are credited; flips and catch quality look plausible.
- [ ] Couch, bed and pad landings are rejected; record which reason fired.
- [ ] One deliberate flip toss: launch detected (centripetal acceleration can hide free fall), flips ≈ 1.
- [ ] Height vs a tape measure or video, on three tosses.
- [ ] Export the trace after each labeled toss; add it to `tests/labeled-catch-examples.json` with the user's label.
- [ ] Backgrounding Safari mid-toss invalidates the attempt.

**Four moments**
- [ ] TAP TO ARM shows Safari's motion prompt and arms in the same tap; Deny shows the in-stage message; TRY AGAIN works after allowing in Settings.
- [ ] Result beats feel deliberate, not slow; Natas never covers text; TOSS AGAIN waits for a tap.
- [ ] A dare sent through Messages opens straight into the dare on a second phone; head-to-head headline is right.
- [ ] "I miss you" from the title Options and from MORE, sent and answered without playing.
- [ ] Gauntlet play-first: open a real challenge link signed out, PLAY FIRST, LOCK IN, real Google sign-in returns with the saved toss, ACCEPT & REVIEW, submit.

**Accounts and social loop (two phones, two Google accounts)**
- [ ] Google sign-in returns to the page on Safari, session persists, sign-out works; no new identity created by accident.
- [ ] Create a challenge, share it via Messages, open it signed out (guidance shown), sign in (invitation survives), accept, both toss, compare, rematch.
- [ ] Hall of Fame loads on cellular, after backgrounding, and after returning to the tab.
- [ ] "I miss you" link through the native share sheet; recipient sees the message and replies.
- [ ] Event invitation: create, guest reveals after one attempt, RSVP, host dashboard shows it.
- [ ] In-app browsers (Instagram, WhatsApp, Messages preview) open links without dead ends.

## G6 — Founder sign-off

- [ ] Founder reviewed any visual or scoring change against the approved direction.
