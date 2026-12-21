// Four-moment stage (Play → Result → Connect) on index.html: wiring guards and dare links.
// Rendered evidence comes from scripts/browser/stage-journeys.cjs; these tests guard the contracts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {encodeDare, decodeDare, headToHead} from '../cnidaria-connect.mjs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('index.html'), stage = read('cnidaria-stage.mjs'), css = read('cnidaria-stage.css');

test('dare links round-trip only what the sender chose to share, and reject tampering',()=>{
 const dare = {v: 1, mode: 'dare', from: 'Jorge', feet: 4.24, at: 1764460000000};
 assert.deepEqual(decodeDare(encodeDare(dare)), {...dare, feet: 4.2});
 assert.deepEqual(decodeDare(encodeDare({...dare, from: '', feet: null})).feet, null, 'a dare without a catch still works');
 for(const bad of [{...dare, feet: 99}, {...dare, feet: -1}, {...dare, mode: 'miss'}, {...dare, v: 2}, {...dare, at: 'x'}])
  assert.equal(decodeDare(encodeDare(bad)), null, JSON.stringify(bad));
 assert.equal(decodeDare('not base64!'), null);
 assert.equal(decodeDare('a'.repeat(700)), null);
 assert.equal(decodeDare(encodeDare({...dare, from: 'x'.repeat(80)})).from.length, 40);
});

test('head-to-head is a friendly, unverified comparison using the existing rule',()=>{
 const dare = {from: 'Jorge', feet: 4.2};
 assert.equal(headToHead(4.6, true, dare).outcome, 'win');
 assert.equal(headToHead(4.2, true, dare).outcome, 'tie');
 assert.equal(headToHead(3.9, true, dare).outcome, 'lose');
 assert.equal(headToHead(9.9, false, dare).outcome, 'lose', 'no catch-like landing, no win');
 assert.match(headToHead(4.6, true, dare).line, /YOU 4\.6 FT · JORGE 4\.2 FT — YOU WIN THE DARE/);
 assert.equal(headToHead(4, true, {from: '', feet: null}).outcome, 'answered');
});

test('stage boots before paint, falls back to the classic page, and keeps deep links classic',()=>{
 const head = html.slice(0, html.indexOf('</head>'));
 assert.ok(head.indexOf('cnidaria-sandbox.js') < head.indexOf('cnidaria-stage.mjs'), 'sandbox loads before anything that could write');
 assert.match(head, /d\.classList\.add\('stage-boot'\)/);
 assert.match(head, /setTimeout\(function\(\)\{if\(!d\.classList\.contains\('stage-on'\)\)d\.classList\.remove\('stage-boot'\)\},4000\)/, 'module failure reveals the classic page');
 assert.match(head, /if\(\/\^#\(dare\|miss\)=\/\.test\(h\)\)route='incoming'/);
 assert.match(head, /\(h===''\|\|h==='#'\|\|h==='#play'\)/, '#leaderboard, #myInvites and #invite= stay on the classic page');
 assert.match(head, /q\.get\('stage'\)==='0'/, 'escape hatch');
});

test('one engine: the stage drives and observes it, never re-implements it',()=>{
 for(const fn of ['activate','disarm','complete']) assert.match(stage, new RegExp("wrap\\('" + fn + "'"));
 assert.match(stage, /window\.enable\(\)/);
 assert.doesNotMatch(stage, /addEventListener\('devicemotion'/, 'only the engine listens to sensors');
 assert.doesNotMatch(stage, /function motion\(/);
 assert.match(stage, /enable\(\) must run inside this tap/);
});

test('founder decisions: no name before play, deliberate re-arm, Natas never wanders over text',()=>{
 assert.match(html, /async function enable\(\)\{try\{/);
 assert.match(html, /function activate\(\)\{if\(!sensor\)return;/);
 assert.match(html, /\$\('again'\)\.textContent=pass&&incoming\?'CONTINUE TO RSVP':'TOSS AGAIN'/);
 assert.match(html, /if\(document\.documentElement\.getAttribute\('data-natas'\)==='host'\)\{last=t;requestAnimationFrame\(animateLogo\);return\}/);
 assert.match(css, /html\[data-natas-pose="corner"\] body > \.logo/);
 assert.match(stage, /pose\(result\.scrollTop > 8 \? 'hidden' : 'corner'\)/);
});

test('result beats follow the canonical timeline and actions stay inert until revealed',()=>{
 assert.match(stage, /TIMELINE\.result/);
 assert.match(stage, /actions\.inert = true/);
 assert.match(stage, /xp\.after\(T\.actions, \(\) => \{ result\.classList\.add\('b4'\); xp\.send\('REVEALED'\); \}\)/);
 assert.match(stage, /if\(reduced\(\)\)\{/, 'reduced motion shows everything at once');
});

test('developer diagnostics are separate from ordinary play',()=>{
 assert.match(css, /html\.stage-on:not\(\.cn-debug\) #engineBuild,/);
 assert.match(css, /html\.stage-on:not\(\.cn-debug\) #motionDiagnostics,/);
 assert.match(stage, /if\(q\.get\('debug'\) === '1'\) store\.set\('cnidaria-debug', '1'\)/);
});

test('I miss you stays independent: reachable from MORE, incoming dares and results without playing',()=>{
 assert.match(stage, /id="cnMoreMiss">💚 I MISS YOU/);
 assert.match(stage, /SEND “I MISS YOU” INSTEAD/);
 assert.match(stage, /route === 'compose'/);
});

test('Arrive: returning players get the short intro across visits; I miss you is one tap from Options',()=>{
 const title = read('title.html');
 assert.match(title, /returning=sessionStorage\.getItem\('cnidaria-intro-seen'\)==='1'\|\|localStorage\.getItem\('cnidaria-intro-seen'\)==='1'/);
 assert.match(title, /const markSeen=\(\)=>\{try\{sessionStorage\.setItem\('cnidaria-intro-seen','1'\)\}catch\(e\)\{\}try\{localStorage\.setItem\('cnidaria-intro-seen','1'\)\}catch\(e\)\{\}/);
 assert.doesNotMatch(title, /const markSeen=\(\)=>\{try\{markSeen\(\)/, 'markSeen must not recurse');
 assert.match(title, /id="miss-entry" href="\.\/index\.html#compose=miss"/);
 assert.match(title, /id="skip"/, 'SKIP stays available from the first frame');
});

test('R16: MORE works from the result screen, and small controls get a finger-sized hit area',()=>{
 // Found on a real iPhone 2026-12-21: MORE on the result switched state but the result overlay stayed on top.
 assert.match(stage, /id="cnResultMore"/);
 assert.match(stage, /\$\('cnResultMore'\)\.addEventListener\('click', \(\) => xp\.send\('MORE'\)\)/);
 assert.match(css, /html\.cn-more #result\{display:none!important\}/, 'the result must step aside for MORE');
 assert.match(css, /:is\(#cnStage,#result\) :is\(\.cn-pill,\.cn-text\)::after\{content:"";position:absolute;inset:-8px -6px\}/);
});
