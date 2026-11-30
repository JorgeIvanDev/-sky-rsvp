/** CNIDARIA journey intent: lets a friend play before signing in without losing anything.
 *
 * Founder requirement (2026-11-30): friends can play before signing in, and authentication must
 * preserve their score, the challenge and their original intent. The intent lives in localStorage
 * (it survives the Google OAuth round trip even where Safari drops sessionStorage) and holds only:
 * the challenge token, which step the friend was on, and the engine's own sensor estimate.
 * Nothing personal. Submitting still needs the friend's explicit tap after sign-in.
 */
export const INTENT_KEY = 'cnidaria-intent-v1';
export const INTENT_TTL_MS = 24 * 60 * 60 * 1000;   // a pending challenge intent
export const ESTIMATE_TTL_MS = 2 * 60 * 60 * 1000;  // a saved toss: covers slow sign-ins, not next week
const TOKEN = /^[A-Za-z0-9_-]{16,256}$/;

export function makeIntent(token, now = Date.now()){
 if(!TOKEN.test(String(token))) return null;
 return {v: 1, type: 'gauntlet', token, created: now, step: 'play'};
}

/** Attach the engine's normalized result (cnidaria-game-result.mjs) when it is eligible for review. */
export function withEstimate(intent, result, feet, now = Date.now()){
 if(!intent || !result || result.eligibleForBetaReview !== true || result.handCatchVerified !== false) return null;
 return {...intent, step: 'submit', estimate: {
  estimatedMs: result.estimatedAirtimeMs, catchLike: true, handCatchVerified: false,
  postImpactCoverage: result.postImpactCoverage, feet: Math.round(Number(feet) * 10) / 10, at: now
 }};
}

export function validIntent(x, now = Date.now(), token = null){
 if(!x || typeof x !== 'object' || x.v !== 1 || x.type !== 'gauntlet' || !TOKEN.test(String(x.token))) return null;
 if(token !== null && x.token !== token) return null;
 if(!Number.isFinite(x.created) || x.created > now || now - x.created > INTENT_TTL_MS) return null;
 if(x.step === 'play') return {v: 1, type: 'gauntlet', token: x.token, created: x.created, step: 'play'};
 if(x.step !== 'submit') return null;
 const e = x.estimate;
 if(!e || e.catchLike !== true || e.handCatchVerified !== false || e.postImpactCoverage !== 'observed_350ms') return null;
 if(!Number.isInteger(e.estimatedMs) || e.estimatedMs < 100 || e.estimatedMs > 15000) return null;
 if(!Number.isFinite(e.feet) || e.feet <= 0 || e.feet > 30) return null;
 if(!Number.isFinite(e.at) || e.at > now || now - e.at > ESTIMATE_TTL_MS) return null;
 return {v: 1, type: 'gauntlet', token: x.token, created: x.created, step: 'submit', estimate: {...e}};
}

export function readIntent(storage, now = Date.now(), token = null){
 try{ return validIntent(JSON.parse(storage.getItem(INTENT_KEY) || 'null'), now, token); }catch{ return null; }
}
export function saveIntent(storage, intent){
 try{ storage.setItem(INTENT_KEY, JSON.stringify(intent)); return true; }catch{ return false; }
}
export function clearIntent(storage){
 try{ storage.removeItem(INTENT_KEY); }catch{}
}
