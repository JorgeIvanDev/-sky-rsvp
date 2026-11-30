// Sonic identity architecture and the preview sandbox (no production writes).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createSoundscape, CUES} from '../cnidaria-sound.mjs';

const memory = () => { const m = new Map(); return {get: k => m.get(k) ?? null, set: (k, v) => m.set(k, v)}; };

test('every founder sound moment has a named cue, silent until original sounds exist',()=>{
 for(const moment of ['arrive.abyss','arrive.flip','play.launch','result.catch','result.record','connect.sent','meeting.verified'])
  assert.ok(CUES[moment], moment);
 const s = createSoundscape({storage: memory(), audioFactory: () => { throw Error('no audio without sounds'); }});
 s.unlock();
 assert.equal(s.cue('result.catch'), true);
 assert.equal(s.played.at(-1).audible, false);
 assert.equal(s.cue('not.a.cue'), false);
});

test('registered sounds play only when enabled and unlocked by a tap',()=>{
 const plays = []; const storage = memory();
 const s = createSoundscape({storage, audioFactory: () => ({play: src => plays.push(src.url)})});
 s.register('result.catch', './sounds/catch.m4a');
 assert.throws(() => s.register('result.catch', 'javascript:alert(1)'));
 s.cue('result.catch'); assert.equal(plays.length, 0, 'off by default');
 s.setEnabled(true); s.cue('result.catch'); assert.equal(plays.length, 0, 'locked until a tap');
 s.unlock(); s.cue('result.catch'); assert.deepEqual(plays, ['./sounds/catch.m4a']);
 assert.equal(storage.get('cnidaria-sound'), 'on');
});

const sandboxSource = readFileSync(new URL('../cnidaria-sandbox.js', import.meta.url), 'utf8');
function runSandbox(hostname, search = ''){
 const calls = [], listeners = {};
 const store = new Map();
 const ctx = {
  location: {hostname, search, href: 'https://' + hostname + '/-sky-rsvp/index.html' + search},
  URL, URLSearchParams, JSON, Promise, Date,
  Response: class { constructor(body, init){ this.body = body; this.status = init.status; } },
  sessionStorage: {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v)},
  navigator: {},
  document: {documentElement: {setAttribute(){}}, body: null, addEventListener: (t, fn, c) => { listeners[t] = fn; }, getElementById: () => null},
  alert(){}
 };
 ctx.window = ctx;
 ctx.fetch = (input, init) => { calls.push({input, method: (init && init.method) || 'GET'}); return Promise.resolve({status: 200}); };
 runInNewContext(sandboxSource, ctx);
 return {ctx, calls};
}

test('production is untouched unless ?sandbox=1',async()=>{
 const {ctx, calls} = runSandbox('jorgeivandev.github.io');
 assert.equal(ctx.CNIDARIA_SANDBOX, false);
 await ctx.fetch('https://hwkxuczipnaqzhbnaurw.supabase.co/rest/v1/cnidaria_scores', {method: 'POST'});
 assert.equal(calls.length, 1, 'production writes pass through normally');
 const forced = runSandbox('jorgeivandev.github.io', '?sandbox=1');
 assert.equal(forced.ctx.CNIDARIA_SANDBOX, true);
});

test('previews answer every backend write locally and still read live data',async()=>{
 const {ctx, calls} = runSandbox('cnidaria-preview.example');
 assert.equal(ctx.CNIDARIA_SANDBOX, true);
 const B = 'https://hwkxuczipnaqzhbnaurw.supabase.co';
 const score = await ctx.fetch(B + '/rest/v1/cnidaria_scores', {method: 'POST', body: '{}'});
 const rsvp = await ctx.fetch(B + '/functions/v1/cnidaria-rsvp', {method: 'POST'});
 const rpc = await ctx.fetch(B + '/rest/v1/rpc/cnt_submit_direct_toss', {method: 'POST'});
 const auth = await ctx.fetch(B + '/auth/v1/token?grant_type=refresh_token', {method: 'POST'});
 assert.deepEqual([score.status, rsvp.status, rpc.status, auth.status], [201, 503, 403, 403]);
 assert.equal(calls.length, 0, 'no write reached the network');
 await ctx.fetch(B + '/rest/v1/cnidaria_leaderboard?select=name');
 assert.equal(calls.length, 1, 'reads still reach the live backend');
 assert.equal(ctx.CNIDARIA_SANDBOX_LOG.length, 4);
});
