"""Native phone pinch and pan must magnify the scene rather than refit it."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/screenshots/pinch-zoom'
OUT.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'app')))
threading.Thread(target=server.serve_forever,daemon=True).start()
scenes=[('index.html','foundSlippers.size'),('dance-lesson.html','round'),('rehearsal.html','step'),('home-rehearsal.html','homeStep'),('dressing-room.html','dressingStep'),('performance.html','performanceStep')]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
    context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
    page=context.new_page()
    cdp=context.new_cdp_session(page)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def pinch(start,end):
        def points(radius):
            zoom=page.evaluate('visualViewport.scale')
            return [{'x':(170-radius)/zoom,'y':420/zoom,'id':1},{'x':(170+radius)/zoom,'y':420/zoom,'id':2}]
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':points(start)})
        for step in range(1,17):
            radius=start+(end-start)*step/16
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':points(radius)})
            page.wait_for_timeout(25)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    for i,(file,state) in enumerate(scenes):
        page.goto(f'http://127.0.0.1:{server.server_port}/{file}?day=1')
        page.wait_for_function("!document.documentElement.classList.contains('scene-loading')")
        # A previous document may leave browser zoom active; start at normal size.
        cdp.send('Emulation.setPageScaleFactor',{'pageScaleFactor':1})
        page.wait_for_timeout(100)
        before=page.locator('.review-screen,.screen').bounding_box()
        pinch(30,110)
        page.wait_for_function('visualViewport.scale>1.7')
        page.wait_for_timeout(150)
        after=page.locator('.review-screen,.screen').bounding_box()
        assert abs(after['width']-before['width'])<1,'autofit must not cancel native magnification'
        assert page.evaluate(state)==0,'pinch is not a game selection'
        assert not page.locator('.puzzle-tile').evaluate("e=>e.classList.contains('is-wrong')")
        page.screenshot(path=str(OUT/f'{i+1}-zoomed.png'))
        offset=page.evaluate('({x:visualViewport.offsetLeft,y:visualViewport.offsetTop})')
        assert page.evaluate("(()=>{const r=document.querySelector('.review-screen,.screen').getBoundingClientRect(),v=visualViewport;return r.top<v.offsetTop+v.height&&r.bottom>v.offsetTop})()"),'pinch must keep the artwork in view'
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':170,'y':420,'id':1}]})
        for step in range(1,11):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':170-step*7,'y':420-step*4,'id':1}]})
            page.wait_for_timeout(25)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        page.wait_for_timeout(150)
        panned=page.evaluate('({x:visualViewport.offsetLeft,y:visualViewport.offsetTop})')
        assert abs(offset['x']-panned['x'])+abs(offset['y']-panned['y'])>5,'zoomed page can be panned'
        assert page.evaluate(state)==0,'panning is not a game selection'
        for attempt in range(4):
            pinch(110,10)
            if page.evaluate('visualViewport.scale<1.05'):break
        page.wait_for_function('visualViewport.scale<1.05')
        page.wait_for_timeout(150)
        rect=page.locator('.review-screen,.screen').bounding_box()
        assert rect['x']>=-.5 and rect['y']>=-.5 and rect['x']+rect['width']<=390.5
        page.screenshot(path=str(OUT/f'{i+1}-normal.png'))
        print(file+': native pinch, pan, pinch back; no accidental game action',flush=True)
    assert not errors,errors
    context.close()
    browser.close()
server.shutdown()
