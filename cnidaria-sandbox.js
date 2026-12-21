/* CNIDARIA preview sandbox. Loads first, before any page script.
 * Anywhere except the production site (jorgeivandev.github.io), and on production only with
 * ?sandbox=1, every request that could write to the live backend is answered locally instead:
 * Hall of Fame posts, RSVP/invitation calls, challenge RPCs and auth token calls. Reads (GET) still
 * reach the live backend, so previews show real Hall of Fame data without changing it.
 * Google sign-in is disabled in the sandbox because it would create real sessions.
 */
(function(){
  'use strict';
  var PRODUCTION_HOST='jorgeivandev.github.io';
  var BACKEND='hwkxuczipnaqzhbnaurw.supabase.co';
  var q; try{q=new URLSearchParams(location.search)}catch(e){q={get:function(){return null}}}
  var forced=false;
  try{ if(q.get('sandbox')==='1')sessionStorage.setItem('cnidaria-sandbox','1'); forced=sessionStorage.getItem('cnidaria-sandbox')==='1'; }catch(e){ forced=q.get('sandbox')==='1'; }
  var on=location.hostname!==PRODUCTION_HOST||forced;
  window.CNIDARIA_SANDBOX=on;
  if(!on)return;
  document.documentElement.setAttribute('data-sandbox','on');

  var SAFE={GET:1,HEAD:1,OPTIONS:1};
  var blocked=[];
  window.CNIDARIA_SANDBOX_LOG=blocked;
  function respond(status,body){
    return Promise.resolve(new Response(body==null?null:JSON.stringify(body),{status:status,headers:{'Content-Type':'application/json'}}));
  }
  function mock(url,method){
    var path=url.pathname;
    blocked.push({method:method,path:path,at:Date.now()});
    if(method==='POST'&&/\/rest\/v1\/cnidaria_scores$/.test(path))return respond(201,null);
    if(/\/functions\/v1\//.test(path))return respond(503,{error:'Preview mode: invitations are not sent from previews.'});
    if(/\/rest\/v1\/rpc\//.test(path))return respond(403,{message:'Preview mode: challenges are not recorded from previews.'});
    if(/\/auth\/v1\//.test(path))return respond(403,{error:'Preview mode: sign-in is disabled in previews.'});
    return respond(403,{message:'Preview mode: nothing is saved.'});
  }
  var realFetch=window.fetch&&window.fetch.bind(window);
  if(realFetch){
    window.fetch=function(input,init){
      var method=((init&&init.method)||(input&&input.method)||'GET').toUpperCase();
      var raw=typeof input==='string'?input:(input&&input.url)||String(input);
      var url; try{url=new URL(raw,location.href)}catch(e){return realFetch(input,init)}
      if(url.hostname===BACKEND&&!SAFE[method])return mock(url,method);
      return realFetch(input,init);
    };
  }
  if(navigator.sendBeacon){var realBeacon=navigator.sendBeacon.bind(navigator);navigator.sendBeacon=function(u,d){try{if(new URL(u,location.href).hostname===BACKEND){blocked.push({method:'BEACON',path:u,at:Date.now()});return true}}catch(e){}return realBeacon(u,d)}}
  // Sign-in would create a real session: keep it out of previews.
  document.addEventListener('click',function(event){
    var a=event.target&&event.target.closest&&event.target.closest('a[href]');
    if(!a)return;
    var href; try{href=new URL(a.getAttribute('href'),location.href)}catch(e){return}
    // Any auth link (including the preview build's rewritten sign-in path) stays on the page.
    if(href.hostname===BACKEND&&/\/auth\/v1\//.test(href.pathname)){
      event.preventDefault();event.stopImmediatePropagation();
      blocked.push({method:'NAVIGATE',path:href.pathname,at:Date.now()});
      alert('Preview mode: Google sign-in is disabled here so nothing real is created. Try sign-in on the live site after the change ships.');
    }
  },true);
  function badge(){
    if(document.getElementById('cnidaria-sandbox-badge'))return;
    var b=document.createElement('div');
    b.id='cnidaria-sandbox-badge';
    b.setAttribute('role','status');
    b.textContent='PREVIEW · NOTHING IS SAVED';
    b.style.cssText='position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:2147483646;pointer-events:none;font:800 10px/1 ui-monospace,Menlo,monospace;letter-spacing:.12em;color:#c9ffe0;background:rgba(4,20,14,.82);border:1px solid #2f8f5f;border-radius:99px;padding:6px 9px';
    document.body.appendChild(b);
  }
  if(document.body)badge();else document.addEventListener('DOMContentLoaded',badge);
})();
