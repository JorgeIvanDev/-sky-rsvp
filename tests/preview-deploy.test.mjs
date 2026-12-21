// Vercel preview deployments (PR previews) must never write to production Supabase, and GitHub
// Pages stays the live application. These tests pin the configuration and the build's guarantees.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, mkdtempSync, statSync, existsSync} from 'node:fs';
import {join, extname, relative} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const repo = new URL('../', import.meta.url).pathname;

test('vercel.json pins the sandboxed build, the output folder and no main deployments',()=>{
 const v = JSON.parse(read('vercel.json'));
 assert.equal(v.framework, null);
 assert.equal(v.buildCommand, 'node scripts/preview/build.mjs vercel-preview');
 assert.equal(v.outputDirectory, 'vercel-preview');
 assert.deepEqual(v.git, {deploymentEnabled: {main: false}}, 'GitHub Pages serves main; Vercel never deploys it');
 const headers = v.headers[0].headers.map(h => h.key + ': ' + h.value);
 assert.ok(headers.includes('X-Robots-Tag: noindex, nofollow'));
 assert.match(read('.gitignore'), /^vercel-preview\/$/m);
});

test('the preview build puts the sandbox first on every page and makes sign-in unreachable',()=>{
 const out = join(mkdtempSync(join(tmpdir(), 'cnidaria-preview-')), 'vercel-preview');
 const log = execFileSync(process.execPath, ['scripts/preview/build.mjs', out], {cwd: repo, env: {...process.env, VERCEL_GIT_COMMIT_SHA: 'test-sha'}}).toString();
 const summary = JSON.parse(log.trim().split('\n').at(-1));
 const rootPages = readdirSync(repo).filter(f => f.endsWith('.html') && !f.startsWith('_'));
 assert.equal(summary.pages, rootPages.length, 'every page is built');
 const files = [];
 (function walk(d){ for(const n of readdirSync(d)){ const f = join(d, n); if(statSync(f).isDirectory()) walk(f); else files.push(f); } })(out);
 for(const f of files){
  const rel = relative(out, f);
  assert.doesNotMatch(rel, /(^|\/)(tests|docs|supabase|scripts)\/|\.test\./, 'not served: ' + rel);
  if(['.html','.mjs','.js'].includes(extname(f))) assert.ok(!readFileSync(f, 'utf8').includes('/auth/v1/authorize'), 'sign-in reachable in ' + rel);
  if(extname(f) === '.html'){
   const html = readFileSync(f, 'utf8');
   const first = html.match(/<script\b[^>]*>/i);
   assert.ok(first && /cnidaria-sandbox\.js/.test(first[0]), 'sandbox must be the first script in ' + rel);
   assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
  }
 }
 assert.equal(JSON.parse(readFileSync(join(out, 'preview.json'), 'utf8')).commit, 'test-sha');
});

test('the sandbox is always on off production and cannot be switched off there',()=>{
 const s = read('cnidaria-sandbox.js');
 assert.match(s, /var PRODUCTION_HOST='jorgeivandev\.github\.io';/);
 assert.match(s, /var on=location\.hostname!==PRODUCTION_HOST\|\|forced;/);
 assert.doesNotMatch(s, /sandbox'\)==='0'/, 'no opt-out parameter');
 assert.match(s, /if\(url\.hostname===BACKEND&&!SAFE\[method\]\)return mock\(url,method\);/, 'every non-read request to the backend is answered locally');
 assert.match(s, /if\(href\.hostname===BACKEND&&\/\\\/auth\\\/v1\\\/\/\.test\(href\.pathname\)\)/, 'auth links stay on the page');
});
