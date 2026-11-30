/** CNIDARIA's existing threshold-based toss replay, extracted from tests/motion-regression.js.
 * Browser-safe and deterministic. A positive result is catch-like motion, NOT proof of a hand catch.
 */
/** Landing impacts at or above 20 g fail closed as surface landings (GoVid v0.9 hard-crash rule,
 * 16 g there). User-labeled iPhone traces: hand catches peaked at 58–71 m/s² (6–7 g); couch
 * landings saturated near 264–277 m/s² (27–28 g). Hard catches are not verified catches either.
 */
export const HARD_IMPACT_MS2=20*9.80665;
export function replay(samples){
 // Validate the complete trace before scoring; an early catch-like event must not mask corrupted trailing samples.
 if(!Array.isArray(samples))return {ok:false,reason:'invalid sensor sample'};
 let checkedMs=-Infinity;
 for(const sample of samples){
  if(!sample||typeof sample!=='object'||Array.isArray(sample))return {ok:false,reason:'invalid sensor sample'};
  const {ms,m,spin=0}=sample;
  if(!Number.isSafeInteger(ms)||!Number.isFinite(m)||m<0||(!Number.isFinite(spin)||spin<0)||ms<0||ms<=checkedMs)return {ok:false,reason:'invalid sensor sample'};
  checkedMs=ms;
 }
 let previousMs=-Infinity,previousLowMs=-Infinity;let state='armed',launch=-Infinity,low=null,flightStart=0,freefall=0,last=0,impactStart=0,impactCount=0,firstFeet=0,strongFirstFeet=0,strongAt=0,stable=0,peakSpin=0,previousFlightLow=false;
 for(const {ms,m,spin=0} of samples){
  // A discontinuous or malformed sensor stream cannot establish a catch-like event.
  if(!Number.isSafeInteger(ms)||!Number.isFinite(m)||m<0||(!Number.isFinite(spin)||spin<0)||ms<0||ms<=previousMs)return {ok:false,reason:'invalid sensor sample'};
  // Never stitch an armed low-g launch window across a sensor interruption.
  // Flight has its own gap rejection below; this protects the pre-flight transition.
  if(state==='armed'&&previousMs!==-Infinity&&ms-previousMs>250){launch=-Infinity;low=null;}
  previousMs=ms;
  if(state==='armed'){
   if(m>13&&m<65)launch=ms;
   if(m<2.5&&ms-launch<450){
    // Require continuous low-g evidence; a sparse sensor stream cannot invent a launch.
    if(low===null||ms-previousLowMs>50)low=ms;
    if(ms-low>=100){state='flying';flightStart=low;last=ms;}
   }else low=null;
   previousLowMs=ms;
   continue;
  }
  if(ms-last>250)return {ok:false,reason:'sensor gap'};
  if(m<2.5){if(previousFlightLow&&ms-last<=50)freefall+=ms-last;peakSpin=Math.max(peakSpin,spin)}
  // Never credit a low-g interval that begins after a high-g frame or missing samples.
  previousFlightLow=m<2.5;
  last=ms;
  const seconds=(ms-flightStart)/1000,feet=9.80665*seconds*seconds/8*3.28084;
  if(impactStart&&m>=7&&m<=13&&ms-impactStart<=220){
   stable++;
   if(stable>=3&&freefall>=250)return {ok:true,mode:'gentle',feet:firstFeet,peakSpin};
  }else stable=0;
  if(seconds>.35&&seconds<=8&&m>16){
   if(freefall<250)return {ok:false,reason:'premature impact'};
   if(m>=HARD_IMPACT_MS2)return {ok:false,reason:'hard impact'};
   if(!impactStart){impactStart=ms;firstFeet=feet}
   if(impactCount===0){strongAt=ms;strongFirstFeet=feet}
   impactCount++;
  }else{impactCount=0;strongAt=0;strongFirstFeet=0;if(!impactStart||ms-impactStart>220||m<2.5){impactStart=0;firstFeet=0;stable=0}}
  if(impactCount>=2&&ms-strongAt>=12&&freefall>=250)return {ok:true,mode:'strong',feet:strongFirstFeet,peakSpin};
 }
 return {ok:false,reason:'no catch'};
}

/** Collect timestamped acceleration magnitudes without making claims about physical flight. */
/** Conservative post-impact review for live scoring. A replay hit is only a candidate:
 * subsequent bounces, renewed freefall, or missing 350ms observation invalidate it.
 * This cannot establish that a human hand caught the phone.
 */
export function replayObserved(samples,options={}){
 // Malformed external configuration must fail closed instead of throwing during a live toss.
 if(!options||typeof options!=='object'||Array.isArray(options))return {ok:false,reason:'invalid observation settings'};
 const {observationMs=350,maxGapMs=100,minPostSamples=8}=options;
 if(!Number.isFinite(observationMs)||observationMs!==350||!Number.isFinite(maxGapMs)||maxGapMs<=0||maxGapMs>100||!Number.isInteger(minPostSamples)||minPostSamples<8)return {ok:false,reason:'invalid observation settings'};
 const candidate=replay(samples);
 if(!candidate.ok)return candidate;
 // Locate the first impact after a sustained low-g flight, not the highest later spike.
 let lowStart=null,flight=false,flightAt=null,impactAt=null,previousFlightSampleMs=-Infinity;
 let launchAt=-Infinity,previousSampleMs=-Infinity;
 for(const s of samples){
  // Match the production launch gate: unrelated low-g movement must not
  // become the observation anchor before an actual armed launch.
  if(!flight&&previousSampleMs!==-Infinity&&s.ms-previousSampleMs>250){launchAt=-Infinity;lowStart=null;}
  if(!flight&&s.m>13&&s.m<65)launchAt=s.ms;
  if(!flight&&s.m<2.5&&s.ms-launchAt<450){
   if(lowStart===null||s.ms-previousFlightSampleMs>50)lowStart=s.ms;
   if(s.ms-lowStart>=100){flightAt=lowStart;flight=true;}
  }else if(!flight)lowStart=null;
  previousFlightSampleMs=s.ms;
  previousSampleMs=s.ms;
  // Mirror replay(): a high-g jolt during the first 350ms of flight is not an eligible landing.
  // Anchoring observation to it could make a later legitimate impact appear already settled.
  if(flight&&s.m>16&&(s.ms-flightAt)>350){impactAt=s.ms;break;}
 }
 if(impactAt===null)return {ok:false,reason:'no impact to observe'};
 // Do not score a flight reconstructed through missing pre-impact sensor data.
 const flightSamples=samples.filter(s=>s.ms>=flightAt&&s.ms<=impactAt);
 for(let i=1;i<flightSamples.length;i++)if(flightSamples[i].ms-flightSamples[i-1].ms>maxGapMs)return {ok:false,reason:'pre-impact sensor gap'};
 // Include the first sample on/after the deadline: real sensors rarely land exactly at 350ms.
 const endIndex=samples.findIndex(s=>s.ms>=impactAt+observationMs);
 if(endIndex<0)return {ok:false,reason:'incomplete post-impact observation'};
 // A very late closing frame is a sensor timeout, not evidence of continuous observation.
 // Permit ordinary sampling jitter but never bridge a paused/backgrounded browser.
 if(samples[endIndex].ms>impactAt+observationMs+100)return {ok:false,reason:'post-impact observation timeout'};
 const post=samples.slice(samples.findIndex(s=>s.ms>=impactAt),endIndex+1);
 for(let i=1;i<post.length;i++)if(post[i].ms-post[i-1].ms>maxGapMs)return {ok:false,reason:'post-impact sensor gap'};
 // A few widely spaced frames cannot establish a settled catch-like trajectory.
 // Neither the triggering impact nor subsequent impact-cluster spikes count as settling observations.
 if(post.filter(s=>s.ms>impactAt&&s.ms<=impactAt+observationMs&&s.m<=16).length<minPostSamples)return {ok:false,reason:'insufficient post-impact samples'};
 // A second high-g cluster following a pause or low-g interval is a bounce, not a stable catch.
 let quiet=false,lowRun=0,lastMs=impactAt,lastHighMs=impactAt,previousLow=false,lowBurstCount=0,lowBurstActive=false;
 // The first frame after the deadline closes sampling but cannot retroactively invalidate the 350ms result.
 for(const s of post.slice(1).filter(s=>s.ms<=impactAt+observationMs)){
  if(s.m<2.5){
   lowRun=previousLow&&s.ms-lastMs<=50?lowRun+(s.ms-lastMs):0;
   // Two separate sustained low-g bursts after an impact indicate renewed
   // airborne/tumbling motion even when neither individual burst reaches 48ms.
   if(lowRun>=32&&!lowBurstActive){lowBurstCount++;lowBurstActive=true;}
  }else{lowRun=0;lowBurstActive=false;}
  previousLow=s.m<2.5;
  if(s.m>=HARD_IMPACT_MS2)return {ok:false,reason:'hard post-impact impact'};
  if(lowBurstCount>=2)return {ok:false,reason:'repeated post-impact low-g bursts'};
  if(lowRun>=48)quiet=true;
  if(s.m>16&&s.ms-lastHighMs>80)return {ok:false,reason:'separated post-impact spike'};
  // Repeated high-g contacts cannot remain one impact cluster indefinitely merely
  // because each pair is less than 80ms apart (couch bounce / tumbling).
  if(s.m>16&&s.ms-impactAt>120)return {ok:false,reason:'prolonged post-impact impacts'};
  if(quiet&&s.m>16)return {ok:false,reason:'re-impact after freefall'};
  if(s.m>16)lastHighMs=s.ms;
  lastMs=s.ms;
 }
 if(quiet)return {ok:false,reason:'renewed low-g after impact'};
 // Require actual near-gravity settling in the final 150ms. An uninterrupted
 // high-acceleration tumble must not qualify merely by having enough samples.
 const deadline=impactAt+observationMs;
 // Only evidence collected by the 350ms deadline may establish settling. The first
 // later sample closes the observation window, but must not retroactively prove a catch.
 const settling=post.filter(s=>s.ms>impactAt&&s.ms>=deadline-150&&s.ms<=deadline);
 let stableRun=0,stablePrevious=-Infinity;
 for(const s of settling){
  if(s.m>=7&&s.m<=13){stableRun=s.ms-stablePrevious<=50?stableRun+1:1;stablePrevious=s.ms;if(stableRun>=3)break;}
  else{stableRun=0;stablePrevious=-Infinity;}
 }
 if(stableRun<3)return {ok:false,reason:'no stable post-impact settling'};
 // Settling must persist through the end of the observed window. A brief
 // near-gravity interval followed by renewed tumbling is not a stable catch.
 let terminalRun=0,terminalPrevious=-Infinity;
 for(const s of settling){
  if(s.m>=7&&s.m<=13){terminalRun=s.ms-terminalPrevious<=50?terminalRun+1:1;terminalPrevious=s.ms;}
  else{terminalRun=0;terminalPrevious=-Infinity;}
 }
 if(terminalRun<3)return {ok:false,reason:'unstable at observation deadline'};
 // Do not infer a terminal catch from settling that ended well before the deadline.
 // The closing sample may arrive after the deadline and is not settling evidence.
 const lastSettling=settling.at(-1);
 if(!lastSettling||deadline-lastSettling.ms>50)return {ok:false,reason:'terminal settling evidence stale'};
 return {...candidate,observationMs,classification:'catch-like only'};
}

export function createMotionTrace(options={}){
  // Sensor initialization must reject malformed caller options predictably.
  if(!options||typeof options!=='object'||Array.isArray(options))throw Error('Invalid motion trace settings');
  const {maxSamples=1500}=options;
  if(!Number.isInteger(maxSamples)||maxSamples<1||maxSamples>100000)throw Error('Invalid motion trace capacity');
  const samples=[],accepted=[];let first=null,overflowed=false,corrupted=false,acceptedCount=0;
  return {samples,add(sample){
    if(!sample||typeof sample!=='object'||Array.isArray(sample)){corrupted=true;return false;}
    const {timestamp,magnitude,spin=0}=sample;
    if(!Number.isFinite(timestamp)||timestamp<0||timestamp>Number.MAX_SAFE_INTEGER||!Number.isFinite(magnitude)||magnitude<0||(!Number.isFinite(spin)||spin<0)){corrupted=true;return false;}
    if(samples.length>=maxSamples){overflowed=true;return false;}
    const origin=first===null?timestamp:first;
    const ms=Math.round(timestamp-origin);
    // Finite absolute timestamps can still overflow when subtracted. Never store
    // an infinite relative time or a rounded timestamp beyond safe integer precision.
    if(!Number.isSafeInteger(ms)||ms<0||(samples.length&&ms<=samples[samples.length-1].ms)){corrupted=true;return false;}
    if(first===null)first=timestamp;
    const point={ms,m:magnitude,spin};samples.push(point);accepted.push({...point});acceptedCount++;return true;
  },evaluate(){return overflowed||samples.length>maxSamples?{ok:false,reason:'motion trace capacity exceeded'}:corrupted||samples.length!==acceptedCount||samples.some((s,i)=>!s||typeof s!=='object'||Array.isArray(s)||s.ms!==accepted[i].ms||s.m!==accepted[i].m||s.spin!==accepted[i].spin)?{ok:false,reason:'invalid motion trace sample'}:replayObserved(accepted)},reset(){samples.length=0;accepted.length=0;first=null;overflowed=false;corrupted=false;acceptedCount=0}};
}
