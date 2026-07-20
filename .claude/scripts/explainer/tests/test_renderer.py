import pytest
from scripts.explainer.renderer import render_concept, _highlight_code, _resolve_image_src, make_env
from jinja2 import Environment, FileSystemLoader
from pathlib import Path


@pytest.fixture
def env():
    return make_env(Path(".claude/scripts/scripts/explainer/templates"))


def test_render_concept_returns_full_html(env):
    data = {
        "id": "x",
        "title": "X",
        "description": "Desc",
        "theme": "default",
        "blocks": [{"type": "heading", "level": 1, "text": "Hi"}],
    }
    html = render_concept(data, env=env)
    assert "<!DOCTYPE html>" in html
    assert "<title>X — Visual Explainer</title>" in html
    assert "<h1>Hi</h1>" in html


def test_render_concept_with_empty_blocks(env):
    data = {"id": "x", "title": "X", "description": "", "theme": "default", "blocks": []}
    html = render_concept(data, env=env)
    assert "<!DOCTYPE html>" in html


def test_render_concept_with_multiple_blocks(env):
    data = {
        "id": "x",
        "title": "X",
        "description": "",
        "theme": "default",
        "blocks": [
            {"type": "heading", "level": 2, "text": "H"},
            {"type": "text", "content": "P"},
            {"type": "list", "style": "unordered", "items": ["a", "b"]},
        ],
    }
    html = render_concept(data, env=env)
    assert "<h2>H</h2>" in html
    assert "<p>P</p>" in html
    assert "<li>a</li>" in html


def test_highlight_code_returns_html():
    result = _highlight_code("print(1)", "python")
    assert "<span" in result  # Pygments wraps tokens in spans
    assert "print" in result


def test_highlight_code_falls_back_gracefully_on_unknown_language():
    result = _highlight_code("foo", "not_a_real_lang_xyz")
    assert "foo" in result  # Should not crash, should return something


def test_resolve_image_src_url():
    assert _resolve_image_src("https://x.com/y.png") == ("https://x.com/y.png", True)


def test_resolve_image_src_local():
    assert _resolve_image_src("diagram.png") == ("diagram.png", False)


def test_render_concept_with_comparison_block(env):
    # Regression: 'items' is a dict method, so the template must use col['items']
    data = {
        "id": "x",
        "title": "X",
        "description": "",
        "theme": "default",
        "blocks": [
            {
                "type": "comparison",
                "title": "vs",
                "columns": [
                    {"header": "A", "items": ["a1", "a2"]},
                    {"header": "B", "items": ["b1", "b2"]},
                ],
            }
        ],
    }
    html = render_concept(data, env=env)
    assert "<li>a1</li>" in html
    assert "<li>a2</li>" in html
    assert "<li>b1</li>" in html
    assert "<li>b2</li>" in html
    assert "vs" in html


def test_render_concept_with_inline_markdown():
    from scripts.explainer.renderer import render_concept, make_env
    from pathlib import Path
    env = make_env(Path(".claude/scripts/scripts/explainer/templates"))
    data = {"id": "x", "title": "X", "description": "", "theme": "default",
            "blocks": [{"type": "text", "content": "**bold** and *italic* with `code` and [link](http://x.com)"}]}
    html = render_concept(data, env=env)
    assert "<strong>bold</strong>" in html
    assert "<em>italic</em>" in html
    assert "<code>code</code>" in html
    assert '<a href="http://x.com">link</a>' in html


def test_image_template_has_onerror_fallback():
    from pathlib import Path
    from jinja2 import Environment, FileSystemLoader
    env = Environment(loader=FileSystemLoader(".claude/scripts/scripts/explainer/templates/blocks"))
    template = env.get_template("image.html.jinja")
    html = template.render(src="x.png", is_url=False, alt="test", caption="cap")
    assert "onerror" in html
    assert "unavailable" in html
