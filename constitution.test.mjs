// Guards the founder's constitution (docs/CNIDARIA-CONSTITUTION.md) against silent drift.
// These checks protect identity, evidence honesty, safety framing and privacy. They do not
// encode product decisions the founder has not made; see AGENTS.md "Open founder decisions".
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';

const read = path => readFileSync(new URL('./' + path, import.meta.url), 'utf8');
const constitution = read('docs/CNIDARIA-CONSTITUTION.md');

test('constitution keeps the founder text that defines CNIDARIA', () => {
  for (const line of [
    'PLAY ONLINE. MEET OFFLINE.',
    'Designed obsolescence, obsoleted.',
    'The game is the doorway. The human network is the product.',
    'These instructions take precedence over generic engineering and product-design recommendations.',
    'Encourage skill and controlled, safe movement rather than reckless height or dangerous throws.',
    'Distinguish self-reported sensor evidence from independently verified physical actions.',
    'Do not turn the application into a surveillance system.',
    'The founder retains creative direction.',
    'When uncertain, preserve the original experience and simplify the implementation.',
  ]) assert.ok(constitution.includes(line), 'constitution must keep: ' + line);
});

test('every agent and contributor entry point loads the constitution first', () => {
  assert.match(read('CLAUDE.md'), /^@docs\/CNIDARIA-CONSTITUTION\.md$/m);
  assert.match(read('CLAUDE.md'), /^@AGENTS\.md$/m);
  assert.match(read('AGENTS.md'), /\[`docs\/CNIDARIA-CONSTITUTION\.md`\]\(docs\/CNIDARIA-CONSTITUTION\.md\)/);
  assert.match(read('README.md'), /\(docs\/CNIDARIA-CONSTITUTION\.md\)/);
  assert.match(read('docs/WORK-OPERATING-SYSTEM.md'), /## 0\. Constitution first/);
});

test('original artwork and the reversible logo remain in the intro', () => {
  for (const asset of ['assets/cnidaria-original-logo.svg', 'assets/cnidaria-jellyfish-green.svg'])
    assert.ok(existsSync(new URL('./' + asset, import.meta.url)), asset + ' must not be deleted');
  const title = read('title.html');
  assert.match(title, /assets\/cnidaria-original-logo\.svg/);
  assert.match(title, /assets\/cnidaria-jellyfish-green\.svg/);
  assert.match(title, /<title>CNIDARIA/);
  assert.match(read('index.html'), /<title>CNIDARIA/);
});

test('sensor evidence stays labeled as self-reported, never as a verified catch', () => {
  const index = read('index.html');
  assert.match(read('cnidaria-game-result.mjs'), /handCatchVerified:false/);
  assert.match(index, /Sensor-reported score posted \(unverified; not proof of a hand catch\)\./);
  for (const file of readdirSync(new URL('./', import.meta.url)).filter(f => /\.(html|mjs)$/.test(f) && !f.endsWith('.test.mjs')))
    assert.doesNotMatch(read(file), /handCatchVerified\s*:\s*true/, file + ' must not claim a verified hand catch');
});

test('toss copy keeps steering players away from reckless height', () => {
  assert.match(read('index.html'), /Avoid high throws or catches\./);
  assert.match(read('direct-challenge.html'), /test with the phone held securely, not thrown\./);
  assert.match(read('index.html'), /const target=\(\)=>Math\.max\(3,5-failures\);/, 'per-attempt target stays modest');
});

test('no surveillance: no continuous location tracking or third-party trackers in pages', () => {
  const pages = readdirSync(new URL('./', import.meta.url)).filter(f => f.endsWith('.html'));
  assert.ok(pages.length > 5);
  for (const page of pages) {
    const html = read(page);
    assert.doesNotMatch(html, /geolocation\.watchPosition/, page + ' must not track location continuously');
    assert.doesNotMatch(html, /googletagmanager|google-analytics|mixpanel|hotjar|connect\.facebook\.net|cdn\.segment/i, page + ' must not load trackers');
  }
  assert.match(read('meeting-checkin.html'), /No GPS\/Bluetooth is actually verified\./);
});
