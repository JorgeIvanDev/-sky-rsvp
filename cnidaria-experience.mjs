/** CNIDARIA experience state machine: the single authority for what the player sees and when.
 *
 * Four moments: ARRIVE → PLAY → RESULT → CONNECT. Every state has a deliberate beginning (enter),
 * duration (timers bound to that state) and conclusion (exit cancels its timers). The toss engine in
 * index.html keeps its own physics state; it reports events here, and this chart decides presentation.
 *
 * Guarantees:
 * - Run-to-completion: events sent while a transition is running are queued, never interleaved.
 * - Unknown or out-of-order events are ignored (returns false), so duplicate taps, stale engine
 *   callbacks and late timers cannot start a second transition or resurrect an old state.
 * - Timers created with after() belong to one state visit and are cancelled when it ends.
 * - Overlays (More, sheets) can only open where the chart allows, and block primary actions.
 */

export const MOMENTS = Object.freeze(['arrive','play','result','connect']);

/** state → { event: nextState }. `*` events apply from every state. */
export const CHART = Object.freeze({
 'boot':              {ARRIVE:'arrive.cinematic', PLAY:'play.idle', INCOMING:'connect.incoming', COMPOSE:'connect.compose', MORE:'more'},
 'arrive.cinematic':  {MENU:'arrive.menu', SKIP:'arrive.menu', START:'arrive.leaving'},
 'arrive.menu':       {START:'arrive.leaving', COMPOSE:'connect.compose', MORE:'more'},
 'arrive.leaving':    {PLAY:'play.idle'},
 'play.idle':         {ARM:'play.permission', ARMING:'play.arming', COMPOSE:'connect.compose', MORE:'more', INCOMING:'connect.incoming'},
 'play.permission':   {ARMING:'play.arming', DENIED:'play.denied', RESET:'play.idle'},
 'play.denied':       {ARM:'play.permission', RESET:'play.idle', MORE:'more', COMPOSE:'connect.compose'},
 'play.arming':       {ARMED:'play.armed', RESET:'play.idle', RESULT:'result.reveal'},
 'play.armed':        {LAUNCH:'play.flight', RESET:'play.idle', RESULT:'result.reveal'},
 'play.flight':       {IMPACT:'play.landing', RESULT:'result.reveal', RESET:'play.idle'},
 'play.landing':      {RESULT:'result.reveal', RESET:'play.idle'},
 'result.reveal':     {REVEALED:'result.ready'},
 'result.ready':      {AGAIN:'play.idle', COMPOSE:'connect.compose', MORE:'more', NAME:'result.naming'},
 'result.naming':     {NAMED:'result.ready', CANCEL:'result.ready'},
 'connect.incoming':  {ACCEPT:'play.idle', COMPOSE:'connect.compose', DISMISS:'play.idle', MORE:'more'},
 'connect.compose':   {SENT:'connect.sent', BACK:'@return', MORE:'more'},
 'connect.sent':      {DONE:'@return', AGAIN:'play.idle', COMPOSE:'connect.compose'},
 'more':              {BACK:'@return', PLAY:'play.idle', COMPOSE:'connect.compose', INCOMING:'connect.incoming'}
});

/** States where the player may start the next primary action. */
export const RESTING = Object.freeze(new Set(['arrive.menu','play.idle','play.denied','result.ready','connect.incoming','connect.sent']));

/** States during which nothing else may cover the screen (no overlays, no Natas wandering). */
export const FOCUSED = Object.freeze(new Set(['play.arming','play.armed','play.flight','play.landing','result.reveal']));

export const momentOf = state => state.split('.')[0] === 'more' ? 'more' : state.split('.')[0];

export function createExperience({chart = CHART, initial = 'boot', setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = id => clearTimeout(id), historyLimit = 40} = {}){
 let state = initial, visit = 0, busy = false;
 const queue = [], listeners = new Set(), timers = new Set(), history = [], returnStack = [];
 const context = {};

 const resolve = (from, event) => {
  const row = chart[from];
  if(!row || !Object.prototype.hasOwnProperty.call(row, event)) return null;
  let to = row[event];
  if(to === '@return') to = returnStack.length ? returnStack[returnStack.length - 1] : 'play.idle';
  return to;
 };

 function clearVisitTimers(){
  for(const t of timers) clearTimer(t.id);
  timers.clear();
 }

 function apply(event, payload){
  const from = state, to = resolve(from, event);
  if(to === null) return false;
  // Overlays remember where to return; returning pops.
  if(chart[from][event] === '@return') returnStack.pop();
  else if((to === 'more' || to === 'connect.compose') && from !== 'more' && from !== 'connect.compose' && from !== 'connect.sent') returnStack.push(from);
  else if(!(to === 'connect.sent' || to === 'more' || to === 'connect.compose')) returnStack.length = 0;
  clearVisitTimers();
  state = to; visit++;
  const entry = {from, to, event, at: Date.now()};
  history.push(entry); if(history.length > historyLimit) history.shift();
  for(const fn of [...listeners]){
   try{ fn({...entry, payload, context, moment: momentOf(to)}); }catch(error){ /* a broken view must never break the machine */ }
  }
  return true;
 }

 function send(event, payload){
  if(busy){ queue.push([event, payload]); return 'queued'; }
  busy = true;
  let result;
  try{
   result = apply(event, payload);
   while(queue.length){ const [e, p] = queue.shift(); apply(e, p); }
  }finally{ busy = false; }
  return result;
 }

 /** Run `action` (an event name or function) after `ms`, only if this exact state visit is still current. */
 function after(ms, action){
  const owner = visit;
  const record = {id: null};
  record.id = setTimer(() => {
   timers.delete(record);
   if(owner !== visit) return;
   if(typeof action === 'function') action(); else send(action);
  }, ms);
  timers.add(record);
  return record;
 }

 return {
  get state(){ return state; },
  get moment(){ return momentOf(state); },
  get history(){ return history.slice(); },
  get visit(){ return visit; },
  context,
  can: event => resolve(state, event) !== null,
  is: (...states) => states.includes(state),
  resting: () => RESTING.has(state),
  focused: () => FOCUSED.has(state),
  send, after,
  on(fn){ listeners.add(fn); return () => listeners.delete(fn); },
  pendingTimers: () => timers.size
 };
}

/** Natas's thinking vocabulary (founder-provided, 2026-11-24). Used only for in-between beats. */
export const NATAS_STATUS = Object.freeze(['Extrapolating','Entangling','Synapsing','Actualizing','Materializing','Converging','Resonating','Becoming']);

/** One canonical timeline for presentation beats, in milliseconds from entering the state. */
export const TIMELINE = Object.freeze({
 arrive: Object.freeze({flipLong:7450, faceLong:8500, menuLong:10800, flipShort:3950, faceShort:4900, menuShort:5800, curtain:2700}),
 play: Object.freeze({stageEnter:420, armingSettle:1200}),
 result: Object.freeze({countUp:650, verdict:700, reason:1000, detail:1300, actions:1650}),
 connect: Object.freeze({sheetEnter:320, sentHold:1800})
});
