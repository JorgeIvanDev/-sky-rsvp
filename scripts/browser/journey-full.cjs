// One continuous recorded journey: Arrive → Play → Result → Connect → Play again; then a returning visit.
const {chromium,devices}=require('playwright');
const [base,out]=process.argv.slice(2);
(async()=>{
 const b=await chromium.launch();
 const c=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:2,recordVideo:{dir:out,size:{width:390,height:664}}});
 await c.addInitScript(()=>{if(window.DeviceMotionEvent)DeviceMotionEvent.requestPermission=async()=>'granted';navigator.share=async d=>{window.__shared=d}});
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
 const t0=Date.now();const marks=[];const mark=async(name,shot=true)=>{marks.push({t:((Date.now()-t0)/1000).toFixed(1),name,url:p.url().replace(base,''),state:await p.evaluate(()=>window.cnidariaExperience?.xp.state||document.body.className).catch(()=>'nav')});if(shot)await p.screenshot({path:`${out}/${String(marks.length).padStart(2,'0')}-${name}.png`})};
 await p.goto(base+'/title.html');await mark('arrive-abyss');
 await p.waitForTimeout(4200);await mark('arrive-cup-rising');
 await p.waitForFunction(()=>document.querySelector('.natas-flip').classList.contains('is-flipped'),null,{timeout:12000});await p.waitForTimeout(250);await mark('arrive-flip');
 await p.waitForFunction(()=>document.body.classList.contains('intro-complete'),null,{timeout:12000});await p.waitForTimeout(600);await mark('arrive-menu');
 await p.click('#start');await p.waitForTimeout(900);await mark('arrive-curtain');
 await p.waitForURL(/index\.html\?play=1/,{timeout:8000});await p.waitForTimeout(200);await mark('play-stage-enter');
 await p.waitForTimeout(600);await mark('play-ready');
 await p.click('#cnArm');await p.waitForFunction(()=>window.cnidariaExperience.xp.state==='play.armed',null,{timeout:5000});await mark('play-armed');
 const toss=p.evaluate(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const send=(m,s)=>window.dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x:m,y:0,z:0},rotationRate:{alpha:s,beta:0,gamma:0},interval:16}));const f=[];for(let i=0;i<6;i++)f.push([9.8,0]);for(const v of [14,22,19])f.push([v,0]);const air=Math.sqrt(8*5.2/3.28084/9.80665)*1000;for(let t=0;t<air;t+=16.7)f.push([0.5,360]);for(const v of [8,24,45,62,48,30,18,12.5,11])f.push([v,72]);for(let t=0;t<450;t+=16.7)f.push([9.8,4]);const t0=performance.now();for(let i=0;i<f.length;i++){while(performance.now()<t0+i*16.7)await sleep(1);send(...f[i])}});
 await p.waitForFunction(()=>window.cnidariaExperience.xp.state==='play.flight',null,{timeout:5000});await mark('play-flight');
 await toss;await p.waitForTimeout(150);await mark('result-reveal');
 await p.waitForFunction(()=>window.cnidariaExperience.xp.state==='result.ready',null,{timeout:5000});await p.waitForTimeout(450);await mark('result-ready');
 await p.click('#cnChallenge');await p.waitForTimeout(450);await mark('connect-dare');
 await p.click('#cnSendDare');await p.waitForTimeout(500);await mark('connect-sent');
 await p.click('#cnSentDone');await p.waitForTimeout(450);await mark('result-again');
 await p.click('#again');await p.waitForTimeout(550);await mark('play-ready-again');
 const history=await p.evaluate(()=>window.cnidariaExperience.xp.history.map(h=>h.to).join(' → '));
 // Returning visit: short intro
 const r0=Date.now();await p.goto(base+'/title.html');await p.waitForFunction(()=>document.body.classList.contains('intro-complete'),null,{timeout:12000});
 const returningMenuAt=((Date.now()-r0)/1000).toFixed(1);const shortClass=await p.evaluate(()=>document.body.classList.contains('short'));
 await mark('returning-menu');
 console.log(JSON.stringify({marks,history,returning:{menuAfterSeconds:returningMenuAt,shortIntro:shortClass},shared:await p.evaluate(()=>null),errors:errs},null,1));
 await c.close();await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
