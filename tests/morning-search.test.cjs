/* Both possible first taps must remove only that slipper and restore the holding pose. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const base=path.resolve(__dirname,'..');
function makeGame(){
 const elements=new Map(),timers=new Map();let id=0;
 function element(selector){
  if(!elements.has(selector)){
   const classes=new Set();
   elements.set(selector,{hidden:false,disabled:false,textContent:'',setAttribute(){},classList:{add(c){classes.add(c);},remove(c){classes.delete(c);},contains(c){return classes.has(c);}}});
  }
  return elements.get(selector);
 }
 const host={innerHTML:'',addEventListener(){},querySelector:element,querySelectorAll(){return [];}};
 const context=vm.createContext({document:{querySelector(){return host;},documentElement:{},addEventListener(){}},requestAnimationFrame(){},setTimeout(fn){timers.set(++id,fn);return id;},clearTimeout(i){timers.delete(i);}});
 for(const name of ['content.js','first-frame.js'])vm.runInContext(fs.readFileSync(path.join(base,'app',name),'utf8'),context,{filename:name});
 return {run:s=>vm.runInContext(s,context),host,element,finish(){for(const [id,fn] of [...timers]){timers.delete(id);fn();}}};
}
for(const first of ['trunk','bookcase']){
 const second=first==='trunk'?'bookcase':'trunk',game=makeGame();
 assert.equal(game.run(`takeSlipper('${first}')`),true);
 assert.equal(game.run('foundSlippers.size'),1);
 assert.ok(game.element('.illustration').classList.contains('holding-slipper'));
 assert.ok(!game.element('.illustration').classList.contains('search-complete'));
 assert.ok(!game.element('.question').classList.contains('is-complete'));
 assert.ok(game.element(`.art--${first}`).classList.contains('is-removed'));
 assert.ok(!game.element(`.art--${second}`).classList.contains('is-removed'));
 assert.equal(game.element(`.shoe-target.${first}`).hidden,true);
 assert.equal(game.element(`.shoe-target.${second}`).hidden,false);
 assert.equal(game.run(`takeSlipper('${second}')`),false,'Finish the first dissolve before another pickup');
 game.finish();
 assert.equal(game.run(`takeSlipper('${first}')`),false,'A removed slipper cannot be counted twice');
 assert.equal(game.run(`takeSlipper('${second}')`),true);
 assert.equal(game.run('foundSlippers.size'),2);
 assert.equal(game.element('.question').textContent,'✓');
 assert.ok(game.element('.question').classList.contains('is-complete'));
 assert.ok(game.element('.illustration').classList.contains('search-complete'),'Both found must show the smiling, shod final pose');
 assert.ok(game.element(`.art--${second}`).classList.contains('is-removed'));
 game.run('resetSearch()');
 assert.equal(game.run('foundSlippers.size'),0);
 assert.equal(game.run('pickupInProgress'),false);
}
const game=makeGame();
assert.equal(game.run("takeSlipper('other')"),false);
assert.ok(game.host.innerHTML.includes('class="adult-copy" lang="fr"'));
assert.ok(game.host.innerHTML.includes('Théophile Gautier et les petits rats'));
assert.ok(!game.host.innerHTML.includes('Théophile Gautier and the Little Opera Rats'));
game.run("setLanguage('en')");
assert.equal(game.element('.adult-copy').lang,'en');
assert.ok(game.element('.adult-copy').innerHTML.includes('Théophile Gautier and the Little Opera Rats'));
assert.ok(!game.element('.adult-copy').innerHTML.includes('Théophile Gautier et les petits rats'));
assert.ok(game.host.innerHTML.includes('7:00‒9:00'));
assert.ok(game.host.innerHTML.includes('morning-shrug-v2.png'));
assert.ok(game.host.innerHTML.includes('morning-ready-v1.png'));
assert.ok(!game.host.innerHTML.includes('data-action="context"'));
assert.ok(game.run('analogClock()').includes('>12</text>'));
assert.ok(!game.run('analogClock()').includes('>XII</text>'));
console.log('PASS: either slipper first, independent visibility, holding pose, dissolve lock, repeat tap, reset, three poses, two texts per language, time label, Arabic numerals.');
