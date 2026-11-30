// Builds an isolated, advertisement-free preview of the current checkout.
//   node scripts/preview/build.mjs OUT_DIR
// - Copies only what pages serve (HTML, modules, scripts, styles, assets); no tests, docs or SQL.
// - Injects cnidaria-sandbox.js into every HTML page so no preview page can write production data,
//   even pages that do not load the sandbox themselves. The sandbox is always on off production.
// - Marks every page noindex and writes preview.json (commit, time) for traceability.
import {readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, copyFileSync, existsSync} from 'node:fs';
import {join, dirname, relative, extname} from 'node:path';
import {execSync} from 'node:child_process';

const root = new URL('../../', import.meta.url).pathname;
const out = process.argv[2];
if(!out) throw Error('usage: node scripts/preview/build.mjs OUT_DIR');
const SERVE = new Set(['.html','.mjs','.js','.css','.svg','.png','.jpg','.jpeg','.webp','.ico','.json','.webmanifest','.m4a','.mp3','.wav']);
const SKIP_DIRS = new Set(['.git','.github','tests','docs','supabase','scripts','node_modules']);
const isTest = f => /\.test\.(mjs|cjs|js)$/.test(f) || f === 'english.json' && false;

const files = [];
(function walk(dir){
 for(const name of readdirSync(dir)){
  const full = join(dir, name), rel = relative(root, full);
  if(statSync(full).isDirectory()){ if(!SKIP_DIRS.has(name) && !name.startsWith('.')) walk(full); continue; }
  if(!SERVE.has(extname(name)) || isTest(name) || name.startsWith('_')) continue;
  if(rel.split('/')[0] !== rel && !['assets','wallet','rsvp'].includes(rel.split('/')[0])) continue;
  files.push(rel);
 }
})(root);

let injected = 0;
for(const rel of files){
 const dest = join(out, rel);
 mkdirSync(dirname(dest), {recursive: true});
 if(extname(rel) !== '.html'){ copyFileSync(join(root, rel), dest); continue; }
 let html = readFileSync(join(root, rel), 'utf8');
 const depth = rel.split('/').length - 1, prefix = depth ? '../'.repeat(depth) : './';
 const head = '<meta name="robots" content="noindex,nofollow">' + (html.includes('cnidaria-sandbox.js') ? '' : `<script src="${prefix}cnidaria-sandbox.js"></script>`);
 if(!/<head[^>]*>/i.test(html)) throw Error('No <head> in ' + rel);
 // Right after <head> (and after the charset meta when it comes first), before any other script.
 html = html.replace(/<head[^>]*>(\s*<meta charset="[^"]*">)?/i, m => m + head);
 if(!html.includes('cnidaria-sandbox.js')) throw Error('Sandbox injection failed for ' + rel);
 writeFileSync(dest, html);
 injected++;
}
let commit = 'unknown';
try{ commit = execSync('git rev-parse HEAD', {cwd: root}).toString().trim(); }catch{}
writeFileSync(join(out, 'preview.json'), JSON.stringify({commit, builtAt: new Date().toISOString(), sandbox: 'always on: backend writes are answered locally', pages: injected}, null, 1));
if(!existsSync(join(out, 'cnidaria-sandbox.js'))) throw Error('cnidaria-sandbox.js missing from preview');
console.log(JSON.stringify({files: files.length, htmlPagesWithSandbox: injected, commit}));
