/* First-paint and prefetch failures must never reveal an incomplete scene. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../app/scene-loader.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
function fixture(){
 const handlers={},windowHandlers={},gate=deferred(),loaded=[],fetched=[],events=[],classes=new Set(),elements=[];
 let failFetch=false,failImages=false;
 const make=tag=>{const attrs=new Map();const e={tag,hidden:false,children:[],className:'',append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children=[];},setAttribute(k,v){attrs.set(k,v);},removeAttribute(k){attrs.delete(k);},getAttribute(k){return attrs.get(k);},addEventListener(k,fn){this[k]=fn;}};elements.push(e);return e;};
 const app=make('app'),root={classList:{add(x){classes.add(x);},remove(x){classes.delete(x);},contains(x){return classes.has(x);}}};
 class Image{
  constructor(){this.complete=true;this.naturalWidth=1254;}
  set src(value){this._src=value;loaded.push(value);queueMicrotask(()=>{
   this.naturalWidth=failImages?0:1254;
   if(failImages)this.onerror?.();else this.onload?.();
  });}
  get src(){return this._src;}
  decode(){return this.src.includes('curtain-closed')?gate.promise:Promise.resolve();}
 }
 const curtain=new Image();curtain.src='http://127.0.0.1:8790/assets/curtain-closed.png';curtain.getAttribute=()=>curtain.src;
 const document={documentElement:root,head:make('head'),body:make('body'),images:[curtain],fonts:{ready:Promise.resolve()},createElement:make,querySelector:s=>s==='#app'?app:null,querySelectorAll:()=>[],addEventListener(type,fn){(handlers[type]??=[]).push(fn);}};
 const window={dispatchEvent:e=>events.push(e.type),addEventListener(type,fn){(windowHandlers[type]??=new Set()).add(fn);},removeEventListener(type,fn){windowHandlers[type]?.delete(fn);}};
 const context=vm.createContext({document,window,Image,URL,AbortController,location:{href:'http://127.0.0.1:8790/performance.html?day=1',protocol:'http:'},localStorage:{getItem:()=> 'en'},DOMParser:class{parseFromString(){return {querySelectorAll:()=>[]};}},fetch:async url=>{fetched.push(url);return {ok:!failFetch,text:async()=>'<html></html>'};},setTimeout,clearTimeout,requestAnimationFrame:fn=>queueMicrotask(fn),console:{error(){},warn(){}},Event:class{constructor(type){this.type=type;}}});
 vm.runInContext(source,context);
 return {document,window,classes,gate,loaded,fetched,events,app,elements,handlers,setFail:x=>failFetch=x,setImageFail:x=>failImages=x,online(){for(const fn of [...(windowHandlers.online||[])])fn();},start:()=>handlers.DOMContentLoaded[0]()};
}
(async()=>{
 const f=fixture();
 assert(f.classes.has('scene-loading'),'head script hides app before scene markup');
 const start=f.start();await tick();
 assert(f.classes.has('scene-loading'),'ready background cannot reveal a still-decoding curtain');
 assert.equal(f.app.getAttribute('inert'),'');
 assert(!f.events.includes('clock-scene-ready'));
 f.gate.resolve();await start;
 assert(!f.classes.has('scene-loading'));
 assert.equal(f.app.getAttribute('inert'),undefined);
 assert(f.events.includes('clock-scene-ready'));
 assert(f.loaded.some(url=>url.includes('hint-curtain.png')),'later hints are prepared as well');
 f.setFail(true);
 let prefetched=false;
 const pending=f.window.ClockSceneLoader.preload('dance-lesson.html?day=1').then(()=>{prefetched=true;});
 await tick();assert(!prefetched,'failed prefetch stays pending for automatic recovery');
 f.setFail(false);
 f.online();await pending;
 assert.equal(f.fetched.length,2,'failed prefetch can be retried');
 for(const pose of ['purple','white','three','four'])assert(f.loaded.some(url=>url.includes(`dance-source-${pose}-v${pose==='three'?7:6}.svg`)));
 const calls=f.fetched.length;
 await f.window.ClockSceneLoader.preload('dance-lesson.html?day=1');
 assert.equal(f.fetched.length,calls,'successful prefetch is retained');
 const broken=fixture();broken.setImageFail(true);
 const recovering=broken.start();await tick();
 assert(broken.classes.has('scene-loading'));
 assert.equal(broken.app.getAttribute('inert'),'');
 assert(!broken.elements.some(e=>e.tag==='button'),'network failure never requires a button');
 broken.setImageFail(false);broken.gate.resolve();broken.online();await recovering;
 assert(!broken.classes.has('scene-loading'),'images recover automatically on reconnection');
 assert(broken.loaded.some(url=>url.includes('clock-retry=1')),'failed cached image responses are bypassed');
 assert.equal(broken.events.filter(e=>e==='clock-scene-ready').length,1);
 const timed=fixture();timed.gate.resolve();timed.setFail(true);
 const timedJob=timed.window.ClockSceneLoader.preload('dance-lesson.html?day=1');
 await tick();timed.setFail(false);await timedJob;
 assert.equal(timed.fetched.length,2,'retry timer recovers without an online event or a click');
 for(const type of ['contextmenu','selectstart','dragstart','auxclick']){
  let blocked=false;f.handlers[type][0]({preventDefault(){blocked=true;}});assert(blocked,type);
 }
 let blocked=false;f.handlers.keydown[0]({key:'Enter',preventDefault(){blocked=true;}});assert(!blocked,'keyboard activation remains available');
 f.handlers.keydown[0]({key:'F10',shiftKey:true,preventDefault(){blocked=true;}});assert(blocked,'keyboard context menu is blocked');
 for(const type of ['gesturestart','touchmove','wheel']){
  let prevented=false;
  for(const handler of f.handlers[type]||[])handler({ctrlKey:true,touches:[{},{}],preventDefault(){prevented=true;}});
  assert(!prevented,type+' allows browser zoom');
 }
 for(const key of ['+','=','-','0']){
  let prevented=false;f.handlers.keydown[0]({key,ctrlKey:true,preventDefault(){prevented=true;}});
  assert(!prevented,'browser zoom shortcut '+key+' is available');
 }
 console.log('PASS: decode barrier, automatic image/fetch recovery, reconnect and timer retries, cached-error bypass, no retry button, deduplication and kiosk controls.');
})().catch(error=>{console.error(error);process.exitCode=1;});
