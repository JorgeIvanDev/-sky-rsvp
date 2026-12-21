import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=html.indexOf('function motion(e){');
const end=html.indexOf('\nasync function submitScore',start);
assert.ok(start>=0&&end>start,'production motion function must exist');
const source=html.slice(start,end);
function replay(readings){
 const elements=new Map();
 const ctx={
  state:'impact-review',lastMotionAt:1000,impactReviewAt:1000,impactReviewFeet:3.03,
  impactReviewSamples:0,impactStableSamples:0,impactStableAt:0,impactReboundLowSamples:0,impactReboundDetected:false,
  impactLowBurstCount:0,impactLowBurstActive:false,impactLowBurstStart:0,impactLowBurstPrevious:0,
  motionTrace:[],flightFailureReason:'',G:9.81,Math,Number,
  performance:{now:()=>ctx.clock},
  $:id=>{if(!elements.has(id))elements.set(id,{textContent:''});return elements.get(id)},
  complete:(feet,credited)=>{ctx.completed={feet,credited};ctx.state='done'}
 };
 for(const [ms,g] of readings){
  ctx.clock=ms;
  runInNewContext(source+'\nmotion({accelerationIncludingGravity:{x:'+g+',y:0,z:0},rotationRate:null})',ctx);
 }
 return ctx;
}
// R15: a catch may take up to SETTLE_WINDOW_MS (1000 ms) to come to rest in the hands; the review starts at 1000.
const SETTLE_DEADLINE=2000;
const until=(fromMs,stepMs,g)=>{const out=[];for(let ms=fromMs;ms<=SETTLE_DEADLINE+stepMs;ms+=stepMs)out.push([ms,g]);return out};
test('the live engine keeps one settle window in both places it is used',()=>{
 const windows=[...html.matchAll(/const SETTLE_WINDOW_MS=(\d+)/g)].map(m=>Number(m[1]));
 assert.deepEqual(windows,[1000,1000],'motion() and beginImpactReview() must agree');
 const backstop=html.slice(html.indexOf('function beginImpactReview'),html.indexOf('function motion(e){'));
 assert.match(backstop,/Post-impact sample timeout[\s\S]*\},SETTLE_WINDOW_MS\+300\)/,'the no-samples backstop must outlast the settle window');
});
test('post-impact rebound with two low-g frames and re-impact fails closed',()=>{
 const ctx=replay([[1020,10],[1040,1],[1060,1],[1080,25]]);
 assert.equal(ctx.completed?.credited,false);
 assert.equal(ctx.impactReboundDetected,true);
 assert.match(ctx.flightFailureReason,/Rebound after impact/);
});
test('post-impact sensor gap is rejected even if later readings look settled',()=>{
 const ctx=replay([[1020,10],[1140,10],[1160,10]]);
 assert.equal(ctx.completed?.credited,false);
 assert.match(ctx.flightFailureReason,/Post-impact sensor gap/);
 assert.equal(ctx.impactReviewSamples,1);
});
test('350ms of continuous readings earns only unverified gameplay credit',()=>{
 const readings=Array.from({length:21},(_,i)=>[1000+Math.round((i+1)*350/21),10]);
 const ctx=replay(readings);
 assert.equal(ctx.completed?.credited,true);
 assert.equal(ctx.impactReviewSamples,21);
 assert.equal(ctx.impactReboundDetected,false);
});

test('sparse but uninterrupted post-impact sampling is not sufficient evidence',()=>{
 const ctx=replay([[1080,9.8],[1160,9.8],[1240,9.8],[1320,9.8],[1400,9.8]]);
 assert.equal(ctx.completed?.credited,false);
 assert.equal(ctx.impactReviewSamples,5);
 assert.match(ctx.flightFailureReason,/sample coverage insufficient/);
});
test('exactly 100ms between post-impact frames remains eligible for continued review',()=>{
 const ctx=replay([[1100,9.8],[1200,9.8],[1300,9.8]]);
 assert.equal(ctx.completed,undefined);
 assert.equal(ctx.impactReviewSamples,3);
});
test('one isolated low-g frame followed by impact does not establish a rebound',()=>{
 const ctx=replay([[1020,1],[1040,25],[1060,9.8]]);
 assert.equal(ctx.impactReboundDetected,false);
 assert.equal(ctx.completed,undefined);
});
test('two consecutive low-g readings without a later impact do not by themselves prove a bounce',()=>{
 const ctx=replay([[1020,1],[1040,1],[1060,9.8],[1080,9.8]]);
 assert.equal(ctx.impactReboundDetected,false);
 assert.equal(ctx.completed,undefined);
});
test('post-impact gap of 101ms rejects before counting the delayed reading',()=>{
 const ctx=replay([[1020,9.8],[1121,9.8]]);
 assert.equal(ctx.completed?.credited,false);
 assert.equal(ctx.impactReviewSamples,1);
 assert.match(ctx.flightFailureReason,/Post-impact sensor gap/);
});

test('350ms observation with only seven readings never receives gameplay credit',()=>{
 const readings=Array.from({length:7},(_,i)=>[1000+(i+1)*50,9.8]);
 const ctx=replay(readings);
 assert.equal(ctx.completed?.credited,false);
 assert.equal(ctx.impactReviewSamples,7);
 assert.match(ctx.flightFailureReason,/sample coverage insufficient/);
});
test('eight continuous post-impact readings at 350ms meet the minimum coverage gate',()=>{
 const readings=Array.from({length:8},(_,i)=>[1000+Math.round((i+1)*350/8),9.8]);
 const ctx=replay(readings);
 assert.equal(ctx.completed?.credited,true);
 assert.equal(ctx.impactReviewSamples,8);
 assert.equal(ctx.impactReboundDetected,false);
});
test('re-impact after low-gravity rebound rejects even after initially stable readings',()=>{
 const ctx=replay([[1020,9.8],[1040,9.8],[1060,1.1],[1080,1.3],[1100,26],[1120,9.8]]);
 assert.equal(ctx.completed?.credited,false);
 assert.equal(ctx.impactReboundDetected,true);
 assert.match(ctx.flightFailureReason,/Rebound after impact/);
});
test('gap before first post-impact reading fails closed',()=>{
 const ctx=replay([[1101,9.8],[1120,9.8]]);
 assert.equal(ctx.completed?.credited,false);
 assert.equal(ctx.impactReviewSamples,0);
 assert.match(ctx.flightFailureReason,/Post-impact sensor gap/);
});

test('large hand-like impact spikes alone do not trigger couch rebound rejection',()=>{
 // Synthetic stress sequence, NOT the user's incomplete 21-frame hand trace.
 // High acceleration is possible during a genuine hand catch; only a
 // low-gravity interval followed by re-impact is treated as rebound evidence.
 // The spikes never settle, so they run through the whole settle window and still fail closed.
 const magnitudes=[38.91,11.42,18.94,20.65,14.24,16.67,13.63];
 const readings=until(1017,17,0).map(([ms],i)=>[ms,magnitudes[i%magnitudes.length]]);
 const ctx=replay(readings);
 assert.ok(ctx.impactReviewSamples>=58);
 assert.equal(ctx.impactReboundDetected,false);
 assert.equal(ctx.completed?.credited,false,
  'impact spikes without terminal settling must not earn gameplay credit');
 assert.match(ctx.flightFailureReason,/did not settle/);
});
test('R15: the founder\'s labeled iPhone hand catch is credited once it settles in the hands',()=>{
 // Real readings from tests/labeled-catch-examples.json (2026-11-11, "Caught in hand, not couch"):
 // impact review starts at 9419 and the recording ends at 9769 (350 ms) on 13.63 m/s², still above the
 // 7-13 band, so the old fixed 350 ms rule rejected this real catch as "did not settle".
 const excerpt=[[9435,38.91],[9452,11.42],[9469,18.94],[9502,20.65],[9602,14.24],[9702,16.67],[9769,13.63]];
 const filled=[];for(let ms=9435;ms<=9769;ms+=16.7){const t=Math.round(ms);const known=excerpt.find(([k])=>Math.abs(k-t)<9);filled.push(known||[t,15.5])}
 for(const point of excerpt)if(!filled.some(([k])=>k===point[0]))filled.push(point);
 filled.sort((a,b)=>a[0]-b[0]);
 // Synthetic continuation (the recording stopped at 350 ms): the hands bring the phone to rest.
 const settle=[[9786,12.4],[9802,11.0],[9819,10.1]];
 const atDeadline=replay(filled.map(([ms,g])=>[ms-9419+1000,g]));
 assert.equal(atDeadline.completed,undefined,'at 350 ms the real catch is still moving; it must not be judged yet');
 assert.ok(atDeadline.impactReviewSamples>=8);
 const ctx=replay([...filled,...settle].map(([ms,g])=>[ms-9419+1000,g]));
 assert.equal(ctx.impactReboundDetected,false);
 assert.equal(ctx.completed?.credited,true,'a cushioned catch that comes to rest within the window is catch-like');
 assert.equal(ctx.completed?.feet,3.03);
});
test('R15: a catch that never comes to rest within the settle window still fails closed',()=>{
 const ctx=replay(until(1017,17,15));
 assert.equal(ctx.completed?.credited,false);
 assert.match(ctx.flightFailureReason,/did not settle/);
 const late=replay([...until(1017,17,15).filter(([ms])=>ms<2000),[2010,9.8],[2027,9.8],[2044,9.8]]);
 assert.equal(late.completed?.credited,false,'settling after the window closes is too late');
});
test('two isolated near-weightless samples separated by gravity never become a rebound',()=>{
 const readings=[[1020,1],[1040,9.8],[1060,1],[1080,25],
  [1100,9.8],[1120,9.8],[1140,9.8],[1160,9.8]];
 const ctx=replay(readings);
 assert.equal(ctx.impactReboundDetected,false);
 assert.equal(ctx.completed,undefined);
});

test('long impact turbulence must settle for three terminal readings before credit',()=>{
 const turbulence=Array.from({length:18},(_,i)=>[1017+i*17,25]);
 const settled=replay([...turbulence,[1320,9.8],[1337,9.8],[1354,9.8]]);
 assert.equal(settled.completed?.credited,true);
 assert.equal(settled.impactStableSamples,3);
 const broken=[...turbulence,[1320,9.8],[1337,25],[1354,9.8]];
 const unstable=replay(broken);
 assert.equal(unstable.completed,undefined,'an interrupted run is not credited at 350 ms');
 assert.equal(unstable.impactStableSamples,1);
 const neverSettles=replay([...broken,...until(1371,17,25)]);
 assert.equal(neverSettles.completed?.credited,false);
 assert.match(neverSettles.flightFailureReason,/did not settle/);
 const settlesLater=replay([...broken,[1371,25],[1388,25],[1405,9.8],[1422,9.8],[1439,9.8]]);
 assert.equal(settlesLater.completed?.credited,true,'three fresh adjacent near-gravity readings inside the window settle the catch');
});

test('terminal settling cannot bridge 60ms sensor gaps even with 350ms coverage',()=>{
 const readings=Array.from({length:18},(_,i)=>[1017+i*17,25]);
 const gapped=[...readings,[1320,9.8],[1380,9.8],[1400,9.8]];
 const ctx=replay(gapped);
 assert.equal(ctx.completed,undefined,'three readings across a 60 ms gap are not three adjacent readings');
 assert.equal(ctx.impactStableSamples,2);
 const after=replay([...gapped,...until(1417,17,25)]);
 assert.equal(after.completed?.credited,false);
 assert.match(after.flightFailureReason,/did not settle/);
});

test('late impact resets terminal settling; three new consecutive stable frames required',()=>{
 const readings=Array.from({length:16},(_,i)=>[1018+i*18,25]);
 const reset=[...readings,[1306,9.8],[1324,9.8],[1342,25],[1360,9.8]];
 const ctx=replay(reset);
 assert.equal(ctx.completed,undefined);
 assert.equal(ctx.impactStableSamples,1);
 const twoMore=replay([...reset,[1378,9.8]]);
 assert.equal(twoMore.completed,undefined,'two fresh stable frames are not enough');
 const three=replay([...reset,[1378,9.8],[1396,9.8]]);
 assert.equal(three.completed?.credited,true,'the third fresh adjacent stable frame settles it');
 const never=replay([...reset,...until(1378,18,25)]);
 assert.equal(never.completed?.credited,false);
 assert.match(never.flightFailureReason,/did not settle/);
});

test('post-impact nonfinite clock cannot manufacture settling or elapsed coverage',()=>{
 const ctx=replay([[1020,9.8],[1040,9.8],[Number.POSITIVE_INFINITY,9.8],[1060,9.8]]);
 assert.equal(ctx.completed,undefined);
 assert.equal(ctx.impactReviewSamples,3);
 assert.equal(ctx.impactStableSamples,3);
 assert.equal(ctx.lastMotionAt,1060);
});

test('post-impact rebound evidence cannot bridge a 60ms sensor gap',()=>{
 const ctx=replay([[1020,1],[1080,1],[1100,25],[1120,9.8]]);
 assert.equal(ctx.impactReboundDetected,false);
 assert.equal(ctx.completed,undefined);
 assert.equal(ctx.impactReboundLowSamples,0);
});

test('adjacent low-gravity readings followed by impact still reject rebound',()=>{
 const ctx=replay([[1020,1],[1040,1],[1060,25]]);
 assert.equal(ctx.impactReboundDetected,true);
 assert.equal(ctx.completed?.credited,false);
 assert.match(ctx.flightFailureReason,/Rebound after impact/);
});

test('rounded-millisecond duplicate callbacks cannot inflate the eight-frame coverage gate',()=>{
 const readings=[[1044,9.8],[1088,9.8],[1131,9.8],[1175,9.8],[1219,9.8],[1263,9.8],[1306,9.8],[1350,9.8]];
 const duplicate=readings.flatMap(([ms,g])=>[[ms,g],[ms+0.1,g]]);
 const ctx=replay(duplicate);
 assert.equal(ctx.impactReviewSamples,8,'only eight distinct exported millisecond frames count');
 assert.equal(ctx.completed?.credited,true);
 assert.equal(ctx.motionTrace.length,8,'duplicates must not enter the trace');
});
test('repeated rounded timestamps cannot manufacture coverage from seven distinct frames',()=>{
 const readings=[[1050,9.8],[1100,9.8],[1150,9.8],[1200,9.8],[1250,9.8],[1300,9.8],[1350,9.8]];
 const ctx=replay(readings.flatMap(([ms,g])=>[[ms,g],[ms+0.1,g]]));
 assert.equal(ctx.impactReviewSamples,7);
 assert.equal(ctx.completed?.credited,false);
 assert.match(ctx.flightFailureReason,/sample coverage insufficient/);
});
test('backward sensor clock is ignored without corrupting subsequent impact review',()=>{
 const ctx=replay([[1020,9.8],[1040,9.8],[1010,25],[1060,9.8]]);
 assert.equal(ctx.completed,undefined);
 assert.equal(ctx.impactReviewSamples,3);
 assert.equal(ctx.lastMotionAt,1060);
 assert.equal(ctx.impactReboundDetected,false);
 assert.equal(ctx.motionTrace.length,3);
});

test('post-impact clock duplicates cannot manufacture terminal settling',()=>{
 const readings=Array.from({length:7},(_,i)=>[1000+(i+1)*50,9.8]);
 const ctx=replay(readings.flatMap(([ms,g])=>[[ms,g],[ms+0.1,g]]));
 assert.equal(ctx.impactReviewSamples,7);
 assert.equal(ctx.completed?.credited,false);
 assert.match(ctx.flightFailureReason,/sample coverage insufficient/);
});

test('late isolated high-g contact resets settling rather than proving a hand catch',()=>{
 const readings=Array.from({length:17},(_,i)=>[1018+i*18,9.8]);
 const ctx=replay([...readings,[1324,25],[1342,9.8],[1360,9.8]]);
 assert.equal(ctx.completed,undefined,'the contact reset the run; two readings after it are not a settle');
 assert.equal(ctx.impactStableSamples,2);
 const shaken=replay([...readings,[1324,25],[1342,9.8],[1360,9.8],...until(1378,18,25)]);
 assert.equal(shaken.completed?.credited,false);
 assert.match(shaken.flightFailureReason,/did not settle/);
});


test('production live toss rejects 48ms renewed low-g after impact without requiring another collision',()=>{
 const ctx=replay([[1020,1],[1036,1],[1052,1],[1068,1],[1084,9.8]]);
 assert.equal(ctx.completed?.credited,false);
 assert.equal(ctx.impactReboundDetected,true);
 assert.match(ctx.flightFailureReason,/Rebound after impact/);
});

test('two separate 32ms low-g bursts reject a couch tumble even without a later high-g impact',()=>{
 const ctx=replay([[1020,1],[1036,1],[1052,1],[1068,9.8],[1084,1],[1100,1],[1116,1],[1132,9.8]]);
 assert.equal(ctx.completed?.credited,false);
 assert.equal(ctx.impactReboundDetected,true);
 assert.equal(ctx.impactLowBurstCount,2);
});

test('isolated short post-impact low-g burst does not automatically reject a later stable observation',()=>{
 const readings=[[1020,1],[1036,1],[1052,9.8],...Array.from({length:19},(_,i)=>[1068+i*16,9.8])];
 const ctx=replay(readings);
 assert.equal(ctx.impactLowBurstCount,0);
 assert.equal(ctx.impactReboundDetected,false);
 assert.equal(ctx.completed?.credited,true);
});
