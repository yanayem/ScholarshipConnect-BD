"""Run in a fresh process so a Django worker never restarts a Twisted reactor."""

import json
import sys
from urllib.parse import urljoin

import scrapy
from scrapy.crawler import CrawlerProcess
from scrapy.exceptions import DropItem
from scrapy.http import HtmlResponse

from .network import BOT, Fetch
from .schema import Source, canonical, digest


class GuardedDownload:
    async def process_request(self, request):
        import asyncio
        import time

        start = time.monotonic()
        status, mime, data = await asyncio.to_thread(self.fetch.get, request.url, 0)
        request.meta["download_latency"] = time.monotonic() - start
        if status == 200 and mime not in (
            "text/html",
            "application/xhtml+xml",
            "text/plain",
        ):
            raise ValueError("Unsupported response")
        return HtmlResponse(
            request.url, status=status, body=data, encoding="utf-8", request=request
        )


class Awards(scrapy.Spider):
    name = "awards"

    async def start(self):
        yield scrapy.Request(
            self.src.url,
            callback=self.listing if self.src.listing else self.details,
            errback=self.failed,
        )

    def failed(self, failure):
        yield {"error": "download_failed"}

    def listing(self, response, number=1):
        for a in response.css(self.src.listing):
            if self.remaining <= 0:
                return
            if a.attrib.get("href"):
                link = canonical(response.urljoin(a.attrib["href"]))
                if link not in self.found:
                    self.found.add(link)
                    self.remaining -= 1
                    yield scrapy.Request(
                        link, callback=self.details, errback=self.failed
                    )
        if self.src.next_page and number < self.src.pages:
            href = response.css(self.src.next_page + "::attr(href)").get()
            if href:
                yield response.follow(
                    href,
                    self.listing,
                    cb_kwargs={"number": number + 1},
                    errback=self.failed,
                )

    def details(self, response):
        fields = {}
        for key, css in self.src.selectors.items():
            nodes = response.css(css)
            if nodes:
                n = nodes[0]
                fields[key] = (
                    urljoin(response.url, n.attrib["href"])
                    if key == "application_url" and n.attrib.get("href")
                    else n.xpath("normalize-space(.)").get()
                )
        yield {
            "fields": fields,
            "url": response.url,
            "content_hash": digest(response.body),
        }


class Output:
    def process_item(self, item):
        if "url" in item:
            item["url"] = canonical(item["url"])
            if item["url"] in self.urls:
                raise DropItem("duplicate")
            self.urls.add(item["url"])
        self.items.append(item)
        return item


def run(src, fetch):
    GuardedDownload.fetch = fetch
    Output.items = []
    Output.urls = set()
    process = CrawlerProcess(
        {
            "LOG_ENABLED": False,
            "TELNETCONSOLE_ENABLED": False,
            "COOKIES_ENABLED": False,
            "HTTPPROXY_ENABLED": False,
            "REDIRECT_ENABLED": False,
            "METAREFRESH_ENABLED": False,
            "USER_AGENT": BOT,
            "ROBOTSTXT_OBEY": True,
            "AUTOTHROTTLE_ENABLED": True,
            "AUTOTHROTTLE_START_DELAY": src.delay,
            "DOWNLOAD_DELAY": src.delay,
            "CONCURRENT_REQUESTS": 1,
            "RETRY_ENABLED": True,
            "RETRY_TIMES": 2,
            "RETRY_HTTP_CODES": [500, 502, 503, 504],
            "DOWNLOAD_TIMEOUT": src.timeout,
            "DOWNLOADER_MIDDLEWARES": {GuardedDownload: 500},
            "ITEM_PIPELINES": {Output: 100},
        }
    )
    process.crawl(Awards, src=src, remaining=src.limit, found=set())
    process.start(install_signal_handlers=False)
    return Output.items


if __name__ == "__main__":
    source = Source.model_validate_json(sys.stdin.read())
    print(json.dumps(run(source, Fetch(source))))
