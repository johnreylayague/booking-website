import pytest
from scripts.explainer.exceptions import ConceptNotFoundError, ConceptValidationError
from scripts.explainer.loader import load_concept, list_concepts


def test_load_concept_returns_dict(tmp_path):
    (tmp_path / "content").mkdir()
    (tmp_path / "content" / "hello.yaml").write_text(
        "title: Hello\n"
        "description: A greeting\n"
        "theme: default\n"
        "blocks: []\n"
    )
    result = load_concept("hello", content_dir=tmp_path / "content")
    assert result["title"] == "Hello"
    assert result["description"] == "A greeting"
    assert result["theme"] == "default"
    assert result["blocks"] == []
    assert result["id"] == "hello"


def test_load_concept_raises_not_found(tmp_path):
    (tmp_path / "content").mkdir()
    with pytest.raises(ConceptNotFoundError, match="missing"):
        load_concept("missing", content_dir=tmp_path / "content")


def test_load_concept_raises_on_yaml_syntax_error(tmp_path):
    (tmp_path / "content").mkdir()
    (tmp_path / "content" / "broken.yaml").write_text(
        "title: Hello\n"
        "description: : :\n"  # invalid YAML
        "blocks: []\n"
    )
    with pytest.raises(ConceptValidationError, match="[Yy]AML"):
        load_concept("broken", content_dir=tmp_path / "content")


def test_list_concepts_returns_ids(tmp_path):
    (tmp_path / "content").mkdir()
    (tmp_path / "content" / "a.yaml").write_text("title: A\nblocks: []\n")
    (tmp_path / "content" / "b.yaml").write_text("title: B\nblocks: []\n")
    (tmp_path / "content" / "not_yaml.txt").write_text("ignore me")
    ids = list_concepts(content_dir=tmp_path / "content")
    assert sorted(ids) == ["a", "b"]


def test_list_concepts_empty_dir(tmp_path):
    (tmp_path / "content").mkdir()
    assert list_concepts(content_dir=tmp_path / "content") == []


def test_loader_validates_required_top_level_fields(tmp_path):
    (tmp_path / "content").mkdir()
    (tmp_path / "content" / "minimal.yaml").write_text("title: M\nblocks: []\n")
    # missing description — should default, not fail
    result = load_concept("minimal", content_dir=tmp_path / "content")
    assert result["title"] == "M"


def test_loader_rejects_unknown_block_type(tmp_path):
    (tmp_path / "content").mkdir()
    (tmp_path / "content" / "bad.yaml").write_text(
        "title: Bad\n"
        "blocks:\n"
        "  - type: video\n"
        "    src: foo.mp4\n"
    )
    with pytest.raises(ConceptValidationError, match="video"):
        load_concept("bad", content_dir=tmp_path / "content")


def test_loader_rejects_missing_required_block_field(tmp_path):
    (tmp_path / "content").mkdir()
    (tmp_path / "content" / "bad.yaml").write_text(
        "title: Bad\n"
        "blocks:\n"
        "  - type: heading\n"
        "    text: no level\n"
    )
    with pytest.raises(ConceptValidationError, match="level"):
        load_concept("bad", content_dir=tmp_path / "content")


def test_loader_accepts_all_v1_block_types(tmp_path):
    (tmp_path / "content").mkdir()
    (tmp_path / "content" / "all.yaml").write_text(
        "title: All\n"
        "blocks:\n"
        "  - type: heading\n"
        "    level: 1\n"
        "    text: H\n"
        "  - type: text\n"
        "    content: hi\n"
        "  - type: image\n"
        "    src: https://x.com/y.png\n"
        "    alt: a\n"
        "  - type: code\n"
        "    language: python\n"
        "    content: print(1)\n"
        "  - type: callout\n"
        "    style: tip\n"
        "    text: hi\n"
        "  - type: comparison\n"
        "    columns:\n"
        "      - header: A\n"
        "        items: ['1']\n"
        "  - type: list\n"
        "    style: unordered\n"
        "    items: [a]\n"
        "  - type: quote\n"
        "    text: q\n"
    )
    result = load_concept("all", content_dir=tmp_path / "content")
    assert len(result["blocks"]) == 8
