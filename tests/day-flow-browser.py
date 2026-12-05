"""Six-scene route and shared interaction checks, real Edge at 1920x1080."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import threading
import json
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/screenshots/day-flow'
OUT.mkdir(parents=True,exist_ok=True)
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(ROOT/'app')))
threading.Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}/'
configs=[
 dict(file='index.html',reset='resetSearch()',state='foundSlippers.size',busy='pickupInProgress',correct=["takeSlipper('trunk')","takeSlipper('bookcase')"],delay=1100),
 dict(file='dance-lesson.html',reset='resetLesson()',state='round',busy='busy',correct=['chooseMouse(rounds[0])','chooseMouse(rounds[1])'],delay=1250),
 dict(file='rehearsal.html',reset='resetRehearsal()',state='step',busy='busy',correct=['chooseFlower(sequence[0])','chooseFlower(sequence[1])','chooseFlower(sequence[2])'],delay=1100),
 dict(file='home-rehearsal.html',reset='homeReset()',state='homeStep',busy='homeBusy',correct=['homeChoose(homeSequence[0])','homeChoose(homeSequence[1])','homeChoose(homeSequence[2])'],delay=1150),
 dict(file='dressing-room.html',reset='dressingReset()',state='dressingStep',busy='dressingBusy',correct=["dressingChoose('shoes')","dressingChoose('sash')","dressingChoose('ribbon')"],delay=800),
 dict(file='performance.html',reset='reset()',state='performanceStep',busy='performanceBusy',correct=['choose(0)','choose(1)','choose(2)'],delay=1150),
]
results=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
 page=browser.new_page(viewport={'width':1920,'height':1080})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def run(s):return page.evaluate(s)
 def wait(ms=80):page.wait_for_timeout(ms)
 def shot(name):page.screenshot(path=str(OUT/(name+'.png')))
 def wrong():
  # Empty top-right corner of the artwork, away from clocks, targets and hints.
  box=page.locator('.illustration').bounding_box()
  page.mouse.click(box['x']+box['width']*.75,box['y']+12)
 def cross():return run("document.querySelector('.puzzle-tile').classList.contains('is-wrong')")
 def language(lang):
  page.locator(f'[data-language={lang}],[data-lang={lang}]').first.click();wait()
 def fits():return run("(()=>{let a=document.querySelector('.adult-copy');return a.scrollHeight<=a.clientHeight&&a.scrollWidth<=a.clientWidth})()")
 def ready(target, stage):
  page.wait_for_url('**/'+target+'?day=1')
  page.wait_for_function("stage => !document.documentElement.classList.contains('scene-loading') && document.querySelector('.day-progress')?.textContent === stage", arg=f'{stage} / 6')
 for i,c in enumerate(configs):
  page.goto(BASE+c['file']+'?day=1')
  ready(c['file'],i+1)
  assert page.locator('.day-progress').inner_text()==f'{i+1} / 6'
  assert page.locator('.day-next').is_hidden()
  for lang in ['fr','en']:
   language(lang);assert fits(),(c['file'],lang,'copy clipped')
   assert page.locator('.adult-copy').get_attribute('lang')==lang
   # Rendered accessible names must follow the selected language.
   assert not run("[...document.querySelectorAll('[aria-label],img[alt]')].some(e=>/[А-Яа-яЁё]/.test(e.getAttribute('aria-label')||e.alt||''))"),c['file']+' Russian label'
   shot(f'{i+1}-{lang}')
  # Clocks and UI are excluded from errors.
  page.locator('.morning-clock,.clock').click();assert not cross()
  page.locator('.puzzle-tile').click();assert not cross()
  wrong();assert cross(),c['file']+' empty tap'
  assert run("[...document.querySelector('.puzzle-tile').children].every(e=>/wrong-mark/.test(e.className.baseVal||e.className)||getComputedStyle(e).visibility==='hidden')"),'only cross visible'
  shot(f'{i+1}-error')
  wait(600);wrong();wait(600);assert cross(),'repeat renews cross'
  wait(480);assert not cross(),'cross expires'
  wrong();language('fr');assert cross(),'language keeps cross'
  assert run(c['correct'][0]) is True
  assert not cross(),'correct clears cross'
  assert run(c['busy']) is True
  language('en');wrong();assert not cross(),'busy excludes errors'
  assert run(c['correct'][0]) is False,'repeat blocked'
  wait(c['delay'])
  assert run(c['state'])==1
  # Reset while cross, then ensure old timer cannot clear a new one.
  run(c['reset']);wait();wrong();wait(100)
  # The visible house now restarts the whole day. Exercise the scene's internal
  # reset directly here; shared house navigation is checked separately.
  run(c['reset']);wait();wrong();wait(930)
  assert cross(),'reset cancels old cross timer'
  wait(150);assert not cross()
  # Reset during transition cancels old callbacks.
  run(c['correct'][0]);run(c['reset']);wait(c['delay'])
  assert run(c['state'])==0 and not run(c['busy'])
  for j,action in enumerate(c['correct']):
   assert run(action) is True
   wait(3200 if i==5 and j==2 else c['delay'])
  wait()
  assert page.locator('.day-next').is_visible(),c['file']+' next only after transition'
  wrong();assert not cross(),'completed excludes errors'
  if i==5:wait(3500)
  for lang in ['fr','en']:
   language(lang);assert fits(),c['file']+' final copy fits'
   assert run(c['state'])==len(c['correct'])
   shot(f'{i+1}-final-{lang}')
  if i==5:
   assert page.locator('.day-finale').is_visible()
   assert page.locator('.day-home svg').count()==1
  page.locator('.day-next').click()
  expected=configs[(i+1)%6]['file']
  ready(expected,(i+1)%6+1)
  assert page.locator('.adult-copy').get_attribute('lang')=='en','language retained across route'
  results.append(c['file']+': PASS')
  print(results[-1],flush=True)
 assert not errors,errors
 # Entry point starts the same route; no old two-scene implementation.
 page.goto(BASE+'day.html');ready('index.html',1)
 assert page.locator('.day-progress').inner_text()=='1 / 6'
 # The house must interrupt an action in every scene and preserve the language.
 for c in configs:
  page.goto(BASE+c['file']+'?day=1');ready(c['file'],configs.index(c)+1)
  language('en')
  assert run(c['correct'][0]) is True
  assert run(c['busy']) is True
  # Dispatch immediately, before Playwright's stability wait can outlast the action.
  with page.expect_navigation(wait_until='domcontentloaded'):
   page.locator('.day-home-control').dispatch_event('click')
  ready('index.html',1)
  assert run('foundSlippers.size')==0
  assert page.locator('.adult-copy').get_attribute('lang')=='en'
 print('PASS: house interrupts actions in all six scenes and preserves language',flush=True)
 # A real document navigation must also occur on the three-minute idle deadline.
 page.goto(BASE+'dance-lesson.html?day=1');ready('dance-lesson.html',2)
 page.clock.install()
 page.locator('.adult-copy').click()
 page.clock.fast_forward(179999)
 assert page.url.endswith('/dance-lesson.html?day=1'),'no early idle return'
 with page.expect_navigation(wait_until='domcontentloaded'):
  page.clock.fast_forward(1)
 ready('index.html',1)
 assert run('foundSlippers.size')==0
 assert page.locator('.adult-copy').get_attribute('lang')=='en'
 page.clock.resume()
 print('PASS: three-minute idle deadline returns to a ready morning',flush=True)
 # Deterministic idle checks with the browser clock, separate from real-time transitions.
 for c in configs[1:]:
  idle=browser.new_page(viewport={'width':1920,'height':1080})
  idle.goto(BASE+c['file']+'?day=1')
  idle.wait_for_function("document.querySelector('.day-idle-controlled')")
  idle.clock.install()
  idle.locator('.adult-copy').click()
  idle.clock.fast_forward(14000)
  assert not idle.locator('.puzzle-tile').evaluate("e=>e.classList.contains('day-idle')")
  idle.clock.fast_forward(1200)
  assert idle.locator('.puzzle-tile').evaluate("e=>e.classList.contains('day-idle')")
  assert idle.locator('.invitation-hand,.hand').evaluate("e=>getComputedStyle(e).display==='block'")
  assert not idle.locator('.guidance').count(),'No correct object is revealed'
  idle.locator('.puzzle-tile').click()
  assert not idle.locator('.puzzle-tile').evaluate("e=>e.classList.contains('day-idle')")
  idle.clock.fast_forward(14000)
  assert not idle.locator('.puzzle-tile').evaluate("e=>e.classList.contains('day-idle')")
  idle.clock.fast_forward(1200)
  assert idle.locator('.puzzle-tile').evaluate("e=>e.classList.contains('day-idle')")
  idle.close()
 print('PASS: idle hand after 15 seconds, input restarts timer, no answer reveal on scenes 2–6',flush=True)
 assert not errors,errors
 browser.close()
server.shutdown()
(OUT/'results.json').write_text(json.dumps({'viewport':[1920,1080],'scenes':results,'pageErrors':errors},ensure_ascii=False,indent=2),encoding='utf-8')
print('PASS: six-scene route, both languages, cross timers, resets, transitions and home',flush=True)
