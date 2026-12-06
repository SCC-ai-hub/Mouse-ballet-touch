'use strict';
/* Runs in <head>, before any scene can paint. Retain decoded images while warming
   the next document; every destination also has its own first-paint barrier. */
(() => {
 const root=document.documentElement;
 root.classList.add('scene-loading');
 const style=document.createElement('style');
 style.textContent=`html.scene-loading{background:#eee9df}html.scene-loading body{background:#eee9df!important}html.scene-loading #app{visibility:hidden!important;pointer-events:none!important}.scene-load-screen{position:fixed;inset:0;z-index:1000;display:grid;place-content:center;justify-items:center;gap:22px;background:#eee9df;color:#59406e;font:22px/1.4 Arial,sans-serif}.scene-load-screen[hidden]{display:none}.scene-load-spinner{width:48px;height:48px;border:3px solid #d5cbdc;border-top-color:#77638d;border-radius:50%;animation:scene-loading-spin 1s linear infinite}@keyframes scene-loading-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.scene-load-spinner{animation:none}}`;
 document.head.append(style);
 const common=['touch-hand.svg'];
 const images={
  'index.html':['scene-3.jpg','morning-search-v1.png','morning-shrug-v2.png','morning-ready-v1.png'],
  'dance-lesson.html':['scene-0.jpg','dance-poses-v1.png','dance-fourth-pose-v1.png',...['purple','white','three','four'].map(x=>`dance-source-${x}-v${x==='three'?7:6}.svg`)],
  'rehearsal.html':['rehearsal/scene-4-original.jpg','rehearsal/cornflower-petals-overlay-v1.png',...['gold','lemon','teal'].map(x=>`rehearsal/butterfly-${x}-v1.png`),...['red','purple','blue','yellow'].map(x=>`rehearsal/hint-${x}-v1.svg`)],
  'home-rehearsal.html':['scene-5.jpg','home-rehearsal/room-clean-v1.png',...['idle-v2','side','oval','cross'].map(x=>`home-rehearsal/pose-${x}.png`)],
  'dressing-room.html':['scene-1.jpg',...['initial-edit-v1','shoes','sash-draped-v2','ribbon'].map(x=>`dressing-room/${x}.png`)],
  'performance.html':['scene-2.jpg','curtain-closed.png','performance/empty-unlit.png','performance/finale-bouquets-v2.png',...['chair','lamp','curtain'].map(x=>`performance/hint-${x}.png`)]
 };
 const imageJobs=new Map(),pageJobs=new Map(),retainedImages=new Map();
 const file=url=>new URL(url,location.href).pathname.split('/').pop();
 const lang=()=>{try{return localStorage.getItem('clock-reading-language')==='en'?'en':'fr';}catch{return 'fr';}};
 function deadline(promise,ms=90000){
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Scene load timed out')),ms);})]).finally(()=>clearTimeout(timer));
 }
 function retryPause(attempt){
  return new Promise(resolve=>{
   const resume=()=>{clearTimeout(timer);window.removeEventListener('online',resume);resolve();};
   const timer=setTimeout(resume,Math.min(1000*2**Math.min(attempt,3),8000));
   window.addEventListener('online',resume,{once:true});
  });
 }
 async function retry(task){
  for(let attempt=0;;attempt++){
   try{return await task(attempt);}catch(error){
    console.warn('Scene resource unavailable; retrying automatically',error);
    await retryPause(attempt);
   }
  }
 }
 function imageReady(src){
  const url=new URL(src,location.href).href;
  if(imageJobs.has(url))return imageJobs.get(url);
  const job=retry(async attempt=>{
   const img=new Image();img.decoding='async';
   const requested=new URL(url);
   // Avoid reusing a cached error response after a temporary CDN/network failure.
   if(attempt&&requested.protocol!=='file:')requested.searchParams.set('clock-retry',String(attempt));
   try{
    await deadline(new Promise((resolve,reject)=>{
     img.onload=resolve;img.onerror=()=>reject(new Error(`Image unavailable: ${url}`));img.src=requested.href;
    }));
    await deadline(img.decode());retainedImages.set(url,img);return img;
   }finally{img.onload=null;img.onerror=null;}
  });
  imageJobs.set(url,job);return job;
 }
 function checkedFetch(url){
  return retry(async attempt=>{
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000);
   try{const response=await fetch(url,{signal:controller.signal,cache:attempt?'reload':'default'});if(!response.ok)throw new Error(`Resource unavailable: ${url}`);return await response.text();}finally{clearTimeout(timer);}
  });
 }
 function preload(url){
  const key=file(url);
  if(pageJobs.has(key))return pageJobs.get(key);
  const job=(async()=>{
   if(location.protocol==='file:'){await Promise.all([...common,...(images[key]||[])].map(src=>imageReady(`assets/${src}`)));return;}
   const html=await checkedFetch(url),doc=new DOMParser().parseFromString(html,'text/html');
   const resources=[...doc.querySelectorAll('script[src],link[rel=stylesheet][href]')].map(e=>new URL(e.getAttribute('src')||e.getAttribute('href'),new URL(url,location.href)).href);
   await Promise.all([...resources.map(checkedFetch),...[...common,...(images[key]||[])].map(src=>imageReady(`assets/${src}`))]);
  })().catch(error=>{pageJobs.delete(key);throw error;});
  pageJobs.set(key,job);return job;
 }
 let screen;
 function loadScreen(){
  if(!screen){screen=document.createElement('div');screen.className='scene-load-screen';document.body.append(screen);}
  screen.hidden=false;
  screen.replaceChildren();
  const spinner=document.createElement('div');spinner.className='scene-load-spinner';spinner.setAttribute('role','status');spinner.setAttribute('aria-label',lang()==='en'?'Loading':'Chargement');screen.append(spinner);
 }
 async function decodeDOM(){
  // Includes layers inserted by day-flow and the currently selected hint.
  await Promise.all([...document.images].filter(img=>img.getAttribute('src')).map(async img=>{
   const prepared=await imageReady(img.currentSrc||img.src);
   if(img.complete&&!img.naturalWidth)img.src=prepared.src;
   try{await deadline(img.decode());}catch{
    // A successful warm-up does not repair an <img> whose own request failed.
    img.src=prepared.src;await deadline(img.decode());
   }
  }));
  // SVG <image> elements (morning's clipped sample) share the same decoder cache.
  await Promise.all([...document.querySelectorAll('svg image')].map(img=>imageReady(img.getAttribute('href'))));
 }
 async function showWhenReady(){
  root.classList.add('scene-loading');document.querySelector('#app')?.setAttribute('inert','');loadScreen();
  await retry(async()=>{
   const key=file(location.href);
   await Promise.all([...[...common,...(images[key]||[])].map(src=>imageReady(`assets/${src}`)),deadline(document.fonts.ready)]);
   await decodeDOM();
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   document.querySelector('#app')?.removeAttribute('inert');root.classList.remove('scene-loading');screen.hidden=true;
  });
  window.dispatchEvent(new Event('clock-scene-ready'));
 }
 window.ClockSceneLoader=Object.freeze({preload});
 document.addEventListener('DOMContentLoaded',showWhenReady,{once:true});
 // Page-level kiosk controls. OS/browser-shell restrictions require kiosk setup.
 for(const type of ['contextmenu','selectstart','dragstart','gesturestart','auxclick'])document.addEventListener(type,event=>event.preventDefault(),{capture:true,passive:false});
 document.addEventListener('wheel',event=>{if(event.ctrlKey)event.preventDefault();},{passive:false});
 document.addEventListener('touchmove',event=>{if(event.touches.length>1)event.preventDefault();},{passive:false});
 document.addEventListener('keydown',event=>{
  const key=event.key.toLowerCase(),modifier=event.ctrlKey||event.metaKey;
  if(key==='contextmenu'||(event.shiftKey&&key==='f10')||key==='f12'||(modifier&&['+','=','-','0','p','s','u'].includes(key))||(modifier&&event.shiftKey&&['i','j','c'].includes(key)))event.preventDefault();
 },true);
})();
