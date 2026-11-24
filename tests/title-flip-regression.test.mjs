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
 assert.match(css,/\.natas-flip\{transform:rotateX\(0deg\)!important;transition:transform \.8s cubic-bezier\(\.2,\.7,\.2,1\)!important;?\}/);
 assert.match(css,/\.natas-flip\.is-flipped\{transform:rotateX\(180deg\)!important\}/);
 // Any CSS animation on the flipping element suppresses its transition (and !important transforms
 // mask the animation), which is exactly how the flip became an instant pop.
 for(const m of css.matchAll(/([^{}]*\.natas-flip(?:\.[a-z-]+)*)\{([^}]*)\}/g))
  assert.doesNotMatch(m[2],/animation(-name)?:(?!\s*none)/,'animation declared on '+m[1].trim());
 assert.doesNotMatch(css,/natasSomersault/);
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

test('consolidated stylesheet stays free of retired Natas artwork and patch layers',()=>{
 for(const retired of ['.natas-creature','.natas-front','.natas-arm','.invite-glyph','#glyph-curtain','.jelly-eye','holdThenFlip','logoScratch','headScratch'])
  assert.ok(!css.includes(retired),retired+' was removed as provably dead CSS');
 assert.ok(css.length<26000,`title CSS grew to ${css.length} bytes; consolidate instead of layering overrides (was 36489 before consolidation)`);
});
