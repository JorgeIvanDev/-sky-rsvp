// Canonical experience state machine (cnidaria-experience.mjs): one authority for presentation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createExperience, CHART, RESTING, FOCUSED, NATAS_STATUS, TIMELINE, momentOf} from '../cnidaria-experience.mjs';

function fakeClock(){
 let now = 0, id = 0; const timers = new Map();
 return {
  setTimer:(fn, ms) => { timers.set(++id, {fn, at: now + ms}); return id; },
  clearTimer: i => timers.delete(i),
  tick(ms){ now += ms; for(const [i, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if(t.at <= now){ timers.delete(i); t.fn(); } },
  size: () => timers.size
 };
}

test('the full solo journey walks Arrive → Play → Result → Connect in order',()=>{
 const x = createExperience();
 const path = ['ARRIVE','MENU','START','PLAY','ARM','ARMING','ARMED','LAUNCH','IMPACT','RESULT','REVEALED','COMPOSE','SENT','DONE'];
 for(const e of path) assert.equal(x.send(e), true, e + ' from ' + x.state);
 assert.equal(x.state, 'result.ready', 'DONE returns to the result the dare was sent from');
 assert.deepEqual([...new Set(x.history.map(h => momentOf(h.to)))], ['arrive','play','result','connect']);
});

test('duplicate taps and stale engine events cannot start a second transition',()=>{
 const x = createExperience();
 x.send('PLAY'); x.send('ARM');
 assert.equal(x.send('ARM'), false, 'second ARM while waiting for permission');
 x.send('ARMING'); x.send('ARMED');
 assert.equal(x.send('ARMING'), false, 'late ARMING after ARMED');
 x.send('LAUNCH'); x.send('RESULT');
 assert.equal(x.send('IMPACT'), false, 'impact after the result is stale');
 assert.equal(x.send('RESULT'), false, 'a second result cannot re-enter the reveal');
 assert.equal(x.state, 'result.reveal');
});

test('TOSS AGAIN returns to a ready state that needs a deliberate tap',()=>{
 const x = createExperience();
 for(const e of ['PLAY','ARM','ARMING','ARMED','LAUNCH','RESULT','REVEALED','AGAIN']) x.send(e);
 assert.equal(x.state, 'play.idle');
 assert.equal(x.send('LAUNCH'), false, 'sensor motion alone cannot start a flight from ready');
 assert.equal(x.send('ARMED'), false);
});

test('timers belong to one state visit and die with it',()=>{
 const clock = fakeClock(); const x = createExperience(clock);
 x.send('PLAY'); x.send('ARM'); x.send('ARMING');
 let fired = 0; x.after(1200, () => fired++);
 x.send('RESET');
 clock.tick(2000);
 assert.equal(fired, 0, 'a cancelled attempt must not fire its settle timer later');
 assert.equal(clock.size(), 0);
 for(const e of ['ARM','ARMING','ARMED','LAUNCH','RESULT']) x.send(e);
 x.after(TIMELINE.result.actions, 'REVEALED');
 clock.tick(TIMELINE.result.actions);
 assert.equal(x.state, 'result.ready', 'reveal concludes on its own schedule');
});

test('events sent from inside a listener are queued, never interleaved',()=>{
 const x = createExperience(); const seen = [];
 x.on(({to}) => { seen.push(to); if(to === 'result.reveal') assert.equal(x.send('REVEALED'), 'queued'); });
 for(const e of ['PLAY','ARM','ARMING','ARMED','LAUNCH','RESULT']) x.send(e);
 assert.deepEqual(seen.slice(-2), ['result.reveal','result.ready']);
});

test('overlays only open at rest and return where they came from',()=>{
 const x = createExperience();
 x.send('PLAY'); x.send('MORE');
 assert.equal(x.state, 'more'); x.send('BACK'); assert.equal(x.state, 'play.idle');
 for(const e of ['ARM','ARMING','ARMED']) x.send(e);
 assert.equal(x.send('MORE'), false, 'More cannot cover an armed engine');
 assert.equal(x.send('COMPOSE'), false, 'composing cannot interrupt a toss');
 for(const s of FOCUSED) assert.ok(!RESTING.has(s), s + ' is focused, not resting');
});

test('I miss you is reachable without playing, from arrival, ready and incoming states',()=>{
 for(const start of [['ARRIVE','MENU'],['PLAY'],['INCOMING'],[]]){
  const x = createExperience();
  for(const e of start) x.send(e);
  assert.equal(x.send('COMPOSE'), true, 'compose from ' + x.state);
  assert.equal(x.state, 'connect.compose');
 }
});

test('direct links enter the right moment without the cinematic',()=>{
 const dare = createExperience(); dare.send('INCOMING'); assert.equal(dare.moment, 'connect');
 dare.send('ACCEPT'); assert.equal(dare.state, 'play.idle');
 const play = createExperience(); play.send('PLAY'); assert.equal(play.state, 'play.idle');
 assert.ok(!play.history.some(h => h.to.startsWith('arrive')));
});

test('a broken listener cannot break the machine; chart and vocabulary are complete',()=>{
 const x = createExperience(); x.on(() => { throw Error('view bug'); });
 assert.equal(x.send('PLAY'), true);
 for(const [state, row] of Object.entries(CHART)) for(const to of Object.values(row)) assert.ok(to === '@return' || CHART[to], state + ' → ' + to + ' must exist');
 assert.deepEqual(NATAS_STATUS, ['Extrapolating','Entangling','Synapsing','Actualizing','Materializing','Converging','Resonating','Becoming']);
});
