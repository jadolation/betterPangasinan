from xml.sax.saxutils import escape


def render(config, routes):
    base = config["site_url"].rstrip("/") + "/"
    urls = sorted(set(base if route in ("", "index.html") else base + route.lstrip("/") for route in routes))
    body = "\n".join(f"  <url><loc>{escape(url)}</loc></url>" for url in urls)
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + body + "\n</urlset>\n"
