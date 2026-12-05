'use strict';
const root = document.querySelector('#app');
const SCENES = [
 {id:'morning',time:'07:00–09:00',original:'assets/scene-3.jpg',variant:'assets/morning-repaired.png',hit:{x:42,y:46,w:22,h:18}},
 {id:'performance',time:'19:00–23:00',original:'assets/scene-2.jpg',variant:'assets/curtain-closed.png',hit:{x:22,y:19,w:56,h:50}}
];
const state = {scene:0,done:[false,false],busy:false,modal:'intro',lang:'ru',infoLang:'en'};
try {const saved=localStorage.getItem('opera-language');if(COPY[saved])state.lang=saved;}catch{}
const imageStatus = new Map();
let lastActivity=Date.now(),generation=0,transitionTimer;
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy=()=>COPY[state.lang];
const paragraphs=value=>value.split('\n').filter(Boolean).map(p=>`<p>${escapeHtml(p)}</p>`).join('');
function switches(){
 return `<div class="css-switcher" role="group" aria-label="${copy().language}">${LANGUAGE_OPTIONS.map(([code,label,name])=>`<button class="language-option" data-language="${code}" aria-label="${name}" aria-pressed="${state.lang===code}">${label}</button>`).join('')}</div>`;
}
function modalHtml(){
 const c=copy();if(!state.modal)return '';
 if(state.modal==='intro')return `<div class="backdrop"></div><aside class="modal intro" role="dialog" aria-modal="true" aria-labelledby="intro-title"><button class="close" data-action="close" aria-label="${c.close}">×</button><h1 id="intro-title">${c.title}</h1><div class="copy intro-copy">${paragraphs(c.intro)}</div>${switches()}<button class="start" data-action="begin" data-modal-primary>${c.start}</button></aside>`;
 const a=ADULT_TEXTS[state.infoLang],entry=a.stages[state.scene];
 return `<div class="backdrop"></div><section class="modal information" role="dialog" aria-modal="true" aria-labelledby="info-title"><button class="close" data-action="close" aria-label="${c.close}">×</button><div class="info-heading"><span class="info-time">${SCENES[state.scene].time}</span><div class="css-switcher" role="group" aria-label="Language"><button class="language-option" data-info-language="fr" aria-label="Français" aria-pressed="${state.infoLang==='fr'}">FR</button><button class="language-option" data-info-language="en" aria-label="English" aria-pressed="${state.infoLang==='en'}">EN</button></div></div><div class="copy info-copy" lang="${state.infoLang}" tabindex="0"><h1 id="info-title">${entry.title}</h1>${paragraphs(entry.body)}<hr><h2>${a.heading}</h2>${paragraphs(a.context)}</div><button class="introduction-link" data-action="intro">${c.home}</button></section>`;
}
function render(){
 const c=copy(),scene=SCENES[state.scene];
 document.documentElement.lang=state.lang;document.title=c.title;
 root.innerHTML=`<main class="exhibit" aria-label="${c.title}"><div class="stage scene--${scene.id} ${state.done[state.scene]?'is-after':''}"><img class="original" src="${scene.original}" alt="${c.names[state.scene]}" draggable="false"><img class="variant" src="${scene.variant}" alt="" aria-hidden="true" draggable="false"><header class="scene-heading"><h1>${c.names[state.scene]}</h1><span>${scene.time}</span></header><button class="info" data-action="info" aria-label="${c.info}"><span aria-hidden="true">i</span></button><button class="hotspot" data-action="activate" aria-label="${c.actions[state.scene]}" style="left:${scene.hit.x}%;top:${scene.hit.y}%;width:${scene.hit.w}%;height:${scene.hit.h}%"><span class="touch-marker" aria-hidden="true"><img src="assets/touch-hand.svg" alt=""></span></button><footer class="scene-footer"><p class="prompt" role="status" aria-live="polite"></p><button class="next" data-action="next" hidden>${state.scene===0?c.next:c.restart}</button></footer></div></main><div id="modal-layer">${modalHtml()}</div>`;
 sync();focusModal();
}
function renderModal(){
 const layer=root.querySelector('#modal-layer');if(layer)layer.innerHTML=modalHtml();
 const main=root.querySelector('.exhibit');if(main)main.inert=Boolean(state.modal);
 focusModal();
}
function focusModal(){
 const main=root.querySelector('.exhibit');if(main)main.inert=Boolean(state.modal);
 if(state.modal)requestAnimationFrame(()=>(root.querySelector('[data-modal-primary]')||root.querySelector('.modal .language-option'))?.focus({preventScroll:true}));
}
function ready(){const s=SCENES[state.scene];return imageStatus.get(s.original)==='ready'&&imageStatus.get(s.variant)==='ready';}
function failed(){const s=SCENES[state.scene];return imageStatus.get(s.original)==='failed'||imageStatus.get(s.variant)==='failed';}
function sync(){
 const c=copy(),done=state.done[state.scene];
 const stage=root.querySelector('.stage');stage?.classList.toggle('is-after',done);
 const hit=root.querySelector('.hotspot');
 if(hit){hit.hidden=done;hit.disabled=state.busy||!ready();}
 const prompt=root.querySelector('.prompt');if(prompt)prompt.textContent=failed()?c.error:(done&&!state.busy?c.after[state.scene]:c.before[state.scene]);
 const next=root.querySelector('.next');if(next)next.hidden=!done||state.busy;
 if(hit&&failed()){hit.disabled=false;hit.setAttribute('aria-label',c.error);}
}
function loadImage(src){
 imageStatus.set(src,'loading');const image=new Image();
 image.onload=()=>{imageStatus.set(src,'ready');sync();};
 image.onerror=()=>{imageStatus.set(src,'failed');sync();};
 image.src=src;
}
function cancelTransition(){generation++;clearTimeout(transitionTimer);state.busy=false;}
function reset(){cancelTransition();state.scene=0;state.done=[false,false];state.modal='intro';lastActivity=Date.now();render();}
function activate(){
 if(state.modal||state.busy||state.done[state.scene])return;
 if(!ready()){if(failed()){const scene=SCENES[state.scene];for(const src of [scene.original,scene.variant])if(imageStatus.get(src)==='failed')loadImage(src);}return;}
 state.done[state.scene]=true;state.busy=true;sync();
 const token=generation;
 transitionTimer=setTimeout(()=>{if(generation!==token)return;state.busy=false;sync();if(!state.modal)root.querySelector('.next')?.focus({preventScroll:true});},900);
}
function interact(action){
 lastActivity=Date.now();
 if(action==='begin'||action==='close'){state.modal=null;renderModal();root.querySelector(state.done[state.scene]?'.next':'.hotspot')?.focus({preventScroll:true});return;}
 if(action==='intro'){state.modal='intro';renderModal();return;}
 if(action==='info'){state.modal='info';state.infoLang=state.lang==='fr'?'fr':'en';renderModal();return;}
 if(action==='activate'){activate();return;}
 if(action==='next'){
  if(state.modal||state.busy||!state.done[state.scene])return;
  if(state.scene===1){reset();return;}
  cancelTransition();state.scene=1;render();
 }
}
root.addEventListener('click',event=>{
 const button=event.target.closest('button');if(!button||button.disabled)return;
 if(state.modal&&!button.closest('.modal'))return;
 if(button.dataset.language){state.lang=button.dataset.language;try{localStorage.setItem('opera-language',state.lang);}catch{}render();lastActivity=Date.now();return;}
 if(button.dataset.infoLanguage){state.infoLang=button.dataset.infoLanguage;renderModal();lastActivity=Date.now();return;}
 if(button.dataset.action)interact(button.dataset.action);
});
for(const name of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(name,()=>{lastActivity=Date.now();},{passive:true});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'){state.modal?interact('close'):interact('intro');return;}
 if(event.key==='Tab'&&state.modal){
  const controls=[...root.querySelectorAll('.modal button,.modal [tabindex="0"]')].filter(el=>!el.disabled);
  const first=controls[0],last=controls.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
 }
});
setInterval(()=>{if(state.modal!=='intro'&&Date.now()-lastActivity>180000)reset();},1000);
render();
for(const scene of SCENES)for(const src of [scene.original,scene.variant])loadImage(src);
