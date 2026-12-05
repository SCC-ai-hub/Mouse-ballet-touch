/* Test real shared navigation with a deterministic clock and deferred loading. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../app/day-flow.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
function fixture(file='performance.html',gate=null){
 let now=0,id=0,fail=false;
 const timers=new Map(),routes=[],requests=[],documentEvents={},windowEvents={},appEvents={};
 const attrs=new Map(),classes=new Set();
 const control={disabled:false,classList:{add(x){classes.add(x);},remove(x){classes.delete(x);},contains(x){return classes.has(x);}},setAttribute(k,v){attrs.set(k,v);},removeAttribute(k){attrs.delete(k);}};
 const app={querySelector:s=>s==='.reset-button,.reset'?control:null,addEventListener(type,fn){(appEvents[type]??=[]).push(fn);}};
 const document={documentElement:{style:{setProperty(){}}},querySelector:()=>app,addEventListener(type,fn){(documentEvents[type]??=[]).push(fn);}};
 const window={innerWidth:1920,innerHeight:1080,addEventListener(type,fn){(windowEvents[type]??=[]).push(fn);},ClockSceneLoader:{preload(url){requests.push(url);return fail?Promise.reject(new Error('Unavailable')):gate?.promise??Promise.resolve();}}};
 const context=vm.createContext({document,window,URLSearchParams,location:{pathname:'/'+file,search:'?day=1',assign:url=>routes.push(url)},MutationObserver:class{observe(){}},requestAnimationFrame:fn=>fn(),setTimeout(fn,ms){timers.set(++id,{due:now+ms,fn});return id;},clearTimeout:key=>timers.delete(key),console:{error(){}},foundSlippers:new Set(),hintRequested:false,pickupInProgress:false,round:0,rounds:['purple','white'],busy:false,step:0,homeStep:0,homeSequence:['side','oval','cross'],homeBusy:false,dressingStep:0,dressingBusy:false,performanceStep:0,performanceBusy:false});
 vm.runInContext(source,context);
 function advance(ms){const end=now+ms;while(true){const next=[...timers].filter(([,t])=>t.due<=end).sort((a,b)=>a[1].due-b[1].due)[0];if(!next)break;now=next[1].due;timers.delete(next[0]);next[1].fn();}now=end;}
 function activity(type='pointerdown'){for(const fn of documentEvents[type]||[])fn({});}
 function home(){let stopped=false;const event={target:{closest:s=>s==='.reset-button,.reset'?control:null},preventDefault(){},stopPropagation(){stopped=true;}};activity('click');for(const fn of appEvents.click||[])fn(event);assert(stopped,'house intercepted before old scene reset');}
 return {advance,activity,home,control,routes,requests,timers,context,setFail:value=>fail=value,ready(){for(const fn of windowEvents['clock-scene-ready']||[])fn();}};
}
(async()=>{
 for(const file of ['index.html','dance-lesson.html','rehearsal.html','home-rehearsal.html','dressing-room.html','performance.html']){
  const f=fixture(file);f.context.performanceBusy=true;f.context.pickupInProgress=true;
  f.home();assert.equal(f.control.disabled,true);await tick();
  assert.deepEqual(f.routes,['index.html?day=1'],file+' house starts the day even during a transition');
 }
 const idle=fixture();idle.advance(179999);await tick();assert.equal(idle.requests.length,0);
 idle.advance(1);await tick();assert.deepEqual(idle.routes,['index.html?day=1'],'three minutes exactly');
 for(const type of ['pointerdown','touchstart','keydown','click']){
  const f=fixture();f.advance(120000);f.activity(type);f.advance(179999);await tick();assert.equal(f.routes.length,0,type+' restarts timeout');
  f.advance(1);await tick();assert.equal(f.routes.length,1,type+' new deadline');
 }
 const initial=fixture('index.html');initial.advance(360000);await tick();assert.equal(initial.routes.length,0,'untouched morning does not reload repeatedly');
 initial.context.foundSlippers.add('trunk');initial.activity();initial.advance(180000);await tick();assert.equal(initial.routes.length,1,'partly completed morning restarts');
 const load=fixture();load.advance(30000);load.ready();load.advance(179999);await tick();assert.equal(load.routes.length,0,'loading time is excluded');load.advance(1);await tick();assert.equal(load.routes.length,1);
 const gate=deferred(),resume=fixture('performance.html',gate);resume.advance(180000);await tick();resume.activity();gate.resolve();await tick();assert.equal(resume.routes.length,0,'new interaction cancels an idle return still preparing');resume.advance(180000);await tick();assert.equal(resume.routes.length,1);
 const manualGate=deferred(),manual=fixture('performance.html',manualGate);manual.home();manual.home();assert.equal(manual.requests.length,1,'repeat house tap shares loading');manualGate.resolve();await tick();assert.equal(manual.routes.length,1);
 const upgradeGate=deferred(),upgrade=fixture('performance.html',upgradeGate);upgrade.advance(180000);await tick();upgrade.home();upgradeGate.resolve();await tick();assert.equal(upgrade.routes.length,1,'explicit house tap wins over resumed activity');
 const retry=fixture();retry.setFail(true);retry.advance(180000);await tick();assert.equal(retry.routes.length,0);retry.setFail(false);retry.advance(10000);await tick();assert.equal(retry.routes.length,1,'failed automatic preload retries quietly');
 console.log('PASS: house from six scenes, transition interruption, exact 3-minute deadline, input renewal, initial morning, ready event, resumed play, duplicate taps, manual priority, silent retry.');
})().catch(error=>{console.error(error);process.exitCode=1;});
