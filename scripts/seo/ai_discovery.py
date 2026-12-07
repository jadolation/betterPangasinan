from pathlib import Path


def render(root):
    source = Path(root) / "src/seo/llms-intro.md"
    if not source.exists():
        source = Path(__file__).resolve().parents[2] / "src/seo/llms-intro.md"
    return source.read_text(encoding="utf-8").rstrip() + "\n"
