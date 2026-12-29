"""Optional browser regression checks. Run from the project root with Python Playwright."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright

FIELD = "#field > canvas"
SIZES = [(320, 568), (390, 844), (768, 1024), (480, 320), (568, 320),
         (667, 375), (844, 390), (915, 412), (1024, 768), (1280, 720),
         (1366, 768), (1920, 1080), (2560, 1080)]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def viewport(page, w, h):
    page.set_viewport_size({"width": w, "height": h})
    page.evaluate("() => new Promise(requestAnimationFrame)")


def ready(page, url):
    page.goto(url)
    page.locator("#loading").wait_for(state="hidden")
    page.evaluate("() => document.fonts.ready")


def field(page):
    canvas = page.locator(FIELD)
    box = canvas.bounding_box()
    assert abs(box["width"] / box["height"] - 1.92) < 0.001, box
    assert canvas.evaluate("c => c.width * 25 === c.height * 48")
    return box


def bounds(page, selector):
    issues = page.locator(selector).evaluate_all("""items => {
      const errors = [];
      for (const [i, a] of items.entries()) {
        const r = a.getBoundingClientRect();
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
          errors.push([a.id, 'out of bounds']);
        if (a.matches('button') &&
            !a.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)))
          errors.push([a.id, 'hit test']);
        for (const b of items.slice(i+1)) {
          // Map arrows intentionally sit across the edges of the preview.
          if (a.parentElement.id === 'course' && a.parentElement === b.parentElement)
            continue;
          const s = b.getBoundingClientRect();
          if (Math.min(r.right,s.right) - Math.max(r.left,s.left) > 1 &&
              Math.min(r.bottom,s.bottom) - Math.max(r.top,s.top) > 1)
            errors.push([a.id, b.id, 'overlap']);
        }
      }
      if (scrollY || scrollX || document.scrollingElement.scrollHeight > innerHeight ||
          document.scrollingElement.scrollWidth > innerWidth) errors.push('page overflow');
      return errors;
    }""")
    assert not issues, (page.viewport_size, issues)


def check_layout(page, url):
    ready(page, url)
    page.evaluate("""() => {
      const s = JSON.parse(localStorage.rush2);
      s.bank = s.records[4].best = 123456789;
      s.map = 4;
      s.name = 'WWWWWWWWWWWWWWWWWW';
      localStorage.rush2 = JSON.stringify(s);
    }""")
    ready(page, url)
    for w, h in SIZES:
        viewport(page, w, h)
        bounds(page, "#home button, .logo")
    for name in ("missions", "shop", "board", "hero", "pet", "gear", "sets",
                 "route", "profile", "settings"):
        page.click("#" + name)
        assert page.locator("dialog[open] .scroll").evaluate(
            "el => el.clientWidth === el.scrollWidth")
        page.keyboard.press("Escape")
        page.locator("dialog").wait_for(state="hidden")
    page.keyboard.press("ArrowRight")
    assert page.evaluate("JSON.parse(localStorage.rush2).map") == 5
    page.click("#start")
    page.wait_for_selector(FIELD)
    for w, h in SIZES:
        if w <= h:
            continue
        viewport(page, w, h)
        field(page)
        bounds(page, "#life, #chain, #totals, #stats, #pause, #skill, #controls button")
    rect = field(page)
    page.keyboard.down("Space")
    assert page.is_visible("#jump.held")
    page.keyboard.up("Space")
    page.wait_for_function("document.querySelector('#score').textContent !== '0'")
    page.keyboard.press("Escape")
    page.wait_for_selector("dialog[open]")
    meters = page.inner_text("#meters")
    assert field(page) == rect
    for action in ("help", "back", "resume"):
        page.click(f'[data-act="{action}"]')
        assert field(page) == rect
        if action != "resume":
            assert page.inner_text("#meters") == meters
    page.keyboard.press("p")
    page.click('[data-act="restart"]')
    assert field(page) == rect
    page.click("#pause")
    page.click('[data-act="exit"]')
    page.wait_for_selector("#home")
    assert not page.evaluate("JSON.parse(localStorage.rush2).xp")


def check_touch(page, url):
    ready(page, url)
    page.tap("#sets")
    page.tap('[data-act="store:0"]')
    page.tap('[data-act="store:0"]')
    page.tap('[data-act="back"]')
    page.tap(".close")
    page.tap("#route")
    page.tap('[data-act="map:2"]')
    page.tap("#start")
    page.tap("#cancelTurn")
    page.tap("#start")
    page.wait_for_selector("#turn")
    viewport(page, 844, 390)
    page.wait_for_selector(FIELD)
    baseline = field(page)
    cdp = page.context.new_cdp_session(page)
    rect = page.locator("#slide").bounding_box()
    point = {"x": rect["x"] + rect["width"]/2, "y": rect["y"] + rect["height"]/2}

    def touch(kind, *points):
        cdp.send("Input.dispatchTouchEvent", {"type": "touch" + kind, "touchPoints": points})

    touch("Start", point)
    touch("Move", {"x": point["x"] - 190, "y": point["y"] - 75})
    assert page.is_visible("#slide.held")
    touch("End")
    assert not page.is_visible("#slide.held")
    touch("Start", point)
    touch("Cancel")
    assert not page.is_visible("#slide.held")
    page.tap("#jump")
    assert field(page) == baseline and not page.evaluate("scrollY")
    viewport(page, 390, 844)
    page.wait_for_selector('dialog[open] [data-act="resume"]')
    viewport(page, 844, 390)
    assert field(page) == baseline
    page.tap('[data-act="resume"]')
    page.tap("#pause")
    page.tap('[data-act="exit"]')
    ready(page, url)
    assert page.evaluate("JSON.parse(localStorage.rush2).slots[0].hero") == 0
    assert page.evaluate("JSON.parse(localStorage.rush2).map") == 2


def check_team_and_rewards(page, url):
    ready(page, url)
    page.evaluate("""() => {
      const s = JSON.parse(localStorage.rush2);
      s.bank = 330;
      s.totals.coins = 150;
      localStorage.rush2 = JSON.stringify(s);
    }""")
    ready(page, url)

    def action(name):
        page.click(f'[data-act="{name}"]')

    def save():
        return page.evaluate("JSON.parse(localStorage.rush2)")

    page.click("#gear")
    action("pick:1")
    assert "ช่องเต็ม" in page.inner_text("dialog #toast")
    action("pick:0")
    action("pick:1")
    action("up:1")
    assert save()["levels"][1] == 1 and save()["bank"] == 150
    assert page.locator("#gear .sprite").count() == 3
    page.click(".close")
    page.click("#shop")
    action("buy:1")
    assert save()["color"] == 1 and save()["bank"] == 0
    page.click(".close")
    page.click("#missions")
    action("claim:0")
    assert page.is_disabled('[data-act="claim:0"]') and save()["bank"] == 80
    page.click(".close")
    page.click("#settings")
    action("sound")
    action("fx")
    assert not save()["sound"] and not save()["fx"]
    page.click(".close")
    page.click("#hero")
    action("pick:3")
    page.click("#pet")
    action("pick:1")
    page.click("#route")
    action("map:4")
    page.click("#start")
    rect = field(page)
    page.wait_for_selector('dialog[open] [data-act="retry"]', timeout=30000)
    result = save()
    assert field(page) == rect
    assert result["xp"] > 0 and result["records"][4]["best"] > 0
    action("retry")
    assert field(page) == rect
    page.click("#pause")
    action("exit")
    assert save() == result


def check_recovery(page, url):
    pattern = "**/art/realms.webp"
    page.route(pattern, lambda route: route.abort())
    page.goto(url)
    page.wait_for_selector("#retryArt")
    page.unroute(pattern)
    page.click("#retryArt")
    page.locator("#loading").wait_for(state="hidden")
    page.click("#start")
    field(page)


def run():
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory="public")) as http:
        Thread(target=http.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{http.server_port}/"
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=which("chromium"))
            errors = []
            for check in [check_layout, check_touch, check_recovery, check_team_and_rewards]:
                mobile = check == check_touch
                page = browser.new_page(
                    service_workers="block", has_touch=mobile, is_mobile=mobile,
                    device_scale_factor=2 if mobile else 1,
                    reduced_motion="reduce" if mobile else "no-preference",
                    viewport={"width": 390, "height": 844} if mobile else None,
                )
                page.set_default_timeout(10000)
                page.on("pageerror", lambda e: errors.append(str(e)))
                check(page, url)
                assert not errors, errors
                print("PASS", check.__name__)
                page.close()
            page = browser.new_page()
            ready(page, url)
            page.wait_for_function("navigator.serviceWorker.controller !== null", timeout=15000)
            page.context.set_offline(True)
            ready(page, url)
            page.click("#start")
            field(page)
            print("PASS service worker offline")
            page.close()
            portable = Path("dist/Crumb-Rush.html")
            if portable.exists():
                page = browser.new_page(offline=True)
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.set_content(portable.read_text(encoding="utf-8"))
                page.locator("#loading").wait_for(state="hidden")
                page.click("#start")
                field(page)
                assert not errors, errors
                print("PASS standalone HTML with networking disabled")
            browser.close()
        http.shutdown()


if __name__ == "__main__":
    run()
