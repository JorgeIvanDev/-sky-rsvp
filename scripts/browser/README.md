# Browser verification scripts

Rendered evidence for `docs/VERIFIED_FEATURES.md` and `docs/RELEASE_GATES.md`. They drive headless
Chromium with Playwright at iPhone 13 size. They are **not** iPhone Safari tests: real sensors, Safari
permission prompts, Google sign-in and WebKit rendering still need a physical device.

Serve the repository first (module scripts need HTTP): `python3 -m http.server 8765 --bind 127.0.0.1`.
Playwright is preinstalled in Claude cloud sessions; locally run `npm i -D playwright` once.

| Script | Usage | Evidence |
| --- | --- | --- |
| `title-sequence.cjs` | `node scripts/browser/title-sequence.cjs http://127.0.0.1:8765 OUT label "?intro=long" "1,4,7.6,9.5,11.4" 0 2` | Frames plus geometry and visibility per time point (last two args: reduced motion 0/1, pixel ratio) |
| `flip-probe.cjs` | `node scripts/browser/flip-probe.cjs "http://127.0.0.1:8765/title.html?intro=short"` | Flip angle every ~60 ms; must sweep, not jump to -1.00 |
| `start-handoff.cjs` | `node scripts/browser/start-handoff.cjs http://127.0.0.1:8765 OUT` | START / REVEAL land on top-level pages |
| `play-loop.cjs` | `node scripts/browser/play-loop.cjs http://127.0.0.1:8765 OUT` | JS errors on every page, signed-out PLAY NOW, inline engine, live Hall of Fame, previews. **Read-only**: non-GET backend calls are blocked |
| `challenge-link-signed-out.cjs` | `node scripts/browser/challenge-link-signed-out.cjs http://127.0.0.1:8765 OUT` | Signed-out challenge link explains sign-in |
| `miss-you.cjs` | `node scripts/browser/miss-you.cjs http://127.0.0.1:8765 OUT` | "I miss you" link creation and incoming view |
| `toss-smoke.cjs` | `node scripts/browser/toss-smoke.cjs http://127.0.0.1:8765` | Synthetic devicemotion tosses through the live engine (score uploads intercepted) |
| `journey-full.cjs` | `node scripts/browser/journey-full.cjs http://127.0.0.1:8765 OUT` | One recorded journey: cinematic → START → stage → toss → result → dare → TOSS AGAIN, then a returning visit (short intro). Video + frames |
| `journey-play-result.cjs` | `node scripts/browser/journey-play-result.cjs http://127.0.0.1:8765 OUT` | Play and Result beats, Natas overlap check, name-later, MORE |
| `journey-connect.cjs` | `node scripts/browser/journey-connect.cjs http://127.0.0.1:8765 OUT` | Dare A→B with head-to-head, I miss you round trip without playing, direct composer |
| `journey-gauntlet-play-first.cjs` | `node scripts/browser/journey-gauntlet-play-first.cjs /path/to/repo OUT` | Friend plays before sign-in; mocked Google sign-in preserves score, challenge and intent. Serves local files on a production-identical origin and mocks **every** backend call |
| `css-equivalence/` | see header comments | Proves a title CSS edit renders identically (computed styles at seeked animation times, plus pixels) |

Never point these scripts at flows that write production data without intercepting the request. On any host except production, `cnidaria-sandbox.js` also answers backend writes locally.
