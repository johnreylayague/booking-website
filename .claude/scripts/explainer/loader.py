"""Load and validate concept YAML files."""
from __future__ import annotations

from pathlib import Path

import yaml
from jsonschema import Draft7Validator, ValidationError

from scripts.explainer.exceptions import ConceptNotFoundError, ConceptValidationError


_BLOCK_SCHEMAS = {
    "heading": {
        "type": "object",
        "required": ["type", "level", "text"],
        "properties": {
            "type": {"const": "heading"},
            "level": {"type": "integer", "minimum": 1, "maximum": 4},
            "text": {"type": "string"},
        },
    },
    "text": {
        "type": "object",
        "required": ["type", "content"],
        "properties": {"type": {"const": "text"}, "content": {"type": "string"}},
    },
    "image": {
        "type": "object",
        "required": ["type", "src", "alt"],
        "properties": {
            "type": {"const": "image"},
            "src": {"type": "string"},
            "alt": {"type": "string"},
            "caption": {"type": "string"},
        },
    },
    "code": {
        "type": "object",
        "required": ["type", "language", "content"],
        "properties": {
            "type": {"const": "code"},
            "language": {"type": "string"},
            "content": {"type": "string"},
        },
    },
    "callout": {
        "type": "object",
        "required": ["type", "style", "text"],
        "properties": {
            "type": {"const": "callout"},
            "style": {"enum": ["tip", "warning", "danger", "info"]},
            "text": {"type": "string"},
        },
    },
    "comparison": {
        "type": "object",
        "required": ["type", "columns"],
        "properties": {
            "type": {"const": "comparison"},
            "title": {"type": "string"},
            "columns": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["header", "items"],
                    "properties": {
                        "header": {"type": "string"},
                        "items": {"type": "array", "items": {"type": "string"}},
                    },
                },
            },
        },
    },
    "list": {
        "type": "object",
        "required": ["type", "style", "items"],
        "properties": {
            "type": {"const": "list"},
            "style": {"enum": ["ordered", "unordered"]},
            "items": {"type": "array", "items": {"type": "string"}},
        },
    },
    "quote": {
        "type": "object",
        "required": ["type", "text"],
        "properties": {
            "type": {"const": "quote"},
            "text": {"type": "string"},
            "attribution": {"type": "string"},
        },
    },
}

_TOP_LEVEL_SCHEMA = {
    "type": "object",
    "required": ["title", "blocks"],
    "properties": {
        "title": {"type": "string"},
        "description": {"type": "string"},
        "theme": {"type": "string"},
        "blocks": {"type": "array"},
    },
}


def _validate(data: dict, concept_id: str) -> None:
    top_validator = Draft7Validator(_TOP_LEVEL_SCHEMA)
    top_errors = list(top_validator.iter_errors(data))
    if top_errors:
        e = top_errors[0]
        path = "/".join(str(p) for p in e.absolute_path) or "<root>"
        raise ConceptValidationError(
            f"Concept '{concept_id}' top-level error at {path}: {e.message}"
        )

    supported = ", ".join(sorted(_BLOCK_SCHEMAS.keys()))
    for i, block in enumerate(data["blocks"]):
        btype = block.get("type") if isinstance(block, dict) else None
        if btype not in _BLOCK_SCHEMAS:
            raise ConceptValidationError(
                f"Block #{i} in '{concept_id}' has unknown type '{btype}'. Supported: {supported}"
            )
        block_validator = Draft7Validator(_BLOCK_SCHEMAS[btype])
        for e in block_validator.iter_errors(block):
            path = "/".join(str(p) for p in e.absolute_path) or "<root>"
            raise ConceptValidationError(
                f"Block #{i} in '{concept_id}' is invalid: field '{path}' {e.message}"
            )


def load_concept(concept_id: str, content_dir: Path) -> dict:
    """Load and validate a concept YAML file. Returns a dict with id, title, description, theme, blocks."""
    path = content_dir / f"{concept_id}.yaml"
    if not path.exists():
        available = list_concepts(content_dir)
        hint = f" Available: {available}" if available else ""
        raise ConceptNotFoundError(f"Concept '{concept_id}' not found.{hint}")
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f)
    except yaml.YAMLError as e:
        raise ConceptValidationError(f"Invalid YAML in '{concept_id}': {e}") from e
    if not isinstance(data, dict):
        raise ConceptValidationError(f"Concept '{concept_id}' must be a YAML mapping")
    _validate(data, concept_id)
    data["id"] = concept_id
    data.setdefault("title", concept_id)
    data.setdefault("description", "")
    data.setdefault("theme", "default")
    data.setdefault("blocks", [])
    return data


def list_concepts(content_dir: Path) -> list[str]:
    """Return sorted list of concept IDs (filenames without .yaml)."""
    if not content_dir.exists():
        return []
    return sorted(p.stem for p in content_dir.glob("*.yaml"))
