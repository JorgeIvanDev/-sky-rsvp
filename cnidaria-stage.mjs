/** CNIDARIA stage: choreographs Play → Result → Connect on one screen for index.html.
 *
 * The original toss engine (index.html) is untouched in logic. This layer only:
 * - drives it through its public functions (enable, activate, disarm) from one deliberate button;
 * - listens to it (wrapped enable/activate/disarm/complete, and its status line) and turns those
 *   signals into events for the canonical state machine (cnidaria-experience.mjs);
 * - presents each state with a beginning, a duration and an end, and positions Natas per state.
 * If this module fails to load, the boot timeout reveals the classic page and the game still works.
 */
import {createExperience, TIMELINE, NATAS_STATUS} from './cnidaria-experience.mjs';
import {createSoundscape} from './cnidaria-sound.mjs';
import {encodeDare, decodeDare, headToHead} from './cnidaria-connect.mjs';
import {readIntent, withEstimate, saveIntent} from './cnidaria-intent.mjs';
import {normalizeGameResult} from './cnidaria-game-result.mjs';

const root = document.documentElement;
const route = root.getAttribute('data-route');
const $ = id => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
 get(k){ try{ return localStorage.getItem(k); }catch{ return null; } },
 set(k, v){ try{ localStorage.setItem(k, v); }catch{} },
 del(k){ try{ localStorage.removeItem(k); }catch{} }
};
const engine = () => ({
 sensor: typeof sensor !== 'undefined' ? sensor : false,           // eslint-disable-line no-undef
 state: typeof state !== 'undefined' ? state : 'off',              // eslint-disable-line no-undef
 outcome: typeof lastFlightOutcome !== 'undefined' ? lastFlightOutcome : null, // eslint-disable-line no-undef
 target: typeof target === 'function' ? target() : 5               // eslint-disable-line no-undef
});

// Debug mode keeps developer diagnostics out of ordinary play.
{
 const q = new URLSearchParams(location.search);
 if(q.get('debug') === '1') store.set('cnidaria-debug', '1');
 if(q.get('debug') === '0') store.del('cnidaria-debug');
 if(store.get('cnidaria-debug') === '1') root.classList.add('cn-debug');
}

if(route) boot();

function boot(){
 const xp = createExperience();
 const sound = createSoundscape();
 window.cnidariaExperience = {xp, sound};
 const ctx = xp.context;
 ctx.dare = null; ctx.permissionPending = false; ctx.postedOutcome = null;
 // A friend who opened a Gauntlet link and chose PLAY FIRST: keep the challenge through sign-in.
 ctx.intent = new URLSearchParams(location.search).get('intent') === 'gauntlet' ? readIntent(localStorage) : null;
 if(ctx.intent && ctx.intent.step !== 'play') ctx.intent = null;

 /* ---------- Build the stage ---------- */
 const stage = document.createElement('div');
 stage.id = 'cnStage';
 stage.setAttribute('role', 'region');
 stage.setAttribute('aria-label', 'CNIDARIA toss');
 stage.innerHTML = `
  <header class="cn-top"><span class="cn-wordmark">CNIDARIA</span><button type="button" class="cn-pill" id="cnMore">MORE</button></header>
  <div class="cn-natas-slot" aria-hidden="true"></div>
  <p class="cn-host" id="cnHost" aria-live="polite"></p>
  <div class="cn-context" id="cnContext" hidden></div>
  <div class="cn-readout"><div class="cn-kicker" id="cnKicker"></div><div class="cn-height" id="cnHeight">0.0</div><div class="cn-unit">FEET</div></div>
  <div class="cn-actions">
   <button type="button" class="cn-primary" id="cnArm">TAP TO ARM</button>
   <button type="button" class="cn-text" id="cnCancel" hidden>NOT NOW</button>
   <p class="cn-safety">Padded area · toss low · catch with both hands</p>
  </div>`;
 document.body.appendChild(stage);
 if(window.parent !== window) $('cnMore').hidden = true; // inside the Gauntlet frame: stay focused

 const sheet = document.createElement('div');
 sheet.id = 'cnSheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.hidden = true;
 sheet.innerHTML = '<div class="cn-card" id="cnCard"></div>';
 document.body.appendChild(sheet);

 const moreBar = document.createElement('nav');
 moreBar.id = 'cnMoreBar'; moreBar.setAttribute('aria-label', 'More');
 moreBar.innerHTML = `<button type="button" class="cn-pill cn-back" id="cnBack">◀ BACK TO PLAY</button>
  <a class="cn-pill" href="#leaderboard">🏆 HALL OF FAME</a><a class="cn-pill" href="#myInvites">📬 INVITATIONS</a>
  <a class="cn-pill" href="#inviteCreator">💌 CREATE INVITATION</a><button type="button" class="cn-pill" id="cnMoreMiss">💚 I MISS YOU</button>
  <a class="cn-pill cn-dev-only" href="#motionDiagnostics">⚙ DEVELOPER</a>`;
 document.body.prepend(moreBar);

 // Tag the classic engine panel and developer-only blocks so they never clutter play.
 $('status')?.closest('section')?.classList.add('cn-engine-panel');
 $('deniedNames')?.closest('details')?.classList.add('cn-dev-only');

 // Natas becomes a host: stop roaming, take deliberate positions per state.
 root.setAttribute('data-natas', 'host');

 /* ---------- Mirrors of engine readouts ---------- */
 const mirror = () => {
  $('cnHeight').textContent = $('height')?.textContent || '0.0';
  const t = engine().target;
  $('cnKicker').innerHTML = 'MAKE THE CUT · <b>' + t + ' FT</b>';
 };
 new MutationObserver(mirror).observe($('height'), {childList: true, characterData: true, subtree: true});
 mirror();

 /* ---------- Engine → experience events ---------- */
 const wrap = (name, after) => {
  const original = window[name];
  if(typeof original !== 'function') return;
  window[name] = function(...args){
   const result = original.apply(this, args);
   try{ after(result, args); }catch{}
   return result;
  };
 };
 wrap('activate', () => { if(engine().state === 'arming') xp.send('ARMING'); });
 wrap('disarm', () => { if(!ctx.permissionPending) xp.send('RESET'); });
 wrap('complete', () => { xp.send('RESULT', engine().outcome); });
 const statusEvents = {'ENGINE ARMED': 'ARMED', 'FLIGHT DETECTED': 'LAUNCH', 'IMPACT DETECTED · REVIEWING': 'IMPACT'};
 new MutationObserver(() => {
  const e = statusEvents[($('status')?.textContent || '').trim()];
  if(e) xp.send(e);
 }).observe($('status'), {childList: true, characterData: true, subtree: true});

 /* ---------- The one primary button ---------- */
 $('cnArm').addEventListener('click', () => {
  sound.unlock();
  if(!xp.can('ARM') && !xp.can('ARMING')) return;
  if(!engine().sensor){
   xp.send('ARM');
   ctx.permissionPending = true;
   // enable() must run inside this tap: iOS only shows the motion prompt for a user gesture.
   Promise.resolve(window.enable()).finally(() => {
    ctx.permissionPending = false;
    if(engine().sensor){ if(engine().state === 'arming') xp.send('ARMING'); }
    else xp.send('DENIED', $('detail')?.textContent || '');
   });
  }else{
   window.activate();
  }
 });
 $('cnCancel').addEventListener('click', () => { window.disarm(); });

 /* ---------- Presentation per state ---------- */
 const host = (text, think) => {
  const el = $('cnHost'); el.textContent = '';
  if(text) el.append(document.createTextNode(text));
  if(think){ const s = document.createElement('span'); s.className = 'cn-think'; s.textContent = (text ? ' ' : '') + think + '…'; el.append(s); }
 };
 const pose = p => root.setAttribute('data-natas-pose', p);
 const button = (label, disabled) => { const b = $('cnArm'); b.textContent = label; b.disabled = !!disabled; b.hidden = false; };
 let thinkIndex = 0;
 const nextThought = () => NATAS_STATUS[(thinkIndex++) % NATAS_STATUS.length];

 const views = {
  'play.idle'(){
   pose('host');
   const dare = ctx.dare;
   const context = $('cnContext');
   if(ctx.intent){ context.hidden = false; context.textContent = '⚔ YOUR FRIEND\u2019S GAUNTLET · PLAY FIRST'; }
   else if(dare){ context.hidden = false; context.textContent = dare.feet !== null ? '🎯 BEAT ' + (dare.from || 'YOUR FRIEND').toUpperCase() + ' · ' + dare.feet.toFixed(1) + ' FT' : '🎯 ' + (dare.from || 'A FRIEND').toUpperCase() + '’S DARE'; }
   else context.hidden = true;
   host('Toss it low. Catch it soft. I’m watching.');
   button('TAP TO ARM', false);
   $('cnCancel').hidden = true;
   sound.cue('play.ready');
  },
  'play.permission'(){ pose('host'); host('Tap Allow so I can feel the flight.'); button('ALLOW MOTION…', true); },
  'play.denied'(payload){
   pose('host');
   host('ACCESS DENIED, LOSER. No motion, no magic: allow Motion & Orientation for this site in Safari settings, then try again.');
   button('TRY AGAIN', false); sound.cue('play.denied');
  },
  'play.arming'(){ pose('focus'); host('Steady…', nextThought()); button('STEADY…', true); $('cnCancel').hidden = false; sound.cue('play.arm'); },
  'play.armed'(){ pose('focus'); host('Now. Straight up, both hands ready.'); button('TOSS NOW', true); $('cnCancel').hidden = false; sound.cue('play.armed'); },
  'play.flight'(){ pose('flight'); host('', nextThought()); $('cnCancel').hidden = true; sound.cue('play.launch'); },
  'play.landing'(){ pose('review'); host('', 'Converging'); sound.cue('play.landing'); },
  'result.reveal'(outcome){ pose('corner'); revealResult(outcome); },
  'result.ready'(){ pose($('result').scrollTop > 8 ? 'hidden' : 'corner'); const a = document.querySelector('.cn-result-actions'); if(a){ a.inert = false; a.querySelector('button:not([hidden])')?.focus({preventScroll: true}); } },
  'result.naming'(){ openNaming(); },
  'connect.incoming'(){ pose('hidden'); openIncoming(); },
  'connect.compose'(payload){ pose('hidden'); openCompose(payload || ctx.composeKind || 'dare'); },
  'connect.sent'(){ pose('hidden'); showSent(); },
  'more'(){ pose('hidden'); openMore(); }
 };

 xp.on(({from, to, payload}) => {
  stage.dataset.state = to;
  if(from === 'more' && to !== 'more') closeMore();
  if(from.startsWith('connect.') && !to.startsWith('connect.')) closeSheet();
  if(from.startsWith('result.') && !to.startsWith('result.')) closeResult();
  if(to === 'result.ready' && from === 'result.naming') closeNaming();
  views[to]?.(payload);
 });

 /* ---------- Result: beats with a beginning, duration and end ---------- */
 function revealResult(outcome){
  const result = $('result'), inner = result.querySelector('.inner');
  if(!inner) return xp.send('REVEALED');
  const parts = {
   b1: [$('verdict')],
   b2: [$('reason')],
   b3: [$('skill'), $('next'), ensureH2H(inner)],
   b4: [ensureActions(inner)]
  };
  for(const [cls, els] of Object.entries(parts)) for(const el of els) el?.classList.add('cn-' + cls);
  result.classList.remove('b1', 'b2', 'b3', 'b4');
  result.classList.add('cn-reveal');
  if(!result.dataset.cnScroll){ result.dataset.cnScroll = '1'; result.addEventListener('scroll', () => { if(xp.moment === 'result') pose(result.scrollTop > 8 ? 'hidden' : 'corner'); }, {passive: true}); }
  result.scrollTop = 0;
  const actions = inner.querySelector('.cn-result-actions');
  actions.inert = true;
  fillActions(outcome);
  sound.cue('result.reveal');
  const final = parseFloat($('finalHeight').textContent) || 0;
  if(reduced()){
   result.classList.add('b1', 'b2', 'b3', 'b4');
   xp.send('REVEALED'); return;
  }
  countUp($('finalHeight'), final, TIMELINE.result.countUp);
  const T = TIMELINE.result;
  xp.after(T.verdict, () => { result.classList.add('b1'); sound.cue(outcome?.catchDetected ? 'result.catch' : 'result.miss'); });
  xp.after(T.reason, () => result.classList.add('b2'));
  xp.after(T.detail, () => { result.classList.add('b3'); if(outcome && outcome.catchDetected && outcome.feet >= outcome.targetFeet) sound.cue('result.record'); });
  xp.after(T.actions, () => { result.classList.add('b4'); xp.send('REVEALED'); });
 }
 function countUp(el, to, ms){
  const start = performance.now(), visit = xp.visit;
  const step = now => {
   if(xp.visit !== visit && !xp.is('result.ready')) { el.textContent = to.toFixed(1); return; }
   const k = Math.min(1, (now - start) / ms), eased = 1 - Math.pow(1 - k, 3);
   el.textContent = (to * eased).toFixed(1);
   if(k < 1) requestAnimationFrame(step);
  };
  el.textContent = '0.0'; requestAnimationFrame(step);
 }
 function ensureH2H(inner){
  let el = inner.querySelector('.cn-h2h');
  if(!el){ el = document.createElement('p'); el.className = 'cn-h2h'; el.hidden = true; $('skill').after(el); }
  return el;
 }
 function ensureActions(inner){
  let box = inner.querySelector('.cn-result-actions');
  if(box) return box;
  box = document.createElement('div');
  box.className = 'cn-result-actions';
  box.innerHTML = `
   <button type="button" class="cn-primary" id="cnLockIn" hidden style="margin-bottom:10px">⚔ LOCK IN THIS SCORE</button>
   <button type="button" class="cn-secondary" id="cnChallenge">🎯 CHALLENGE A FRIEND</button>
   <button type="button" class="cn-secondary" id="cnMissFromResult" hidden>💚 SEND “I MISS YOU”</button>
   <button type="button" class="cn-secondary" id="cnName" hidden>🏆 PUT YOUR NAME ON THE HALL OF FAME</button>
   <div id="cnNameRow" hidden><div class="cn-name-row"><input id="cnNameInput" maxlength="24" minlength="2" autocomplete="nickname" placeholder="Name for the Hall of Fame" aria-label="Name for the Hall of Fame"><button type="button" class="cn-primary" id="cnNameSave" style="min-height:0;font-size:15px!important">SAVE</button></div></div>
   <p class="cn-note" id="cnBoardNote" hidden></p>
   <a class="cn-secondary" id="cnGauntletBack" hidden style="text-decoration:none">↩ RETURN TO GAUNTLET · REVIEW ESTIMATE</a>
   <a class="cn-text" id="cnBackToChallenge" hidden>BACK TO THE CHALLENGE</a>
   <button type="button" class="cn-text" id="cnResultMore">MORE</button>`;
  box.prepend($('again'));
  box.prepend(box.querySelector('#cnLockIn'));
  inner.append(box);
  $('again').addEventListener('click', () => { if($('again').textContent === 'TOSS AGAIN') xp.send('AGAIN'); });
  $('cnChallenge').addEventListener('click', () => { ctx.composeKind = 'dare'; xp.send('COMPOSE', 'dare'); });
  $('cnMissFromResult').addEventListener('click', () => { ctx.composeKind = 'miss'; xp.send('COMPOSE', 'miss'); });
  $('cnName').addEventListener('click', () => xp.send('NAME'));
  $('cnNameSave').addEventListener('click', saveName);
  $('cnNameInput').addEventListener('keydown', e => { if(e.key === 'Enter') saveName(); });
  $('cnResultMore').addEventListener('click', () => xp.send('MORE'));
  $('cnLockIn').addEventListener('click', () => {
   const outcome = engine().outcome, next = withEstimate(ctx.intent, normalizeGameResult(outcome), outcome?.feet);
   if(!next) return;
   saveIntent(localStorage, next);
   location.href = './direct-challenge.html?challenge=' + encodeURIComponent(ctx.intent.token) + '&resume=1';
  });
  return box;
 }
 function fillActions(outcome){
  const caught = !!outcome?.catchDetected, feet = Number(outcome?.feet) || 0;
  const named = ($('nickname')?.value || '').trim().length >= 2;
  $('again').textContent === 'CONTINUE TO RSVP' || ($('again').textContent = 'TOSS AGAIN');
  $('cnName').hidden = !(caught && !named && ctx.postedOutcome !== outcome);
  $('cnNameRow').hidden = true;
  const note = $('cnBoardNote');
  if(caught && named){ note.hidden = false; note.textContent = 'On the Hall of Fame as ' + $('nickname').value.trim() + ' (sensor estimate).'; }
  else note.hidden = true;
  const h2h = document.querySelector('.cn-h2h');
  if(ctx.dare){
   const r = headToHead(feet, caught, ctx.dare);
   h2h.hidden = false; h2h.textContent = r.scoreline;
   // In a dare the headline tells the dare's outcome; the solo target stays in the reason line.
   $('verdict').textContent = r.headline;
   $('result').classList.toggle('pass', r.outcome === 'win' || r.outcome === 'tie' || r.outcome === 'answered');
   $('result').classList.toggle('fail', !(r.outcome === 'win' || r.outcome === 'tie' || r.outcome === 'answered'));
   $('cnChallenge').textContent = ctx.dare.from ? '🎯 REMATCH ' + ctx.dare.from.toUpperCase() : '🎯 DARE THEM BACK';
   $('cnMissFromResult').hidden = false;
  }else{ h2h.hidden = true; $('cnChallenge').textContent = '🎯 CHALLENGE A FRIEND'; $('cnMissFromResult').hidden = true; }
  if(ctx.intent){
   const eligible = !!normalizeGameResult(outcome)?.eligibleForBetaReview;
   $('cnLockIn').hidden = !eligible;
   $('cnChallenge').hidden = true; $('cnName').hidden = true; $('cnMissFromResult').hidden = true;
   if(!eligible){ note.hidden = false; note.textContent = 'A catch-like landing with a settled hold is needed to lock in a Gauntlet score. Toss again.'; }
   const toChallenge = $('cnBackToChallenge'); toChallenge.hidden = false;
   toChallenge.href = './direct-challenge.html?challenge=' + encodeURIComponent(ctx.intent.token);
  }else{ $('cnLockIn').hidden = true; $('cnChallenge').hidden = false; }
  const back = $('gauntlet-return-link');
  $('cnGauntletBack').hidden = !back;
  if(back) $('cnGauntletBack').href = back.getAttribute('href');
 }
 function closeResult(){ $('result').classList.remove('cn-reveal', 'b1', 'b2', 'b3', 'b4'); }

 /* ---------- Name later: only to put a score on the Hall of Fame ---------- */
 function openNaming(){
  $('cnName').hidden = true; $('cnNameRow').hidden = false;
  const input = $('cnNameInput'); input.value = store.get('cnidariaNickname') || '';
  input.focus();
 }
 function closeNaming(){ $('cnNameRow').hidden = true; }
 async function saveName(){
  const name = $('cnNameInput').value.trim();
  const note = $('cnBoardNote');
  if(name.length < 2 || name.length > 24){ note.hidden = false; note.textContent = 'A name needs 2–24 characters. It will be public.'; return; }
  const outcome = engine().outcome;
  if(!outcome || ctx.postedOutcome === outcome){ xp.send('NAMED'); return; }
  ctx.postedOutcome = outcome;
  $('nickname').value = name;
  const pass = outcome.catchDetected && outcome.feet >= outcome.targetFeet;
  $('cnNameSave').disabled = true;
  let failed = false;
  try{ await window.submitScore(outcome.feet, outcome.targetFeet, outcome.catchDetected, pass); }catch{ failed = true; }
  $('cnNameSave').disabled = false;
  const status = $('boardStatus')?.textContent || '';
  failed = failed || /^Score not posted|^Unverified flight/.test(status);
  note.hidden = false;
  note.textContent = window.CNIDARIA_SANDBOX ? 'Preview mode: this is where ' + name + ' would join the Hall of Fame. Nothing is saved from previews.' : failed ? status || 'Could not post right now. Try again from MORE → Hall of Fame.' : 'On the Hall of Fame as ' + name + ' (sensor estimate, unverified).';
  xp.send('NAMED');
  $('cnName').hidden = true;
 }

 /* ---------- Connect: dares and "I miss you" ---------- */
 const card = $('cnCard');
 function openSheet(html){
  card.innerHTML = html;
  sheet.hidden = false;
  requestAnimationFrame(() => sheet.classList.add('cn-open'));
 }
 function closeSheet(){
  const fold = $('missYouMode');
  if(fold && card.contains(fold)) restoreMissComposer();
  sheet.classList.remove('cn-open');
  setTimeout(() => { if(!sheet.classList.contains('cn-open')) sheet.hidden = true; }, 340);
 }
 function openCompose(kind){
  if(kind === 'miss') return openMissComposer();
  const outcome = engine().outcome;
  const caught = !!outcome?.catchDetected, feet = caught ? Math.round(outcome.feet * 10) / 10 : null;
  openSheet(`<div class="cn-eyebrow">CONNECT</div><h2>${ctx.dare?.from ? 'Dare them back' : 'Dare a friend'}</h2>
   ${feet !== null ? `<div class="cn-bigscore">${feet.toFixed(1)} FT</div><p>Your toss is the bar to beat. Sensor estimate.</p>` : '<p>No catch this time — dare them to make the cut anyway.</p>'}
   <label for="cnDareFrom">YOUR NAME (OPTIONAL · YOUR FRIEND SEES IT)</label><input id="cnDareFrom" maxlength="40" autocomplete="nickname">
   <button type="button" class="cn-primary" id="cnSendDare" style="margin-top:16px">SEND DARE</button>
   <p class="cn-note" id="cnDareStatus"></p>
   <button type="button" class="cn-text" id="cnSheetBack">BACK</button>`);
  $('cnDareFrom').value = store.get('cnidaria-dare-from') || store.get('cnidariaNickname') || '';
  $('cnSendDare').addEventListener('click', () => sendDare(feet));
  $('cnSheetBack').addEventListener('click', () => xp.send('BACK'));
 }
 async function sendDare(feet){
  const from = $('cnDareFrom').value.trim().slice(0, 40);
  if(from) store.set('cnidaria-dare-from', from);
  const url = new URL(location.href); url.search = ''; url.hash = 'dare=' + encodeDare({v: 1, mode: 'dare', from, feet, at: Date.now()});
  const text = (from ? from + ' dares you' : 'I dare you') + (feet !== null ? ' to beat ' + feet.toFixed(1) + ' ft' : ' to make the cut') + ' on CNIDARIA. Toss low, catch soft. 💚';
  const status = $('cnDareStatus');
  try{
   if(navigator.share) await navigator.share({title: 'CNIDARIA dare', text, url: url.toString()});
   else { await navigator.clipboard.writeText(text + ' ' + url.toString()); status.textContent = 'Link copied. Paste it to your friend.'; }
   xp.send('SENT');
  }catch(e){
   if(e && e.name === 'AbortError') return;
   status.textContent = 'Sharing unavailable. Copy this link: ' + url.toString();
  }
 }
 function openMissComposer(){
  openSheet(`<div class="cn-eyebrow">CONNECT</div><h2>💚 I miss you</h2><p>No game needed. Send it the way it is.</p><div id="cnMissSlot"></div><button type="button" class="cn-text" id="cnSheetBack">BACK</button>`);
  const fold = $('missYouMode');
  if(fold){
   ctx.missHome = {parent: fold.parentNode, next: fold.nextSibling};
   $('cnMissSlot').append(fold);
   const details = $('connectionModeFold'); if(details) details.open = true;
   if(ctx.dare?.from && !$('missRecipient').value) $('missRecipient').value = ctx.dare.from;
   const markSent = () => setTimeout(() => { if(xp.is('connect.compose')) xp.send('SENT'); }, 700);
   $('missShare')?.addEventListener('click', markSent, {once: true});
   $('missCopy')?.addEventListener('click', markSent, {once: true});
  }
  $('cnSheetBack').addEventListener('click', () => xp.send('BACK'));
 }
 function restoreMissComposer(){
  const fold = $('missYouMode'), home = ctx.missHome;
  if(fold && home?.parent) home.parent.insertBefore(fold, home.next);
 }
 function showSent(){
  openSheet(`<div class="cn-eyebrow">SENT</div><h2>On its way.</h2><p><span class="cn-think" style="font-family:var(--cn-mono);color:var(--cn-mint)">Becoming…</span></p>
   <button type="button" class="cn-primary" id="cnSentDone">DONE</button>`);
  sound.cue('connect.sent');
  $('cnSentDone').addEventListener('click', () => xp.send('DONE'));
  xp.after(TIMELINE.connect.sentHold * 3, 'DONE');
 }
 function openIncoming(){
  sound.cue('connect.incoming');
  if(ctx.incoming === 'miss'){
   const from = $('missIncomingFrom')?.textContent || 'Someone misses you';
   const message = $('missIncomingMessage')?.textContent || '';
   openSheet(`<div class="cn-eyebrow">💚 SOMEONE MISSES YOU</div><h2 id="cnInFrom"></h2><p id="cnInMsg" style="white-space:pre-wrap"></p>
    <button type="button" class="cn-primary" id="cnReplyMiss">💚 SEND “MISS YOU TOO”</button>
    <button type="button" class="cn-secondary" id="cnAcceptDare">🎮 ACCEPT THE TOSS DARE</button>
    <p class="cn-note" id="cnReplyStatus"></p><button type="button" class="cn-text" id="cnNotNow">NOT NOW</button>`);
   $('cnInFrom').textContent = from; $('cnInMsg').textContent = message;
   $('cnReplyMiss').addEventListener('click', () => { $('missReply')?.click(); setTimeout(() => { $('cnReplyStatus').textContent = $('missReplyStatus')?.textContent || ''; }, 600); });
  }else{
   const d = ctx.dare;
   openSheet(`<div class="cn-eyebrow">🎯 YOU'VE BEEN DARED</div><h2 id="cnInFrom"></h2>
    ${d.feet !== null ? `<div class="cn-bigscore">${d.feet.toFixed(1)} FT</div><p>Beat it with a soft, controlled catch. No account needed.</p>` : '<p>Can you make the cut? No account needed.</p>'}
    <button type="button" class="cn-primary" id="cnAcceptDare">🎮 PLAY</button>
    <button type="button" class="cn-secondary" id="cnMissInstead">💚 SEND “I MISS YOU” INSTEAD</button>
    <button type="button" class="cn-text" id="cnNotNow">NOT NOW</button>`);
   $('cnInFrom').textContent = (d.from || 'A friend') + ' dares you';
   $('cnMissInstead').addEventListener('click', () => { ctx.composeKind = 'miss'; xp.send('COMPOSE', 'miss'); });
  }
  $('cnAcceptDare').addEventListener('click', () => xp.send('ACCEPT'));
  $('cnNotNow').addEventListener('click', () => { if(ctx.incoming === 'miss') ctx.dare = null; xp.send('DISMISS'); });
 }

 /* ---------- MORE: the library, preserved but out of the way ---------- */
 function openMore(){ const lang = $('cnidaria-language'); if(lang && lang.parentNode !== moreBar) moreBar.append(lang); root.classList.add('cn-more'); scrollTo({top: 0}); }
 function closeMore(){ root.classList.remove('cn-more'); scrollTo({top: 0}); }
 $('cnMore').addEventListener('click', () => xp.send('MORE'));
 $('cnBack').addEventListener('click', () => xp.send('BACK'));
 $('cnMoreMiss').addEventListener('click', () => { ctx.composeKind = 'miss'; xp.send('COMPOSE', 'miss'); });
 // Classic "play" shortcuts inside MORE return to the stage instead of scrolling to old controls.
 document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href="#gameAnchor"],#quickPlayButton,#missJump,#jumpChallenge');
  if(a && root.classList.contains('cn-more')){ e.preventDefault(); xp.send('PLAY'); }
 }, true);
 // A toss interrupted by backgrounding (engine resets itself) returns cleanly to ready.
 document.addEventListener('visibilitychange', () => { if(!document.hidden && xp.focused() && engine().state === 'off') xp.send('RESET'); });

 /* ---------- Enter the first moment ---------- */
 const hash = location.hash || '';
 if(route === 'incoming' && hash.startsWith('#dare=')){
  ctx.dare = decodeDare(hash.slice(6));
  ctx.incoming = 'dare';
  if(!ctx.dare){ ctx.incoming = null; }
 }else if(route === 'incoming' && hash.startsWith('#miss=')){
  ctx.incoming = $('missIncoming') && !$('missIncoming').classList.contains('hidden') ? 'miss' : null;
 }
 root.classList.add('stage-on');
 requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('cn-entered')));
 if(ctx.incoming) xp.send('INCOMING');
 else if(route === 'compose'){ ctx.composeKind = hash.includes('miss') ? 'miss' : 'dare'; xp.send('PLAY'); xp.send('COMPOSE', ctx.composeKind); }
 else xp.send('PLAY');
}
