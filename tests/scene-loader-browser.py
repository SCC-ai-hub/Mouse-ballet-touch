"""Real Edge: failed images and next-page requests recover without user input."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'docs/screenshots/loading-recovery'
OUT.mkdir(parents=True, exist_ok=True)
failures = {'image': True, 'next': False}
requests = {'image': 0, 'next': 0}
release_image = threading.Event()
held_images = []

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
    def do_GET(self):
        path = self.path.split('?')[0]
        if path.endswith('/scene-3.jpg') and failures.get('hold'):
            held_images.append(self.path)
            release_image.wait(20)
        key = 'image' if path.endswith('/scene-3.jpg') else 'next' if path.endswith('/dance-lesson.html') else None
        if key and failures[key]:
            requests[key] += 1
            self.send_error(503)
            return
        super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT/'app')))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless=True)
    page = browser.new_page(viewport={'width': 1920, 'height': 1080})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def ready(stage):
        page.wait_for_function("n => !document.documentElement.classList.contains('scene-loading') && document.querySelector('.day-progress')?.textContent === n", arg=f'{stage} / 6')
    page.goto(base+'index.html?day=1', wait_until='domcontentloaded')
    page.wait_for_timeout(300)
    assert requests['image']
    assert page.locator('#app').get_attribute('inert') == ''
    assert not page.locator('#app').is_visible()
    assert page.locator('.scene-load-screen button').count() == 0
    assert page.locator('.scene-load-screen').inner_text() == ''
    page.screenshot(path=str(OUT/'temporary-network-failure.png'))
    failures['image'] = False
    # No click or reload: the retry timer must repair both preload and broken DOM images.
    ready(1)
    assert page.evaluate('[...document.images].every(i=>i.complete&&i.naturalWidth)')
    page.screenshot(path=str(OUT/'morning-recovered.png'))
    print('PASS: HTTP 503 image failure, hidden incomplete scene, no button/text, automatic recovery', flush=True)
    failures['next'] = True
    page.evaluate("takeSlipper('trunk')")
    page.wait_for_function('!pickupInProgress')
    page.evaluate("takeSlipper('bookcase')")
    page.locator('.day-next').wait_for(state='visible')
    page.locator('.day-next').click()
    page.wait_for_timeout(300)
    assert requests['next']
    assert page.url.endswith('/index.html?day=1')
    assert page.locator('.day-next').is_disabled()
    assert page.locator('.day-load-error').count() == 0
    failures['next'] = False
    ready(2)
    assert page.url.endswith('/dance-lesson.html?day=1')
    print('PASS: next-page failure recovers and navigates after a single arrow click', flush=True)
    # A slow request must not be discarded at the old 30-second limit.
    context = browser.new_context(viewport={'width': 1920, 'height': 1080})
    slow = context.new_page()
    slow.on('pageerror', lambda e: errors.append(str(e)))
    slow.clock.install()
    failures['hold'] = True
    slow.goto(base+'index.html?day=1', wait_until='domcontentloaded')
    slow.wait_for_timeout(100)
    assert held_images
    slow.clock.fast_forward(31000)
    assert slow.locator('html').evaluate("e=>e.classList.contains('scene-loading')")
    assert slow.locator('.scene-load-screen button').count() == 0
    # Exercise the new timeout too, then allow the fresh automatic attempt through.
    slow.clock.fast_forward(60000)
    failures['hold'] = False
    release_image.set()
    slow.clock.fast_forward(1000)
    slow.clock.resume()
    slow.wait_for_function("!document.documentElement.classList.contains('scene-loading')")
    assert slow.evaluate('[...document.images].every(i=>i.complete&&i.naturalWidth)')
    assert slow.locator('.scene-load-screen button').count() == 0
    print('PASS: slow request passes 30 seconds; 90-second timeout recovers without input', flush=True)
    assert not errors, errors
    context.close()
    browser.close()
server.shutdown()
