'use strict';
const host = document.querySelector('#app');
let rounds;
let readingLanguage = 'fr';
try {const saved=localStorage.getItem('clock-reading-language');if(['fr','en'].includes(saved))readingLanguage=saved;}catch{}
const poseIds=['purple','white','three','four'];
function shufflePoses(){
 const result=[...poseIds];
 for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
 // Avoid offering exactly the same ordered pair on consecutive restarts.
 if(rounds&&result[0]===rounds[0]&&result[1]===rounds[1]) [result[1],result[2]]=[result[2],result[1]];
 return result.slice(0,2);
}
rounds=shufflePoses();
let round = 0, busy = false, hintTimer, reactionTimer, guidanceTimer, wrongTapTimer;
function safe(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function lessonClock(){
 return `<svg class="morning-clock" viewBox="0 0 240 240" role="img" aria-label="Урок 09:30–12:00. Стрелки показывают 10:00."><circle cx="120" cy="120" r="116" fill="#bcdce8" stroke="#708eae" stroke-width="2"/><circle cx="120" cy="120" r="88" fill="#d5e8ec" stroke="#526a99" stroke-width="1.5"/><path d="M120 120L40.793 98.777A82 82 0 0 1 120 38Z" fill="#68428f" opacity=".88"/>${Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,x=120+101*Math.sin(a),y=120-101*Math.cos(a);return `<circle cx="${x}" cy="${y}" r="13.5" fill="#f2f2e9"/><text x="${x}" y="${y+5}" text-anchor="middle" fill="#292d5f" font-size="16" font-family="Georgia,serif">${i||12}</text>`;}).join('')}<path d="M120 120L120 54" stroke="#2b315d" stroke-width="6" stroke-linecap="round"/><path d="M120 120L81.895 98" stroke="#2b315d" stroke-width="10" stroke-linecap="round"/><circle cx="120" cy="120" r="8" fill="#2b315d"/><circle cx="120" cy="120" r="3" fill="#f0eee3"/></svg>`;
}
function renderLesson(){
 host.innerHTML=`<main class="review-screen"><section class="illustration lesson-scene" aria-label="Найди, кто танцует так же"><img class="room-original" src="assets/scene-0.jpg" alt="Четыре мышки на уроке балета. Найди мышку в позе, показанной на кнопке." draggable="false"><img class="scene-layer pose-edit" src="assets/dance-poses-v1.png" alt="" draggable="false"><img class="scene-layer fourth-pose-edit" src="assets/dance-fourth-pose-v1.png" alt="" draggable="false"><div class="lesson-art">${poseIds.map(id=>`<img class="scene-layer mouse-reaction reaction--${id}" src="assets/${id==='four'?'dance-fourth-pose-v1.png':'dance-poses-v1.png'}" alt="" aria-hidden="true">`).join('')}${[['purple','purple'],['purple-arm','purple'],['purple-foot','purple'],['white','white'],['white-body','white'],['pupil-three','three'],['pupil-four','four']].map(([cls,id])=>`<button class="lesson-target ${cls}" data-mouse="${id}" aria-label="${({'purple':'Мышка в фиолетовой пачке','white':'Ближняя мышка в белой пачке','three':'Средняя мышка в белой пачке','four':'Дальняя мышка в белой пачке'})[id]}"></button>`).join('')}</div>${lessonClock()}<button class="puzzle-tile" data-action="hint" aria-label="Покажи мышку в такой же позе"><svg class="wrong-mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M22 22L78 78M78 22L22 78"/></svg><span class="question" aria-hidden="true">?</span><img class="pose-symbol" src="assets/dance-source-purple-v6.svg" alt="Образец: руки в стороны, одна нога отведена" draggable="false"><img class="invitation-hand" src="assets/touch-hand.svg" alt="" aria-hidden="true"><span class="touch-ripple" aria-hidden="true"></span><span class="collected" aria-hidden="true">1 / 2</span></button></section><aside class="adult-panel lesson-panel"><div class="written-time"><svg viewBox="0 0 380 88" aria-hidden="true"><path d="M58 14H170Q180 14 190 6Q200 14 210 14H322Q322 30 342 30Q334 44 342 58Q322 58 322 74H210Q200 74 190 82Q180 74 170 74H58Q58 58 38 58Q46 44 38 30Q58 30 58 14Z" fill="#d5e4e8" fill-opacity=".6" stroke="#77638d" stroke-width="1.3"/><rect x="64" y="21" width="252" height="46" rx="20" fill="none" stroke="#a197ad" stroke-width=".7"/></svg><span>09:30–12:00</span></div><div class="adult-copy lesson-copy"></div><footer class="reading-tools"><div class="language-switch" role="group" aria-label="Language"><button data-language="fr" aria-label="Français">FR</button><button data-language="en" aria-label="English">EN</button></div><button class="reset-button" data-action="reset" aria-label="Начать заново">↺</button></footer></aside></main>`;
 updateLanguage(); updateSample(); armHint();
}
function updateLanguage(){
 const title=readingLanguage==='fr'?'La classe de danse':'Ballet Class';
 const area=host.querySelector('.adult-copy');
 area.lang=readingLanguage;
 area.innerHTML=`<section><h1>${title}</h1><p>${safe(LESSON_TEXTS[readingLanguage])}</p></section>`;
 host.querySelectorAll('[data-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.language===readingLanguage)));
 document.documentElement.lang=readingLanguage;
 fitLesson();
}
function setLanguage(language){
 if(!['fr','en'].includes(language))return;
 readingLanguage=language;
 try {localStorage.setItem('clock-reading-language',language);}catch{}
 updateLanguage();
}
function updateSample(){
 const id=rounds[round],sample=host.querySelector('.pose-symbol');
 sample.src=`assets/dance-source-${id}-v${id==='three'?7:6}.svg`;
 sample.alt=({purple:'Образец: руки в стороны, одна нога отведена',white:'Образец: руки овалом над головой, ноги вместе',three:'Образец: одна рука поднята, ноги скрещены',four:'Образец: руки округло внизу, одна нога отведена'})[id];
 host.querySelector('.collected').textContent=`${round+1} / ${rounds.length}`;
}
function fitLesson(){
 const area=host.querySelector('.adult-copy'),frame=host.querySelector('.review-screen');
 if(!area||!frame.clientWidth)return;
 let lo=10*frame.clientWidth/1920,hi=25*frame.clientWidth/1920;
 for(let i=0;i<16;i++){const mid=(lo+hi)/2;area.style.setProperty('--copy-font',`${mid}px`);if(area.scrollHeight<=area.clientHeight&&area.scrollWidth<=area.clientWidth)lo=mid;else hi=mid;}
 area.style.setProperty('--copy-font',`${Math.floor(lo*10)/10}px`);
}
function clearTimers(){clearTimeout(hintTimer);clearTimeout(reactionTimer);clearTimeout(guidanceTimer);clearWrongTap();}
function clearReactions(){host.querySelectorAll('.mouse-reaction').forEach(el=>el.classList.remove('found','guidance'));}
function armHint(){clearTimeout(hintTimer);}
function clearWrongTap(){
 clearTimeout(wrongTapTimer);
 const tile=host.querySelector('.puzzle-tile');
 tile.classList.remove('is-wrong');
 tile.setAttribute('aria-label','Покажи мышку в такой же позе');
}
function wrongTap(){
 if(busy||round>=rounds.length)return;
 clearTimeout(wrongTapTimer);
 const tile=host.querySelector('.puzzle-tile');
 tile.classList.add('is-wrong','touched');
 tile.setAttribute('aria-label','Попробуй ещё раз');
 wrongTapTimer=setTimeout(clearWrongTap,1000);
}
function chooseMouse(id){
 if(busy||round>=rounds.length)return false;
 if(id!==rounds[round]){wrongTap();return false;}
 clearTimers();clearReactions();busy=true;
 host.querySelector('.puzzle-tile').classList.add('touched');
 host.querySelector(`.reaction--${id}`).classList.add('found');
 reactionTimer=setTimeout(()=>{
  clearReactions();round++;busy=false;
  if(round===rounds.length){
   const tile=host.querySelector('.puzzle-tile');tile.hidden=false;
   const mark=host.querySelector('.question');mark.textContent='✓';mark.classList.add('is-complete');
   tile.setAttribute('aria-label',readingLanguage==='fr'?'Bravo !':'Well done!');
   host.querySelector('.collected').textContent=`${rounds.length} / ${rounds.length}`;
  }else{
   updateSample();armHint();
  }
 },1150);
 return true;
}
function resetLesson(){clearTimers();rounds=shufflePoses();round=0;busy=false;renderLesson();}
host.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button){if(event.target.closest('.lesson-scene'))wrongTap();return;}
 if(button.dataset.language){setLanguage(button.dataset.language);return;}
 if(button.dataset.mouse)chooseMouse(button.dataset.mouse);
 if(button.dataset.action==='hint'){clearWrongTap();button.classList.add('touched');}
 if(button.dataset.action==='reset')resetLesson();
});
window.addEventListener('resize',fitLesson);
renderLesson();
new ResizeObserver(fitLesson).observe(host);
document.fonts.ready.then(fitLesson);
