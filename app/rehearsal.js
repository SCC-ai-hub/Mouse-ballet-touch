'use strict';
const rehearsalHost = document.querySelector('#app');
const flowerNames = {blue:['bleues','blue'],red:['rouges','red'],purple:['violettes','purple']};
let sequence = [], step = 0, busy = false, transitionTimer, wrongTimer, idleTimer;
let readingLanguage = 'fr';
try {const saved=localStorage.getItem('clock-reading-language');if(['fr','en'].includes(saved))readingLanguage=saved;}catch{}
function armIdleHint(){clearTimeout(idleTimer);}
function updateLanguage(){
 const area=rehearsalHost.querySelector('.adult-copy');
 area.lang=readingLanguage;
 area.innerHTML=`<section class="adult-block"><h1>${readingLanguage==='fr'?'La répétition':'Rehearsal'}</h1><p>${REHEARSAL_TEXTS[readingLanguage]}</p></section>`;
 rehearsalHost.querySelectorAll('[data-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.language===readingLanguage)));
 document.documentElement.lang=readingLanguage;
 document.title=readingLanguage==='fr'?'La répétition':'Rehearsal';
 showSample();requestAnimationFrame(fitRehearsalCopy);
}
function setLanguage(language){
 if(!['fr','en'].includes(language))return;
 readingLanguage=language;
 try {localStorage.setItem('clock-reading-language',language);}catch{}
 updateLanguage();
}
function clearWrongTap(){
 clearTimeout(wrongTimer);
 rehearsalHost.querySelector('.puzzle-tile')?.classList.remove('is-wrong');
}
function wrongTap(){
 if(busy||step===3)return;
 clearTimeout(wrongTimer);
 rehearsalHost.querySelector('.puzzle-tile').classList.add('is-wrong');
 wrongTimer=setTimeout(clearWrongTap,1000);
}
function butterflyLayers(){
 const assets={blue:'gold',red:'teal',purple:'lemon'};
 return Object.entries(assets).map(([color,asset])=>`<img class="flower-butterfly butterfly--${color}" data-butterfly="${color}" src="assets/rehearsal/butterfly-${asset}-v1.png" alt="" aria-hidden="true" draggable="false">`).join('');
}
function randomOrder(){
 const colors = Object.keys(flowerNames);
 // Start with a large, nearby flower; the distant blue one comes later.
 const first = Math.random()<.5?'red':'purple';
 colors.splice(colors.indexOf(first),1);
 const second=colors.splice(Math.floor(Math.random()*colors.length),1)[0];
 return [first,second,colors[0]];
}
function rehearsalClock(){
 const numbers=Array.from({length:12},(_,i)=>i||12).map((n,i)=>{
  const a=i*Math.PI/6,x=120+101*Math.sin(a),y=120-101*Math.cos(a);
  return `<circle cx="${x}" cy="${y}" r="13.5" fill="#f2f2e9"/><text x="${x}" y="${y+5}" text-anchor="middle" fill="#292d5f" font-size="16" font-family="Georgia,serif">${n}</text>`;
 }).join('');
 return `<svg class="morning-clock" viewBox="0 0 240 240" role="img" aria-label="12:30–15:30; 14:00"><circle cx="120" cy="120" r="116" fill="#bcdce8" stroke="#708eae" stroke-width="2"/><circle cx="120" cy="120" r="88" fill="#d5e8ec" stroke="#526a99" stroke-width="1.5"/><path d="M120 120L141.223 40.794A82 82 0 0 1 199.206 141.223Z" fill="#68428f" opacity=".88"/>${numbers}<path d="M120 120V54" stroke="#2b315d" stroke-width="6" stroke-linecap="round"/><path d="M120 120L158.105 98" stroke="#2b315d" stroke-width="10" stroke-linecap="round"/><circle cx="120" cy="120" r="8" fill="#2b315d"/><circle cx="120" cy="120" r="3" fill="#f0eee3"/></svg>`;
}
function fitRehearsalCopy(){
 const copy = rehearsalHost.querySelector('.adult-copy');
 const scale = rehearsalHost.querySelector('.review-screen').clientWidth/1920;
 let size=25*scale;
 copy.style.fontSize=`${size}px`;
 while(copy.scrollHeight>copy.clientHeight && size>12*scale){size-=.2;copy.style.fontSize=`${size}px`;}
}
function showSample(){
 const tile=rehearsalHost.querySelector('.puzzle-tile'),complete=step===3;
 const color=sequence[Math.min(step,2)];
 tile.classList.toggle('completed',complete);
 const question=tile.querySelector('.question');
 question.textContent=complete?'✓':'?';question.classList.toggle('is-complete',complete);
 tile.querySelector('.flower-symbol').src=`assets/rehearsal/hint-${color}-v1.svg`;
 const names=flowerNames[color];
 const message=complete?(readingLanguage==='fr'?'Bravo !':'Well done!'):(readingLanguage==='fr'?`Cherche les fleurs ${names[0]}`:`Find the ${names[1]} flowers`);
 tile.setAttribute('aria-label',message);
 rehearsalHost.querySelector('.status-announcement').textContent=message;
 rehearsalHost.querySelector('.collected').textContent=`${step} / 3`;
 if(complete){clearTimeout(idleTimer);tile.classList.remove('idle-invitation');}
}
function chooseFlower(color){
 if(busy||step===3)return false;
 if(color!==sequence[step]){wrongTap();return false;}
 busy=true;
 
 rehearsalHost.querySelector(`[data-butterfly="${color}"]`).classList.add('is-visible');
 const tile=rehearsalHost.querySelector('.puzzle-tile');
 tile.classList.add('accepted');
 clearWrongTap();
 // Fade in a resting butterfly, then present the next colour.
 transitionTimer=setTimeout(()=>{
  tile.classList.remove('accepted');
  step++;busy=false;showSample();
 },1000);
 return true;
}
function resetRehearsal(){
 clearTimeout(transitionTimer);clearTimeout(wrongTimer);clearTimeout(idleTimer);
 sequence=randomOrder();step=0;busy=false;
 rehearsalHost.innerHTML=`<main class="review-screen rehearsal"><section class="illustration" aria-label="La répétition · Rehearsal"><img class="rehearsal-art" src="assets/rehearsal/scene-4-original.jpg" alt="Une souris sur une banquette devant une fenêtre fleurie. A mouse on a bench beside a flower-filled window." draggable="false"><img class="rehearsal-art" src="assets/rehearsal/cornflower-petals-overlay-v1.png" alt="" aria-hidden="true">${rehearsalClock()}${butterflyLayers()}${Object.entries(flowerNames).map(([id,n])=>`<button class="flower-target" data-color="${id}" aria-label="Fleurs ${n[0]} · ${n[1]} flowers"></button>`).join('')}<button class="puzzle-tile" data-action="hint"><svg class="wrong-mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M22 22L78 78M78 22L22 78"/></svg><span class="question" aria-hidden="true">?</span><img class="flower-symbol" alt="" draggable="false"><img class="invitation-hand" src="assets/touch-hand.svg" alt="" aria-hidden="true"><span class="touch-ripple" aria-hidden="true"></span></button><span class="collected" aria-hidden="true"></span><span class="status-announcement" role="status" aria-live="polite"></span></section><aside class="adult-panel"><div class="written-time"><svg viewBox="0 0 380 88" aria-hidden="true"><path d="M58 14H170L190 6L210 14H322Q322 30 342 30Q334 44 342 58Q322 58 322 74H210L190 82L170 74H58Q58 58 38 58Q46 44 38 30Q58 30 58 14Z" fill="#d5e4e8" fill-opacity=".6" stroke="#77638d" stroke-width="1.3"/><rect x="64" y="21" width="252" height="46" rx="20" fill="none" stroke="#a197ad"/></svg><span>12:30–15:30</span></div><div class="adult-copy"></div><footer class="reading-tools"><div class="language-switch" role="group" aria-label="Language"><button data-language="fr" aria-label="Français">FR</button><button data-language="en" aria-label="English">EN</button></div><button class="reset-button" data-action="reset" aria-label="Recommencer · Start again">↺</button></footer></aside></main>`;
 updateLanguage();armIdleHint();
}
rehearsalHost.addEventListener('pointerdown',armIdleHint);
rehearsalHost.addEventListener('click',event=>{
 armIdleHint();
 const button=event.target.closest('button');
 if(button?.dataset.action==='reset'){resetRehearsal();return;}
 if(button?.dataset.language){setLanguage(button.dataset.language);return;}
 if(button?.dataset.action==='hint'){clearWrongTap();return;}
 if(button?.dataset.color){chooseFlower(button.dataset.color);return;}
 if(event.target.closest('.illustration'))wrongTap();
});
window.addEventListener('resize',fitRehearsalCopy);
resetRehearsal();
if(document.fonts)document.fonts.ready.then(fitRehearsalCopy);
