// Proves title.html (new) renders identically to _title_pre.html (old): full computed-style
// equivalence across states/viewports/motion, plus pixel equality at seeked animation times.
const {chromium}=require('playwright');const fs=require('fs');
const [base,outDir]=process.argv.slice(2);
const VIEWPORTS=[[390,664],[430,932],[375,812],[844,390]],MOTION=['no-preference','reduce'];
(async()=>{
 const browser=await chromium.launch();const report={computed:[],pixels:[]};
 const newCss=fs.readFileSync('title.html','utf8').match(/<style[^>]*>([\s\S]*?)<\/style>/)[1];
 for(const [w,h] of VIEWPORTS)for(const rm of MOTION){
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:rm});
  const p=await ctx.newPage();await p.clock.install();await p.goto(base+'/_title_pre.html?intro=long');await p.addScriptTag({path:__dirname+'/css-consolidate-page.js'});
  const diffs=await p.evaluate(t=>__cc.fullDiff(__cc.ORIGINAL,t),newCss);
  report.computed.push({viewport:w+'x'+h,motion:rm,diffs:diffs.length,first:diffs[0]||null});
  await ctx.close();
 }
 // pixel check at seeked animation times, iPhone 13 viewport
 const shots=async(file,q,cls,t)=>{const ctx=await browser.newContext({viewport:{width:390,height:664},deviceScaleFactor:1,isMobile:true,hasTouch:true});const p=await ctx.newPage();await p.clock.install();await p.goto(base+'/'+file+q);
  await p.evaluate(([cls,t])=>{for(const [sel,c] of cls){const e=document.querySelector(sel);if(e)e.className=(e.className+' '+c).trim()}for(const a of document.getAnimations()){a.pause();a.currentTime=Math.min(t,(a.effect.getComputedTiming().endTime===Infinity?t:a.effect.getComputedTiming().endTime))}},[cls,t]);
  await p.waitForTimeout(50);const buf=await p.screenshot();await ctx.close();return buf};
 const cases=[
  ['long t=1s','?intro=long',[],1000],['long t=4s','?intro=long',[],4000],['long t=7s','?intro=long',[],7000],
  ['long flipped','?intro=long',[['.natas-flip','is-flipped']],8000],['long facing','?intro=long',[['.natas-flip','is-flipped is-facing']],9000],
  ['long complete','?intro=long',[['.natas-flip','is-flipped is-facing'],['body','intro-complete']],12000],
  ['options open','?intro=long',[['.natas-flip','is-flipped is-facing'],['body','intro-complete'],['#opts','open']],12000],
  ['short complete','?intro=short',[['.natas-flip','is-flipped is-facing'],['body','intro-complete']],7000],
  ['invitation t=6s','?next=invitation-preview',[],6000],['invitation kicker','?next=invitation-preview',[['.natas-flip','is-flipped'],['.invitation-kicker','is-visible']],10000],
  ['invitation reveal','?next=invitation-preview',[['.natas-flip','is-flipped'],['.invitation-kicker','is-visible is-clearing'],['#start','is-visible']],14000]
 ];
 for(const [name,q,cls,t] of cases){
  const a=await shots('_title_pre.html',q,cls,t),b=await shots('title.html',q,cls,t);
  const fa=outDir+'/eq-'+name.replace(/\W+/g,'_')+'-old.png',fb=fa.replace('-old','-new');fs.writeFileSync(fa,a);fs.writeFileSync(fb,b);
  report.pixels.push({name,identicalBytes:Buffer.compare(a,b)===0,old:fa,new:fb});
 }
 console.log(JSON.stringify(report,null,1));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
