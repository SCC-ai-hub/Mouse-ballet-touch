"""Real Edge checks at 1920x1080; run from the project root."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/screenshots'
OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
    page=browser.new_page(viewport={'width':1920,'height':1080})
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto((ROOT/'app/performance.html').as_uri())
    page.wait_for_function("[...document.images].every(i=>i.complete&&i.naturalWidth)")
    def run(s): return page.evaluate(s)
    def tap(s): page.locator(s).click()
    def state(): return run('({step:performanceStep,busy:performanceBusy})')
    def shot(name): page.screenshot(path=str(OUT/f'performance-{name}.png'))
    def reset(): tap('.reset')
    def choose(n): tap(f'[data-target="{n}"]'+('.right' if n==1 else ''))
    def finish(n): choose(n);page.wait_for_timeout(3200 if n==2 else 1150)
    for lang in ['fr','en']:
        tap(f'[data-lang={lang}]')
        assert run("document.querySelector('.adult-copy p').textContent===ADULT_TEXTS[language].stages[1].body")
        assert run("document.querySelectorAll('.adult-copy p').length===1 && document.querySelector('.adult-copy').scrollHeight<=document.querySelector('.adult-copy').clientHeight")
        assert run("localStorage.getItem('clock-reading-language')===language")
        shot('start-'+lang)
    tap('[data-lang=fr]')
    # Wrong object, blank background, repeated error restarts the full second.
    choose(2); assert run("document.querySelector('.puzzle-tile').classList.contains('is-wrong')")
    page.wait_for_timeout(650)
    page.mouse.click(550,35)
    page.wait_for_timeout(500)
    assert run("document.querySelector('.puzzle-tile').classList.contains('is-wrong')")
    assert run("getComputedStyle(document.querySelector('.sample')).visibility==='hidden' && getComputedStyle(document.querySelector('.count')).visibility==='hidden'")
    shot('error')
    page.wait_for_timeout(550)
    assert not run("document.querySelector('.puzzle-tile').classList.contains('is-wrong')")
    # Exempt surfaces do not create an error.
    tap('.puzzle-tile');tap('.clock');tap('.adult-copy h1')
    assert not run("document.querySelector('.puzzle-tile').classList.contains('is-wrong')")
    choose(2);choose(0)
    assert state()=={'step':0,'busy':True}
    assert not run("document.querySelector('.puzzle-tile').classList.contains('is-wrong')")
    choose(0);choose(2)
    tap('[data-lang=en]');assert state()=={'step':0,'busy':True}
    page.wait_for_timeout(1150);assert state()=={'step':1,'busy':False}
    assert run("getComputedStyle(document.querySelector('.curtain')).opacity==='1' && getComputedStyle(document.querySelector('.unlit')).opacity==='1'")
    shot('audience-en')
    # Both alternative lamps work, with the curtain remaining closed.
    tap('.lamp.left');page.wait_for_timeout(1150)
    assert state()['step']==2
    assert run("getComputedStyle(document.querySelector('.curtain')).opacity==='1' && getComputedStyle(document.querySelector('.unlit')).opacity==='0'")
    shot('lights-en')
    reset();finish(0);tap('.lamp.right');page.wait_for_timeout(1150);assert state()['step']==2
    tap('[data-lang=fr]');assert state()['step']==2
    shot('lights-fr')
    # Capture a short actual-time opening sequence, retaining the old dissolve.
    frames=[]
    frames.append(page.screenshot())
    choose(2)
    assert run("getComputedStyle(document.querySelector('.curtain')).transitionDuration==='3s'")
    page.wait_for_timeout(1000)
    assert state()=={'step':2,'busy':True}
    assert run("0 < Number(getComputedStyle(document.querySelector('.curtain')).opacity) && Number(getComputedStyle(document.querySelector('.curtain')).opacity) < 1")
    tap('[data-lang=en]');assert state()=={'step':2,'busy':True}
    tap('[data-lang=fr]')
    for _ in range(10):
        page.wait_for_timeout(100);frames.append(page.screenshot())
    page.wait_for_function('performanceStep===3 && !performanceBusy')
    assert state()=={'step':3,'busy':False}
    shot('final-fr')
    page.mouse.click(550,400)
    assert not run("document.querySelector('.puzzle-tile').classList.contains('is-wrong')")
    # Final artwork is pixel-identical to rendering only the original source.
    run("document.querySelector('.clock').style.visibility='hidden'")
    final=page.locator('.art').screenshot()
    run("document.querySelectorAll('.layer').forEach(e=>e.style.visibility='hidden')")
    assert final==page.locator('.art').screenshot(), 'Final contains changed pixels'
    run("document.querySelector('.clock').style.visibility='';document.querySelectorAll('.layer').forEach(e=>e.style.visibility='')")
    # Reset from every stable and transitioning step: no late callbacks.
    for phase in range(3):
        reset()
        for n in range(phase):finish(n)
        reset();page.wait_for_timeout(1200)
        assert state()=={'step':0,'busy':False}
        for n in range(phase):finish(n)
        choose(phase);page.wait_for_timeout(200);reset();page.wait_for_timeout(3200 if phase==2 else 1200)
        assert state()=={'step':0,'busy':False}
        assert run("!document.querySelector('.art').classList.contains('audience-present') && !document.querySelector('.art').classList.contains('lights-on') && !document.querySelector('.art').classList.contains('curtain-open')")
    choose(2);reset();page.wait_for_timeout(1200)
    assert not run("document.querySelector('.puzzle-tile').classList.contains('is-wrong')")
    for n in range(3):finish(n)
    assert state()['step']==3
    tap('[data-lang=en]');shot('final-en')
    reset();assert state()['step']==0
    assert not errors,errors
    from PIL import Image
    from io import BytesIO
    images=[Image.open(BytesIO(f)).resize((960,540)) for f in frames]
    images[0].save(OUT/'performance-curtain-opening.gif',save_all=True,append_images=images[1:],duration=[600]+[140]*9+[1500],loop=0)
    print(json.dumps({'result':'PASS','viewport':'1920x1080','languages':['fr','en'],'lamp_sides':['left','right'],'final_original_pixel_equal':True,'page_errors':errors}))
    browser.close()
