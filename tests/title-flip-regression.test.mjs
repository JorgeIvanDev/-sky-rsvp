// Guards the cinematic Natas cup-to-jellyfish flip and the consolidated title stylesheet.
// Regression R1/R2 (docs/KNOWN_REGRESSIONS.md): commit 2b3739d re-enabled the natasSomersault
// animation with !important while !important transforms masked it, so Chromium showed an instant
// pop instead of the approved head-over-heels flip, and it reset the cup's mirroring so the
// handle moved to screen-left. Browser evidence: docs/VERIFIED_FEATURES.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const title=readFileSync(new URL('../title.html',import.meta.url),'utf8');
const css=title.match(/<style[^>]*>([\s\S]*?)<\/style>/)[1];

test('normal intro flips with the proven rotateX transition, never a masked animation',()=>{
 assert.match(css,/\.natas-flip\{animation:none!important;transform:rotateX\(0deg\)!important;transition:transform \.8s cubic-bezier\(\.2,\.7,\.2,1\)!important/);
 assert.match(css,/\.natas-flip\.is-flipped\{transform:rotateX\(180deg\)!important\}/);
 assert.match(css,/body:not\(\.invitation-intro\) \.natas-flip\{animation:none!important/);
 assert.doesNotMatch(css,/animation:natasSomersault[^;}]*!important/);
});

test('original cup keeps its handle on screen-right in every intro',()=>{
 assert.match(css,/\.natas-flip \.natas-coffee\{transform:scaleX\(-1\)!important/);
 assert.doesNotMatch(css,/body:not\(\.invitation-intro\) \.natas-flip \.natas-coffee\{transform:none!important/);
 assert.match(css,/body\.invitation-intro \.natas-flip \.natas-coffee\{[^}]*transform:scaleX\(-1\) translateZ\(2px\)!important/);
});

test('JS timeline still flips before facing and reveals the menu last',()=>{
 assert.match(title,/setTimeout\(\(\)=>mascot\.classList\.add\('is-flipped'\),next==='invitation-preview'\?6300:\(short\?3950:7450\)\)/);
 assert.match(title,/setTimeout\(\(\)=>mascot\.classList\.add\('is-facing'\),short\?4900:8500\)/);
 assert.match(title,/setTimeout\(revealMenu,short\?5800:10800\)/);
});
