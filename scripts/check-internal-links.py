#!/usr/bin/env python3
"""Check that internal link destinations exist in the static build.

Checks links on sitemap pages. Query strings and in-page anchors are not validated.
"""

from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = set()

    def handle_starttag(self, tag, attrs):
        if tag == "a" and (href := dict(attrs).get("href")):
            self.hrefs.add(href)


def built_file(dist, path):
    target = dist / unquote(path).lstrip("/")
    return target if target.is_file() else target / "index.html"


def main():
    dist = Path(sys.argv[1])
    urls = {
        node.text for sitemap in dist.glob("sitemap-[0-9]*.xml")
        for node in ElementTree.parse(sitemap).iterfind(".//{*}loc")
    }
    if not urls:
        sys.exit("No page URLs found in the built sitemap.")
    missing = set()
    for url in sorted(urls):
        page = urlsplit(url)
        source = built_file(dist, page.path)
        if not source.is_file():
            missing.add((page.path, "(missing from build)"))
            continue
        links = Links()
        links.feed(source.read_text(encoding="utf8"))
        for href in links.hrefs:
            dest = urlsplit(urljoin(url, href))
            # API endpoints are served separately and have no file in the static build.
            if dest.scheme not in ("http", "https") or dest.netloc != page.netloc or dest.path.startswith("/api/"):
                continue
            if not built_file(dist, dest.path).is_file():
                missing.add((page.path, dest.path))
    for source, dest in sorted(missing):
        print(f"{source} → {dest}")
    if missing:
        sys.exit(1)
    print(f"internal link destinations exist on all {len(urls)} sitemap pages")


if __name__ == "__main__":
    main()
