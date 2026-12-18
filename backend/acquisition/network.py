"""One origin per job. No redirects, cookies or browser network passthrough."""

import ipaddress
import os
import socket
import threading
import time
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

import requests
import urllib3

from .schema import canonical

BOT = "ScholarConnectBot"


def address(host):
    ips = [
        ipaddress.ip_address(r[4][0])
        for r in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    ]
    if not ips or any(
        not ip.is_global
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_private
        for ip in ips
    ):
        raise ValueError("Non-public destination")
    return str(ips[0])


def download(url, timeout, method="GET"):
    u = urlsplit(canonical(url))
    host = u.hostname
    ip = address(host)
    headers = {"Host": host, "User-Agent": BOT + "/2.0", "Accept-Encoding": "identity"}
    path = u.path + ("?" + u.query if u.query else "")
    # Only explicitly trusted public origins may delegate DNS to a managed egress proxy.
    if host in os.getenv("ACQUISITION_PROXY_HOSTS", "").split(",") and os.getenv(
        "HTTPS_PROXY"
    ):
        with requests.Session() as client:
            client.trust_env = False
            with client.request(
                method,
                url,
                verify=os.getenv("REQUESTS_CA_BUNDLE") or True,
                headers=headers,
                proxies={"https": os.environ["HTTPS_PROXY"]},
                timeout=timeout,
                stream=True,
                allow_redirects=False,
            ) as resp:
                return read(resp.raw, timeout)
    with (
        urllib3.HTTPSConnectionPool(
            ip, server_hostname=host, assert_hostname=host, timeout=timeout
        ) as pool,
        pool.urlopen(
            method,
            path,
            headers=headers,
            redirect=False,
            retries=False,
            preload_content=False,
        ) as resp,
    ):
        return read(resp, timeout)


def read(resp, timeout):
    end = time.monotonic() + timeout
    if resp.headers.get("content-encoding", "identity") != "identity":
        raise ValueError("Unexpected encoding")
    data = bytearray()
    for block in resp.stream(65536, decode_content=False):
        data.extend(block)
        if len(data) > 3000000 or time.monotonic() > end:
            raise ValueError("Response limit")
    return resp.status, resp.headers.get("Content-Type", "").split(";")[0], bytes(data)


class Fetch:
    def __init__(self, source, transport=download):
        self.source = source
        self.origin = "https://" + urlsplit(source.url).hostname
        self.transport = transport
        self.lock = threading.Lock()
        self.last = 0
        self.count = 0
        self.delay = source.delay
        self.robots = RobotFileParser()
        status, _, body = self.request(self.origin + "/robots.txt")
        if status not in (200, 404, 410):
            raise ValueError("Robots unavailable")
        self.robots.parse(
            body.decode("utf8", "replace").splitlines() if status == 200 else []
        )
        rate = self.robots.request_rate(BOT)
        self.delay = max(
            self.delay,
            self.robots.crawl_delay(BOT) or 0,
            rate.seconds / rate.requests if rate and rate.requests else 0,
        )

    def request(self, url, method="GET"):
        with self.lock:
            self.count += 1
            if self.count > 100:
                raise ValueError("Request budget")
            time.sleep(max(0, self.last + self.delay - time.monotonic()))
            self.last = time.monotonic()
            return self.transport(url, self.source.timeout, method)

    def get(self, url, retries=2, method="GET"):
        url = canonical(url)
        if "https://" + urlsplit(
            url
        ).hostname != self.origin or not self.robots.can_fetch(BOT, url):
            raise ValueError("Disallowed URL")
        for i in range(retries + 1):
            try:
                result = self.request(url, method)
                if result[0] not in (500, 502, 503, 504) or i == retries:
                    return result
            except (
                requests.RequestException,
                urllib3.exceptions.HTTPError,
                TimeoutError,
            ):
                if i == retries:
                    raise
            time.sleep(2**i)

    def html(self, url):
        status, mime, data = self.get(url)
        if status != 200 or mime not in ("text/html", "application/xhtml+xml"):
            raise ValueError(f"HTML unavailable ({status})")
        return data
