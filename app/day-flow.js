'use strict';
/* Shared presentation and route; scene mechanics and artwork stay in their own files. */
(() => {
 const pages=['index.html','dance-lesson.html','rehearsal.html','home-rehearsal.html','dressing-room.html','performance.html'];
 const page=location.pathname.split('/').pop()||'index.html',index=pages.indexOf(page);
 if(index<0)return;
 // Lay out every scene in the same 1920x1080 design coordinates. Scale the
 // complete composition once, including pixel-sized borders, type and controls.
 function fitSceneToViewport(){
  const root=document.documentElement,visible=window.visualViewport;
  // Mobile innerWidth can include overflow from the unscaled 1920px canvas.
  // Use the layout viewport and the visible area, never the canvas's overflow.
  // Pinch changes visualViewport's CSS dimensions. Convert them back to the
  // unzoomed size so fitting never cancels the user's zoom or follows their pan.
  const zoom=visible?.scale||1;
  const width=Math.min(root.clientWidth||window.innerWidth,visible?visible.width*zoom:Infinity);
  const height=Math.min(root.clientHeight||window.innerHeight,visible?visible.height*zoom:Infinity);
  root.style.setProperty('--clock-viewport-width',`${width}px`);
  root.style.setProperty('--clock-viewport-height',`${height}px`);
  root.style.setProperty('--clock-viewport-left','0px');
  root.style.setProperty('--clock-viewport-top','0px');
  root.style.setProperty('--clock-scene-scale',String(Math.min(width/1920,height/1080)));
 }
 fitSceneToViewport();
 window.addEventListener('resize',fitSceneToViewport);
 window.visualViewport?.addEventListener('resize',fitSceneToViewport);
 window.visualViewport?.addEventListener('scroll',fitSceneToViewport);
 const inDay=new URLSearchParams(location.search).get('day')==='1';
 const app=document.querySelector('#app');
 let idleTimer,observedScene,navigationToken=0,navigating=false;
 const DAY_IDLE_MS=3*60*1000;
 let dayIdleTimer,activityVersion=0,homeRequest=null;
 const homeURL='index.html?day=1';
 const nextURL=()=>`${pages[index===5?0:index+1]}?day=1`;
 const resetIcon='<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 29L32 12L52 29M18 26V51H46V26M27 51V36H37V51" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 20V12H48V25" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 function clearNextLoading(){
  const next=app.querySelector('.day-next');
  if(next){next.disabled=false;next.removeAttribute('aria-busy');next.classList.remove('is-loading');}
  app.querySelector('.day-load-error')?.remove();
 }
 function markManualHome(request){
  navigating=true;clearNextLoading();
  const control=request.control;
  if(control){control.disabled=true;control.setAttribute('aria-busy','true');control.classList.add('is-loading');}
  const next=app.querySelector('.day-next');if(next)next.disabled=true;
 }
 async function returnHome(automatic=false){
  if(homeRequest){
   // A deliberate house tap takes precedence over an idle return in preparation.
   if(!automatic){homeRequest.automatic=false;homeRequest.token=++navigationToken;markManualHome(homeRequest);}
   return;
  }
  const request={automatic,token:++navigationToken,activity:activityVersion,control:app.querySelector('.reset-button,.reset')};
  homeRequest=request;let leaving=false;
  if(!automatic)markManualHome(request);
  try{
   await window.ClockSceneLoader.preload(homeURL);
   if(request.token!==navigationToken)return;
   // If a visitor resumes playing while a silent return is loading, keep playing.
   if(request.automatic&&request.activity!==activityVersion)return;
   location.assign(homeURL);leaving=true;
  }catch(error){
   console.error('Home scene preparation failed',error);
   if(request.automatic&&request.activity===activityVersion){
    clearTimeout(dayIdleTimer);dayIdleTimer=setTimeout(checkDayIdle,10000);
   }
  }finally{
   if(homeRequest===request)homeRequest=null;
   if(!leaving){
    if(request.control){request.control.disabled=false;request.control.removeAttribute('aria-busy');request.control.classList.remove('is-loading');}
    if(request.token===navigationToken){navigating=false;clearNextLoading();schedule();}
   }
  }
 }
 function checkDayIdle(){
  // An untouched morning already is the beginning; do not reload it periodically.
  if(index===0&&foundSlippers.size===0&&!hintRequested&&!pickupInProgress)return;
  if(navigating){dayIdleTimer=setTimeout(checkDayIdle,1000);return;}
  void returnHome(true);
 }
 function restartDayIdle(){
  activityVersion++;clearTimeout(dayIdleTimer);
  dayIdleTimer=setTimeout(checkDayIdle,DAY_IDLE_MS);
 }
 function restartInvitation(){
  clearTimeout(idleTimer);app.querySelector('.puzzle-tile')?.classList.remove('day-idle');
  if(index===0)return;
  idleTimer=setTimeout(()=>{const s=state();if(!s.done&&!s.busy)app.querySelector('.puzzle-tile')?.classList.add('day-idle');},15000);
 }
 const state=()=>{
  switch(index){
   case 0:return {done:foundSlippers.size===2,busy:pickupInProgress};
   case 1:return {done:round===rounds.length,busy};
   case 2:return {done:step===3,busy};
   case 3:return {done:homeStep===homeSequence.length,busy:homeBusy};
   case 4:return {done:dressingStep===3,busy:dressingBusy};
   case 5:return {done:performanceStep===3,busy:performanceBusy};
  }
 };
 const text=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value;};
 const name=(node,value)=>{if(node&&node.getAttribute('aria-label')!==value)node.setAttribute('aria-label',value);};
 let scheduled=false;
 function sync(){
  scheduled=false;
  const fr=document.documentElement.lang!=='en',lang=fr?'fr':'en';
  const tile=app.querySelector('.puzzle-tile'),footer=app.querySelector('footer');
  if(!tile||!footer)return;
  const status=state();
  const scene=app.querySelector('.illustration');
  if(scene!==observedScene){observedScene=scene;restartInvitation();}
  if(index>0){
   if(!tile.classList.contains('day-idle-controlled'))tile.classList.add('day-idle-controlled');
   if(status.done){clearTimeout(idleTimer);if(tile.classList.contains('day-idle'))tile.classList.remove('day-idle');}
  }
  const cartouche=app.querySelector('.written-time svg');
  if(cartouche&&!cartouche.dataset.unified){
   cartouche.dataset.unified='1';
   cartouche.innerHTML='<path d="M58 14H170Q180 14 190 6Q200 14 210 14H322Q322 30 342 30Q334 44 342 58Q322 58 322 74H210Q200 74 190 82Q180 74 170 74H58Q58 58 38 58Q46 44 38 30Q58 30 58 14Z" fill="#d5e4e8" fill-opacity=".6" stroke="#77638d" stroke-width="1.3"/><rect x="64" y="21" width="252" height="46" rx="20" fill="none" stroke="#a197ad" stroke-width=".7"/>';
  }
  if(!tile.querySelector('.wrong-mark,.home-wrong-mark,.dressing-wrong-mark'))tile.insertAdjacentHTML('afterbegin','<svg class="wrong-mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M22 22L78 78M78 22L22 78"/></svg>');
  // Keep the counter inside the hint, so cross and completion obey the same rules.
  const count=app.querySelector('.collected');if(count&&count.parentElement!==tile)tile.append(count);
  name(app.querySelector('.language-switch,.languages'),fr?'Langue':'Language');
  const reset=app.querySelector('.reset-button,.reset');
  name(reset,fr?'Accueil : recommencer la journée':'Home: start the day again');
  if(reset){if(!reset.classList.contains('day-home-control'))reset.classList.add('day-home-control');reset.removeAttribute('title');if(!reset.querySelector('svg'))reset.innerHTML=resetIcon;}
  const titles=fr?['Le matin','La classe de danse','La répétition','À la maison','Le retour au théâtre','Le spectacle']:['Morning','Ballet class','Rehearsal','At home','Back to the theatre','The performance'];
  const descriptions=fr?['Une petite souris cherche ses deux chaussons dans sa chambre.','Quatre souris à la classe de danse.','Une souris près d’une fenêtre fleurie.','Une souris répète sa danse à la maison.']:['A little mouse searches for her two ballet slippers in her room.','Four mice at ballet class.','A mouse beside a flower-filled window.','A mouse rehearses her dance at home.'];
  name(app.querySelector('.illustration'),titles[index]);
  const original=app.querySelector('.room-original,.rehearsal-art');
  if(original&&descriptions[index])original.alt=descriptions[index];
  const clockTimes=['7:00–9:00; 8:00','09:30–12:00; 10:00','12:30–15:30; 14:00','16:00–18:00; 16:00','18:00; 18:00','19:00–23:00; 20:00'];
  name(app.querySelector('.morning-clock,.clock'),clockTimes[index]);
  if(index===1){
   const mouseNames=fr?{purple:'Souris en tutu violet',white:'Souris proche en tutu blanc',three:'Souris du milieu en tutu blanc',four:'Souris éloignée en tutu blanc'}:{purple:'Mouse in a purple tutu',white:'Nearest mouse in a white tutu',three:'Middle mouse in a white tutu',four:'Farthest mouse in a white tutu'};
   app.querySelectorAll('[data-mouse]').forEach(b=>name(b,mouseNames[b.dataset.mouse]));
   const poses=fr?{purple:'Bras écartés, une jambe sur le côté',white:'Bras arrondis au-dessus de la tête',three:'Un bras levé, jambes croisées',four:'Bras arrondis en bas, une jambe sur le côté'}:{purple:'Arms out, one leg to the side',white:'Arms rounded above the head',three:'One arm raised, legs crossed',four:'Arms rounded below, one leg to the side'};
   app.querySelector('.pose-symbol').alt=poses[rounds[Math.min(round,rounds.length-1)]];
   name(tile,status.done?(fr?'Bravo !':'Well done!'):(fr?'Trouve la même pose':'Find the matching pose'));
  }
  if(index===2){
   app.querySelectorAll('[data-color]').forEach(b=>name(b,fr?`Fleurs ${flowerNames[b.dataset.color][0]}`:`${flowerNames[b.dataset.color][1]} flowers`));
  }
  if(index===3){
   const poses=fr?['Dessin sur le lit : bras écartés','Dessin sur la table : bras au-dessus de la tête','Dessin près du panier : un bras levé']:['Drawing on the bed: arms out','Drawing on the table: arms above the head','Drawing by the basket: one arm raised'];
   app.querySelectorAll('[data-pose]').forEach((b,i)=>name(b,poses[i]));
  }
  if(!inDay)return;
  let progress=footer.querySelector('.day-progress'),next=app.querySelector('.day-next');
  if(!progress){progress=document.createElement('span');progress.className='day-progress';footer.append(progress);}
  if(reset&&progress.nextElementSibling!==reset)footer.append(reset);
  text(progress,`${index+1} / ${pages.length}`);name(progress,fr?`Étape ${index+1} sur ${pages.length}`:`Stage ${index+1} of ${pages.length}`);
  if(!next){next=document.createElement('button');next.className='day-next';next.type='button';footer.append(next);next.addEventListener('click',async()=>{
   const current=state();if(!current.done||current.busy||navigating)return;
   navigating=true;const token=++navigationToken;let leaving=false;
   next.disabled=true;next.setAttribute('aria-busy','true');next.classList.add('is-loading');
   app.querySelector('.day-load-error')?.remove();
   try{
    await window.ClockSceneLoader.preload(nextURL());
    if(token!==navigationToken||!state().done||state().busy)return;
    location.assign(nextURL());leaving=true;
   }catch(error){
    if(token!==navigationToken)return;
    console.error('Next scene preparation failed',error);
   }finally{
    if(token===navigationToken&&!leaving){navigating=false;next.disabled=false;next.removeAttribute('aria-busy');next.classList.remove('is-loading');}
   }
  });}
  if(index<5&&next.parentElement!==scene)scene.append(next);
  if(next.disabled!==navigating)next.disabled=navigating;
  const hideNext=!status.done||status.busy;if(next.hidden!==hideNext)next.hidden=hideNext;
  if(!hideNext)window.ClockSceneLoader?.preload(nextURL()).catch(()=>{});
  if(index===5){
   let finale=app.querySelector('.day-finale');
   if(!finale){
    finale=document.createElement('div');finale.className='day-finale';
    finale.innerHTML='<img class="day-bouquets" src="assets/performance/finale-bouquets-v2.png" alt="" draggable="false">';
    app.querySelector('.illustration').append(finale);
   }
   if(next.parentElement!==finale)finale.append(next);
   const show=status.done&&!status.busy;
   if(finale.hidden===show)finale.hidden=!show;
   if(!next.querySelector('svg'))next.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M65 30V12Q65 9 69 9H77Q81 9 81 13V43" fill="#b78269" stroke="#674b53" stroke-width="2.5"/><path d="M18 45Q17 65 19 88Q48 92 81 88V45L50 20Z" fill="#f2dfbd" stroke="#674b53" stroke-width="2.5"/><path d="M8 46L47 10Q50 7 53 10L92 46Q94 50 89 53L50 20L12 54Q7 53 8 46Z" fill="#a96c78" stroke="#674b53" stroke-width="2.5" stroke-linejoin="round"/><path d="M41 90V65Q41 55 51 55Q61 55 61 65V90" fill="#af8467" stroke="#674b53" stroke-width="2.5"/><circle cx="55" cy="74" r="2" fill="#f9e7bc"/><rect x="24" y="53" width="13" height="16" rx="3" fill="#b9dbe0" stroke="#674b53" stroke-width="2"/><path d="M30 54V68M25 61H36" stroke="#f9f0d9" stroke-width="2"/><path d="M64 76Q73 70 82 77L82 85H64Z" fill="#8a9e71"/><circle cx="69" cy="76" r="3" fill="#d9a1ae"/><circle cx="77" cy="75" r="3" fill="#e6c992"/></svg>';
   if(!next.classList.contains('day-home'))next.classList.add('day-home');
  }else if(!next.querySelector('svg'))next.innerHTML='<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M22 48Q40 46 62 48L61 28Q61 23 67 27L101 56Q106 60 101 65L67 94Q61 98 61 91L62 73Q42 74 22 72Q18 60 22 48Z" fill="#f2d594" stroke="#b88a62" stroke-width="3" stroke-linejoin="round"/><path d="M26 51Q44 50 68 52L67 34L95 59" fill="none" stroke="#fff0c8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const action=index===5?(fr?'Accueil : recommencer la journée':'Home: start the day again'):(fr?'Scène suivante':'Next scene');
  name(next,action);if(index===5)next.removeAttribute('title');else next.title=action;
  document.title=`${titles[index]} · ${index+1} / 6`;
 }
 function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(sync);}}
 window.addEventListener('clock-state-change',schedule);
 app.addEventListener('pointerdown',restartInvitation,true);
 app.addEventListener('keydown',restartInvitation,true);
 app.addEventListener('click',restartInvitation,true);
 app.addEventListener('click',event=>{
  if(event.target.closest('.reset-button,.reset')){
   // The legacy scene markup still calls this a reset button. Intercept before
   // its delegated scene handler: the house now starts the whole day, anywhere.
   event.preventDefault();event.stopPropagation();void returnHome();
  }
 },true);
 for(const type of ['pointerdown','touchstart','keydown','click'])document.addEventListener(type,restartDayIdle,{capture:true,passive:true});
 window.addEventListener('clock-scene-ready',restartDayIdle);
 new MutationObserver(schedule).observe(app,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','aria-pressed']});
 // Clocks are controls, never wrong taps. Capture before the scene's delegated handler.
 app.addEventListener('click',event=>{if(event.target.closest('.morning-clock,.clock'))event.stopPropagation();},true);
 sync();
 restartDayIdle();
})();
