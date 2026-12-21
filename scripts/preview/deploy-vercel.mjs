// Deploys a built preview (scripts/preview/build.mjs) to Vercel as a separate, ad-free site.
//   node scripts/preview/deploy-vercel.mjs BUILD_DIR [project-name]
// The token comes from VERCEL_TOKEN, or is injected by the Claude cloud proxy for api.vercel.com.
// The preview is isolated from production: its own origin and storage, and the sandbox answers
// every backend write locally. It never touches GitHub Pages or main.
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';

const dir = process.argv[2], name = process.argv[3] || 'cnidaria-preview';
if(!dir) throw Error('usage: node scripts/preview/deploy-vercel.mjs BUILD_DIR [project-name]');
const token = process.env.VERCEL_TOKEN || 'proxy-injected';
const files = [];
(function walk(d){ for(const n of readdirSync(d)){ const f = join(d, n); if(statSync(f).isDirectory()) walk(f); else files.push({file: relative(dir, f), data: readFileSync(f).toString('base64'), encoding: 'base64'}); } })(dir);
files.push({file: 'vercel.json', data: Buffer.from(JSON.stringify({cleanUrls: false, trailingSlash: false, headers: [{source: '/(.*)', headers: [{key: 'X-Robots-Tag', value: 'noindex, nofollow'}, {key: 'Referrer-Policy', value: 'no-referrer'}]}]})).toString('base64'), encoding: 'base64'});

const api = (path, init = {}) => fetch('https://api.vercel.com' + path, {...init, headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(init.headers || {})}}).then(async r => ({status: r.status, body: await r.json().catch(() => ({}))}));
const created = await api('/v13/deployments?skipAutoDetectionConfirmation=1', {method: 'POST', body: JSON.stringify({name, files, target: 'production', projectSettings: {framework: null, buildCommand: null, installCommand: null, outputDirectory: null}})});
if(created.status >= 300) { console.error(JSON.stringify(created.body)); process.exit(1); }
let d = created.body;
for(let i = 0; i < 60 && !['READY','ERROR','CANCELED'].includes(d.readyState); i++){
 await new Promise(r => setTimeout(r, 3000));
 d = (await api('/v13/deployments/' + d.id)).body;
}
console.log(JSON.stringify({state: d.readyState, url: 'https://' + d.url, aliases: (d.alias || []).map(a => 'https://' + a), files: files.length}));
if(d.readyState !== 'READY') process.exit(1);
