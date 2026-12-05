'use strict';
const homeHost=document.querySelector('#app');
const homePoseIds=['side','oval','cross'];
let homeLanguage='fr';
try{const saved=localStorage.getItem('clock-reading-language');if(['fr','en'].includes(saved))homeLanguage=saved;}catch{}
function homeUpdateLanguage(){
 const area=homeHost.querySelector('.adult-copy');
 area.lang=homeLanguage;
 area.innerHTML=`<section><h1>${homeLanguage==='fr'?'À la maison':'Home'}</h1><p>${HOME_TEXTS[homeLanguage]}</p></section>`;
 homeHost.querySelectorAll('[data-language]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.language===homeLanguage)));
 document.documentElement.lang=homeLanguage;
 document.title=homeLanguage==='fr'?'À la maison':'Home';
 homeHost.querySelector('[data-action=reset]').setAttribute('aria-label',homeLanguage==='fr'?'Recommencer':'Start again');
 homeSample();homeFit();
}
function homeSetLanguage(language){
 if(!['fr','en'].includes(language))return;
 homeLanguage=language;
 try{localStorage.setItem('clock-reading-language',language);}catch{}
 homeUpdateLanguage();
}

let homeSequence=[],homeStep=0,homeBusy=false,homeFound=new Set(),homeTimers=[],homeWrongTimer;
function homeLater(fn,ms){homeTimers.push(setTimeout(fn,ms));}
function homeOrder(){const pool=[...homePoseIds];return [pool.splice(Math.floor(Math.random()*3),1)[0],pool.splice(Math.floor(Math.random()*2),1)[0],pool[0]];}
function homeClock(){return `<svg class="morning-clock" viewBox="0 0 240 240" role="img" aria-label="16:00–18:00; 16:00"><circle cx="120" cy="120" r="116" fill="#bcdce8" stroke="#708eae" stroke-width="2"/><circle cx="120" cy="120" r="88" fill="#d5e8ec" stroke="#526a99" stroke-width="1.5"/><path d="M120 120L191.014 161A82 82 0 0 1 120 202Z" fill="#68428f" opacity=".88"/>${Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,x=120+101*Math.sin(a),y=120-101*Math.cos(a);return `<circle cx="${x}" cy="${y}" r="13.5" fill="#f2f2e9"/><text x="${x}" y="${y+5}" text-anchor="middle" fill="#292d5f" font-size="16" font-family="Georgia,serif">${i||12}</text>`;}).join('')}<path d="M120 120V54" stroke="#2b315d" stroke-width="6" stroke-linecap="round"/><path d="M120 120L158.105 142" stroke="#2b315d" stroke-width="10" stroke-linecap="round"/><circle cx="120" cy="120" r="8" fill="#2b315d"/></svg>`;}
function homeFit(){const area=homeHost.querySelector('.adult-copy'),scale=homeHost.querySelector('.review-screen').clientWidth/1920;let lo=12*scale,hi=27*scale;for(let i=0;i<16;i++){const m=(lo+hi)/2;area.style.setProperty('--copy-font',m+'px');if(area.scrollHeight<=area.clientHeight&&area.scrollWidth<=area.clientWidth)lo=m;else hi=m;}area.style.setProperty('--copy-font',Math.floor(lo*10)/10+'px');}
function homeSample(){const tile=homeHost.querySelector('.puzzle-tile'),done=homeStep===homeSequence.length;tile.classList.toggle('completed',done);tile.querySelector('.question').textContent=done?'✓':'?';tile.querySelector('.question').classList.toggle('is-complete',done);tile.querySelector('.home-sample').src=`assets/home-rehearsal/pose-${homeSequence[Math.min(homeStep,homeSequence.length-1)]}.png`;tile.querySelector('.collected').textContent=`${homeStep} / ${homeSequence.length}`;tile.setAttribute('aria-label',done?(homeLanguage==='fr'?'Bravo !':'Well done!'):(homeLanguage==='fr'?'Trouve le même dessin':'Find the matching drawing'));homeHost.querySelector('.home-status').textContent=tile.getAttribute('aria-label');}
function homeClearWrong(){clearTimeout(homeWrongTimer);homeHost.querySelector('.puzzle-tile')?.classList.remove('is-wrong');}
function homeWrong(){if(homeBusy||homeStep===homeSequence.length)return;homeClearWrong();homeHost.querySelector('.puzzle-tile').classList.add('is-wrong');homeWrongTimer=setTimeout(homeClearWrong,1000);}
function homeChoose(id){
 if(homeBusy||homeStep===homeSequence.length)return false;
 if(id!==homeSequence[homeStep]){homeWrong();return false;}
 homeClearWrong();homeBusy=true;homeFound.add(id);
 homeHost.querySelector(`[data-pose=${id}]`).classList.add('found');
 homeHost.querySelector('.puzzle-tile').classList.add('touched');
 homeHost.querySelector('.home-initial').style.opacity='0';
 homeHost.querySelectorAll('.home-mouse').forEach(el=>el.classList.remove('visible'));
 // Fade through the clean room: old and new limbs are never shown together.
 homeLater(()=>{
  homeHost.querySelectorAll('.home-initial,.home-mouse').forEach(el=>el.getAnimations().forEach(animation=>animation.finish()));
  homeHost.querySelector(`[data-character=${id}]`).classList.add('visible');
 },420);
 homeLater(()=>{homeStep++;homeBusy=false;homeSample();},1050);
 return true;
}
function homeReset(){homeClearWrong();homeTimers.forEach(clearTimeout);homeTimers=[];homeSequence=homeOrder();homeStep=0;homeBusy=false;homeFound=new Set();
 homeHost.innerHTML=`<main class="review-screen"><section class="illustration home-scene" aria-label="À la maison · Помоги мышке вспомнить танец"><img class="room-original" src="assets/scene-5.jpg" alt="Мышка репетирует дома; найди листочек с таким же рисунком, как в подсказке." draggable="false"><div class="home-art"><img class="scene-layer home-local" src="assets/home-rehearsal/room-clean-v1.png" alt=""><img class="home-idle home-initial" src="assets/home-rehearsal/pose-idle-v2.png" alt="" draggable="false">${homePoseIds.map(id=>`<img class="home-mouse" data-character="${id}" src="assets/home-rehearsal/pose-${id}.png" alt="" draggable="false">`).join('')}${homePoseIds.map((id,i)=>`<button class="home-sheet" data-pose="${id}" aria-label="${['Листочек на кровати: руки в стороны','Листочек на столе: руки над головой','Листочек возле корзинки: одна рука поднята'][i]}"><img src="assets/home-rehearsal/pose-${id}.png" alt="" draggable="false"></button>`).join('')}</div>${homeClock()}<button class="puzzle-tile" data-action="hint"><svg class="home-wrong-mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M22 22L78 78M78 22L22 78"/></svg><span class="question" aria-hidden="true">?</span><img class="home-sample" alt="" draggable="false"><img class="invitation-hand" src="assets/touch-hand.svg" alt="" aria-hidden="true"><span class="touch-ripple" aria-hidden="true"></span><span class="collected" aria-hidden="true"></span></button><span class="home-status" role="status" aria-live="polite"></span></section><aside class="adult-panel"><div class="written-time"><svg viewBox="0 0 380 88" aria-hidden="true"><path d="M58 14H170L190 6L210 14H322Q322 30 342 30Q334 44 342 58Q322 58 322 74H210L190 82L170 74H58Q58 58 38 58Q46 44 38 30Q58 30 58 14Z" fill="#d5e4e8" fill-opacity=".6" stroke="#77638d" stroke-width="1.3"/></svg><span>16:00–18:00</span></div><div class="adult-copy home-copy"></div><footer class="reading-tools"><div class="language-switch" role="group" aria-label="Language"><button data-language="fr" aria-label="Français">FR</button><button data-language="en" aria-label="English">EN</button></div><button class="reset-button" data-action="reset" aria-label="Recommencer · Start again">↺</button></footer></aside></main>`;
 homeUpdateLanguage();
}
homeHost.addEventListener('click',event=>{const b=event.target.closest('button');if(b?.dataset.action==='reset')homeReset();else if(b?.dataset.language)homeSetLanguage(b.dataset.language);else if(b?.dataset.pose)homeChoose(b.dataset.pose);else if(b?.dataset.action==='hint'){b.classList.add('touched');homeClearWrong();}else if(event.target.closest('.home-scene'))homeWrong();});
homeReset();window.addEventListener('resize',homeFit);document.fonts.ready.then(homeFit);
