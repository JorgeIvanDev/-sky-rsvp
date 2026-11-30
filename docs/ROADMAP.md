# ROADMAP

Order follows the founder's priority (FOUNDER_VISION): **the game and the complete
human-to-human loop first.** Nothing in a later stage starts while an earlier stage has open
release-gate failures. Tags: **F** founder, **F·H** founder via handoff, **AI** proposal.

## Now: feel the four moments on a real iPhone

0. Try the isolated preview of `claude/cnidaria-four-moments` on an iPhone; approve or redirect the choreography (copy, timings, Natas poses). **F**
   - **Blocked (2026-11-30):** hosting the preview needs a static host the founder controls. The Vercel token request was declined. Options: add a Vercel or Netlify token to the CNIDARIA environment and run `scripts/preview/build.mjs` + `deploy-vercel.mjs`, or import the repository in Vercel once (static, no build) so every branch gets an ad-free preview URL. Previews always run sandboxed: no production writes.

## Then: stabilize and prove the loop on a real iPhone

1. Run the physical iPhone Safari checklist in `RELEASE_GATES.md`; record level-A evidence in `VERIFIED_FEATURES.md`. **F**
2. Two accounts, two phones: create → share → open signed out → sign in → accept → both toss → compare → rematch. **F**
3. Event invitation round trip with a real host and guest (create, reveal, RSVP, host dashboard). **F·H**
4. Capture full labeled traces (hand, couch, bed, pad, firm 5 ft catch, one-flip toss) with the in-game trace export; calibrate the 20 g gate and resolve R11 (shared vs live engine). **F** (evidence-led engine work only)
5. Merge this branch; close PR #1 as ported. **F** decision

## Next: make the loop feel connected and credible

1. Founder decision on Hall of Fame and Gauntlet ranking by skill (R12). If approved: a reviewed, non-destructive Supabase migration that keeps every existing score. **F** decision / **AI** proposal
2. Founder review of skill score weights, target zone and 6.5 ft ceiling. **AI** proposal
3. One obvious home for "my challenges" and "my invitations" without faking a unified inbox. **F·H**
4. Retire or clearly label dormant components (`index.html#titleScreen`, legacy calibration replay) once their tests are migrated. **AI**

## Later: identity, delight and the host

1. **Natas as a living, playful host**, with the rotating status vocabulary: Extrapolating, Entangling, Synapsing, Actualizing, Materializing, Converging, Resonating, Becoming. **F**
2. **Original sonic identity**: cinematic introduction, gameplay, successful catches, records, verified meetings; composed together with the visuals as one emotional experience. **F**
3. Consensual, per-meeting geographic check-in: opt-in, minimal precision, never stored as trails. **F**
4. Multilingual completion (English and Spanish first). **F·H**

## Long-term architecture (no live settlement yet)

**Physical action → evidence → verification → reputation → value.** **F**

- An open action primitive: action, time, optional place, evidence; others verify or challenge.
- Independent verification distinct from self-reported sensor evidence.
- Reputation from verified actions.
- Wallets, CNT, lock-to-meet: optional, never gating play. **No live blockchain settlement until the founder says so.** **F**

## Not on the roadmap

- Wallet-first onboarding (superseded).
- Height-maximizing scores or anything that rewards reckless throws.
- Surveillance, third-party trackers, continuous location.
