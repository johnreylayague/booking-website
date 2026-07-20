"""CLI entry point: python -m explainer serve | validate."""
from __future__ import annotations

import argparse
import logging
import sys
import threading
import webbrowser
from pathlib import Path

import uvicorn

from scripts.explainer.config import load_config
from scripts.explainer.exceptions import ConceptNotFoundError, ConceptValidationError, ExplainerError
from scripts.explainer.loader import load_concept
from scripts.explainer.server import create_app, find_available_port

logger = logging.getLogger(__name__)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="explainer", description="Visual Explainer server")
    sub = parser.add_subparsers(dest="command", required=True)

    serve = sub.add_parser("serve", help="Start the web server")
    serve.add_argument("--port", type=int, default=9876, help="Port to bind (default: 9876)")
    serve.add_argument(
        "concept",
        nargs="?",
        default=None,
        help="Optional concept slug to open directly (e.g. 'cutting-trees' → /concept/cutting-trees). "
             "If omitted, opens the index.",
    )

    validate = sub.add_parser("validate", help="Validate a concept file")
    validate.add_argument("path", type=str, help="Path to a concept YAML file")

    return parser


def _cmd_serve(args, cfg) -> int:
    primary = args.port if args.port is not None else cfg.default_port
    fallbacks = [primary + i for i in range(1, 5)]
    try:
        port = find_available_port(primary, fallbacks)
    except ExplainerError as e:
        print(f"❌ {e}", file=sys.stderr)
        return 1
    url = f"http://localhost:{port}/"
    if args.concept:
        url = f"http://localhost:{port}/concept/{args.concept}"
    print(f"✅ Server running at {url}")
    if cfg.auto_open_browser:
        print("🌐 Opening browser...")
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    app = create_app(cfg)
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
    return 0


def _cmd_validate(args) -> int:
    path = Path(args.path)
    if not path.exists():
        print(f"❌ File not found: {path}", file=sys.stderr)
        return 1
    try:
        data = load_concept(path.stem, content_dir=path.parent)
    except ConceptValidationError as e:
        print(f"❌ Validation error: {e}", file=sys.stderr)
        return 1
    except ConceptNotFoundError as e:
        print(f"❌ {e}", file=sys.stderr)
        return 1
    print(f"✅ Valid: {data['title']} ({len(data['blocks'])} blocks)")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    # Windows console may use cp1252; force UTF-8 for emoji output
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, OSError):
            pass
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
    if args.command == "serve":
        cfg = load_config()
        return _cmd_serve(args, cfg)
    elif args.command == "validate":
        return _cmd_validate(args)
    return 1


if __name__ == "__main__":
    sys.exit(main())