// Greedy, proof-carrying CSS consolidation for title.html.
// A removal is kept only if every element and pseudo-element computes identical values for the
// removed declaration's longhands, in every timeline state, viewport and motion preference.
const {chromium}=require('playwright');const fs=require('fs');
const [base,htmlPath,outPath,logPath]=process.argv.slice(2);
const VIEWPORTS=[[390,664],[430,932],[375,812],[844,390]],MOTION=['no-preference','reduce'];
const DYNAMIC=/:(hover|focus|focus-visible|focus-within|active|visited)\b/;
const PREFIXED=/^-(webkit|moz|ms|o)-/;
const KEEP_PROPS=new Set(['height','min-height','max-height']); // 100dvh fallbacks
(async()=>{
 const browser=await chromium.launch();const pages=[];
 for(const [w,h] of VIEWPORTS)for(const rm of MOTION){
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:rm});
  const p=await ctx.newPage();await p.clock.install();await p.goto(base+'/title.html?intro=long');await p.addScriptTag({path:__dirname+'/css-consolidate-page.js'});pages.push(p);
 }
 const P=pages[0];const ORIGINAL=await P.evaluate(()=>__cc.ORIGINAL);
 const all=async(fn,arg)=>Promise.all(pages.map(p=>p.evaluate(fn,arg)));
 // determinism check
 const d1=await all(()=>__cc.fullDigest(__cc.ORIGINAL)),d2=await all(()=>__cc.fullDigest(__cc.ORIGINAL));
 if(JSON.stringify(d1)!==JSON.stringify(d2))throw Error('nondeterministic baseline');
 const rules=await P.evaluate(t=>__cc.flatRules(t),ORIGINAL);
 const items=await P.evaluate(t=>__cc.parse(t),ORIGINAL);
 const removed=[];const log=[];
 const build=extra=>{const r=[...removed,...(extra||[])].sort((a,b)=>b[0]-a[0]);let t=ORIGINAL;for(const [s,e] of r)t=t.slice(0,s)+t.slice(e);return t};
 const lh=async props=>{const r=await P.evaluate(ps=>ps.map(p=>__cc.longhands(p)),props);if(r.some(x=>x===null))return null;return [...new Set(r.flat())]};
 const check=async(range,props,key)=>{const text=build([range]);const res=await all(([t,ps,k])=>__cc.check(t,ps,k),[text,props,key]);return res.every(Boolean)};
 let ruleRemoved=0,declRemoved=0,kfRemoved=0,tested=0;
 // 1) whole rules
 for(const [i,r] of rules.entries()){
  if(DYNAMIC.test(r.selector))continue;
  const unknown=(await P.evaluate(ps=>__cc.known(ps),r.decls.map(d=>d.prop))).some(k=>!k);
  const hasPrefixed=unknown||r.decls.some(d=>PREFIXED.test(d.prop));
  const props=await lh(r.decls.map(d=>d.prop).filter(p=>!PREFIXED.test(p)||true).filter((p,k,a)=>true));
  const knownProps=props||await lh((await P.evaluate(ps=>ps.filter(p=>__cc.longhands(p)!==null),r.decls.map(d=>d.prop))));
  if(!knownProps||!knownProps.length)continue;
  if(hasPrefixed){ // only if the selector matches nothing anywhere: then prefixed declarations are dead in every engine
   const matches=await all(sel=>{try{return [...document.querySelectorAll(sel.replace(/::?(before|after)\b/g,''))].length}catch{return 1}},r.selector);
   if(matches.some(n=>n>0))continue;
  }
  tested++;
  if(await check([r.start,r.end],knownProps,'rule'+i)){removed.push([r.start,r.end]);ruleRemoved++;log.push({removedRule:r.selector,ctx:r.ctx})}
 }
 // 2) declarations in surviving rules
 const isRemoved=(s,e)=>removed.some(([a,b])=>a<=s&&e<=b);
 for(const [i,r] of rules.entries()){
  if(isRemoved(r.start,r.end)||DYNAMIC.test(r.selector))continue;
  const counts={};r.decls.forEach(d=>counts[d.prop]=(counts[d.prop]||0)+1);
  for(const [j,d] of r.decls.entries()){
   if(PREFIXED.test(d.prop)||KEEP_PROPS.has(d.prop)||counts[d.prop]>1)continue;
   const props=await lh([d.prop]);if(!props)continue;tested++;
   if(await check([d.start,d.end],props,'d'+d.prop)){removed.push([d.start,d.end]);declRemoved++;log.push({removedDecl:d.prop+':'+d.value,selector:r.selector,ctx:r.ctx})}
  }
 }
 fs.writeFileSync(outPath+'.phase2.css',build());
 const phaseDiff=async t=>(await all(([a,b])=>__cc.fullDiff(a,b),[ORIGINAL,t])).map(d=>d.length);
 console.log('phase2 diffs',JSON.stringify(await phaseDiff(build())));
 if(process.env.BISECT){const order=removed.slice();let lo=0,hi=order.length;
  const diffAt=async k=>{const r=order.slice(0,k).sort((a,b)=>b[0]-a[0]);let t=ORIGINAL;for(const [s,e] of r)t=t.slice(0,s)+t.slice(e);return (await P.evaluate(([a,b])=>__cc.fullDiff(a,b),[ORIGINAL,t])).length};
  while(lo<hi){const mid=(lo+hi)>>1;if(await diffAt(mid+1))hi=mid;else lo=mid+1}
  const [s0,e0]=order[lo];console.log('culprit #'+lo,JSON.stringify(ORIGINAL.slice(s0,e0)).slice(0,400));
  const ctxStart=Math.max(0,s0-300);console.log('context:',JSON.stringify(ORIGINAL.slice(ctxStart,e0+100)));process.exit(0)}
 // 3) unused keyframes
 let text=build();
 for(const it of items.filter(x=>x.type==='at'&&/^@(-webkit-)?keyframes/.test(x.prelude))){
  const name=it.prelude.split(/\s+/)[1];
  const rest=text.replace(ORIGINAL.slice(it.start,it.end),'');
  const used=new RegExp('animation(-name)?\\s*:[^;}]*\\b'+name+'\\b').test(rest);
  if(!used){removed.push([it.start,it.end]);kfRemoved++;log.push({removedKeyframes:name});text=build()}
 }
 console.log('phase3 diffs',JSON.stringify(await phaseDiff(build())));
 // 4) empty rules left behind and orphaned comments
 text=build();
 let cleaned=text.replace(/(^|[}\s])([^{}@\/]+)\{\s*\}/g,(m,a)=>a);
 console.log('phase4a diffs',JSON.stringify(await phaseDiff(cleaned)));
 cleaned=cleaned.replace(/\/\*(?:(?!\*\/)[\s\S])*\*\/\s*(?=\/\*|$)/g,'');
 // 5) full proof: every computed property of every element, pseudo, state, viewport, motion
 const diffs=await all(([a,b])=>__cc.fullDiff(a,b),[ORIGINAL,cleaned]);
 const digests=await all(t=>__cc.fullDigest(t),cleaned);
 const ok=diffs.every(d=>d.length===0);
 fs.writeFileSync(logPath,JSON.stringify({ok,tested,ruleRemoved,declRemoved,kfRemoved,originalBytes:ORIGINAL.length,newBytes:cleaned.length,digests,firstDiffs:diffs.find(d=>d.length)||[],log},null,1));
 if(ok){const html=fs.readFileSync(htmlPath,'utf8');if(!html.includes(ORIGINAL))throw Error('style text mismatch');fs.writeFileSync(outPath,html.replace(ORIGINAL,cleaned))}
 console.log(JSON.stringify({ok,tested,ruleRemoved,declRemoved,kfRemoved,originalBytes:ORIGINAL.length,newBytes:cleaned.length}));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
