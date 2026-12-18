"""Controlled origin. Only the test transport receives fixture responses."""

from urllib.parse import urlsplit

from acquisition.collect import dynamic, static
from acquisition.network import Fetch
from acquisition.schema import Source

ORIGIN = "https://awards.example"
PAGES = {
    "/robots.txt": "User-agent: *\nDisallow: /private",
    "/index": '<a class="award" href="/a">One</a><a class="award" href="a">Duplicate</a><a rel="next" href="/two">Next</a>',
    "/two": '<a class="award" href="b">Two</a>',
    "/js": """<div id="items"></div><button onclick="items.insertAdjacentHTML('beforeend','<a class=award href=/b>Two</a>');this.remove()">More</button>
 <script>setTimeout(()=>items.innerHTML='<a class=award href=/a>One</a>',100)</script>""",
    "/a": '<h1>Delta Fellowship</h1><p>River research</p><b>Delta University</b><i>UK</i><em>MSc</em><strong>Full</strong><time>2032-05-01</time><span>6.5</span><a href="/apply-a">Apply</a>',
    "/b": '<h1>মেঘনা বৃত্তি</h1><p>জলবায়ু গবেষণা</p><b>মেঘনা বিশ্ববিদ্যালয়</b><i>বাংলাদেশ</i><em>মাস্টার্স</em><strong>পূর্ণ বৃত্তি</strong><time>২০৩২-০৬-০২</time><span>প্রয়োজন নেই</span><a href="/apply-b">Apply</a>',
}


def transport(url, timeout, method):
    path = urlsplit(url).path
    return (
        200 if path in PAGES else 404,
        "text/plain" if path == "/robots.txt" else "text/html",
        PAGES.get(path, "").encode(),
    )


def source(method):
    js = method == "playwright"
    return Source(
        name="Controlled " + method,
        url=ORIGIN + ("/js" if js else "/index"),
        method=method,
        terms_approved=True,
        verified=True,
        listing="a.award",
        load_more="button" if js else None,
        next_page=None if js else "a[rel=next]",
        delay=0.5,
        selectors={
            "title": "h1",
            "description": "p",
            "provider": "b",
            "country": "i",
            "level": "em",
            "funding": "strong",
            "deadline": "time",
            "ielts": "span",
            "application_url": "a",
        },
    )


def run(method):
    src = source(method)
    fetch = Fetch(src, transport)
    if method == "scrapy":
        from acquisition.spider import run

        return run(src, fetch)
    return list(
        dynamic(src, fetch, sandbox=False)
        if method == "playwright"
        else static(src, fetch)
    )


if __name__ == "__main__":
    import json
    import sys

    print(json.dumps(run(sys.argv[1])))
