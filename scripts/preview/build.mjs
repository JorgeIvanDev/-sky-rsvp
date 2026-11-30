// Builds an isolated, advertisement-free preview of the current checkout.
//   node scripts/preview/build.mjs OUT_DIR
// Used by Vercel (vercel.json pins it) and locally. It fails the build, so nothing deploys,
// unless every guarantee below holds:
// - Only served files are copied (HTML, modules, scripts, styles, assets); no tests, docs or SQL.
// - cnidaria-sandbox.js is the FIRST script on every page, so no preview page can write to the
//   production backend (writes are answered locally; reads stay live). The sandbox is always on
//   off the production host (jorgeivandev.github.io) and has no switch to turn it off there.
// - Google sign-in cannot start: the backend's /auth/v1/authorize path is rewritten in every
//   served file, because a script-initiated location.assign() cannot be intercepted and a real
//   sign-in would create a production session.
// - Every page is marked noindex; preview.json records the commit.
import {readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, existsSync} from 'node:fs';
import {join, dirname, relative, extname, basename} from 'node:path';
import {execSync} from 'node:child_process';

const root = new URL('../../', import.meta.url).pathname;
const outArg = process.argv[2];
if(!outArg) throw Error('usage: node scripts/preview/build.mjs OUT_DIR');
const out = outArg.startsWith('/') ? outArg : join(process.cwd(), outArg);
const SERVE = new Set(['.html','.mjs','.js','.css','.svg','.png','.jpg','.jpeg','.webp','.ico','.json','.webmanifest','.m4a','.mp3','.wav']);
const SKIP_DIRS = new Set(['.git','.github','tests','docs','supabase','scripts','node_modules',basename(out)]);
const TOP_DIRS = new Set(['assets','wallet','rsvp']);
const BACKEND = 'hwkxuczipnaqzhbnaurw.supabase.co';
const SIGN_IN = '/auth/v1/authorize';
const SIGN_IN_DISABLED = '/auth/v1/preview-sign-in-disabled';
const fail = message => { console.error('PREVIEW BUILD REFUSED: ' + message); process.exit(1); };

const files = [];
(function walk(dir){
 for(const name of readdirSync(dir)){
  const full = join(dir, name), rel = relative(root, full);
  if(statSync(full).isDirectory()){
   if(SKIP_DIRS.has(name) || name.startsWith('.')) continue;
   if(dir === root.replace(/\/$/, '') || dir + '/' === root){ if(!TOP_DIRS.has(name)) continue; }
   walk(full); continue;
  }
  if(!SERVE.has(extname(name)) || /\.test\.(mjs|cjs|js)$/.test(name) || name.startsWith('_') || name === 'vercel.json') continue;
  files.push(rel);
 }
})(root.replace(/\/$/, ''));

let pages = 0, rewrites = 0;
for(const rel of files){
 const dest = join(out, rel);
 mkdirSync(dirname(dest), {recursive: true});
 const ext = extname(rel);
 if(!['.html','.mjs','.js'].includes(ext)){ writeFileSync(dest, readFileSync(join(root, rel))); continue; }
 let text = readFileSync(join(root, rel), 'utf8');
 const before = text.split(SIGN_IN).length - 1;
 if(before){ text = text.split(SIGN_IN).join(SIGN_IN_DISABLED); rewrites += before; }
 if(ext === '.html'){
  const depth = rel.split('/').length - 1, prefix = depth ? '../'.repeat(depth) : './';
  const head = '<meta name="robots" content="noindex,nofollow">' + (text.includes('cnidaria-sandbox.js') ? '' : `<script src="${prefix}cnidaria-sandbox.js"></script>`);
  if(!/<head[^>]*>/i.test(text)) fail('no <head> in ' + rel);
  text = text.replace(/<head[^>]*>(\s*<meta charset="[^"]*">)?/i, m => m + head);
  const firstScript = text.search(/<script\b/i), sandboxAt = text.indexOf('cnidaria-sandbox.js');
  if(sandboxAt < 0 || text.lastIndexOf('<script', sandboxAt) !== firstScript) fail('sandbox is not the first script in ' + rel);
  pages++;
 }
 writeFileSync(dest, text);
}

// Final audit of what will actually be served.
const served = [];
(function walk(d){ for(const n of readdirSync(d)){ const f = join(d, n); if(statSync(f).isDirectory()) walk(f); else served.push(f); } })(out);
for(const f of served){
 const rel = relative(out, f);
 if(/(^|\/)(tests|docs|supabase|scripts)\//.test(rel) || /\.test\./.test(rel)) fail('non-served file in output: ' + rel);
 if(['.html','.mjs','.js'].includes(extname(f)) && readFileSync(f, 'utf8').includes(SIGN_IN)) fail('sign-in endpoint still reachable in ' + rel);
}
const sandbox = existsSync(join(out, 'cnidaria-sandbox.js')) ? readFileSync(join(out, 'cnidaria-sandbox.js'), 'utf8') : '';
if(!sandbox.includes("PRODUCTION_HOST='jorgeivandev.github.io'") || !sandbox.includes('location.hostname!==PRODUCTION_HOST')) fail('sandbox guard missing');
if(pages === 0) fail('no pages built');

let commit = process.env.VERCEL_GIT_COMMIT_SHA || 'unknown';
if(commit === 'unknown'){ try{ commit = execSync('git rev-parse HEAD', {cwd: root, stdio: ['ignore','pipe','ignore']}).toString().trim(); }catch{} }
writeFileSync(join(out, 'preview.json'), JSON.stringify({commit, branch: process.env.VERCEL_GIT_COMMIT_REF || null, builtAt: new Date().toISOString(), sandbox: 'first script on every page; backend writes answered locally; sign-in disabled', pages, signInRewrites: rewrites}, null, 1));
console.log(JSON.stringify({files: files.length, pages, signInRewrites: rewrites, commit}));
