// Read-only browser verification of PLAY NOW, Gauntlet, leaderboard, invitations and sharing.
// All non-GET requests to the production backend are blocked so nothing is written.
const {chromium,devices}=require('playwright');const fs=require('fs');
const [base,out]=process.argv.slice(2);const R={};
(async()=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:1});
 await ctx.addInitScript(()=>{if(window.DeviceMotionEvent)DeviceMotionEvent.requestPermission=async()=>'granted'});
 const writes=[];
 await ctx.route('https://hwkxuczipnaqzhbnaurw.supabase.co/**',r=>{const m=r.request().method();if(m==='GET'||m==='HEAD'||m==='OPTIONS')return r.continue();writes.push(m+' '+r.request().url().replace(/\?.*/,''));return r.fulfill({status:403,body:'{"blocked":"verification is read-only"}',contentType:'application/json'})});
 const page=async()=>{const p=await ctx.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(String(e).slice(0,200)));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|403/.test(m.text()))p.errors.push(m.text().slice(0,200))});return p};
 // 1. Every HTML page loads without JavaScript errors
 R.pageErrors={};
 for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.html')&&!f.startsWith('_'))){const p=await page();await p.goto(base+'/'+f+(f==='index.html'?'?play=1':''),{waitUntil:'load'}).catch(e=>p.errors.push('load: '+e.message));await p.waitForTimeout(1200);R.pageErrors[f]=p.errors;await p.close()}
 // 2. Signed-out Gauntlet: PLAY NOW before sign-in, opens the original engine top-level
 {const p=await page();await p.goto(base+'/direct-challenge.html');await p.waitForTimeout(2500);
  R.gauntlet=await p.evaluate(()=>{const play=[...document.querySelectorAll('a')].find(a=>/PLAY NOW/.test(a.textContent));const signin=document.getElementById('friend-signin');return {playNowHref:play?.getAttribute('href'),playNowBeforeSignin:!!(play&&signin&&(play.compareDocumentPosition(signin)&Node.DOCUMENT_POSITION_FOLLOWING)),identity:document.getElementById('identity')?.textContent,soloTitle:document.getElementById('play-title')?.textContent,inlineButton:!!document.getElementById('play-inline-engine')}});
  await p.screenshot({path:out+'/gauntlet-signed-out.png'});
  await p.click('#play-inline-engine');await p.waitForTimeout(2500);
  R.gauntlet.inlineEngine=await p.evaluate(()=>{const f=document.getElementById('inline-toss-frame');let inner=null;try{inner={url:f.contentWindow.location.pathname+f.contentWindow.location.search,hasEngine:!!f.contentDocument.getElementById('activate'),hasPermission:!!f.contentDocument.getElementById('permission')}}catch(e){inner=String(e)}return {shellVisible:!document.getElementById('inline-engine-shell').hidden,src:f.getAttribute('src'),inner}});
  await p.screenshot({path:out+'/gauntlet-inline-engine.png'});
  await p.goto(base+'/direct-challenge.html');await p.waitForTimeout(800);
  await Promise.all([p.waitForURL(/index\.html\?play=1/,{timeout:8000}),p.click('a.cta[href="./index.html?play=1"] >> nth=0')]);await p.waitForTimeout(1500);
  R.gauntlet.playNowLanding=await p.evaluate(()=>({url:location.pathname+location.search,enableMotion:!!document.getElementById('permission'),activate:!!document.getElementById('activate'),titleRedirected:location.pathname.endsWith('title.html')}));
  await p.screenshot({path:out+'/play-now-landing.png'});R.gauntlet.errors=p.errors;await p.close()}
 // 3. Live Hall of Fame (read-only GET) and failure fallback
 {const p=await page();await p.goto(base+'/index.html?play=1#leaderboard');await p.waitForFunction(()=>!/Connecting|Loading/i.test(document.getElementById('boardStatus')?.textContent||'Loading'),null,{timeout:15000}).catch(()=>{});
  R.leaderboard=await p.evaluate(()=>({status:document.getElementById('boardStatus').textContent,rows:document.querySelectorAll('#boardList li,#moreBoardList li').length,top3:[...document.querySelectorAll('#boardList li')].slice(0,3).map(li=>li.textContent)}));
  await p.evaluate(()=>document.getElementById('leaderboard').scrollIntoView());await p.screenshot({path:out+'/leaderboard-live.png'});await p.close();
  const q=await ctx.newPage();await q.route('**/cnidaria_leaderboard**',r=>r.abort());await q.goto(base+'/index.html?play=1#leaderboard');await q.waitForTimeout(4000);
  R.leaderboard.offline=await q.evaluate(()=>({status:document.getElementById('boardStatus').textContent,retry:!!document.getElementById('refreshBoard')}));await q.close()}
 // 4. Challenge links and invitation previews (signed out)
 {const p=await page();await p.goto(base+'/direct-challenge.html?preview=1');await p.waitForTimeout(1500);
  R.invitePreview=await p.evaluate(()=>({intro:!document.getElementById('abyss-intro').hidden,incomingVisible:!document.getElementById('incoming').hidden,details:document.getElementById('details')?.textContent.slice(0,120)}));
  if(R.invitePreview.intro){await p.click('#abyss-reveal').catch(()=>{});await p.waitForTimeout(800)}
  R.invitePreview.afterReveal=await p.evaluate(()=>({incomingVisible:!document.getElementById('incoming').hidden,heading:document.querySelector('#incoming h2')?.textContent,demoTag:document.querySelector('#incoming .demo-tag')?.textContent||null}));
  await p.screenshot({path:out+'/invitation-preview.png'});
  await p.goto(base+'/direct-challenge.html?challenge=ZZZZZZZZZZZZZZZZZZZZ');await p.waitForTimeout(2500);
  R.challengeLink=await p.evaluate(()=>({intro:!document.getElementById('abyss-intro').hidden,heading:document.querySelector('#abyss-intro h2')?.textContent}));
  if(R.challengeLink.intro){await p.click('#abyss-reveal').catch(()=>{});await p.waitForTimeout(2000)}
  R.challengeLink.after=await p.evaluate(()=>({incoming:!document.getElementById('incoming').hidden,details:document.getElementById('details')?.textContent.slice(0,160),status:document.getElementById('invite-status')?.textContent.slice(0,160),identity:document.getElementById('identity')?.textContent}));
  await p.screenshot({path:out+'/challenge-link-signed-out.png'});R.challengeLink.errors=p.errors;await p.close()}
 // 5. "I miss you" link creation and incoming reply (client-side only)
 {const p=await page();await p.goto(base+'/index.html?play=1');await p.waitForTimeout(1200);
  R.missYou=await p.evaluate(()=>{const ids=['missName','missCreate','missLink','missCopy','missShare','missIncoming','missReply'].filter(id=>document.getElementById(id));return {ids}});
  await p.close()}
 R.blockedWrites=writes;
 console.log(JSON.stringify(R,null,1));await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
