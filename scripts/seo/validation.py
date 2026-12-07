"""Conservative validation for the generated SEO artifact."""

import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
import xml.etree.ElementTree as ET


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = ""
        self.description = None
        self.canonical = None
        self.robots = ""
        self.h1 = 0
        self.jsonld = []
        self._title = False
        self._jsonld = False
        self._buffer = ""

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "title":
            self._title = True
        if tag == "h1":
            self.h1 += 1
        if tag == "meta" and values.get("name") == "description":
            self.description = values.get("content")
        if tag == "meta" and values.get("name") == "robots":
            self.robots = values.get("content", "")
        if tag == "link" and values.get("rel") == "canonical":
            self.canonical = values.get("href")
        if tag == "script" and values.get("type") == "application/ld+json":
            self._jsonld = True
            self._buffer = ""

    def handle_data(self, data):
        if self._title:
            self.title += data
        if self._jsonld:
            self._buffer += data

    def handle_endtag(self, tag):
        if tag == "title":
            self._title = False
        if tag == "script" and self._jsonld:
            self.jsonld.append(json.loads(self._buffer))
            self._jsonld = False


def validate(output):
    output = Path(output)
    html_files = sorted(output.glob("*.html"))
    if not html_files:
        raise ValueError("No generated HTML pages")

    canonicals = []
    indexable_count = 0
    for path in html_files:
        parser = PageParser()
        parser.feed(path.read_text(encoding="utf-8"))
        if not parser.title.strip() or not parser.description or not parser.description.strip():
            raise ValueError(f"Missing SEO metadata: {path.name}")
        if not parser.canonical or urlparse(parser.canonical).scheme != "https":
            raise ValueError(f"Invalid canonical: {path.name}")
        if parser.h1 != 1:
            raise ValueError(f"Expected one H1: {path.name}")
        if not parser.jsonld:
            raise ValueError(f"Missing JSON-LD: {path.name}")
        if "localhost" in parser.canonical or "127.0.0.1" in parser.canonical:
            raise ValueError(f"Development URL in canonical: {path.name}")
        if "noindex" not in parser.robots.lower():
            canonicals.append(parser.canonical)
            indexable_count += 1

    if len(canonicals) != len(set(canonicals)):
        raise ValueError("Duplicate canonical URLs")
    root = ET.parse(output / "sitemap.xml").getroot()
    sitemap_urls = [node.text for node in root.iter() if node.tag.endswith("loc")]
    expected = set(canonicals)
    if set(sitemap_urls) != expected:
        raise ValueError("Sitemap does not match indexable HTML")
    robots = (output / "robots.txt").read_text(encoding="utf-8")
    if "Sitemap: https://betterpangasinan.org/sitemap.xml" not in robots:
        raise ValueError("robots.txt sitemap mismatch")
    llms = (output / "llms.txt").read_text(encoding="utf-8")
    if "bettermapandan" in llms.lower() or "localhost" in llms:
        raise ValueError("Invalid llms.txt reference")
    if not (output / "assets/hero-cover-photo.png").exists():
        raise ValueError("Missing social preview image")
    return {
        "html_pages": len(html_files),
        "indexable_pages": indexable_count,
        "sitemap_urls": len(sitemap_urls),
        "canonical_urls": len(canonicals),
    }


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    print(validate(args.output))
