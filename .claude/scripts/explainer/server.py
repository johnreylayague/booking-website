"""FastAPI server for the visual explainer."""
from __future__ import annotations

import logging
import socket
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from scripts.explainer.config import Config
from scripts.explainer.exceptions import (
    ConceptNotFoundError,
    ConceptValidationError,
    ExplainerError,
    PortInUseError,
    TemplateRenderError,
)
from scripts.explainer.loader import list_concepts, load_concept
from scripts.explainer.renderer import render_concept

logger = logging.getLogger(__name__)

PACKAGE_DIR = Path(__file__).parent


def find_available_port(
    primary: int,
    fallbacks: list[int],
    _try_bind: callable | None = None,
) -> int:
    """Find the first available port from primary + fallbacks. Raises PortInUseError if none free."""
    def _default_bind(port: int) -> None:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.bind(("127.0.0.1", port))

    bind = _try_bind or _default_bind
    for port in [primary, *fallbacks]:
        try:
            bind(port)
            return port
        except OSError:
            continue
    raise PortInUseError(f"All ports {primary}-{fallbacks[-1]} in use. Free one or use --port.")


def create_app(cfg: Config) -> FastAPI:
    """Build a FastAPI app bound to the given config."""
    content_dir = Path(cfg.content_dir)
    images_dir = Path(cfg.images_dir)
    templates_dir = PACKAGE_DIR / "templates"
    static_dir = PACKAGE_DIR / "static"

    app = FastAPI(title="Visual Explainer")

    if static_dir.exists():
        app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")
    if images_dir.exists():
        app.mount("/images", StaticFiles(directory=str(images_dir)), name="images")

    @app.get("/", response_class=HTMLResponse)
    def index() -> str:
        ids = list_concepts(content_dir)
        items = []
        for cid in ids:
            try:
                data = load_concept(cid, content_dir)
                items.append((data["title"], data.get("description", ""), cid))
            except ExplainerError as e:
                items.append((cid, f"[Error: {e}]", cid))
        rows = "\n".join(
            f'<li><a href="/concept/{cid}">{title}</a><span class="desc">{desc}</span></li>'
            for title, desc, cid in items
        )
        return (
            "<!DOCTYPE html><html><head><title>Visual Explainer</title>"
            '<link rel="stylesheet" href="/static/style.css"></head>'
            '<body><main class="page"><header class="page-header">'
            '<h1 class="page-title">Visual Explainer</h1>'
            '<p class="page-description">Available concepts:</p></header>'
            f'<ul class="index-list">{rows}</ul></main></body></html>'
        )

    @app.get("/concept/{concept_id}", response_class=HTMLResponse)
    def concept_page(concept_id: str) -> HTMLResponse:
        try:
            data = load_concept(concept_id, content_dir)
        except ConceptNotFoundError as e:
            available = list_concepts(content_dir)
            link_items = []
            for cid in available:
                try:
                    avail_data = load_concept(cid, content_dir)
                    label = avail_data["title"]
                except ExplainerError:
                    label = cid
                link_items.append(f'<li><a href="/concept/{cid}">{label}</a></li>')
            links = "".join(link_items)
            return HTMLResponse(
                content=_error_page(
                    404,
                    f"Concept '{concept_id}' not found.",
                    available_links=links or "<li>(no concepts yet)</li>",
                ),
                status_code=404,
            )
        except ConceptValidationError as e:
            return HTMLResponse(
                content=_error_page(500, f"Concept '{concept_id}' has an error.", detail=str(e)),
                status_code=500,
            )
        try:
            html = render_concept(data, templates_dir=templates_dir)
        except TemplateRenderError as e:
            logger.exception("Template render failed")
            return HTMLResponse(
                content=_error_page(500, "Failed to render concept.", detail=str(e)),
                status_code=500,
            )
        return HTMLResponse(content=html)

    return app


def _error_page(status: int, message: str, detail: str | None = None, available_links: str = "") -> str:
    detail_html = f"<code>{detail}</code>" if detail else ""
    return (
        f"<!DOCTYPE html><html><head><title>Error {status}</title>"
        '<link rel="stylesheet" href="/static/style.css"></head>'
        f'<body><main class="error-page"><h1>Error {status}</h1>'
        f"<p>{message}</p>{detail_html}"
        f"{('<ul>' + available_links + '</ul>') if available_links else ''}"
        '<p><a href="/">← Back to index</a></p></main></body></html>'
    )