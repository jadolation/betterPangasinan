from pathlib import Path

from scripts.seo.validation import validate


def test_generated_production_seo_artifact():
    output = Path(__file__).parents[2] / "public"
    if not (output / "sitemap.xml").exists():
        return
    result = validate(output)
    assert result["html_pages"] >= 71
    assert result["sitemap_urls"] == result["canonical_urls"]
    assert len(list(output.glob("lgu-*.html"))) == 48
