const {chromium,devices}=require('playwright');
const [url,flipAt]=process.argv.slice(2);
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:1});const p=await c.newPage();
await p.goto(url);await p.waitForFunction(()=>document.querySelector('.natas-flip')?.classList.contains('is-flipped'),null,{timeout:15000,polling:5});
const out=[];const t0=Date.now();
for(let i=0;i<14;i++){out.push(await p.evaluate(()=>getComputedStyle(document.querySelector('.natas-flip')).transform.replace(/matrix3d\(|\)/g,'').split(',').map(Number)[5]?.toFixed(2)??'id'));await p.waitForTimeout(60);}
console.log(url.split('/').pop(),'m22 (cos θ) every ~60ms after is-flipped:',out.join(' '));await b.close()})();
