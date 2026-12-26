"""py -X utf8 src/shop/check.py [base URL] [optional path for screenshots]"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

url = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5290').rstrip('/') + '/a/shop/'
out = Path(sys.argv[2]) if len(sys.argv) > 2 else None
errors = []
if out:
    out.mkdir(parents=True, exist_ok=True)

def photo(name):
    page.wait_for_function("()=>document.querySelector('canvas').width>300")
    page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
    assert page.locator('#error').is_hidden()
    if out:
        page.screenshot(path=out/f'shop-{name}.jpg', type='jpeg', quality=93)

def saved():
    return page.evaluate("()=>JSON.parse(localStorage.getItem('balagan.shop.v1'))")

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    try:
        page = browser.new_page(viewport=dict(width=390,height=844), is_mobile=True, has_touch=True, device_scale_factor=2)
        page.set_default_timeout(10000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(url)
        photo('mobile')
        assert page.evaluate("()=>document.documentElement.scrollWidth===innerWidth")
        page.touchscreen.tap(194,245)
        assert page.locator('nav [aria-pressed=true]').text_content() == 'פריטים'
        assert page.locator('select').input_value() == '1'
        page.tap('[data-id=radio]')
        assert saved()['items'][1] == 'radio'
        page.select_option('select','9')
        page.tap('[data-id=plant]')
        photo('items')
        page.tap('#zoom')
        photo('zoom')
        page.tap('#zoom')
        page.tap('#undo')
        assert saved()['items'][9] == 'deck'
        page.tap('#redo')
        assert saved()['items'][9] == 'plant'
        page.tap('[data-tab=sign]')
        page.fill('input','😀')
        page.tap('form button')
        assert page.locator('#notice.warn').is_visible()
        page.fill('input','צליל חוזר')
        page.tap('form button')
        assert saved()['name'] == 'צליל חוזר'
        page.tap('[data-id=plate]')
        page.tap('[data-tab=light]')
        page.tap('[data-id=night]')
        photo('night')
        page.tap('[data-tab=room]')
        page.tap('[data-id=clay]')
        page.tap('[data-id=brick]')
        page.tap('[data-id=check]')
        page.tap('[data-tab=shelves]')
        page.tap('[data-id=float]')
        page.tap('#view')
        assert page.locator('aside').is_hidden()
        page.tap('#view')
        state = saved()
        assert all(state[k] == v for k,v in dict(color='clay',wall='brick',floor='check',shelves='float',light='night',sign='plate').items())
        page.reload()
        page.set_viewport_size(dict(width=1250,height=750))
        photo('desk')
        page.tap('[data-tab=sign]')
        assert page.locator('input').input_value() == 'צליל חוזר'
        assert state == saved()
        assert not errors, errors
        print('PASS shop portrait, touch selection, undo, redo, name, lighting, shelves, floor, reload and desktop')
    finally:
        browser.close()
