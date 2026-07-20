"""Custom exception types for the visual explainer."""


class ExplainerError(Exception):
    """Base for all explainer-specific errors."""


class ConceptNotFoundError(ExplainerError):
    """Raised when a requested concept file does not exist."""


class ConceptValidationError(ExplainerError):
    """Raised when a concept file fails YAML parsing or schema validation."""


class TemplateRenderError(ExplainerError):
    """Raised when a template cannot be rendered."""


class PortInUseError(ExplainerError):
    """Raised when no ports in the fallback chain are available."""
