const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:2});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await c.route('https://hwkxuczipnaqzhbnaurw.supabase.co/**',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())?r.continue():r.fulfill({status:403,body:'{}'}));
const [base,out]=process.argv.slice(2);await p.goto(base+'/direct-challenge.html?challenge=ZZZZZZZZZZZZZZZZZZZZ');await p.waitForTimeout(1500);await p.click('#abyss-reveal').catch(()=>{});await p.waitForTimeout(1500);
const r=await p.evaluate(()=>({details:document.getElementById('details').textContent,status:document.getElementById('invite-status').textContent,accept:document.getElementById('accept').disabled,decline:document.getElementById('decline').disabled,pending:sessionStorage.getItem('cnidaria-pending-direct-challenge-v1')}));
await p.evaluate(()=>document.getElementById('incoming').scrollIntoView({block:'center'}));await p.screenshot({path:out+'/challenge-link-signed-out-fixed.png'});
console.log(JSON.stringify({...r,errors:errs}));await b.close()})();
