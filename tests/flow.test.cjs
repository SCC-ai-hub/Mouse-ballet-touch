/* Focused tests for the two-interaction prototype. No dependencies. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const base=path.resolve(__dirname,'..');
let now=0,id=0;
const timers=new Map(),intervals=[];
const root={innerHTML:'',addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];}};
class MockImage{set src(value){this._src=value;this.onload?.();}}
const context=vm.createContext({console,Image:MockImage,document:{querySelector(){return root;},addEventListener(){},documentElement:{},activeElement:null},localStorage:{getItem(){return null;},setItem(){}},Date:{now:()=>now},requestAnimationFrame(){},setTimeout(fn,ms){timers.set(++id,{fn,at:now+ms});return id;},clearTimeout(id){timers.delete(id);},setInterval(fn){intervals.push(fn);}});
for(const f of ['content.js','app.js'])vm.runInContext(fs.readFileSync(path.join(base,'app',f),'utf8'),context,{filename:f});
const run=s=>vm.runInContext(s,context);
const eq=(s,v)=>assert.equal(run(s),v,s);
const act=a=>run(`interact(${JSON.stringify(a)})`);
function advance(ms){now+=ms;for(const [id,t] of [...timers])if(t.at<=now){timers.delete(id);t.fn();}}

eq('SCENES.length',2);eq('state.modal','intro');eq('ready()',true);
act('activate');eq('state.done[0]',false);
act('begin');act('next');eq('state.scene',0);
act('activate');eq('state.done[0]',true);eq('state.busy',true);
act('next');eq('state.scene',0);advance(1000);eq('state.busy',false);
act('info');eq('state.modal','info');eq('state.infoLang','en');
act('next');eq('state.scene',0);act('close');eq('state.done[0]',true);
act('next');eq('state.scene',1);eq('state.done[1]',false);
act('activate');advance(1000);eq('state.done[1]',true);act('next');eq('state.scene',0);eq('state.modal','intro');eq('state.done.some(Boolean)',false);

// A reset invalidates a transition callback still waiting to run.
act('begin');act('activate');run('reset()');advance(1000);eq('state.busy',false);eq('state.done.some(Boolean)',false);
// Failed images must not be reported as a successful interaction.
act('begin');run("imageStatus.set(SCENES[0].variant,'failed')");act('activate');eq('state.done[0]',false);eq('ready()',true);act('activate');advance(1000);eq('state.done[0]',true);
// Idle return is silent, and preserves the chosen language.
run("state.lang='fr';lastActivity=Date.now()");advance(180001);intervals[0]();eq('state.modal','intro');eq('state.lang','fr');eq('state.done.some(Boolean)',false);
for(const lang of ['ru','en','fr','es','zh','uk']){
 run(`state.lang=${JSON.stringify(lang)};render()`);
 eq('Object.keys(COPY.ru).every(k=>k in copy())',true);
 eq('copy().intro.length>100',true);eq('copy().names.length',2);
 assert.ok(!root.innerHTML.includes('undefined'));
}
for(const lang of ['fr','en']){
 eq(`ADULT_TEXTS.${lang}.stages.length`,2);
 eq(`ADULT_TEXTS.${lang}.stages.every(s=>s.body.length>400)`,true);
 eq(`ADULT_TEXTS.${lang}.context.length>500`,true);
}
for(const file of ['scene-3.jpg','scene-2.jpg','morning-repaired.png','curtain-closed.png','touch-hand.svg'])assert.ok(fs.statSync(path.join(base,'app','assets',file)).size>100);
const css=fs.readFileSync(path.join(base,'app','style.css'),'utf8');
assert.ok(css.includes('clip-path:polygon('));
assert.ok(!css.includes('@keyframes'),'No drawn movement animations');
const app=fs.readFileSync(path.join(base,'app','app.js'),'utf8');
assert.ok(!app.includes('<svg'),'No synthetic character or dance SVGs');
const bat=fs.readFileSync(path.join(base,'START.bat'));
assert.ok([...bat].every(x=>x<128));assert.ok(!bat.toString().replace(/\r\n/g,'').includes('\n'));
console.log('PASS: two interactions, transitions, info, six-language intro, image retry, reset, idle, original image masks and ASCII/CRLF launcher.');
