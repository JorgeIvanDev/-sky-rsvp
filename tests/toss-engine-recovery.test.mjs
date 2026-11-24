// Regression tests for the toss logic recovered from GoVid v0.9 (Govid/CnidariaTossApp.swift):
// integrated rotation, landing/catch quality, the 20 g hard-impact gate and the skill score.
// Every trace here is SYNTHETIC: a seeded, physics-shaped stand-in for iPhone Safari DeviceMotion
// at ~60 Hz. Passing tests are not physical-device validation and never prove a hand catch.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {replay,replayObserved,createMotionTrace,HARD_IMPACT_MS2} from '../cnidaria-motion-core.mjs';
import {analyzeToss,findFlightAnchors,measureRotation,measureLanding,catchQuality,skillScore,targetCredit,describeAnalysis,TOSS_TUNING,G,FT} from '../cnidaria-toss-analysis.mjs';

const STEP=16; // iPhone Safari delivers DeviceMotion roughly every 16–17 ms
function rng(seed){let x=seed>>>0;return()=>((x=(x*1664525+1013904223)>>>0)/4294967296)}

// Landing profiles in m/s², one value per frame after free fall ends.
const LANDINGS={
 // Cushioned hand: gradual rise and decay, shaped like the user-labeled catches (peaks 58–71 m/s²).
 hand:[8,24,45,62,48,30,18,12.5,11],
 // Existing fixture style: one instantaneous spike, then dead calm.
 sharp:[18,160],
 // User-labeled couch landing magnitudes (2026-11-11T05:12:24.720Z), settling with no rebound.
 couch:[42.75,264.16]
};

/** Synthetic toss: rest → push → free fall for the airtime of `heightFt` → landing → 400 ms settle. */
function toss({heightFt=4,spinDps=0,landing='hand',start=1000,seed=7,impactSpin=null,gap=null}={}){
 const r=rng(seed),out=[];let t=start;
 const push=v=>{out.push({ms:t,m:Number(v.toFixed(2)),spin:0});t+=STEP};
 for(let i=0;i<6;i++)push(9.8+(r()-.5)*.3);
 for(const v of [14,22,19])push(v);
 const releaseMs=t,airMs=Math.sqrt(8*heightFt/FT/G)*1000;
 while(t-releaseMs<airMs){
  if(!(gap&&t>=releaseMs+gap[0]&&t<releaseMs+gap[1]))out.push({ms:t,m:Number((0.35+r()*.4).toFixed(2)),spin:spinDps});
  t+=STEP;
 }
 const profile=LANDINGS[landing];
 const impactFrame=profile.findIndex(v=>v>16);
 // Labeled iPhone catches show the gyro jolt on the first >16 m/s² frame (1048–2283°/s).
 profile.forEach((v,i)=>{out.push({ms:t,m:v,spin:i===impactFrame&&impactSpin!==null?impactSpin:Math.round(spinDps*.2)});t+=STEP});
 const settleEnd=t+400;
 while(t<=settleEnd){out.push({ms:t,m:Number((9.8+(r()-.5)*.4).toFixed(2)),spin:4});t+=STEP}
 return {samples:out,releaseMs,airMs};
}

const near=(actual,expected,tolerance,message)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${message}: ${actual} not within ${tolerance} of ${expected}`);

test('flight anchors match the shared engine launch and first-landing rules',()=>{
 const {samples,releaseMs}=toss({heightFt:4});
 const anchors=findFlightAnchors(samples);
 assert.equal(anchors.flightStartMs,releaseMs,'release is the first low-g frame after the push');
 assert.ok(anchors.impactMs-releaseMs>TOSS_TUNING.minFlightMs);
 assert.ok(samples.find(s=>s.ms===anchors.impactMs).m>16);
 assert.equal(findFlightAnchors([{ms:0,m:9.8},{ms:16,m:9.8}]),null,'no launch means no flight');
 assert.equal(findFlightAnchors([{ms:0,m:9.8},{ms:0,m:9.8}]),null,'duplicate timestamps are invalid');
});

test('height stays on free-fall time of flight and agrees with the shared replay engine',()=>{
 for(const heightFt of [3,4,5]){
  const {samples}=toss({heightFt});
  const engine=replay(samples);
  assert.equal(engine.ok,true,JSON.stringify(engine));
  const a=analyzeToss(samples,{catchLike:true,targetFeet:3});
  near(a.feet,engine.feet,0.01,'analysis and shared engine use the same time of flight');
  near(a.feet,heightFt,heightFt*0.12,'synthetic airtime reproduces the thrown height');
 }
});

test('rotation integrates airborne revolutions instead of reporting only peak rate',()=>{
 for(const spinDps of [180,360,720]){
  const {samples,airMs}=toss({heightFt:4,spinDps});
  const a=analyzeToss(samples,{catchLike:true,targetFeet:4});
  const expected=spinDps*airMs/1000/360;
  near(a.rotation.revolutions,expected,expected*0.08+0.03,`${spinDps}°/s over ${Math.round(airMs)} ms`);
  assert.equal(a.rotation.peakDps,spinDps);
  assert.equal(a.rotation.saturated,false);
 }
});

test('the catch jolt is excluded from airborne rotation and peak spin',()=>{
 const calm=analyzeToss(toss({spinDps:360}).samples,{catchLike:true});
 const jolted=analyzeToss(toss({spinDps:360,impactSpin:2061.6}).samples,{catchLike:true});
 assert.equal(jolted.rotation.peakDps,360,'labeled catches show ~2000°/s at impact; that is not flight spin');
 near(jolted.rotation.revolutions,calm.rotation.revolutions,0.02,'impact frame must not add revolutions');
});

test('rotation never integrates across missing sensor frames',()=>{
 const full=analyzeToss(toss({spinDps:720}).samples,{catchLike:true});
 const gapped=analyzeToss(toss({spinDps:720,gap:[300,420]}).samples,{catchLike:true});
 assert.ok(gapped.rotation.revolutions<full.rotation.revolutions-0.15,'a 120 ms gap cannot be filled with invented spin');
 assert.ok(gapped.rotation.coveredMs<full.rotation.coveredMs);
 const direct=measureRotation([{ms:0,m:.5,spin:360},{ms:16,m:.5,spin:360},{ms:200,m:.5,spin:360}],0,200);
 assert.equal(direct.coveredMs,16);
});

test('rotation at the iPhone gyro range is flagged as a lower bound',()=>{
 const a=analyzeToss(toss({spinDps:2100}).samples,{catchLike:true,targetFeet:4});
 assert.equal(a.rotation.saturated,true);
 assert.match(describeAnalysis(a),/FLIPS/);
 assert.match(describeAnalysis(a),/\+ FLIPS/);
});

test('cushioned hand landing grades higher than an instantaneous spike, verdict unchanged',()=>{
 const hand=toss({landing:'hand'}).samples, sharp=toss({landing:'sharp'}).samples;
 assert.equal(replayObserved(hand).ok,true,'cushioned synthetic catch stays catch-like');
 assert.equal(replayObserved(sharp).ok,true,'existing spike-style catch stays catch-like');
 const a=analyzeToss(hand,{catchLike:true,targetFeet:4}), b=analyzeToss(sharp,{catchLike:true,targetFeet:4});
 assert.equal(a.landing.landing,'cushioned');
 assert.ok(a.landing.contactMs>=TOSS_TUNING.handContactMs,'hand cushion lasts at least GoVid\'s 55 ms');
 assert.equal(b.landing.landing,'firm');
 assert.ok(a.catchQuality>b.catchQuality+2,`hand ${a.catchQuality} vs spike ${b.catchQuality}`);
 assert.ok(a.skill.score>b.skill.score);
});

test('GoVid catch quality formula: lower peak and longer cushion are better, hard is zero',()=>{
 const base={acceptPeakMs2:97,peakMs2:60,contactMs:120,landing:'cushioned'};
 assert.ok(catchQuality(base)>catchQuality({...base,peakMs2:90}));
 assert.ok(catchQuality(base)>catchQuality({...base,contactMs:40}));
 assert.equal(catchQuality({...base,peakMs2:250,landing:'hard'}),0);
 assert.equal(catchQuality(null),0);
 assert.ok(catchQuality({...base,peakMs2:0,contactMs:500})<=10);
});

test('user-labeled excerpts: hand catches classify cushioned, couch landings classify hard',()=>{
 const {examples}=JSON.parse(readFileSync(new URL('./labeled-catch-examples.json',import.meta.url),'utf8'));
 const hand=examples.find(e=>e.recordedAt==='2026-11-11T19:06:44.289Z');
 const handTrace=[...hand.impactSamples,...hand.postImpactSamplesExcerpt];
 const handLanding=measureLanding(handTrace,handTrace[0].ms,hand.reportedFeet);
 assert.equal(handLanding.landing,'cushioned',JSON.stringify(handLanding));
 const couch=examples.find(e=>e.label==='couch_bounce');
 const couchImpact=couch.lastSamples.find(s=>s.m>16);
 assert.equal(measureLanding(couch.lastSamples,couchImpact.ms,couch.reportedFeet).landing,'hard');
 const drop=examples.find(e=>e.label==='couch_drop');
 assert.ok(drop.diagnosticSamples.some(s=>s.m>=HARD_IMPACT_MS2),'couch drop saturated above 20 g');
 for(const e of examples.filter(e=>e.label==='hand_catch')){
  const all=[...(e.lastSamples||[]),...(e.impactSamples||[]),...(e.postImpactSamplesExcerpt||[])];
  assert.ok(all.every(s=>s.m<HARD_IMPACT_MS2),'no labeled hand catch reaches the hard-impact gate');
 }
});

test('shared engine fails closed on couch-strength landings that settle without a rebound',()=>{
 const couch=toss({landing:'couch'}).samples;
 assert.deepEqual(replay(couch),{ok:false,reason:'hard impact'});
 assert.equal(replayObserved(couch).ok,false);
 const collector=createMotionTrace();
 for(const s of couch)assert.equal(collector.add({timestamp:50000+s.ms,magnitude:s.m,spin:s.spin}),true);
 assert.equal(collector.evaluate().ok,false,'trace collector used by the Gauntlet agrees');
 assert.equal(analyzeToss(couch,{catchLike:true,targetFeet:4}).catchLike,false,'analysis never upgrades a hard landing');
});

test('hard re-impact during post-impact observation fails closed',()=>{
 const {samples}=toss({landing:'hand'});
 const impact=findFlightAnchors(samples).impactMs;
 const spiked=samples.map(s=>s.ms===impact+64?{...s,m:230}:s);
 assert.equal(replayObserved(samples).ok,true);
 assert.deepEqual(replayObserved(spiked),{ok:false,reason:'hard post-impact impact'});
});

test('gate threshold leaves existing 160 m/s² fixtures and labeled hand peaks untouched',()=>{
 assert.ok(HARD_IMPACT_MS2>160.2,'existing catch-like fixtures peak at 160.2 m/s²');
 assert.ok(HARD_IMPACT_MS2>70.69*2.5,'well above the strongest labeled hand catch');
 assert.ok(HARD_IMPACT_MS2<264.16,'below the weakest labeled couch landing');
 near(HARD_IMPACT_MS2,20*G,1e-9,'20 g');
});

test('skill score rewards the target zone; extra height never adds points',()=>{
 const common={targetFeet:4,catchLike:true,quality:7,revolutions:1,freefallRatio:0.95};
 const inZone=skillScore({...common,feet:4.5}).score;
 let previous=Infinity;
 for(const feet of [5.5,6,6.4,6.5,8,12]){
  const s=skillScore({...common,feet}).score;
  assert.ok(s<=inZone&&s<=previous,`${feet} ft scored ${s} (in zone ${inZone})`);
  previous=s;
 }
 assert.equal(targetCredit(TOSS_TUNING.safeCeilingFt,3),0,'no target credit at or above the safe ceiling');
 assert.equal(targetCredit(20,3),0);
 assert.equal(targetCredit(4,4),1);
 assert.ok(targetCredit(2,4)<targetCredit(4,4));
 assert.deepEqual(skillScore({...common,feet:4}).zone,[4,5.5]);
});

test('end-to-end: a reckless high toss scores lower than a controlled one',()=>{
 const controlled=toss({heightFt:4.5,spinDps:360}), reckless=toss({heightFt:9,spinDps:360});
 assert.equal(replayObserved(controlled.samples).ok,true);
 assert.equal(replayObserved(reckless.samples).ok,true);
 const a=analyzeToss(controlled.samples,{catchLike:true,targetFeet:4});
 const b=analyzeToss(reckless.samples,{catchLike:true,targetFeet:4});
 assert.ok(b.feet>a.feet*1.8);
 assert.equal(b.skill.parts.target,0);
 assert.ok(a.skill.score>b.skill.score,`controlled ${a.skill.score} vs reckless ${b.skill.score}`);
});

test('spin credit stops at one controlled flip',()=>{
 const one=skillScore({feet:4,targetFeet:4,catchLike:true,quality:5,revolutions:1,freefallRatio:1});
 const three=skillScore({feet:4,targetFeet:4,catchLike:true,quality:5,revolutions:3,freefallRatio:1});
 assert.equal(one.parts.spin,TOSS_TUNING.skillWeights.spin);
 assert.equal(three.score,one.score);
});

test('failed or unverified attempts score zero and nothing is ever verified',()=>{
 const {samples}=toss({landing:'hand',spinDps:360});
 const failed=analyzeToss(samples,{catchLike:false,targetFeet:4});
 assert.equal(failed.skill.score,0);
 assert.equal(failed.catchQuality,0);
 assert.ok(failed.rotation.revolutions>0,'measurements are still reported');
 assert.match(describeAnalysis(failed),/^SKILL 0\/100/);
 const passed=analyzeToss(samples,{catchLike:true,targetFeet:4});
 for(const a of [failed,passed]){
  assert.equal(a.handCatchVerified,false);
  assert.equal(a.evidence,'self-reported sensor');
  assert.ok(Object.isFrozen(a)&&Object.isFrozen(a.skill)&&Object.isFrozen(a.rotation));
 }
 assert.match(describeAnalysis(passed),/SENSOR ESTIMATE$/);
});

test('analysis fails closed on malformed input',()=>{
 assert.equal(analyzeToss(null).ok,false);
 assert.equal(analyzeToss([{ms:0,m:NaN}]).ok,false);
 assert.equal(analyzeToss([{ms:10,m:1},{ms:5,m:1}]).ok,false);
 assert.equal(analyzeToss(toss().samples,[]).reason,'invalid analysis options');
 assert.equal(analyzeToss([{ms:0,m:9.8},{ms:16,m:9.8}]).reason,'no flight');
});

// ---- Live engine (index.html motion()) exercised in an isolated VM, like the existing harnesses ----
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const motionStart=html.indexOf('function motion(e){');
const motionSource=html.slice(motionStart,html.indexOf('\nasync function submitScore',motionStart));
const reviewStart=html.indexOf('function beginImpactReview(');
const reviewSource=html.slice(reviewStart,html.indexOf('\n}\n',reviewStart)+2);

function liveEngine(overrides={}){
 const elements=new Map();
 const ctx={
  sensor:true,state:'armed',failures:0,lowStart:0,flightStart:0,impactCount:0,spinPeak:0,flightPeak:0,flightSamples:0,
  lastLaunchImpulse:0,lastMotionAt:0,impactStartedAt:0,firstImpactFeet:0,flightFailureReason:'No confirmed catch',
  flightWatchdog:null,impactReviewTimer:null,impactReviewAt:0,impactReviewFeet:0,impactReviewSamples:0,impactStableSamples:0,
  impactStableAt:0,impactReboundLowSamples:0,impactReboundDetected:false,flightReboundLowSamples:0,flightReboundAt:0,
  flightReboundAnchor:0,motionTrace:[],freefallMs:0,freefallLastAt:0,airborneLostAt:0,flightPreviousLow:false,
  gentleSettleSamples:0,strongImpactAt:0,strongFirstFeet:0,impactLowBurstCount:0,impactLowBurstActive:false,
  impactLowBurstStart:0,impactLowBurstPrevious:0,
  Math,Number,G:9.80665,FT:3.28084,performance:{now:()=>ctx.clock},setTimeout:()=>0,clearTimeout:()=>{},
  $:id=>{if(!elements.has(id))elements.set(id,{textContent:''});return elements.get(id)},
  complete:(feet,credited)=>{ctx.completed={feet,credited};ctx.state='done'},
  ...overrides
 };
 runInNewContext(reviewSource,ctx);
 ctx.feed=(ms,m,spin=0)=>{ctx.clock=ms;runInNewContext(motionSource+`\nmotion({accelerationIncludingGravity:{x:${m},y:0,z:0},rotationRate:{alpha:${spin},beta:0,gamma:0}})`,ctx)};
 return ctx;
}

test('live engine: couch-strength landing in flight fails closed with a cushion cue',()=>{
 const ctx=liveEngine({state:'flying',flightStart:1000,lastMotionAt:1400,freefallMs:300,flightSamples:8});
 ctx.feed(1416,42.75);
 ctx.feed(1432,264.16);
 assert.equal(ctx.completed?.credited,false);
 assert.match(ctx.flightFailureReason,/^Hard impact \(26\.9 g\): likely a surface landing\. Cushion the catch/);
 assert.ok(ctx.completed.feet>0,'measured height is still shown on the failure screen');
});

test('live engine: spike-style landing below the gate still reaches impact review',()=>{
 const ctx=liveEngine({state:'flying',flightStart:1000,lastMotionAt:1400,freefallMs:300,flightSamples:8});
 ctx.feed(1416,18);
 ctx.feed(1432,160);
 assert.equal(ctx.completed,undefined);
 assert.equal(ctx.state,'impact-review');
});

test('live engine: hard re-impact during impact review fails closed',()=>{
 const ctx=liveEngine({state:'impact-review',lastMotionAt:1000,impactReviewAt:1000,impactReviewFeet:3.5});
 ctx.feed(1016,30);
 ctx.feed(1032,230);
 assert.equal(ctx.completed?.credited,false);
 assert.match(ctx.flightFailureReason,/Hard impact/);
});

function liveToss(options){
 const ctx=liveEngine();
 for(const s of toss(options).samples){if(ctx.state==='done')break;ctx.feed(s.ms,s.m,s.spin)}
 return ctx;
}

test('live engine end to end: synthetic cushioned toss is credited, graded and never verified',()=>{
 const ctx=liveToss({heightFt:4.2,spinDps:360,landing:'hand'});
 assert.equal(ctx.completed?.credited,true,ctx.flightFailureReason);
 near(ctx.completed.feet,4.2,0.5,'live height');
 const trace=ctx.motionTrace.map(s=>({ms:s.ms,m:s.g,spin:s.spin}));
 const a=analyzeToss(trace,{flightStartMs:ctx.flightStart,feet:ctx.completed.feet,targetFeet:4,catchLike:true});
 assert.equal(a.ok,true,JSON.stringify(a));
 assert.equal(a.landing.landing,'cushioned');
 near(a.rotation.revolutions,360*Math.sqrt(8*4.2/FT/G)/360,0.12,'live trace rotation');
 assert.ok(a.skill.score>=60,`skill ${a.skill.score}`);
 assert.equal(a.handCatchVerified,false);
});

test('live engine end to end: synthetic couch landing fails and scores zero',()=>{
 const ctx=liveToss({heightFt:4,spinDps:200,landing:'couch'});
 assert.equal(ctx.completed?.credited,false);
 assert.match(ctx.flightFailureReason,/Hard impact/);
 const trace=ctx.motionTrace.map(s=>({ms:s.ms,m:s.g,spin:s.spin}));
 const a=analyzeToss(trace,{flightStartMs:ctx.flightStart,feet:ctx.completed.feet,targetFeet:4,catchLike:false});
 assert.equal(a.skill.score,0);
 assert.equal(a.landing.landing,'hard');
});

test('result screen wiring keeps the verdict independent of the optional analysis module',()=>{
 assert.match(html,/import\('\.\/cnidaria-toss-analysis\.mjs'\)\.then\(module=>\{tossAnalysis=module\}\)\.catch\(\(\)=>\{tossAnalysis=null\}\)/);
 assert.match(html,/<p id="skill" class="sub" aria-live="polite"><\/p>/);
 assert.match(html,/const needed=target\(\),pass=feet>=needed&&catchLike/,'pass/fail rule unchanged');
 assert.match(html,/body:JSON\.stringify\(\{nickname,height_ft:Number\(feet\.toFixed\(1\)\),target_ft:needed,catch_detected:catchLike,qualified:pass\}\)/,'leaderboard payload unchanged');
 assert.match(html,/catch\{tossResult=null\}/);
});
