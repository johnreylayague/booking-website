from scripts.explainer.exceptions import (
    ExplainerError,
    ConceptNotFoundError,
    ConceptValidationError,
    TemplateRenderError,
    PortInUseError,
)


def test_concept_not_found_is_explainer_error():
    assert issubclass(ConceptNotFoundError, ExplainerError)


def test_concept_validation_is_explainer_error():
    assert issubclass(ConceptValidationError, ExplainerError)


def test_template_render_is_explainer_error():
    assert issubclass(TemplateRenderError, ExplainerError)


def test_port_in_use_is_explainer_error():
    assert issubclass(PortInUseError, ExplainerError)


def test_can_raise_with_message():
    with __import__("pytest").raises(ConceptNotFoundError, match="foo"):
        raise ConceptNotFoundError("foo not found")
