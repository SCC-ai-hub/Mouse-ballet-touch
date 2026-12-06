const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function makeGame(random){
const elements = new Map(), timers = new Map();let sequence = 0;
function element(selector){
 if(!elements.has(selector)){
  const classes=new Set();elements.set(selector,{clientWidth:1920,clientHeight:1000,scrollHeight:900,scrollWidth:1000,style:{setProperty(){}},hidden:true,textContent:'',classList:{add(...cs){cs.forEach(c=>classes.add(c));},remove(...cs){cs.forEach(c=>classes.delete(c));},contains(c){return classes.has(c);}},setAttribute(k,v){this[k]=v;}});
 }
 return elements.get(selector);
}
const host={innerHTML:'',addEventListener(){},querySelector:element,querySelectorAll(s){return s==='.mouse-reaction'?[element('.reaction--purple'),element('.reaction--white')]:[element('dot0'),element('dot1')];}};
const languages=['fr','en'].map(language=>Object.assign(element('language-'+language),{dataset:{language}}));
host.querySelectorAll=s=>s==='[data-language]'?languages:['purple','white','three','four'].map(id=>element('.reaction--'+id));
const math=Object.create(Math);math.random=random;
const context=vm.createContext({Math:math,document:{documentElement:{},querySelector(){return host;},fonts:{ready:Promise.resolve()}},window:{addEventListener(){}},ResizeObserver:class{observe(){}},setTimeout(fn,delay){timers.set(++sequence,{fn,delay});return sequence;},clearTimeout(id){timers.delete(id);}});
for(const name of ['dance-texts.js','dance-lesson.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..','app',name),'utf8'),context);
const run=s=>vm.runInContext(s,context);
function tick(delay){const matches=[...timers].filter(([,t])=>t.delay===delay);assert.ok(matches.length,`Expected timer ${delay}`);for(const [id,t] of matches){timers.delete(id);t.fn();}}
return {run,tick,element,timers,host};
}
const orders=new Set();
for(let a=0;a<4;a++)for(let b=0;b<3;b++)for(let c=0;c<2;c++){
 const choices=[(a+.1)/4,(b+.1)/3,(c+.1)/2];let cursor=0;
 const {run,tick,element,timers,host}=makeGame(()=>choices[cursor++%3]);
 const order=Array.from(run('rounds'));orders.add(order.join(','));
 assert.equal(new Set(order).size,2,'Two different pupils per game');
 for(let index=0;index<2;index++){
  const id=order[index],wrong=order[(index+1)%2];
  assert.equal(element('.pose-symbol').src,`assets/dance-source-${id}-v${id==='three'?7:6}.svg`);
  assert.equal(element('.collected').textContent,`${index+1} / 2`);
  assert.equal(run(`chooseMouse('${wrong}')`),false);
  assert.ok(element('.puzzle-tile').classList.contains('is-wrong'));
  assert.equal(run('round'),index);
  tick(1000);
  assert.ok(!element('.puzzle-tile').classList.contains('is-wrong'));
  assert.equal(element('.pose-symbol').src,`assets/dance-source-${id}-v${id==='three'?7:6}.svg`);
  run(`chooseMouse('${wrong}')`);run(`chooseMouse('${wrong}')`);
  assert.equal([...timers.values()].filter(t=>t.delay===1000).length,1);
  assert.ok(![...timers.values()].some(t=>t.delay===15000),'Scene never reveals the answer on idle');
  assert.equal(run(`chooseMouse('${id}')`),true);
  assert.ok(!element('.puzzle-tile').classList.contains('is-wrong'));
  assert.ok(![...timers.values()].some(t=>t.delay===1000));
  assert.equal(run(`chooseMouse('${id}')`),false);
  assert.equal(run(`chooseMouse('${wrong}')`),false);
  run("setLanguage('en')");assert.equal(run('busy'),true);
  assert.ok(element('.adult-copy').innerHTML.includes('Ballet Class'));
  assert.ok(!element('.adult-copy').innerHTML.includes('La classe de danse'));
  tick(1150);assert.equal(run('round'),index+1);
  assert.ok(!element(`.reaction--${id}`).classList.contains('found'));
  run("setLanguage('fr')");assert.equal(run('round'),index+1);
 }
 assert.equal(element('.puzzle-tile').hidden,false);
 assert.equal(element('.question').textContent,'✓');
 assert.ok(element('.question').classList.contains('is-complete'));
 assert.equal(timers.size,0);
 assert.equal(run(`chooseMouse('${order[1]}')`),false);
 run('resetLesson()');assert.equal(run('round'),0);assert.equal(run('busy'),false);
 assert.notEqual(Array.from(run('rounds')).join(','),order.join(','),'Next run has a different ordered pair');
 assert.equal(run(`chooseMouse('${order[0]}')`),true);
 run('resetLesson()');assert.equal(run('round'),0);assert.equal(run('busy'),false);
 assert.deepEqual([...timers.values()].map(t=>t.delay),[]);
 run('wrongTap()');run('resetLesson()');
 assert.ok(!element('.puzzle-tile').classList.contains('is-wrong'));
 assert.deepEqual([...timers.values()].map(t=>t.delay),[]);
 assert.ok(!host.innerHTML.includes('lesson-task'));
 assert.ok(!host.innerHTML.includes('progress-dots'));
 assert.ok(!host.innerHTML.includes('finish-card'));
}
assert.equal(orders.size,12,'All 12 ordered pairs reachable');
console.log('PASS: all 12 ordered pairs, two distinct pupils, traced samples, wrong cross and timed restoration, immediate correct tap, repeated errors, reset during error, no automatic answer reveal, language switch during transitions, quiet completion, restart and timer cancellation.');
