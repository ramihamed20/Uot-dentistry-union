"""Browser behavior smoke test. Requires playwright and Chromium.
External CDNs and images are stubbed, so this tests behavior rather than visual fidelity.
"""
from pathlib import Path
import os
from threading import Thread
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None, args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844})
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('https://**/*',lambda route: route.fulfill(body='window.tailwind={};window.lucide={createIcons(){}};' if route.request.resource_type=='script' else '',content_type='application/javascript' if route.request.resource_type=='script' else 'text/css'))
    page.goto(url)
    # Guest views and search
    assert page.locator('#feedPostsList article').count()>0
    page.fill('#feedSearchInput','no-such-post-123')
    assert page.locator('#feedPostsList article').count()==0
    page.click('#clearSearchBtn')
    assert page.locator('#feedPostsList article').count()>0
    page.click('#themeToggleBtn')
    themed=page.evaluate("document.documentElement.classList.contains('dark')")
    page.reload()
    assert page.evaluate("document.documentElement.classList.contains('dark')")==themed
    # Member code shortcut must request password, never enter directly.
    page.click('[data-bottom-tab=account]')
    page.click('[data-quick-code=UOT-PHO-2001]')
    assert page.locator('#loginMemberPassword').count()==1
    page.fill('#loginMemberPassword','bad')
    page.locator('#memberStep2PasswordForm').evaluate('(form)=>form.requestSubmit()')
    assert page.locator('#pwdStep2Error').is_visible()
    page.fill('#loginMemberPassword','1234')
    page.locator('#memberStep2PasswordForm').evaluate('(form)=>form.requestSubmit()')
    assert page.locator('#accLogoutBtn').count()==1
    # Member without permissions sees no unrelated tickets.
    page.click('[data-bottom-tab=inbox]')
    assert page.locator('#inboxSubBody article').count()==0
    page.click('[data-bottom-tab=home]')
    page.fill('#newPostText','draft must survive')
    page.click('#togglePollComposerBtn')
    assert page.input_value('#newPostText')=='draft must survive'
    page.fill('#pollOpt1','A');page.fill('#pollOpt2','B')
    page.locator('#createPostForm').evaluate('(form)=>form.requestSubmit()')
    assert page.locator('#feedPostsList').get_by_text('draft must survive',exact=True).count()==1
    # Local storage supports legitimately empty collections.
    page.evaluate("state.posts=[]; saveState()")
    page.reload()
    assert page.evaluate('state.posts.length')==0
    # Modal escape and untrusted image URL rejection.
    page.click('#notifBellBtn')
    assert page.locator('#modalBackdrop').is_visible()
    page.keyboard.press('Escape')
    page.wait_for_timeout(300)
    assert not page.locator('#modalBackdrop').is_visible()
    assert page.evaluate("safeImage('javascript:alert(1)')")== ''
    # Storage failure is visible rather than silent.
    page.evaluate("Object.defineProperty(Storage.prototype,'setItem',{value(){throw Error('quota')}});saveState()")
    assert page.locator('#storageWarning').is_visible()
    assert not errors,errors
    browser.close()
server.shutdown()
print('PASS: guest search, theme persistence, member password, ticket visibility, composer draft/poll, empty-state persistence, modal, URL sanitization, storage warning')
