// Connect journeys: dare A→B with head-to-head, and an independent "I miss you" round trip.
const {chromium,devices}=require('playwright');
const [base,out]=process.argv.slice(2);
const TOSS=async(p,feet,landing)=>p.evaluate(async([feet,landing])=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const send=(m,s)=>window.dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x:m,y:0,z:0},rotationRate:{alpha:s,beta:0,gamma:0},interval:16}));
 const f=[];for(let i=0;i<6;i++)f.push([9.8,0]);for(const v of [14,22,19])f.push([v,0]);const air=Math.sqrt(8*feet/3.28084/9.80665)*1000;for(let t=0;t<air;t+=16.7)f.push([0.5,300]);for(const v of ({hand:[8,24,45,62,48,30,18,12.5,11],couch:[42.75,264.16]})[landing])f.push([v,60]);for(let t=0;t<450;t+=16.7)f.push([9.8,4]);
 const t0=performance.now();for(let i=0;i<f.length;i++){while(performance.now()<t0+i*16.7)await sleep(1);send(...f[i])}},[feet,landing]);
(async()=>{
 const b=await chromium.launch();const log=[];
 const ctx=async name=>{const c=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:2,recordVideo:{dir:out+'/'+name,size:{width:390,height:664}}});
  await c.addInitScript(()=>{if(window.DeviceMotionEvent)DeviceMotionEvent.requestPermission=async()=>'granted';navigator.share=async d=>{window.__shared=d}});return c};
 const errorsOf=p=>{p.errs=[];p.on('pageerror',e=>p.errs.push(String(e)));return p};
 const state=p=>p.evaluate(()=>window.cnidariaExperience?.xp.state);
 // ---- A: plays, then dares a friend
 const A=await ctx('A');const a=errorsOf(await A.newPage());await a.goto(base+'/index.html?play=1');await a.waitForTimeout(700);
 await a.click('#cnArm');await a.waitForFunction(()=>window.cnidariaExperience.xp.state==='play.armed',null,{timeout:5000});
 await TOSS(a,4.0,'hand');await a.waitForFunction(()=>window.cnidariaExperience.xp.state==='result.ready',null,{timeout:6000});
 await a.click('#cnChallenge');await a.waitForTimeout(400);await a.fill('#cnDareFrom','Jorge');await a.screenshot({path:out+'/A1-dare-sheet.png'});
 await a.click('#cnSendDare');await a.waitForTimeout(500);await a.screenshot({path:out+'/A2-sent.png'});
 const shared=await a.evaluate(()=>window.__shared);log.push({A:{state:await state(a),sharedText:shared?.text,url:shared?.url?.replace(base,'BASE').slice(0,60)+'…',errors:a.errs}});
 // ---- B: opens the dare link, plays, sees head-to-head, answers with I miss you
 const B=await ctx('B');const bp=errorsOf(await B.newPage());await bp.goto(shared.url);await bp.waitForTimeout(900);
 await bp.screenshot({path:out+'/B1-incoming-dare.png'});log.push({B_incoming:{state:await state(bp),title:await bp.textContent('#cnInFrom')}});
 await bp.click('#cnAcceptDare');await bp.waitForTimeout(500);await bp.screenshot({path:out+'/B2-ready-with-dare.png'});
 log.push({B_ready:{state:await state(bp),context:await bp.textContent('#cnContext')}});
 await bp.click('#cnArm');await bp.waitForFunction(()=>window.cnidariaExperience.xp.state==='play.armed',null,{timeout:5000});
 await TOSS(bp,4.5,'hand');await bp.waitForFunction(()=>window.cnidariaExperience.xp.state==='result.ready',null,{timeout:6000});await bp.waitForTimeout(450);
 await bp.screenshot({path:out+'/B3-head-to-head.png'});
 log.push({B_result:{h2h:await bp.textContent('.cn-h2h'),rematch:await bp.textContent('#cnChallenge'),miss:await bp.isVisible('#cnMissFromResult')}});
 await bp.click('#cnMissFromResult');await bp.waitForTimeout(500);
 log.push({B_missComposer:{state:await state(bp),recipient:await bp.inputValue('#missRecipient')}});
 await bp.fill('#missSender','Mom');await bp.click('#missCreate');await bp.waitForTimeout(200);await bp.screenshot({path:out+'/B4-miss-composer.png'});
 const missLink=await bp.inputValue('#missLink');await bp.click('#missShare');await bp.waitForTimeout(1000);
 log.push({B_missSent:{state:await state(bp),errors:bp.errs}});
 // ---- C: receives "I miss you" and replies without playing
 const C=await ctx('C');const cp=errorsOf(await C.newPage());await cp.goto(missLink);await cp.waitForTimeout(900);
 await cp.screenshot({path:out+'/C1-incoming-miss.png'});
 log.push({C_incoming:{state:await state(cp),from:await cp.textContent('#cnInFrom'),msg:(await cp.textContent('#cnInMsg')).slice(0,60)}});
 await cp.click('#cnReplyMiss');await cp.waitForTimeout(900);log.push({C_reply:{shared:(await cp.evaluate(()=>window.__shared?.text||null)),status:await cp.textContent('#cnReplyStatus'),played:await cp.evaluate(()=>typeof challengeAttempted!=='undefined'&&challengeAttempted),errors:cp.errs}});
 // ---- D: independent composer from a direct link (no game)
 const D=await ctx('D');const dp=errorsOf(await D.newPage());await dp.goto(base+'/index.html#compose=miss');await dp.waitForTimeout(900);
 await dp.screenshot({path:out+'/D1-compose-direct.png'});log.push({D:{state:await state(dp),composer:await dp.isVisible('#missSender'),errors:dp.errs}});
 for(const c of [A,B,C,D])await c.close();await b.close();console.log(JSON.stringify(log,null,1));
})().catch(e=>{console.error(e);process.exit(1)});
