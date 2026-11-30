// Runs inside title.html. Exposes window.__cc for the Node driver.
(()=>{
const styleEl=document.querySelector('style');
const ORIGINAL=styleEl.textContent;
const flip=document.querySelector('.natas-flip'),kicker=document.querySelector('.invitation-kicker'),start=document.getElementById('start'),opts=document.getElementById('opts'),skip=document.getElementById('skip');
const startText=start.textContent;
const STATES=[
 {body:'long'},{body:'long',flip:'is-flipped'},{body:'long',flip:'is-flipped is-facing'},
 {body:'long intro-complete',flip:'is-flipped is-facing'},{body:'long intro-complete',flip:'is-flipped is-facing',opts:'open'},
 {body:'long intro-complete ready entering',flip:'is-flipped is-facing'},{body:'short'},{body:'short intro-complete',flip:'is-flipped is-facing'},
 {body:'long ready intro-complete',flip:'',skipHidden:true},
 {inv:1,body:'long invitation-intro'},{inv:1,body:'long invitation-intro',flip:'is-flipped'},
 {inv:1,body:'long invitation-intro',flip:'is-flipped',kicker:'is-visible'},
 {inv:1,body:'long invitation-intro',flip:'is-flipped',kicker:'is-visible is-clearing',start:'is-visible'},
 {inv:1,body:'long invitation-intro ready entering',flip:'is-flipped',kicker:'is-visible is-clearing',start:'is-visible is-clearing'},
 {inv:1,body:'long invitation-intro ready entering preview-revealed',flip:'is-flipped',kicker:'is-visible is-clearing',start:'is-visible is-clearing'}
];
const els=[document.documentElement,...document.querySelectorAll('body, body *:not(iframe *)')].filter(e=>!e.closest('iframe')||e.tagName==='IFRAME');
function apply(st){
 document.body.className=st.body;flip.className='natas-flip'+(st.flip?' '+st.flip:'');
 kicker.className='invitation-kicker'+(st.kicker?' '+st.kicker:'');kicker.hidden=!st.inv;
 start.className=st.start||'';start.textContent=st.inv?'▶ REVEAL INVITATION':startText;
 opts.className=st.opts||'';skip.hidden=!!st.skipHidden;
 // Transitions started by switching test states depend on the previous state: settle them.
 for(const a of document.getAnimations())if(a instanceof CSSTransition)a.cancel();
}
// Animations are paused and seeked, never cancelled: an !important declaration that only masks an
// animation is live, and must survive consolidation.
const TIMES=[0,1500,4000,7000,9000,12000];
function seek(t){for(const a of document.getAnimations()){a.pause();a.currentTime=t}}
const longhandCache=new Map();
function longhands(prop){
 if(prop.startsWith('--'))return [prop];
 if(longhandCache.has(prop))return longhandCache.get(prop);
 const s=document.createElement('div').style;s.setProperty(prop,'inherit');
 const l=[...s];if(!l.length)return null;longhandCache.set(prop,l);return l;
}
function snapshot(props){
 const out=[];
 for(const st of STATES){apply(st);
  for(const t of TIMES){seek(t);
   for(const e of els)for(const pseudo of [null,'::before','::after']){const cs=getComputedStyle(e,pseudo);for(const p of props)out.push(cs.getPropertyValue(p))}
  }
 }
 return out;
}
function allProps(){const cs=getComputedStyle(document.body);const set=new Set([...cs]);
 // custom properties declared in the sheet
 for(const m of ORIGINAL.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g))set.add(m[1]);return [...set]}
// ---- CSS source parser: top-level items and declarations with offsets ----
function parse(css){
 const items=[];let i=0;
 function skipWs(){while(i<css.length){if(/\s/.test(css[i]))i++;else if(css.startsWith('/*',i)){const j=css.indexOf('*/',i+2);i=j<0?css.length:j+2}else break}}
 function readBlock(prelude,start,ctx){ // i at '{'
  const open=i;i++;
  if(/^@(media|supports)/.test(prelude)){const kids=[];while(true){skipWs();if(css[i]==='}'){i++;break}kids.push(readItem(ctx+prelude+'|'))}return {type:'group',prelude,start,end:i,kids}}
  if(/^@/.test(prelude)){let d=1;while(d&&i<css.length){if(css[i]==='{')d++;else if(css[i]==='}')d--;i++}return {type:'at',prelude,start,end:i}}
  const decls=[];let ds=i,depth=0,q=null;
  while(i<css.length){const c=css[i];
   if(q){if(c==='\\')i++;else if(c===q)q=null}
   else if(c==='"'||c==="'")q=c;
   else if(css.startsWith('/*',i)){const j=css.indexOf('*/',i+2);i=j+1}
   else if(c==='(')depth++;else if(c===')')depth--;
   else if((c===';'||c==='}')&&depth===0){const text=css.slice(ds,i);if(text.trim())decls.push({start:ds,end:c===';'?i+1:i,text:text.trim()});if(c==='}'){i++;break}ds=i+1}
   i++}
  return {type:'rule',selector:prelude,start,end:i,ctx,decls:decls.map(d=>{const clean=d.text.replace(/\/\*[\s\S]*?\*\//g,'').trim();const k=clean.indexOf(':');return {...d,prop:clean.slice(0,k).trim().toLowerCase(),value:clean.slice(k+1).trim()}}).filter(d=>d.prop)};
 }
 function readItem(ctx){skipWs();const start=i;let q=null;while(i<css.length&&css[i]!=='{'){if(css.startsWith('/*',i)){const j=css.indexOf('*/',i+2);i=j+2;continue}i++}const prelude=css.slice(start,i).replace(/\/\*[\s\S]*?\*\//g,'').trim();return readBlock(prelude,start,ctx)}
 while(true){skipWs();if(i>=css.length)break;items.push(readItem(''))}
 return items;
}
function flatRules(items){const out=[];for(const it of items){if(it.type==='rule')out.push(it);else if(it.type==='group')out.push(...flatRules(it.kids))}return out}
let current=ORIGINAL,baselineCache=new Map();
window.__cc={
 ORIGINAL,parse:t=>parse(t),flatRules:t=>flatRules(parse(t)),
 setText(t){current=t;styleEl.textContent=t},
 // baseline values for a property list, computed from ORIGINAL
 baseline(props){styleEl.textContent=ORIGINAL;const v=snapshot(props);styleEl.textContent=current;return v},
 check(text,props,key){ // true if text renders props identically to ORIGINAL
  if(!baselineCache.has(key)){styleEl.textContent=ORIGINAL;baselineCache.set(key,snapshot(props))}
  styleEl.textContent=text;const v=snapshot(props);styleEl.textContent=current;
  const b=baselineCache.get(key);for(let k=0;k<b.length;k++)if(b[k]!==v[k])return false;return true},
 longhands,known:ps=>ps.map(p=>longhands(p)!==null),allProps,
 fullDigest(text){styleEl.textContent=text;const props=allProps();const v=snapshot(props);styleEl.textContent=current;let h=0;const s=v.join('\u0001');for(let k=0;k<s.length;k++)h=(h*31+s.charCodeAt(k))|0;return {hash:h,count:v.length,props:props.length,states:STATES.length,elements:els.length}},
 fullDiff(a,b){const props=allProps();styleEl.textContent=a;const va=snapshot(props);styleEl.textContent=b;const vb=snapshot(props);styleEl.textContent=current;const diffs=[];const per=els.length*3*props.length*TIMES.length;
  for(let k=0;k<va.length&&diffs.length<20;k++)if(va[k]!==vb[k]){const st=Math.floor(k/per),r=(k%per)%(els.length*3*props.length),el=Math.floor(r/(3*props.length)),r2=r%(3*props.length),ps=Math.floor(r2/props.length),p=props[r2%props.length];diffs.push({state:st,el:els[el].tagName+'#'+els[el].id+'.'+els[el].className,pseudo:ps,prop:p,a:va[k],b:vb[k]})}
  return diffs}
};
})();
