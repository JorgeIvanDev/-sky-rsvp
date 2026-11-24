// Institutional memory guard: the six canonical documents exist, every session is told to use them,
// statuses stay honest, and the founder's recorded creative direction is not lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const DOCS=['FOUNDER_VISION','PROJECT_HISTORY','KNOWN_REGRESSIONS','VERIFIED_FEATURES','ROADMAP','RELEASE_GATES'];

test('six canonical documents exist and AGENTS.md makes every session consult and update them',()=>{
 const agents=read('AGENTS.md');
 assert.match(agents,/## 0\. Session protocol \(mandatory for every session, human or agent\)/);
 assert.match(agents,/Never sacrifice previously verified functionality to introduce new functionality\./);
 for(const d of DOCS){
  assert.ok(existsSync(new URL('../docs/'+d+'.md',import.meta.url)),d+'.md missing');
  assert.match(agents,new RegExp('docs/'+d+'\\.md'),'AGENTS.md must point to '+d);
 }
 assert.match(read('CLAUDE.md'),/^@AGENTS\.md$/m,'Claude sessions load AGENTS.md automatically');
});

test('founder vision separates founder requirements from AI suggestions and keeps recorded direction',()=>{
 const v=read('docs/FOUNDER_VISION.md');
 for(const tag of ['**F**','**F·H**','**F·C**','**AI**'])assert.ok(v.includes(tag),'provenance tag '+tag);
 assert.match(v,/## AI suggestions awaiting a founder decision/);
 for(const word of ['Extrapolating','Entangling','Synapsing','Actualizing','Materializing','Converging','Resonating','Becoming'])
  assert.ok(v.includes(word),'Natas status vocabulary: '+word);
 assert.match(v,/Original sonic identity/);
 for(const moment of ['cinematic introduction','gameplay','successful catches','records','verified meetings'])assert.ok(v.includes(moment),'sonic moment: '+moment);
 assert.match(v,/Physical action → evidence → verification → reputation → value/);
 assert.match(v,/No live blockchain settlement at this stage/);
 assert.match(v,/PLAY ONLINE\. MEET OFFLINE\. Designed obsolescence, obsoleted\./);
});

test('verified features use only the agreed statuses and never call code existence "working"',()=>{
 const f=read('docs/VERIFIED_FEATURES.md');
 assert.match(f,/A feature is never "working" because its source code exists\./);
 const rows=f.slice(f.indexOf('## Features')).split('\n').filter(l=>/^\| [^|-]/.test(l)&&!/^\| (Feature|Status|Level) \|/.test(l)&&/\*\*(Working|Partially working|Broken|Untested|Abandoned|Planned)/.test(l));
 assert.ok(rows.length>=25,'feature table rows: '+rows.length);
 for(const row of rows.filter(r=>/\| \*\*Working\*\*/.test(r))){
  const evidence=row.split('|')[3]||'';
  assert.match(evidence,/\b[AB]\b/,'Working row needs level A or B evidence: '+row.slice(0,80));
 }
});

test('known regressions name causes, evidence and guards; release gates keep the iPhone checklist',()=>{
 const r=read('docs/KNOWN_REGRESSIONS.md');
 for(const id of ['R1','R2','R3','R4','R5','R11','R12'])assert.match(r,new RegExp('\\| '+id+' \\|'));
 for(const concern of ['Missing drop detection','Disappearing height / spin / score metrics','Duplicate components','Broken GPS permissions','Conflicting wallet implementations','Hidden gameplay','JavaScript initialization errors','Broken navigation'])
  assert.ok(r.includes(concern),'investigated concern: '+concern);
 const g=read('docs/RELEASE_GATES.md');
 assert.match(g,/## G5 — Physical iPhone Safari checklist \(cannot be done in the cloud\)/);
 assert.match(g,/Safari motion permission prompt/);
 assert.match(g,/Google sign-in returns to the page on Safari/);
});
