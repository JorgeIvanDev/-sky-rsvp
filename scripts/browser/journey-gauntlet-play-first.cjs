// Friend plays before signing in; sign-in preserves score, challenge and intent.
// Production-identical origin (local files) + fully mocked backend: nothing reaches real data.
const {chromium,devices}=require('playwright');const fs=require('fs');const path=require('path');
const [repo,out]=process.argv.slice(2);
const ORIGIN='https://jorgeivandev.github.io/-sky-rsvp/';const TOKEN='FriendToken_ABCDEFGH1234';
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
(async()=>{
 const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:2,recordVideo:{dir:out,size:{width:390,height:664}}});
 await c.addInitScript(()=>{if(window.DeviceMotionEvent)DeviceMotionEvent.requestPermission=async()=>'granted';window.__statusLog=[];document.addEventListener('DOMContentLoaded',()=>{for(const id of ['status','invite-status']){const el=document.getElementById(id);if(el)new MutationObserver(()=>window.__statusLog.push(id+': '+el.textContent)).observe(el,{childList:true,characterData:true,subtree:true})}})});
 const backend={accepted:false,submits:[],calls:[]};
 await c.route(ORIGIN+'**',r=>{const u=new URL(r.request().url());const f=path.join(repo,decodeURIComponent(u.pathname.replace('/-sky-rsvp/',''))||'index.html');if(!fs.existsSync(f))return r.fulfill({status:404,body:''});r.fulfill({status:200,body:fs.readFileSync(f),contentType:types[path.extname(f)]||'application/octet-stream'})});
 await c.route('https://hwkxuczipnaqzhbnaurw.supabase.co/**',async r=>{const req=r.request(),u=new URL(req.url()),auth=req.headers()['authorization']||'';backend.calls.push(req.method()+' '+u.pathname);
  const json=(body,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(u.pathname==='/auth/v1/authorize'){const back=new URL(u.searchParams.get('redirect_to'));back.hash='access_token=mock-access&refresh_token=mock-refresh&expires_in=3600&token_type=bearer';/* client-side redirect: Playwright does not intercept requests after an HTTP redirect */return r.fulfill({status:200,contentType:'text/html',body:'<script>location.replace('+JSON.stringify(back.toString())+')</script>'})}
  if(u.pathname==='/auth/v1/user')return auth.includes('mock-access')?json({id:'friend-1',email:'friend@example.com'}):json({msg:'no session'},401);
  if(u.pathname.endsWith('/rpc/cnt_preview_direct_challenge'))return json([{challenge_title:'Best toss wins',challenge_expires_at:new Date(Date.now()+86400000).toISOString()}]);
  if(u.pathname.endsWith('/rpc/cnt_respond_direct_challenge')){backend.accepted=true;return json([{challenge_status:'accepted'}])}
  if(u.pathname.endsWith('/rpc/cnt_submit_direct_toss')){backend.submits.push(JSON.parse(req.postData()||'{}'));return json([{result:'waiting'}])}
  if(u.pathname.endsWith('/cnt_direct_challenges'))return json(backend.accepted?[{id:'11111111-2222-3333-4444-555555555555',title:'Best toss wins',status:'accepted',expires_at:new Date(Date.now()+86400000).toISOString(),created_at:new Date().toISOString()}]:[]);
  if(u.pathname.endsWith('/cnidaria_scores'))return json(null,201);
  return json([]);});
 c.on('request',r=>{if(r.url().startsWith(ORIGIN)&&r.isNavigationRequest())backend.calls.push('DOC '+new URL(r.url()).pathname)});
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('dialog',d=>d.dismiss());
 const log=[];const shot=async n=>p.screenshot({path:`${out}/${n}.png`});
 // 1. Friend opens the challenge link, signed out
 await p.goto(ORIGIN+'direct-challenge.html?challenge='+TOKEN);await p.waitForTimeout(400);
 log.push({intro:await p.evaluate(()=>!document.getElementById('abyss-intro').hidden)});
 await p.waitForTimeout(1700);log.push({introAutoAdvanced:await p.evaluate(()=>document.getElementById('abyss-intro').hidden)});
 await p.evaluate(()=>document.getElementById('incoming').scrollIntoView({block:'center'}));await shot('G1-signed-out-card');
 log.push({card:await p.textContent('#details'),playFirst:await p.isVisible('#play-first')});
 // 2. PLAY FIRST → stage with the Gauntlet banner
 await Promise.all([p.waitForURL(/index\.html\?play=1&intent=gauntlet/),p.click('#play-first')]);await p.waitForTimeout(800);
 log.push({stage:await p.evaluate(()=>window.cnidariaExperience?.xp.state),banner:await p.textContent('#cnContext')});await shot('G2-stage-gauntlet');
 // 3. Toss
 await p.click('#cnArm');await p.waitForFunction(()=>window.cnidariaExperience.xp.state==='play.armed',null,{timeout:5000});
 await p.evaluate(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const send=(m,s)=>window.dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x:m,y:0,z:0},rotationRate:{alpha:s,beta:0,gamma:0},interval:16}));const f=[];for(let i=0;i<6;i++)f.push([9.8,0]);for(const v of [14,22,19])f.push([v,0]);const air=Math.sqrt(8*4.2/3.28084/9.80665)*1000;for(let t=0;t<air;t+=16.7)f.push([0.5,300]);for(const v of [8,24,45,62,48,30,18,12.5,11])f.push([v,60]);for(let t=0;t<450;t+=16.7)f.push([9.8,4]);const t0=performance.now();for(let i=0;i<f.length;i++){while(performance.now()<t0+i*16.7)await sleep(1);send(...f[i])}});
 await p.waitForFunction(()=>window.cnidariaExperience.xp.state==='result.ready',null,{timeout:6000});await p.waitForTimeout(450);await shot('G3-result-lock-in');
 log.push({lockIn:await p.isVisible('#cnLockIn'),challengeHidden:!(await p.isVisible('#cnChallenge'))});
 // 4. LOCK IN → back to the challenge, still signed out, score saved
 await Promise.all([p.waitForURL(/direct-challenge\.html\?challenge=.*resume=1/),p.click('#cnLockIn')]);await p.waitForTimeout(900);
 await p.evaluate(()=>document.getElementById('incoming').scrollIntoView({block:'center'}));await shot('G4-saved-sign-in');
 log.push({saved:await p.textContent('#details'),intentStep:await p.evaluate(()=>JSON.parse(localStorage.getItem('cnidaria-intent-v1')).step)});
 // 5. Sign in (mocked Google) → back signed in with the intent intact
 await Promise.all([p.waitForURL(/direct-challenge\.html\?challenge=.*resume=1/,{timeout:10000}),p.click('#lock-in-signin')]);await p.waitForTimeout(1500);
 log.push({afterSignIn:{identity:await p.textContent('#identity'),resumeVisible:await p.isVisible('#resume-score'),status:await p.textContent('#invite-status')}});
 await p.evaluate(()=>document.getElementById('incoming').scrollIntoView({block:'center'}));await shot('G5-signed-in-resume');
 // 6. ACCEPT & REVIEW → accepted, estimate prefilled, explicit submit still required
 await p.click('#resume-score');await p.waitForTimeout(1500);
 log.push({afterAccept:{accepted:backend.accepted,airtime:await p.inputValue('#airtime'),caught:await p.isChecked('#caught'),intentCleared:await p.evaluate(()=>localStorage.getItem('cnidaria-intent-v1')===null),submitsBeforeTap:backend.submits.length,note:await p.textContent('#motion-estimate-note')}});
 await p.evaluate(()=>document.getElementById('play').scrollIntoView({block:'center'}));await shot('G6-review-prefilled');
 await p.click('#submit-toss');await p.waitForTimeout(1200);
 log.push({submitted:backend.submits,errors:errs});
 console.log(JSON.stringify(log,null,1));await c.close();await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
