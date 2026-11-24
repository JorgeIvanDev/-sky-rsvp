/** CNIDARIA toss analysis: rotation, landing/catch quality and skill score.
 *
 * Recovered from GoVid v0.9 (`Govid/CnidariaTossApp.swift`, Core Motion TossEngine) and adapted
 * to browser DeviceMotion traces: acceleration magnitude in m/s² and rotation-rate magnitude in
 * °/s, sampled at roughly 60 Hz on iPhone Safari.
 *
 * What changed from GoVid, and why:
 * - Rotation integrates the rotation-rate magnitude (L2) over the airborne interval only, ending
 *   before landing contact. GoVid summed |x|+|y|+|z| (up to √3 too high) and kept integrating
 *   through the catch, where labeled iPhone traces show ~2000°/s impact jolts.
 * - Height stays with the web engine's free-fall time of flight (release → first impact).
 *   GoVid timed launch → post-catch calm, which adds the push, the contact and a 110 ms hold.
 * - GoVid's 16 g hard-crash rule becomes a 20 g fail-closed gate in the shared and live engines.
 * - GoVid's score (30·height + 12·spin + …) rewarded height without limit. The skill score here
 *   follows the founder's constitution: skill and controlled, safe movement, never raw height.
 *
 * This module grades an attempt. It never decides that a phone was caught, never upgrades a
 * failed or unverified attempt, and always reports handCatchVerified:false.
 */
import {HARD_IMPACT_MS2} from './cnidaria-motion-core.mjs';

export const G=9.80665;
export const FT=3.28084;

export const TOSS_TUNING=Object.freeze({
 lowG:2.5,                 // free-fall threshold (m/s²), shared with replay() and the live engine
 impactMs2:16,             // impact threshold (m/s²), shared with replay() and the live engine
 hardImpactMs2:HARD_IMPACT_MS2,
 launchMinMs2:13,launchMaxMs2:65,launchWindowMs:450,launchLowMs:100,
 minFlightMs:350,          // impacts earlier than this are flight jolts, not landings
 maxGapMs:50,              // never integrate rotation or free fall across missing frames
 observationMs:350,        // post-impact window, identical to replayObserved()
 contactEnterMs2:1.08*G,   // GoVid contact hysteresis: enter above 1.08 g …
 contactLeaveMs2:1.05*G,   // … leave at or below 1.05 g
 handContactMs:55,         // GoVid: hand squeeze usually ≥ 60 ms
 floorContactMs:25,        // GoVid: floor spikes are very brief
 cushionStartMs:40,cushionSpanMs:140, // GoVid cushion score: 0 at 40 ms → 1 at 180 ms
 acceptPeakBaseG:8.8,acceptPeakK:1.05,// GoVid acceptable peak: (8.8 + 1.05·√height_m) g
 gyroRangeDps:2000,        // typical iPhone gyro range; at or above it rotation is a lower bound
 targetZoneFt:1.5,         // full target credit from target to target + 1.5 ft
 safeCeilingFt:6.5,        // below door height: no target credit at or above this
 maxCreditedRevolutions:1, // spin credit stops at one controlled flip
 skillWeights:Object.freeze({target:40,catch:35,spin:15,flight:10})
});

const T=TOSS_TUNING;
const clamp01=x=>Math.min(1,Math.max(0,x));
const round=(x,d=1)=>Number(x.toFixed(d));

function validSamples(samples){
 if(!Array.isArray(samples))return false;
 let previous=-Infinity;
 for(const s of samples){
  if(!s||typeof s!=='object'||Array.isArray(s))return false;
  const {ms,m,spin=0}=s;
  if(!Number.isSafeInteger(ms)||ms<0||ms<=previous||!Number.isFinite(m)||m<0||!Number.isFinite(spin)||spin<0)return false;
  previous=ms;
 }
 return true;
}

/** Find release and first eligible landing using the same rules as replayObserved(). */
export function findFlightAnchors(samples){
 if(!validSamples(samples))return null;
 let launchAt=-Infinity,lowStart=null,previousMs=-Infinity,flightStartMs=null;
 for(const s of samples){
  if(flightStartMs===null){
   if(previousMs!==-Infinity&&s.ms-previousMs>250){launchAt=-Infinity;lowStart=null;}
   if(s.m>T.launchMinMs2&&s.m<T.launchMaxMs2)launchAt=s.ms;
   if(s.m<T.lowG&&s.ms-launchAt<T.launchWindowMs){
    if(lowStart===null||s.ms-previousMs>T.maxGapMs)lowStart=s.ms;
    if(s.ms-lowStart>=T.launchLowMs)flightStartMs=lowStart;
   }else lowStart=null;
  }else if(s.m>T.impactMs2&&s.ms-flightStartMs>T.minFlightMs){
   return {flightStartMs,impactMs:s.ms};
  }
  previousMs=s.ms;
 }
 return flightStartMs===null?null:{flightStartMs,impactMs:null};
}

/** Last airborne frame before landing contact: walk back from the first impact frame through the
 * contiguous deceleration ramp (≥ low-g). Labeled catches show ~2000°/s gyro jolts in that ramp.
 */
export function airborneEndMs(samples,flightStartMs,impactMs){
 let i=samples.findIndex(s=>s.ms===impactMs);
 if(i<0)return samples.at(-1).ms;
 while(i>0&&samples[i-1].ms>flightStartMs&&samples[i-1].m>=T.lowG&&samples[i].ms-samples[i-1].ms<=T.maxGapMs)i--;
 return i>0?Math.max(flightStartMs,samples[i-1].ms):flightStartMs;
}

/** Integrated airborne rotation (trapezoidal), skipping sensor gaps instead of inventing spin. */
export function measureRotation(samples,startMs,endMs){
 let degrees=0,coveredMs=0,peakDps=0,previous=null;
 for(const s of samples){
  if(s.ms<startMs)continue;
  if(s.ms>endMs)break;
  const spin=s.spin||0;
  peakDps=Math.max(peakDps,spin);
  if(previous&&s.ms-previous.ms<=T.maxGapMs){
   const dt=(s.ms-previous.ms)/1000;
   degrees+=(spin+(previous.spin||0))/2*dt;
   coveredMs+=s.ms-previous.ms;
  }
  previous=s;
 }
 return {degrees:round(degrees,1),revolutions:round(degrees/360,2),peakDps:Math.round(peakDps),coveredMs,saturated:peakDps>=T.gyroRangeDps};
}

/** Contiguous low-g time between release and landing, matching the live freefall accounting. */
export function measureFreefall(samples,startMs,endMs){
 let freefallMs=0,previous=null;
 for(const s of samples){
  if(s.ms<startMs)continue;
  if(s.ms>endMs)break;
  if(previous&&previous.m<T.lowG&&s.m<T.lowG&&s.ms-previous.ms<=T.maxGapMs)freefallMs+=s.ms-previous.ms;
  previous=s;
 }
 return freefallMs;
}

/** GoVid contact classifier: how hard and how long the landing decelerated the phone. */
export function measureLanding(samples,impactMs,heightFeet=0){
 const index=samples.findIndex(s=>s.ms===impactMs);
 if(index<0)return null;
 const windowEnd=impactMs+T.observationMs;
 let start=index;
 while(start>0&&samples[start-1].m>T.contactEnterMs2&&samples[start].ms-samples[start-1].ms<=T.maxGapMs)start--;
 let end=index,peak=0,ended=false;
 for(let i=start;i<samples.length&&samples[i].ms<=windowEnd;i++){
  if(i>start&&samples[i].ms-samples[i-1].ms>T.maxGapMs)break;
  if(i>index&&samples[i].m<=T.contactLeaveMs2){end=i;ended=true;break;}
  peak=Math.max(peak,samples[i].m);
  end=i;
 }
 const contactMs=samples[end].ms-samples[start].ms;
 const heightM=Math.max(0,heightFeet)/FT;
 const acceptPeak=(T.acceptPeakBaseG+T.acceptPeakK*Math.sqrt(heightM))*G;
 const landing=peak>=T.hardImpactMs2?'hard':contactMs>=T.handContactMs&&peak<=acceptPeak?'cushioned':contactMs<=T.floorContactMs?'sharp':'firm';
 return {peakMs2:round(peak,2),peakG:round(peak/G,1),contactMs,contactEnded:ended,acceptPeakMs2:round(acceptPeak,1),landing};
}

/** GoVid catch quality: lower peak and longer cushion are better. 0 for hard landings. */
export function catchQuality(landing){
 if(!landing||landing.landing==='hard')return 0;
 const peakScore=Math.max(0,(landing.acceptPeakMs2-landing.peakMs2)/Math.max(landing.acceptPeakMs2,0.01));
 const cushion=clamp01((landing.contactMs-T.cushionStartMs)/T.cushionSpanMs);
 return round((0.6*peakScore+0.4*cushion)*10,1);
}

/** Target credit: full inside the target zone, nothing at or above the safe ceiling. */
export function targetCredit(feet,targetFeet){
 if(!Number.isFinite(feet)||!Number.isFinite(targetFeet)||targetFeet<=0||feet<=0)return 0;
 const top=Math.min(targetFeet+T.targetZoneFt,T.safeCeilingFt);
 if(feet>=T.safeCeilingFt)return 0;
 if(feet<targetFeet)return clamp01(feet/targetFeet)*0.75;
 if(feet<=top)return 1;
 return clamp01((T.safeCeilingFt-feet)/(T.safeCeilingFt-top));
}

/** Skill score (0–100). Rewards a cushioned catch in the target zone, up to one controlled flip
 * and a clean free fall. Extra height never adds points. Failed or unverified attempts score 0.
 */
export function skillScore({feet,targetFeet,catchLike,quality,revolutions,freefallRatio}){
 const w=T.skillWeights;
 const zoneTop=Number.isFinite(targetFeet)?round(Math.min(targetFeet+T.targetZoneFt,T.safeCeilingFt),1):null;
 const zone=Number.isFinite(targetFeet)?[targetFeet,zoneTop]:null;
 if(catchLike!==true)return {score:0,parts:{target:0,catch:0,spin:0,flight:0},zone};
 const parts={
  target:Math.round(w.target*targetCredit(feet,targetFeet)),
  catch:Math.round(w.catch*clamp01((quality||0)/10)),
  spin:Math.round(w.spin*clamp01((revolutions||0)/T.maxCreditedRevolutions)),
  flight:Math.round(w.flight*clamp01(((freefallRatio||0)-0.6)/0.35))
 };
 return {score:parts.target+parts.catch+parts.spin+parts.flight,parts,zone};
}

/** Analyze one recorded attempt. Options from the live engine take precedence over inference:
 * flightStartMs (release), feet (engine estimate), targetFeet and catchLike (engine verdict).
 */
export function analyzeToss(samples,options={}){
 if(!options||typeof options!=='object'||Array.isArray(options))return {ok:false,reason:'invalid analysis options'};
 if(!validSamples(samples))return {ok:false,reason:'invalid sensor sample'};
 const inferred=findFlightAnchors(samples);
 const flightStartMs=Number.isFinite(options.flightStartMs)?Math.round(options.flightStartMs):inferred?.flightStartMs;
 if(!Number.isFinite(flightStartMs))return {ok:false,reason:'no flight'};
 const impact=samples.find(s=>s.ms-flightStartMs>T.minFlightMs&&s.m>T.impactMs2);
 const impactMs=impact?impact.ms:null;
 const endMs=impactMs??samples.at(-1).ms;
 const airtimeMs=impactMs===null?null:impactMs-flightStartMs;
 const feet=Number.isFinite(options.feet)&&options.feet>=0?options.feet:airtimeMs===null?0:G*(airtimeMs/1000)**2/8*FT;
 const freefallMs=measureFreefall(samples,flightStartMs,endMs);
 const span=endMs-flightStartMs;
 const freefallRatio=span>0?round(Math.min(1,freefallMs/span),2):0;
 const rotation=measureRotation(samples,flightStartMs,impactMs===null?endMs:airborneEndMs(samples,flightStartMs,impactMs));
 const landing=impactMs===null?null:measureLanding(samples,impactMs,feet);
 const catchLike=options.catchLike===true&&landing?.landing!=='hard';
 const quality=catchLike?catchQuality(landing):0;
 const targetFeet=Number.isFinite(options.targetFeet)?options.targetFeet:null;
 const skill=skillScore({feet,targetFeet,catchLike,quality,revolutions:rotation.revolutions,freefallRatio});
 return Object.freeze({
  version:1,ok:true,source:'cnidaria-toss-analysis',evidence:'self-reported sensor',handCatchVerified:false,
  flightStartMs,impactMs,airtimeMs,feet:round(feet,2),freefallMs,freefallRatio,
  rotation:Object.freeze(rotation),landing:landing&&Object.freeze(landing),catchLike,catchQuality:quality,
  skill:Object.freeze({...skill,parts:Object.freeze(skill.parts)})
 });
}

/** One short, honest line for the result screen. */
export function describeAnalysis(a){
 if(!a?.ok)return '';
 const flips=a.rotation.revolutions.toFixed(1)+(a.rotation.saturated?'+':'')+' FLIPS';
 const landing=a.landing?a.landing.landing.toUpperCase()+' LANDING · '+a.landing.peakG.toFixed(1)+' G':'NO LANDING';
 if(!a.catchLike)return 'SKILL 0/100 · '+landing+' · '+flips+' · SENSOR ESTIMATE';
 return 'SKILL '+a.skill.score+'/100 · CATCH '+a.catchQuality.toFixed(1)+'/10 '+landing+' · '+flips+' · SENSOR ESTIMATE';
}
