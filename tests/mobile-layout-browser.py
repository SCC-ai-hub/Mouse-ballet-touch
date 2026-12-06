"""Phone viewport fitting, real touch events and rotation without losing play."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import threading
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/screenshots/mobile-layout'
OUT.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'app')))
threading.Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}/'
scenes=[
 ('index.html','foundSlippers.size','pickupInProgress',"'.shoe-target.trunk'"),
 ('dance-lesson.html','round','busy',"'[data-mouse='+rounds[0]+']'"),
 ('rehearsal.html','step','busy',"'[data-color='+sequence[0]+']'"),
 ('home-rehearsal.html','homeStep','homeBusy',"'[data-pose='+homeSequence[0]+']'"),
 ('dressing-room.html','dressingStep','dressingBusy',"'[data-item=shoes]'"),
 ('performance.html','performanceStep','performanceBusy',"'[data-target=\"0\"]'"),
]
results=[]
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
    context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
    page=context.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    def fits():
        page.wait_for_function("""() => {
          const r=document.querySelector('.review-screen,.screen').getBoundingClientRect(),v=visualViewport;
          return r.width>0 && r.left>=v.offsetLeft-.5 && r.top>=v.offsetTop-.5 &&
            r.right<=v.offsetLeft+v.width+.5 && r.bottom<=v.offsetTop+v.height+.5 &&
            Math.abs(r.width/r.height-16/9)<.001 &&
            document.documentElement.scrollWidth<=document.documentElement.clientWidth;
        }""")
        assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth')
    def lang(value):
        page.locator(f'[data-language={value}],[data-lang={value}]').first.tap()
        page.wait_for_function("lang=>document.querySelector('.adult-copy').lang===lang",arg=value)
        assert page.locator('.adult-copy').evaluate('e=>e.scrollHeight<=e.clientHeight&&e.scrollWidth<=e.clientWidth')
    for i,(file,state,busy,target) in enumerate(scenes):
        page.set_viewport_size({'width':390,'height':844})
        page.goto(BASE+file+'?day=1')
        page.wait_for_function("!document.documentElement.classList.contains('scene-loading')")
        fits()
        for language in ['fr','en']:
            lang(language)
            page.screenshot(path=str(OUT/f'{i+1}-portrait-{language}.png'))
        box=page.locator('.illustration').bounding_box()
        page.touchscreen.tap(box['x']+box['width']*.75,box['y']+2)
        assert page.locator('.puzzle-tile').evaluate("e=>e.classList.contains('is-wrong')")
        page.screenshot(path=str(OUT/f'{i+1}-wrong.png'))
        page.locator(page.evaluate(target)).first.tap()
        assert page.evaluate(busy)
        assert not page.locator('.puzzle-tile').evaluate("e=>e.classList.contains('is-wrong')")
        page.set_viewport_size({'width':844,'height':390})
        fits()
        page.wait_for_function(f'!{busy}')
        assert page.evaluate(state)==1,'rotation must preserve the correct touch and transition'
        assert page.locator('.adult-copy').get_attribute('lang')=='en'
        lang('fr');assert page.evaluate(state)==1
        page.screenshot(path=str(OUT/f'{i+1}-landscape.png'))
        for width,height in [(360,800),(800,360),(768,1024),(1920,1080),(1280,720)]:
            page.set_viewport_size({'width':width,'height':height});fits()
            assert page.evaluate(state)==1
        results.append(file+': fits phone/tablet/desktop, touch and rotation preserve progress')
        print(results[-1],flush=True)
    assert not errors,errors
    context.close()
    browser.close()
server.shutdown()
(OUT/'results.json').write_text(json.dumps({'scenes':results,'pageErrors':errors},indent=2),encoding='utf-8')
