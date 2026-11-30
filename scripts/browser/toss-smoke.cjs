// Real Chromium smoke: plays synthetic tosses through actual devicemotion events in real time.
const {chromium}=require('playwright');
const base=process.argv[2];
async function play(page,{heightFt,spinDps,landing}){
  await page.evaluate(()=>{document.getElementById('titleScreen')?.setAttribute('hidden','');});
  if(await page.evaluate(()=>!document.getElementById('activate').disabled))await page.click('#activate');
  await page.waitForFunction(()=>/ARMED|READY|LAUNCH/i.test(document.getElementById('status').textContent)&&!/ACTIVATING/.test(document.getElementById('status').textContent),null,{timeout:8000});
  return page.evaluate(async({heightFt,spinDps,landing})=>{
    const G=9.80665,FT=3.28084,sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const send=(m,spin)=>window.dispatchEvent(new DeviceMotionEvent('devicemotion',{accelerationIncludingGravity:{x:m,y:0,z:0},rotationRate:{alpha:spin,beta:0,gamma:0},interval:16}));
    const frames=[];for(let i=0;i<6;i++)frames.push([9.8,0]);for(const v of [14,22,19])frames.push([v,0]);
    const air=Math.sqrt(8*heightFt/FT/G)*1000;for(let t=0;t<air;t+=16)frames.push([0.5,spinDps]);
    const profiles={hand:[8,24,45,62,48,30,18,12.5,11],couch:[42.75,264.16]};
    for(const v of profiles[landing])frames.push([v,spinDps*.2]);for(let t=0;t<450;t+=16)frames.push([9.8,4]);
    const start=performance.now();
    for(let i=0;i<frames.length;i++){const due=start+i*16.7;while(performance.now()<due)await sleep(1);send(...frames[i]);}
    await sleep(900);
    const txt=id=>document.getElementById(id)?.textContent||'';
    return {status:txt('status'),finalHeight:txt('finalHeight'),reason:txt('reason'),skill:txt('skill'),detail:txt('detail')};
  },{heightFt,spinDps,landing});
}
(async()=>{
  const browser=await chromium.launch();const context=await browser.newContext();
  // Emulate the user tapping Allow on Safari's motion prompt.
  await context.addInitScript(()=>{if(window.DeviceMotionEvent)DeviceMotionEvent.requestPermission=async()=>'granted'});
  const page=await context.newPage();const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(base+'/index.html?play=1',{waitUntil:'load'});
  await page.fill('#nickname','SmokeTest');
  await page.route('**/rest/v1/**',r=>r.fulfill({status:204,body:''}));
  await page.click('#permission');
  const loaded=await page.evaluate(async()=>{for(let i=0;i<50&&typeof tossAnalysis!=='undefined'&&!tossAnalysis;i++)await new Promise(r=>setTimeout(r,50));return typeof tossAnalysis!=='undefined'&&!!tossAnalysis});
  const hand=await play(page,{heightFt:4.2,spinDps:360,landing:'hand'});
  await page.click('#again').catch(()=>{});await page.waitForTimeout(300);
  const couch=await play(page,{heightFt:4,spinDps:200,landing:'couch'});
  const history=await page.evaluate(()=>JSON.parse(localStorage.getItem('cnidariaAttempts')||'[]'));
  const exported=await page.evaluate(()=>JSON.parse(motionTraceReport()).outcome?.analysis?.version??null);
  console.log(JSON.stringify({analysisModuleLoaded:loaded,history,exportedAnalysisVersion:exported,hand,couch,errors:errors.filter(e=>!/supabase|Failed to load resource|net::/i.test(e))},null,1));
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
