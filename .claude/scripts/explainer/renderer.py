"""Render validated concept dicts into styled HTML."""
from __future__ import annotations

import re
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup
from pygments import highlight
from pygments.lexers import get_lexer_by_name, guess_lexer
from pygments.formatters import HtmlFormatter

from scripts.explainer.exceptions import TemplateRenderError

_INLINE_CODE_RE = re.compile(r"`([^`]+)`")
_INLINE_LINK_RE = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")
_INLINE_BOLD_RE = re.compile(r"\*\*([^*]+)\*\*")
_INLINE_ITALIC_RE = re.compile(r"\*([^*]+)\*")


def _md_inline(text: str) -> Markup:
    """Convert a small subset of inline markdown to HTML.

    Supports **bold**, *italic*, `inline code`, and [label](url).
    Returns a markupsafe.Markup so Jinja will not double-escape the
    generated tags.
    """
    if text is None:
        return Markup("")
    # Escape HTML-sensitive characters first so user content stays safe;
    # then re-introduce the four inline patterns on top of the escaped text.
    safe = Markup.escape(text)
    # Work on a plain str to keep regex semantics predictable, then
    # wrap the final result in Markup again at the end.
    s = str(safe)

    # Inline code must be processed before bold/italic because backticks
    # may contain asterisks we don't want to interpret as emphasis.
    def _code(m: re.Match) -> str:
        return f"<code>{m.group(1)}</code>"

    s = _INLINE_CODE_RE.sub(_code, s)

    def _link(m: re.Match) -> str:
        label, url = m.group(1), m.group(2)
        return f'<a href="{url}">{label}</a>'

    s = _INLINE_LINK_RE.sub(_link, s)
    s = _INLINE_BOLD_RE.sub(r"<strong>\1</strong>", s)
    s = _INLINE_ITALIC_RE.sub(r"<em>\1</em>", s)
    return Markup(s)

_BLOCK_TEMPLATES = {
    "heading": "blocks/heading.html.jinja",
    "text": "blocks/text.html.jinja",
    "image": "blocks/image.html.jinja",
    "code": "blocks/code.html.jinja",
    "callout": "blocks/callout.html.jinja",
    "comparison": "blocks/comparison.html.jinja",
    "list": "blocks/list.html.jinja",
    "quote": "blocks/quote.html.jinja",
}


def make_env(templates_dir: Path) -> Environment:
    env = Environment(
        loader=FileSystemLoader(str(templates_dir)),
        autoescape=select_autoescape(["html", "jinja"]),
    )
    env.filters["md_inline"] = _md_inline
    return env


def render_concept(data: dict, env: Environment | None = None, templates_dir: Path | None = None) -> str:
    """Render a validated concept dict into a complete HTML document."""
    if env is None:
        if templates_dir is None:
            templates_dir = Path(__file__).parent / "templates"
        env = make_env(templates_dir)

    rendered_blocks = []
    for block in data["blocks"]:
        block_html = _render_block(block, env)
        rendered_blocks.append(block_html)

    base = env.get_template("base.html.jinja")
    return base.render(
        title=data["title"],
        description=data.get("description", ""),
        blocks=rendered_blocks,
    )


def _render_block(block: dict, env: Environment) -> str:
    btype = block["type"]
    template_name = _BLOCK_TEMPLATES.get(btype)
    if template_name is None:
        raise TemplateRenderError(f"Unknown block type: {btype}")
    try:
        template = env.get_template(template_name)
        if btype == "image":
            src, is_url = _resolve_image_src(block["src"])
            return template.render(
                src=src,
                is_url=is_url,
                alt=block["alt"],
                caption=block.get("caption", ""),
            )
        if btype == "code":
            return template.render(
                language=block["language"],
                highlighted=_highlight_code(block["content"], block["language"]),
            )
        return template.render(**{k: v for k, v in block.items() if k != "type"})
    except Exception as e:
        raise TemplateRenderError(f"Failed to render block {btype}: {e}") from e


def _resolve_image_src(src: str) -> tuple[str, bool]:
    """Return (src_for_img_tag, is_url). Local paths get /images/ prefix in template."""
    is_url = src.startswith("http://") or src.startswith("https://")
    return (src, is_url)


def _highlight_code(content: str, language: str) -> str:
    """Highlight code via Pygments. Falls back gracefully on errors."""
    try:
        lexer = get_lexer_by_name(language)
    except Exception:
        try:
            lexer = guess_lexer(content)
        except Exception:
            return Markup.escape(content)
    try:
        return Markup(highlight(content, lexer, HtmlFormatter()))
    except Exception:
        return Markup.escape(content)
