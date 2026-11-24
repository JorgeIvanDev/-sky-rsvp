// Captures the cinematic title at iPhone size at real-time offsets and records geometry/visibility.
const {chromium,devices}=require('playwright');
const [base,out,label,query,times,reduced,dpr]=process.argv.slice(2);
(async()=>{
 const browser=await chromium.launch();
 const ctx=await browser.newContext({...devices['iPhone 13'],deviceScaleFactor:Number(dpr||1),reducedMotion:reduced==='1'?'reduce':'no-preference'});
 const page=await ctx.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const t0=Date.now();
 await page.goto(base+'/title.html'+query,{waitUntil:'commit'});
 const frames=[];
 for(const t of times.split(',').map(Number)){
  const wait=t*1000-(Date.now()-t0);if(wait>0)await page.waitForTimeout(wait);
  const at=(Date.now()-t0)/1000;
  const file=`${out}/${label}-${String(t).padStart(5,'0')}s.png`;
  await page.screenshot({path:file});
  const g=await page.evaluate(()=>{
   const box=sel=>{const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),cx:Math.round(r.x+r.width/2),cy:Math.round(r.y+r.height/2),opacity:cs.opacity,visibility:cs.visibility,display:cs.display,transform:cs.transform==='none'?'none':cs.transform.slice(0,40)}};
   const vis=sel=>{const e=document.querySelector(sel);if(!e)return null;let o=1,n=e;while(n&&n.nodeType===1){const cs=getComputedStyle(n);if(cs.display==='none'||cs.visibility==='hidden')return 0;o*=Number(cs.opacity);n=n.parentElement}return Number(o.toFixed(2))};
   return {body:document.body.className,orb:box('.orb'),flip:box('.natas-flip'),heart:box('.natas-heartbeat'),coffee:vis('.natas-coffee'),back:vis('.natas-back'),h1:box('h1'),h1vis:vis('h1'),start:vis('#start'),challenge:vis('#account-entry'),options:vis('#options'),startBox:box('#start'),rainVis:vis('#rain'),flipClass:document.querySelector('.natas-flip').className};
  });
  frames.push({t,at:Number(at.toFixed(2)),file,...g});
 }
 console.log(JSON.stringify({label,query,errors,frames}));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
