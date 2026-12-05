document.querySelector('iframe').onload=async()=>{
 const w=document.querySelector('iframe').contentWindow,d=w.document,out=document.querySelector('#result'),logs=[];
 const check=(v,m)=>{if(!v)throw Error(m);},state=s=>w.eval(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const tap=id=>d.querySelector(`[data-pose=${id}]`).click();
 try{
  const source=await (await fetch('../docs/panels-transcription.txt')).text();
  for(const lang of ['fr','en']){
   w.homeSetLanguage(lang);
   check(d.querySelectorAll('.adult-copy p').length===1,'only one language rendered');
   check(d.querySelector('.adult-copy').lang===lang&&source.includes(d.querySelector('.adult-copy p').textContent),'verbatim full '+lang);
   check(d.querySelector('.adult-copy p').textContent===state(`HOME_TEXTS.${lang}`),'selected text only');
   check(w.localStorage.getItem('clock-reading-language')===lang,'language persisted');
  }
  const orders=new Set();
  for(let a=0;a<3;a++)for(let b=0;b<2;b++){
   let draws=[(a+.1)/3,(b+.1)/2];w.Math.random=()=>draws.shift()??.1;w.homeReset();
   const order=Array.from(state('homeSequence'));orders.add(order.join(','));check(order.length===3&&new Set(order).size===3,'all three poses exactly once');
   const initial=d.querySelector('.home-initial');
   check(initial.src.endsWith('/pose-idle-v2.png'),'dedicated neutral waiting sprite');
   check(w.getComputedStyle(initial).opacity==='1'&&d.querySelectorAll('.home-mouse.visible').length===0,'only idle pose at start');
   check([...d.querySelectorAll('.home-sheet img')].every(img=>img.src!==initial.src),'idle pose is not a sheet or sample');
   initial.click();check(state('homeStep')===0&&!state('homeBusy'),'main mouse is not a search target');
   for(let i=0;i<3;i++){
    check(d.querySelector('.home-sample').src===d.querySelector(`[data-pose=${order[i]}] img`).src,'identical hint/sheet artwork');
    tap(order[(i+1)%3]);check(state('homeStep')===i&&!state('homeBusy'),'wrong tap keeps state');
    check(d.querySelector('.puzzle-tile').classList.contains('is-wrong'),'wrong cross enabled');
    check(w.getComputedStyle(d.querySelector('.home-wrong-mark')).display==='block'&&w.getComputedStyle(d.querySelector('.home-sample')).visibility==='hidden','red cross replaces sample');
    await wait(1050);check(!d.querySelector('.puzzle-tile').classList.contains('is-wrong'),'cross clears after one second');
    if(i){tap(order[0]);check(state('homeStep')===i&&!state('homeBusy'),'found sheet cannot score twice');}
    tap(order[i]);tap(order[i]);tap(order[(i+1)%3]);check(state('homeBusy')&&state('homeStep')===i,'locked during transition');
    check(!d.querySelector('.puzzle-tile').classList.contains('is-wrong'),'correct clears cross immediately');
    d.querySelector(`[data-language=${i%2?'fr':'en'}]`).click();
    check(state('homeBusy')&&state('homeStep')===i,'switch preserves transition and progress');
    await wait(350);d.querySelectorAll('.home-initial,.home-mouse').forEach(el=>el.getAnimations().forEach(a=>a.finish()));
    check(d.querySelectorAll('.home-mouse.visible').length===0,'no old silhouette while changing');
    check(w.getComputedStyle(d.querySelector('.home-initial')).opacity==='0','original mouse fully removed before new pose');
    await wait(800);d.querySelectorAll('.home-mouse').forEach(el=>el.getAnimations().forEach(a=>a.finish()));
    check(state('homeStep')===i+1&&!state('homeBusy'),'advances once');
    const active=d.querySelectorAll('.home-mouse.visible');check(active.length===1&&active[0].dataset.character===order[i],'exactly intended pose');
    check(w.getComputedStyle(active[0]).opacity==='1','pose fully visible');
    check(d.querySelector('.collected').textContent===`${i+1} / 3`,'three-pose progress');
    if(i<2)check(d.querySelector('.question').textContent==='?','continues after first and second poses');
   }
   check(d.querySelector('.question').textContent==='✓','calm completion');
   ['side','oval','cross'].forEach(tap);check(state('homeStep')===3,'completion stable');
   d.querySelector('[data-action=reset]').click();check(state('homeStep')===0&&d.querySelectorAll('.found').length===0,'restart clears progress');
   tap(state('homeSequence[0]'));w.homeReset();await wait(1150);check(state('homeStep')===0&&!state('homeBusy')&&d.querySelectorAll('.home-mouse.visible').length===0,'reset cancels pending callbacks');
   logs.push('PASS '+order.join(' → '));
  }
  check(orders.size===6,'all six permutations');
  tap(state('homeSequence[1]'));w.homeReset();await wait(1050);check(!d.querySelector('.puzzle-tile').classList.contains('is-wrong'),'reset clears wrong timer');
  const boxes=[...d.querySelectorAll('.home-sheet')].map(e=>e.getBoundingClientRect());
  for(let i=0;i<3;i++){check(boxes[i].width>100&&boxes[i].height>75,'large touch target, minimum 100x75');for(let j=i+1;j<3;j++)check(boxes[i].right<boxes[j].left||boxes[j].right<boxes[i].left||boxes[i].bottom<boxes[j].top||boxes[j].bottom<boxes[i].top,'nonoverlapping targets');}
  for(const lang of ['fr','en']){
   w.homeSetLanguage(lang);const copy=d.querySelector('.adult-copy');
   check(copy.scrollHeight<=copy.clientHeight,'selected full text fits '+lang);
   const count=state('homeStep'),order=state('homeSequence.join()');w.homeUpdateLanguage();
   check(state('homeStep')===count&&state('homeSequence.join()')===order,'language refresh preserves progress');
  }
  check(d.documentElement.scrollHeight===1080&&d.documentElement.scrollWidth===1920,'no scroll at 1920x1080');
  check([...d.images].every(i=>i.complete&&i.naturalWidth),'all raster assets loaded');
  check(d.querySelector('.written-time').textContent==='16:00–18:00','home stage time');
  out.textContent=logs.join('\n')+'\nALL PASS';
 }catch(e){out.textContent=logs.join('\n')+'\nFAIL '+e.stack;}
};
