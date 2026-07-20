"""Configuration loader with sane defaults and optional YAML overrides."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import yaml


@dataclass(frozen=True)
class Config:
    default_port: int
    content_dir: str
    images_dir: str
    theme: str
    auto_open_browser: bool


_DEFAULTS = {
    "default_port": 9876,
    "content_dir": ".claude/scripts/scripts/explainer/content",
    "images_dir": ".claude/scripts/scripts/explainer/images",
    "theme": "default",
    "auto_open_browser": True,
}


def load_config(path: Path | None = None) -> Config:
    """Load config from explainer.yaml at the given path, or CWD, with defaults."""
    if path is None:
        path = Path.cwd() / "explainer.yaml"
    overrides: dict = {}
    if path.exists():
        with open(path, "r", encoding="utf-8") as f:
            overrides = yaml.safe_load(f) or {}
    merged = {**_DEFAULTS, **overrides}
    return Config(**merged)