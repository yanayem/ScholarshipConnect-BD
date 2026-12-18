import json
import os
import subprocess
import sys
from pathlib import Path
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from .documents import decode
from .network import Fetch
from .schema import canonical, digest


def detail(src, url, raw, record=True):
    soup = BeautifulSoup(decode(raw), "html.parser")
    for node in soup.select("script,style,nav,footer,form,iframe,[hidden],noscript"):
        node.decompose()
    if src.method == "llm":
        from .llm import extract

        d, meta = extract(
            (soup.main or soup).get_text("\n", strip=True),
            preferred=src.preferred,
            record=record,
        )
    else:
        d = {}
        meta = {}
        for k, css in src.selectors.items():
            node = soup.select_one(css)
            if node:
                d[k] = (
                    urljoin(url, node["href"])
                    if k == "application_url" and node.get("href")
                    else node.get_text(" ", strip=True)
                )
    return dict(fields=d, url=url, content_hash=digest(raw), **meta)


def links(soup, css, url):
    if css:
        for a in soup.select(css):
            if a.get("href"):
                yield canonical(urljoin(url, a["href"]))


def static(src, fetch, record=True):
    url = src.url
    seen = set()
    pages = set()
    for _ in range(src.pages):
        if not url or url in pages:
            return
        pages.add(url)
        raw = fetch.html(url)
        if not src.listing:
            yield detail(src, url, raw, record)
            return
        soup = BeautifulSoup(decode(raw), "html.parser")
        for link in links(soup, src.listing, url):
            if link in seen:
                continue
            seen.add(link)
            try:
                yield detail(src, link, fetch.html(link), record)
            except Exception as exc:  # noqa: BLE001 - Isolate failures per listing link.
                yield {"error": type(exc).__name__}
            if len(seen) >= src.limit:
                return
        url = next(links(soup, src.next_page, url), None)


def dynamic(src, fetch, *, sandbox=True):
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("ACQUISITION_CHROMIUM") or None,
            headless=True,
            chromium_sandbox=sandbox,
        )
        try:
            ctx = browser.new_context(service_workers="block", accept_downloads=False)
            ctx.set_default_timeout(src.timeout * 1000)

            def intercept(route):
                req = route.request
                if req.method != "GET" or req.resource_type not in (
                    "document",
                    "script",
                    "xhr",
                    "fetch",
                ):
                    return route.abort()
                try:
                    status, mime, body = fetch.get(req.url)
                except Exception:  # noqa: BLE001 - Fail closed on any browser route error.
                    return route.abort()
                if status != 200:
                    return route.abort()
                return route.fulfill(
                    status=200,
                    content_type=mime + "; charset=utf-8",
                    headers={
                        "Content-Security-Policy": "default-src 'none'; script-src 'self' 'unsafe-inline'; connect-src 'self'; style-src 'unsafe-inline'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'"
                    },
                    body=body,
                )

            ctx.route("**/*", intercept)
            ctx.route_web_socket("**/*", lambda ws: ws.close())
            page = ctx.new_page()
            tab = ctx.new_page()
            seen = set()
            url = src.url
            wait = src.selectors.get("title", "h1")
            for _ in range(src.pages):
                if url:
                    page.goto(url, wait_until="domcontentloaded")
                page.wait_for_selector(src.listing or wait)
                if not src.listing:
                    yield detail(src, page.url, page.content().encode())
                    return
                items = page.locator(src.listing)
                for href in items.evaluate_all("nodes=>nodes.map(n=>n.href)"):
                    link = canonical(href)
                    if link in seen:
                        continue
                    seen.add(link)
                    try:
                        tab.goto(link, wait_until="domcontentloaded")
                        tab.wait_for_selector(wait)
                        yield detail(src, link, tab.content().encode())
                    except Exception as e:  # noqa: BLE001 - Keep valid sibling detail pages.
                        yield {"error": type(e).__name__}
                    if len(seen) >= src.limit:
                        return
                if src.load_more and page.locator(src.load_more).first.is_visible():
                    n = items.count()
                    page.locator(src.load_more).first.click()
                    items.nth(n).wait_for()
                    url = None
                elif src.next_page and page.locator(src.next_page).count():
                    url = canonical(
                        urljoin(
                            page.url,
                            page.locator(src.next_page).first.get_attribute("href"),
                        )
                    )
                else:
                    return
        finally:
            browser.close()


def collect(src, upload=None, transport=None, record=True):
    if src.method == "document":
        name, data = upload if upload else ("", b"")
        if not upload:
            from urllib.parse import urlsplit

            name = urlsplit(src.url).path
            status, _, data = Fetch(src).get(src.url)
            if status != 200:
                raise ValueError("File unavailable")
        # Decode untrusted documents outside the Django process with time and memory limits.
        result = subprocess.run(
            [
                sys.executable,
                "-m",
                "acquisition.file_worker",
                Path(name).suffix.lower(),
                str(src.limit),
            ],
            input=data,
            cwd=Path(__file__).resolve().parents[1],
            env={"PYTHONDONTWRITEBYTECODE": "1"},
            capture_output=True,
            check=False,
            timeout=18,
        )
        if result.returncode:
            raise ValueError("Malformed or unsafe document")
        for ref, d in json.loads(result.stdout):
            yield {
                "fields": d,
                "reference": ref,
                "url": src.url,
                "content_hash": digest(data),
            }
    elif src.method == "scrapy":
        proc = subprocess.run(
            [sys.executable, "-m", "acquisition.spider"],
            cwd=Path(__file__).resolve().parents[1],
            input=src.model_dump_json(),
            text=True,
            capture_output=True,
            check=False,
            timeout=180,
        )
        if proc.returncode:
            raise ValueError("Spider failed")
        yield from json.loads(proc.stdout)
    else:
        fetch = Fetch(src, transport) if transport else Fetch(src)
        if src.method == "playwright":
            yield from dynamic(src, fetch)
        else:
            yield from static(src, fetch, record)
