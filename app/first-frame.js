'use strict';
/* Morning search: independent slipper layers and a crossfade to the original pose. */
const host = document.querySelector('#app');
let readingLanguage = 'fr';
let hintRequested = false;
const foundSlippers = new Set();
let pickupInProgress = false;
let pickupTimer;
let morningWrongTimer;
function clearMorningWrong(){clearTimeout(morningWrongTimer);host.querySelector('.puzzle-tile')?.classList.remove('is-wrong');}
function morningWrong(){
 if(pickupInProgress||foundSlippers.size===2)return;
 clearMorningWrong();host.querySelector('.puzzle-tile').classList.add('is-wrong');
 morningWrongTimer=setTimeout(clearMorningWrong,1000);
}
const labels = {
 fr:{title:'Le matin',help:'Chercher les chaussons',shoe:'Chausson',found:'Chausson trouvé',reset:'Recommencer',context:'Théophile Gautier et les petits rats de l’Opéra',close:'Fermer',clock:'Le matin, de 7 heures à 9 heures. Les aiguilles indiquent 8 heures.'},
 en:{title:'Morning',help:'Look for the ballet slippers',shoe:'Ballet slipper',found:'Slipper found',reset:'Start again',context:'Théophile Gautier and the Little Opera Rats',close:'Close',clock:'Morning, from 7 to 9 a.m. The hands show 8 a.m.'}
};
function safe(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function analogClock(){
 const numbers=['12','1','2','3','4','5','6','7','8','9','10','11'];
 return `<svg class="morning-clock" viewBox="0 0 240 240" role="img" aria-label="${labels[readingLanguage].clock}"><circle cx="120" cy="120" r="116" fill="#bcdce8" stroke="#708eae" stroke-width="2"/><circle cx="120" cy="120" r="88" fill="#d5e8ec" stroke="#526a99" stroke-width="1.5"/><path class="time-sector" d="M120 120L79 191.014A82 82 0 0 1 38 120Z" fill="#68428f" opacity=".88"/>${numbers.map((n,i)=>{const a=i*Math.PI/6,x=120+101*Math.sin(a),y=120-101*Math.cos(a);return `<circle cx="${x}" cy="${y}" r="13.5" fill="#f2f2e9"/><text x="${x}" y="${y+5}" text-anchor="middle" fill="#292d5f" font-size="16" font-family="Georgia,serif">${n}</text>`;}).join('')}<path d="M120 120L120 54" stroke="#2b315d" stroke-width="6" stroke-linecap="round"/><path d="M120 120L81.895 142" stroke="#2b315d" stroke-width="10" stroke-linecap="round"/><circle cx="120" cy="120" r="8" fill="#2b315d"/><circle cx="120" cy="120" r="3" fill="#f0eee3"/></svg>`;
}
let fitObserver;
const savedFonts = {};
try {const language=localStorage.getItem('clock-reading-language');if(labels[language])readingLanguage=language;}catch{}
function timeVignette(){
 return `<div class="written-time"><svg viewBox="0 0 380 88" aria-hidden="true"><path d="M58 14H170Q180 14 190 6Q200 14 210 14H322Q322 30 342 30Q334 44 342 58Q322 58 322 74H210Q200 74 190 82Q180 74 170 74H58Q58 58 38 58Q46 44 38 30Q58 30 58 14Z" fill="#d5e4e8" fill-opacity=".6" stroke="#77638d" stroke-width="1.3"/><rect x="64" y="21" width="252" height="46" rx="20" fill="none" stroke="#a197ad" stroke-width=".7"/><g fill="none" stroke="#77638d" stroke-width="1.2" stroke-linecap="round"><path d="M42 44C25 24 11 31 16 42C21 52 33 37 25 34M42 44C25 64 11 57 16 46C21 36 33 51 25 54"/><path d="M338 44C355 24 369 31 364 42C359 52 347 37 355 34M338 44C355 64 369 57 364 46C359 36 347 51 355 54"/></g><circle cx="190" cy="8" r="2" fill="#77638d"/><circle cx="190" cy="80" r="2" fill="#77638d"/></svg><span>7:00‒9:00</span></div>`;
}
function pictureLayer(classes,source='morning-search-v1.png'){
 return `<img class="scene-layer ${classes}" src="assets/${source}" alt="" aria-hidden="true" draggable="false">`;
}
function slipperSample(){
 // Clip the actual trunk slipper, preserving its pixels, orientation and ribbons.
 return `<svg class="slipper-symbol" viewBox="216 768 120 118" aria-hidden="true"><defs><clipPath id="morning-slipper-clip"><path d="M247 775C257 770 286 779 303 787C315 792 328 800 329 810C331 819 322 824 311 823C302 823 293 819 285 815C289 823 285 840 279 857C274 873 262 877 246 882C255 873 260 866 264 854C268 840 267 830 274 816L271 814C266 824 258 828 256 841C254 854 241 864 220 864C230 859 236 853 237 843C238 830 245 825 255 821C262 817 265 812 266 809C256 813 246 813 242 806C237 797 239 782 247 775Z"/></clipPath></defs><image href="assets/morning-search-v1.png" width="1254" height="1254" clip-path="url(#morning-slipper-clip)"/></svg>`;
}
function fitCopy(){
 const area=host.querySelector('.adult-copy'),frame=host.querySelector('.review-screen');
 if(!area||!frame||!frame.clientWidth||!area.clientHeight)return;
 const scale=frame.clientWidth/1920;
 let low=Math.max(6,14*scale),high=Math.max(low,25*scale);
 const fits=size=>{
  area.style.setProperty('--copy-font',`${size}px`);
  return area.scrollHeight<=area.clientHeight&&area.scrollWidth<=area.clientWidth;
 };
 // Measure each language's actual line wrapping instead of assuming equal lengths.
 while(!fits(low)&&low>6)low=Math.max(6,low-1);
 for(let i=0;i<14;i++){const middle=(low+high)/2;if(fits(middle))low=middle;else high=middle;}
 const size=Math.floor(low*10)/10;
 area.style.setProperty('--copy-font',`${size}px`);
 savedFonts[readingLanguage]=size;
}
function renderFrame(){
 const c=labels[readingLanguage],a=ADULT_TEXTS[readingLanguage],entry=a.stages[0];
 const phase=foundSlippers.size===2?'search-complete holding-slipper':foundSlippers.size===1?'holding-slipper':'';
 document.documentElement.lang=readingLanguage;
 document.title=`${c.title} · Les petits rats de l’Opéra`;
 host.innerHTML=`<main class="review-screen"><section class="illustration ${phase}" aria-label="${c.title}"><img class="room-original" src="assets/scene-3.jpg" alt="${readingLanguage==='fr'?'Une petite souris cherche ses deux chaussons dans sa chambre.':'A little mouse searches for her two ballet slippers in her room.'}" draggable="false">${pictureLayer('floor-cleanup')}${pictureLayer('stockings-cleanup')}${pictureLayer('hidden-slipper art--trunk '+(foundSlippers.has('trunk')?'is-removed':''))}${pictureLayer('hidden-slipper art--bookcase '+(foundSlippers.has('bookcase')?'is-removed':''))}${pictureLayer('shrug-character','morning-shrug-v2.png')}${pictureLayer('final-character','morning-ready-v1.png')}${analogClock()}<button class="shoe-target trunk" data-shoe="trunk" aria-label="${c.shoe} · 1" ${foundSlippers.has('trunk')?'hidden disabled':''}></button><button class="shoe-target bookcase" data-shoe="bookcase" aria-label="${c.shoe} · 2" ${foundSlippers.has('bookcase')?'hidden disabled':''}></button><button class="puzzle-tile ${hintRequested?'touched':''}" data-action="hint" aria-label="${c.help}"><span class="question ${foundSlippers.size===2?'is-complete':''}" aria-hidden="true">${foundSlippers.size===2?'✓':'?'}</span>${slipperSample()}<img class="invitation-hand" src="assets/touch-hand.svg" alt="" aria-hidden="true"><span class="touch-ripple" aria-hidden="true"></span><span class="collected" role="status" aria-live="polite">${foundSlippers.size?`${foundSlippers.size} / 2`:''}</span></button></section><aside class="adult-panel">${timeVignette()}<div class="adult-copy" lang="${readingLanguage}"><section class="adult-block"><h1>${entry.title}</h1><p>${safe(entry.body)}</p></section><section class="historical-copy"><h2>${safe(a.heading)}</h2>${a.context.split('\n').map(p=>`<p>${safe(p)}</p>`).join('')}</section></div><footer class="reading-tools"><div class="language-switch" role="group" aria-label="Language"><button data-language="fr" aria-label="Français" aria-pressed="${readingLanguage==='fr'}">FR</button><button data-language="en" aria-label="English" aria-pressed="${readingLanguage==='en'}">EN</button></div><button class="reset-button" data-action="reset" aria-label="${c.reset}">↺</button></footer></aside></main>`;
 requestAnimationFrame(fitCopy);
 if(typeof ResizeObserver!=='undefined'){
  fitObserver??=new ResizeObserver(fitCopy);
  fitObserver.disconnect();fitObserver.observe(host.querySelector('.review-screen'));
 }
}
function takeSlipper(id){
 if(!['trunk','bookcase'].includes(id)||foundSlippers.has(id)||pickupInProgress)return false;
 clearMorningWrong();
 foundSlippers.add(id);hintRequested=true;
 const scene=host.querySelector('.illustration');
 scene.classList.add('holding-slipper');
 if(foundSlippers.size===2){
  scene.classList.add('search-complete');
  const mark=host.querySelector('.question');mark.textContent='✓';mark.classList.add('is-complete');
 }
 host.querySelector(`.art--${id}`).classList.add('is-removed');
 const target=host.querySelector(`.shoe-target.${id}`);target.hidden=true;target.disabled=true;
 host.querySelector('.collected').textContent=`${foundSlippers.size} / 2`;
 host.querySelector('.reset-button').hidden=false;
 host.querySelector('.puzzle-tile').classList.add('touched');
 pickupInProgress=true;
 pickupTimer=setTimeout(()=>{pickupInProgress=false;if(typeof window!=='undefined')window.dispatchEvent(new Event('clock-state-change'));},1000);
 return true;
}
function resetSearch(){
 clearMorningWrong();
 clearTimeout(pickupTimer);pickupInProgress=false;
 foundSlippers.clear();hintRequested=false;renderFrame();
}
function setLanguage(language){
 if(!labels[language])return;
 readingLanguage=language;
 try{localStorage.setItem('clock-reading-language',language);}catch{}
 const c=labels[language],a=ADULT_TEXTS[language],entry=a.stages[0];
 document.documentElement.lang=language;
 document.title=`${c.title} · Les petits rats de l’Opéra`;
 const area=host.querySelector('.adult-copy');area.lang=language;
 area.innerHTML=`<section class="adult-block"><h1>${entry.title}</h1><p>${safe(entry.body)}</p></section><section class="historical-copy"><h2>${safe(a.heading)}</h2>${a.context.split('\n').map(p=>`<p>${safe(p)}</p>`).join('')}</section>`;
 host.querySelectorAll('[data-language]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.language===language)));
 host.querySelector('.illustration').setAttribute('aria-label',c.title);
 host.querySelector('.morning-clock').setAttribute('aria-label',c.clock);
 host.querySelector('.puzzle-tile').setAttribute('aria-label',c.help);
 host.querySelector('.reset-button').setAttribute('aria-label',c.reset);
 host.querySelectorAll('[data-shoe]').forEach((b,i)=>b.setAttribute('aria-label',`${c.shoe} · ${i+1}`));
 requestAnimationFrame(fitCopy);
}
host.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button){if(event.target.closest('.illustration')&&!event.target.closest('.morning-clock'))morningWrong();return;}
 if(button.disabled)return;
 if(button.dataset.language){setLanguage(button.dataset.language);return;}
 if(button.dataset.shoe){takeSlipper(button.dataset.shoe);return;}
 if(button.dataset.action==='hint'){hintRequested=true;button.classList.add('touched');}
 if(button.dataset.action==='reset')resetSearch();
});
if(typeof window!=='undefined')window.addEventListener('resize',fitCopy);
renderFrame();
if(document.fonts)document.fonts.ready.then(fitCopy);
