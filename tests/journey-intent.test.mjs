// Founder requirement (2026-11-30): friends play before signing in; authentication preserves their
// score, the challenge and their original intent. cnidaria-intent.mjs holds that journey state.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeIntent, withEstimate, validIntent, readIntent, saveIntent, clearIntent, INTENT_TTL_MS, ESTIMATE_TTL_MS} from '../cnidaria-intent.mjs';
import {normalizeGameResult} from '../cnidaria-game-result.mjs';

const TOKEN = 'FriendToken_ABCDEFGH1234', NOW = 1_800_000_000_000;
const memory = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)}; };
const eligible = normalizeGameResult({feet: 4.4, airborneSpin: 300, catchDetected: true, postImpactCoverage: 'observed_350ms'});

test('play-first intent keeps only the challenge token and step, nothing personal',()=>{
 const i = makeIntent(TOKEN, NOW);
 assert.deepEqual(Object.keys(i).sort(), ['created','step','token','type','v']);
 assert.equal(makeIntent('<script>', NOW), null);
 assert.equal(makeIntent('short', NOW), null);
});

test('only an eligible engine result becomes a saved score',()=>{
 const i = makeIntent(TOKEN, NOW);
 const saved = withEstimate(i, eligible, 4.44, NOW + 60_000);
 assert.equal(saved.step, 'submit');
 assert.deepEqual(saved.estimate, {estimatedMs: eligible.estimatedAirtimeMs, catchLike: true, handCatchVerified: false, postImpactCoverage: 'observed_350ms', feet: 4.4, at: NOW + 60_000});
 const failed = normalizeGameResult({feet: 4.4, airborneSpin: 0, catchDetected: false, postImpactCoverage: 'observed_350ms'});
 assert.equal(withEstimate(i, failed, 4.4, NOW), null, 'a failed toss is never locked in');
 const partial = normalizeGameResult({feet: 4.4, airborneSpin: 0, catchDetected: true, postImpactCoverage: 'incomplete'});
 assert.equal(withEstimate(i, partial, 4.4, NOW), null, 'an unsettled landing is never locked in');
});

test('intent survives the sign-in round trip in storage and binds to its challenge',()=>{
 const store = memory();
 saveIntent(store, withEstimate(makeIntent(TOKEN, NOW), eligible, 4.4, NOW + 1000));
 assert.equal(readIntent(store, NOW + 5 * 60_000, TOKEN).estimate.feet, 4.4);
 assert.equal(readIntent(store, NOW + 5 * 60_000, 'OtherToken_ABCDEFGH1234'), null, 'never offered on a different challenge');
 clearIntent(store); assert.equal(readIntent(store, NOW, TOKEN), null);
});

test('stale, future-dated or tampered intents are ignored',()=>{
 const i = makeIntent(TOKEN, NOW), saved = withEstimate(i, eligible, 4.4, NOW);
 assert.equal(validIntent(i, NOW + INTENT_TTL_MS + 1), null);
 assert.equal(validIntent(saved, NOW + ESTIMATE_TTL_MS + 1), null, 'a saved toss expires after two hours');
 assert.equal(validIntent({...i, created: NOW + 60_000}, NOW), null);
 for(const estimate of [{...saved.estimate, handCatchVerified: true}, {...saved.estimate, estimatedMs: 99999}, {...saved.estimate, feet: 80}, {...saved.estimate, postImpactCoverage: 'timeout'}])
  assert.equal(validIntent({...saved, estimate}, NOW), null, JSON.stringify(estimate));
 assert.equal(validIntent({...i, type: 'wallet'}, NOW), null);
});

test('Gauntlet page: play first signed out, saved score through OAuth, explicit submit after sign-in',()=>{
 const html = readFileSync(new URL('../direct-challenge.html', import.meta.url), 'utf8');
 assert.match(html, /intentButton\('play-first','🎮 PLAY FIRST'/);
 assert.match(html, /location\.href='\.\/index\.html\?play=1&intent=gauntlet'/);
 assert.match(html, /callback\.searchParams\.set\('resume','1'\)/);
 assert.match(html, /intentButton\('resume-score','⚔ ACCEPT & REVIEW MY SCORE'/);
 assert.match(html, /clearIntent\(localStorage\);btn\.click\(\)/, 'prefills the review form; submitting stays a separate tap');
 assert.doesNotMatch(html, /resume-score[^]*?submit-toss'\)\.click\(\)/, 'never auto-submits');
 assert.match(html, /if\(invite&&!demoPreview\)setTimeout\(closeAbyss,1600\)/, 'incoming transmission is a beat, not a gate');
});
