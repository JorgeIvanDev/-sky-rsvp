/** CNIDARIA sonic identity: architecture only, ready for the founder's original sounds.
 *
 * Every cue below is a named moment in the experience. The experience calls cue(name) at the exact
 * beat; today no sound files exist, so cues are silent and only recorded. When original sounds are
 * composed, register(name, url) them (or ship a manifest) and they will play on the same beats,
 * already synchronized with the visuals. Sound is off until the player turns it on, and audio is
 * only unlocked by a deliberate tap (iOS requires a gesture).
 */

export const CUES = Object.freeze({
 'arrive.abyss':     'Cinematic opens: the dark abyss before Natas rises',
 'arrive.flip':      'Natas turns head over heels: cup becomes jellyfish',
 'arrive.heartbeat': 'The green heartbeat settles behind Natas',
 'arrive.menu':      'Start Game, Challenge a Friend and Options appear',
 'arrive.curtain':   'Matrix curtain after START',
 'play.ready':       'Stage enters; the toss is waiting for a deliberate tap',
 'play.arm':         'TAP TO ARM: engine stabilizing',
 'play.armed':       'Engine armed: toss now',
 'play.launch':      'Free fall detected',
 'play.landing':     'Impact: Natas reviews the landing',
 'play.denied':      'Motion permission refused',
 'result.reveal':    'Result screen enters; height counts up',
 'result.catch':     'Catch-like landing confirmed (sensor estimate)',
 'result.miss':      'Flight not verified',
 'result.record':    'Target met',
 'connect.incoming': 'A friend\'s dare or message arrives',
 'connect.sent':     'Dare or message handed to the share sheet',
 'meeting.verified': 'A real-world meeting is verified (future)'
});

export function createSoundscape({storage = safeStorage(), audioFactory = defaultAudioFactory} = {}){
 const sources = new Map(), played = [];
 let enabled = storage.get('cnidaria-sound') === 'on', unlocked = false, context = null;

 function register(name, url){
  if(!Object.prototype.hasOwnProperty.call(CUES, name)) throw Error('Unknown sound cue: ' + name);
  if(typeof url !== 'string' || !/^(\.\/|https:\/\/)/.test(url)) throw Error('Sound cues load from ./ or https:// only');
  sources.set(name, {url, buffer: null});
 }

 /** Call from a tap. Creates the audio context lazily, and only if any sound is registered. */
 function unlock(){
  unlocked = true;
  if(!context && sources.size && enabled) context = audioFactory();
  return unlocked;
 }

 function cue(name){
  if(!Object.prototype.hasOwnProperty.call(CUES, name)) return false;
  played.push({name, at: Date.now(), audible: false});
  if(played.length > 100) played.shift();
  const source = sources.get(name);
  if(!enabled || !unlocked || !source || !context) return true;
  played[played.length - 1].audible = true;
  try{ context.play(source); }catch{ /* a sound must never interrupt play */ }
  return true;
 }

 return {
  CUES, register, unlock, cue,
  get enabled(){ return enabled; },
  setEnabled(on){ enabled = !!on; storage.set('cnidaria-sound', enabled ? 'on' : 'off'); if(enabled && unlocked && sources.size && !context) context = audioFactory(); },
  get played(){ return played.slice(); },
  get registered(){ return [...sources.keys()]; }
 };
}

function safeStorage(){
 return {
  get(k){ try{ return globalThis.localStorage?.getItem(k) ?? null; }catch{ return null; } },
  set(k, v){ try{ globalThis.localStorage?.setItem(k, v); }catch{} }
 };
}

/** Minimal Web Audio player; replaced in tests. Fetches and decodes on first use of each cue. */
function defaultAudioFactory(){
 const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
 if(!AC) return null;
 const ctx = new AC();
 return {
  async play(source){
   if(!source.buffer){
    const response = await fetch(source.url);
    source.buffer = await ctx.decodeAudioData(await response.arrayBuffer());
   }
   const node = ctx.createBufferSource();
   node.buffer = source.buffer; node.connect(ctx.destination); node.start();
  }
 };
}
