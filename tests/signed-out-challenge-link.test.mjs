// Regression R4 (docs/KNOWN_REGRESSIONS.md): a signed-out recipient of a direct challenge link saw
// "YOU'VE BEEN CHALLENGED", tapped Reveal, and then "Loading invitation…" forever, because the
// preview RPC needs a session and never ran. Browser-verified fix: explain sign-in, keep the token
// through OAuth (sessionStorage + redirect_to ?challenge=) and keep PLAY NOW available.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../direct-challenge.html',import.meta.url),'utf8');

test('signed-out challenge link never stays on Loading invitation',()=>{
 assert.match(html,/if\(session\)\{run\(refresh\);if\(invite\)run\(preview\)\}else\{\$\('identity'\)\.textContent='Sign in with Google to create or accept a challenge';/);
 assert.match(html,/if\(invite\)\{\$\('details'\)\.textContent='A friend challenged you\. Sign in with Google to see the challenge and accept or decline\. This invitation stays saved through sign-in\.';\$\('accept'\)\.disabled=\$\('decline'\)\.disabled=true;/);
 assert.match(html,/PLAY NOW needs no account\./);
});

test('invitation token survives Google sign-in',()=>{
 assert.match(html,/sessionStorage\.setItem\(PENDING,JSON\.stringify\(\{token:invite,at:Date\.now\(\)\}\)\)/);
 assert.match(html,/const callback=new URL\('\.\/direct-challenge\.html',location\.href\);callback\.searchParams\.set\('challenge',invite\)/);
});
