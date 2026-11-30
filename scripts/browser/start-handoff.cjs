const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:1});const p=await c.newPage();
const [base,out]=process.argv.slice(2);
for(const q of ['?intro=short','?next=invitation-preview']){
 await p.goto(base+'/title.html'+q);
 if(q.includes('invitation'))await p.waitForFunction(()=>document.getElementById('start').classList.contains('is-visible'),null,{timeout:20000});
 else await p.waitForFunction(()=>document.body.classList.contains('intro-complete'),null,{timeout:15000});
 await p.click('#start');const t0=Date.now();const samples=[];
 while(Date.now()-t0<4500){const url=p.url();const shot=await p.screenshot().catch(()=>null);let bright=null;
  if(shot){const {execSync}=require('child_process');}
  samples.push({ms:Date.now()-t0,path:new URL(url).pathname+new URL(url).search});await p.waitForTimeout(250)}
 await p.waitForLoadState('load');await p.screenshot({path:`${out}/handoff${q.includes('inv')?'-invite':''}.png`});
 const landed=await p.evaluate(()=>({url:location.pathname+location.search,top:window.top===window,hasEngine:!!document.getElementById('permission')||!!document.getElementById('incoming')}));
 const firstTop=samples.find(s=>!s.path.startsWith('/title.html'));
 console.log(q,'navigated top-level at ~'+(firstTop?firstTop.ms:'never')+'ms',JSON.stringify(landed));
}
await b.close()})();
