const frame=document.querySelector('iframe'),result=document.querySelector('#result');
frame.onload=async()=>{
 const w=frame.contentWindow,d=w.document,logs=[];
 const check=(v,m)=>{if(!v)throw Error(m);};
 const state=s=>w.eval(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const tap=id=>d.querySelector(`[data-color="${id}"]`).click();
 const q=s=>d.querySelector(s),style=s=>w.getComputedStyle(q(s));
 const colors=['blue','red','purple'];
 try{
  w.setLanguage('fr');
  const orders=new Set();
  for(let a=0;a<2;a++)for(let b=0;b<2;b++){
   let draws=[(a+.1)/2,(b+.1)/2];w.Math.random=()=>draws.shift()??.1;w.resetRehearsal();
   const order=Array.from(state('sequence'));orders.add(order.join(','));
   check(order.length===3&&new Set(order).size===3,'all three colours exactly once');
   check(order[0]!=='blue','distant blue flowers never come first');
   check(q('.collected').textContent==='0 / 3','initial count');
   check(style('.invitation-hand').display==='none','no initial hand');
   for(let index=0;index<3;index++){
    check(q('.flower-symbol').src.includes(`hint-${order[index]}`),'correct sample');
    const wrong=order[(index+1)%3];tap(wrong);
    check(q('.puzzle-tile').classList.contains('is-wrong'),'wrong cross');
    check(style('.question').visibility==='hidden'&&style('.flower-symbol').visibility==='hidden','cross replaces question and flower');
    check(style('.wrong-mark').display==='block','cross visible');
    check(state('step')===index&&!state('busy'),'wrong tap preserves progress');
    await wait(1050);check(!q('.puzzle-tile').classList.contains('is-wrong'),'cross clears after one second');
    tap(wrong);tap(order[index]);tap(order[index]);tap(wrong);
    check(state('busy')&&state('step')===index,'double tap protected');
    check(!q('.puzzle-tile').classList.contains('is-wrong'),'correct immediately clears cross');
    const language=index%2?'fr':'en';
    q(`[data-language=${language}]`).click();
    check(state('busy')&&state('step')===index,'language change preserves transition');
    check(q('.adult-copy').lang===language,'selected language');
    check(q('.adult-copy p').textContent===state(`REHEARSAL_TEXTS.${language}`),'full stage text verbatim');
    check(q('.adult-copy').querySelectorAll('p').length===1,'only selected language');
    await wait(1100);
    check(state('step')===index+1&&!state('busy'),'advance');
    check(q('.collected').textContent===`${index+1} / 3`,'found count');
    check(d.querySelectorAll('.flower-butterfly.is-visible').length===index+1,'persistent butterflies');
    const butterfly=q(`[data-butterfly=${order[index]}]`);
    check(w.getComputedStyle(butterfly).transitionDuration==='1s','one second fade');
    butterfly.getAnimations().forEach(animation=>animation.finish());
    check(w.getComputedStyle(butterfly).opacity==='1','butterfly remains after fade');
    check(style(`[data-color=${order[index]}]`).boxShadow==='none','no technical outline');
   }
   check(q('.question').textContent==='✓','complete after three');
   colors.forEach(tap);check(state('step')===3,'completion stable');
   q('[data-action=reset]').click();
   check(state('step')===0&&d.querySelectorAll('.flower-butterfly.is-visible').length===0,'restart clears butterflies');
   tap(state('sequence[0]'));q('[data-action=reset]').click();await wait(1100);
   check(state('step')===0&&!state('busy'),'reset cancels transition');
   logs.push('PASS '+order.join(' → '));
  }
  check(orders.size===4,'all four nearby-first orders');
  w.resetRehearsal();await wait(14800);
  check(!q('.puzzle-tile').classList.contains('idle-invitation'),'no hand before 15 seconds');
  await wait(300);
  check(q('.puzzle-tile').classList.contains('idle-invitation')&&style('.invitation-hand').display==='block','hand after 15 seconds');
  check(style('.invitation-hand').animationDuration==='4s','hand repeats every four seconds');
  q('[data-action=hint]').click();check(style('.invitation-hand').display==='none','any tap hides hand');
  tap(state('sequence[1]'));q('[data-action=reset]').click();await wait(1100);
  check(!q('.puzzle-tile').classList.contains('is-wrong'),'reset clears wrong timer');
  for(const size of [[1920,1080],[1280,720]]){
   frame.style.width=size[0]+'px';frame.style.height=size[1]+'px';await wait(100);
   w.fitRehearsalCopy();
   for(const language of ['fr','en']){
    w.setLanguage(language);w.fitRehearsalCopy();
    check(q('.adult-copy').scrollHeight<=q('.adult-copy').clientHeight,'full text fits '+size+' '+language);
   }
   const tile=q('.puzzle-tile').getBoundingClientRect(),clock=q('.morning-clock').getBoundingClientRect(),counter=q('.collected').getBoundingClientRect();
   check(Math.abs(tile.left+tile.width/2-clock.left-clock.width/2)<1,'clock and tile centres coincide');
   check(counter.left>tile.right&&Math.abs(counter.bottom-tile.bottom)<1,'counter outside at lower right');
   check(!q('.puzzle-tile').contains(q('.collected')),'counter outside button');
   const boxes=colors.map(c=>q(`[data-color=${c}]`).getBoundingClientRect());
   for(let i=0;i<3;i++){
    check(boxes[i].width>=44&&boxes[i].height>=44,'finger target size');
    for(let j=i+1;j<3;j++)check(boxes[i].right<=boxes[j].left||boxes[j].right<=boxes[i].left||boxes[i].bottom<=boxes[j].top||boxes[j].bottom<=boxes[i].top,'nonoverlapping targets');
   }
   check(d.documentElement.scrollWidth===size[0]&&d.documentElement.scrollHeight===size[1],'no scroll');
  }
  check([...d.images].every(i=>i.complete&&i.naturalWidth),'all assets loaded');
  check(q('.written-time').textContent==='12:30–15:30','stage time');
  check(w.localStorage.getItem('clock-reading-language')==='en','language persisted');
  const illustration=q('.illustration').getBoundingClientRect();
  for(const [color,fraction] of [['blue',.10],['red',.18],['purple',.20]])check(Math.abs(q(`[data-butterfly=${color}]`).getBoundingClientRect().width-illustration.width*fraction)<1,'butterfly sizes');
  logs.push('PASS languages, full texts, one second wrong cross, 15 second idle / 4 second hand, counter position, control alignment, double butterflies, 1920×1080 and 1280×720');
  result.textContent=logs.join('\n')+'\nALL PASS';
 }catch(e){result.textContent=logs.join('\n')+'\nFAIL '+e.stack;}
};
