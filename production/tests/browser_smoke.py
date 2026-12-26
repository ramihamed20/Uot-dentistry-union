"""Browser smoke test against a live local server. No production account/data."""
import os
import socket
import tempfile
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/"ui-screenshots"
OUT.mkdir(exist_ok=True)
with socket.socket() as sock:
    sock.bind(("127.0.0.1",0))
    port=sock.getsockname()[1]
url=f"http://127.0.0.1:{port}"
with tempfile.TemporaryDirectory() as tmp:
    env={**os.environ,"APP_ENV":"test","DATABASE_URL":"","SQLITE_PATH":str(Path(tmp)/"ui.sqlite3"),"APP_ORIGIN":url}
    seed="""from production.db import init_db,db
from production.security import uid,now,hash_password
init_db()
with db(True) as conn:
 uid1=uid()
 conn.execute('INSERT INTO users(id,login,name,password_hash,role,department,created) VALUES(?,?,?,?,?,?,?)',(uid1,'ui-admin','مدير الاختبار',hash_password('test-browser-password'),'admin','المكتب التنفيذي',now()))
 pid=uid()
 conn.execute('INSERT INTO posts(id,author_id,category,title,body,created,pinned) VALUES(?,?,?,?,?,?,?)',(pid,uid1,'official','إعلان تجريبي','منشور تجريبي لأغراض اختبار الواجهة والتفاعل.',now(),1))
 conn.execute('INSERT INTO poll_options VALUES(?,?,?)',(pid+'1',pid,'الخيار الأول'))
 conn.execute('INSERT INTO poll_options VALUES(?,?,?)',(pid+'2',pid,'الخيار الثاني'))
"""
    subprocess.run([sys.executable,"-c",seed],cwd=ROOT,env=env,check=True)
    process=subprocess.Popen([sys.executable,"-m","uvicorn","production.app:app","--host","127.0.0.1","--port",str(port)],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                with urlopen(url+"/healthz",timeout=1) as response:
                    if response.status==200: break
            except OSError: time.sleep(.1)
        else: raise RuntimeError("Server failed to start")
        with sync_playwright() as p:
            browser=p.chromium.launch()
            page=browser.new_page(viewport={"width":390,"height":844},device_scale_factor=1,color_scheme="light")
            errors=[]
            page.on("pageerror",lambda exc:errors.append(str(exc)))
            page.goto(url)
            expect(page.locator(".hero h1")).to_have_text("بوابتك إلى الاتحاد")
            expect(page.locator(".post-card")).to_have_count(1)
            expect(page.locator("#content")).to_have_attribute("aria-busy","false")
            expect(page.locator("#loadingBar")).to_be_hidden()
            page.wait_for_timeout(450)
            def check_overflow():
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),"Horizontal page overflow"
            def capture(filename):
                page.evaluate("window.scrollTo(0,0)")
                expect(page.locator("#toast")).to_be_hidden(timeout=5500)
                page.wait_for_timeout(750)
                check_overflow()
                page.screenshot(path=str(OUT/filename),full_page=False)
            check_overflow()
            capture("mobile-home.png")
            page.locator('#nav [data-view="account"]').click()
            expect(page.locator(".auth h1")).to_have_text("تسجيل الدخول")
            page.wait_for_timeout(400)
            capture("mobile-login.png")
            page.locator('input[name="login"]').fill("ui-admin")
            page.locator('input[name="password"]').fill("test-browser-password")
            page.locator('[data-form="login"] button[type="submit"]').click()
            expect(page.locator(".hero h1")).to_contain_text("مرحباً")
            expect(page.locator("#notificationsBtn")).to_be_visible()
            # An open composer and its draft should survive unrelated reactions.
            page.locator('details[data-key="composer"] summary').click()
            page.locator('[data-form="post"] [name="title"]').fill("مسودة")
            page.locator('[data-form="post"] [name="body"]').fill("نص تجريبي")
            page.locator('.post-card [data-action="like"]').click()
            expect(page.locator('.post-card [data-action="like"]')).to_have_attribute("aria-pressed","true")
            expect(page.locator('[data-form="post"] [name="title"]')).to_have_value("مسودة")
            assert page.locator('details[data-key="composer"]').evaluate("(el)=>el.open")
            page.locator('details[data-key="composer"] summary').click()
            page.locator('.poll-option').first.click()
            expect(page.locator('.poll-option').first).to_have_attribute("aria-pressed","true")
            page.locator(".comments summary").click()
            page.locator('.comments [name="body"]').fill("تعليق تجريبي")
            page.locator('.comments button[type="submit"]').click()
            expect(page.get_by_text("تعليق تجريبي",exact=True)).to_be_visible()
            assert page.locator(".comments").evaluate("(el)=>el.open")
            page.locator(".comments summary").click()
            page.locator("#themeBtn").click()
            expect(page.locator("html")).to_have_attribute("data-theme","dark")
            page.wait_for_timeout(400)
            capture("mobile-dark.png")
            page.locator("#themeBtn").click()
            expect(page.locator("html")).to_have_attribute("data-theme","light")
            page.locator('#nav [data-view="tickets"]').click()
            expect(page.get_by_role("heading",name="البريد",exact=True)).to_be_visible()
            page.locator('details[data-key="ticket-composer"] summary').click()
            page.locator('[data-form="ticket"] [name="subject"]').fill("تذكرة تجريبية")
            page.locator('[data-form="ticket"] [name="body"]').fill("طلب اختبار")
            page.locator('[data-form="ticket"] button[type="submit"]').click()
            expect(page.get_by_role("heading",name="تذكرة تجريبية")).to_be_visible()
            page.locator('#nav [data-view="account"]').click()
            expect(page.get_by_role("heading",name="حسابي",exact=True)).to_be_visible()
            page.locator('[data-action="admin"]').click()
            expect(page.get_by_role("heading",name="لوحة الإدارة")).to_be_visible()
            page.locator('[data-action="back"]').click()
            expect(page.get_by_role("heading",name="حسابي",exact=True)).to_be_visible()
            page.locator('#nav [data-view="home"]').click()
            expect(page.locator(".hero h1")).to_contain_text("مرحباً")
            for width in (320,375,768,1024,1440):
                page.set_viewport_size({"width":width,"height":900})
                page.wait_for_timeout(120)
                check_overflow()
            page.wait_for_timeout(450)
            capture("desktop.png")
            page.set_viewport_size({"width":768,"height":1024})
            capture("tablet.png")
            page.emulate_media(reduced_motion="reduce")
            assert page.locator("#content").evaluate("(el)=>parseFloat(getComputedStyle(el).animationDuration)<0.01")
            assert not errors,errors
            browser.close()
    finally:
        process.terminate()
        try: process.wait(timeout=10)
        except subprocess.TimeoutExpired: process.kill()
print("Browser smoke: passed guest, login, composer, reactions, poll, comment, dark theme, ticket, admin, navigation, responsive layout and reduced motion.")
