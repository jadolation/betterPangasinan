import json
from html import escape
from pathlib import Path
from urllib.parse import urljoin


def load_config(root):
    path = Path(root) / "config/seo.json"
    if not path.exists():
        path = Path(__file__).resolve().parents[2] / "config/seo.json"
    config = json.loads(path.read_text(encoding="utf-8"))
    if not config["site_url"].startswith("https://"):
        raise ValueError("SEO site URL must be HTTPS")
    return config


def canonical(config, route):
    route = "" if route in ("", "index.html") else route
    return urljoin(config["site_url"].rstrip("/") + "/", route.lstrip("/"))


def image_url(config, image=None):
    return canonical(config, image or config["default_og_image"])


def meta_head(config, meta, route, structured):
    title = escape(meta["title"], quote=True)
    description = escape(meta["description"], quote=True)
    url = canonical(config, route)
    image = image_url(config, meta.get("og_image"))
    robots = "index,follow" if meta.get("indexable", "true").lower() != "false" else "noindex,follow"
    jsonld = json.dumps(structured, ensure_ascii=True, separators=(",", ":"), allow_nan=False)
    return "\n".join([
        f'<meta name="robots" content="{robots}">',
        f'<link rel="canonical" href="{escape(url, quote=True)}">',
        '<meta property="og:site_name" content="Better Pangasinan">',
        '<meta property="og:type" content="website">',
        f'<meta property="og:title" content="{title}">',
        f'<meta property="og:description" content="{description}">',
        f'<meta property="og:url" content="{escape(url, quote=True)}">',
        f'<meta property="og:image" content="{escape(image, quote=True)}">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{title}">',
        f'<meta name="twitter:description" content="{description}">',
        f'<meta name="twitter:image" content="{escape(image, quote=True)}">',
        f'<script type="application/ld+json">{jsonld}</script>',
    ])
