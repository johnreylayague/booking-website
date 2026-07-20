import pytest
from scripts.explainer.config import Config, load_config


def test_default_config_has_sensible_values(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    cfg = load_config()
    assert cfg.default_port == 9876
    assert cfg.content_dir == ".claude/scripts/scripts/explainer/content"
    assert cfg.images_dir == ".claude/scripts/scripts/explainer/images"
    assert cfg.theme == "default"
    assert cfg.auto_open_browser is True


def test_config_overrides_from_yaml(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    (tmp_path / "explainer.yaml").write_text(
        "default_port: 7777\n"
        "content_dir: mycontent\n"
        "auto_open_browser: false\n"
    )
    cfg = load_config()
    assert cfg.default_port == 7777
    assert cfg.content_dir == "mycontent"
    assert cfg.auto_open_browser is False
    # Unspecified fields keep defaults
    assert cfg.images_dir == ".claude/scripts/scripts/explainer/images"


def test_config_is_dataclass():
    from dataclasses import is_dataclass
    assert is_dataclass(Config)