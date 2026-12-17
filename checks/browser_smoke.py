"""Browser-level regression checks. Run from the root of this repository."""
from pathlib import Path

from playwright.sync_api import sync_playwright


def exercise(page):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda req: errors.append(req.url) if req.url.startswith("http") else None)
    page.goto(Path("index.html").resolve().as_uri())
    assert page.locator("#plot g").count() == 30
    page.click('[data-days="7"]')
    assert page.locator("#plot g").count() == 7
    page.select_option("#meter", "Lighting")
    assert page.locator("#rows tr").count() == 1
    page.fill("#rate", "0.5")
    page.locator("#plot g").first.focus()
    page.keyboard.press("ArrowRight")
    assert page.locator(".tip").is_visible()
    with page.expect_download() as download:
        page.click("#export")
    assert len(Path(download.value.path()).read_text().splitlines()) == 169

    def upload(rows):
        page.set_input_files("#file", {
            "name": "lab.csv",
            "mimeType": "text/csv",
            "buffer": ("timestamp,meter,kwh\n" + rows).encode()
        })

    upload("2026-06-01T12:00:00Z,Pump,15\n2026-06-01T13:00:00Z,Pump,10")
    page.wait_for_selector("#reset:visible")
    assert page.inner_text("#cost") == "12.50"
    page.click('[data-days="1"]')
    assert page.locator("#plot g").count() == 24
    assert page.inner_text("#peak") == "15"
    upload("2026-06-01T12:00:00Z,=1,15")
    page.wait_for_selector("#error:visible")
    assert page.inner_text("#total") == "25"
    page.click("#reset")
    for width in (320, 390, 768, 1024):
        page.set_viewport_size({"width": width, "height": 844})
        # Allow the chart's ResizeObserver to finish without dynamic string evaluation.
        bounds = page.evaluate("""() => new Promise(resolve => {
            requestAnimationFrame(() => requestAnimationFrame(() =>
                resolve([document.documentElement.scrollWidth, window.innerWidth])
            ))
        })""")
        assert bounds[0] <= bounds[1], f"Horizontal overflow at {width}px: {bounds}"
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            exercise(browser.new_page(viewport={"width": 1350, "height": 1000}, locale="en-US"))
        finally:
            browser.close()
