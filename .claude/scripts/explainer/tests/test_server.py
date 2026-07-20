import pytest
from fastapi.testclient import TestClient

from scripts.explainer.server import create_app
from scripts.explainer.config import Config


@pytest.fixture
def tmp_content(tmp_path):
    content_dir = tmp_path / "content"
    content_dir.mkdir()
    images_dir = tmp_path / "images"
    images_dir.mkdir()
    return content_dir, images_dir


@pytest.fixture
def cfg(tmp_content):
    content_dir, images_dir = tmp_content
    return Config(
        default_port=9876,
        content_dir=str(content_dir),
        images_dir=str(images_dir),
        theme="default",
        auto_open_browser=False,
    )


@pytest.fixture
def client(cfg, tmp_path):
    app = create_app(cfg)
    return TestClient(app)


def test_index_lists_concepts(client, tmp_content):
    content_dir, _ = tmp_content
    (content_dir / "hello.yaml").write_text("title: Hello\nblocks: []\n")
    (content_dir / "world.yaml").write_text("title: World\nblocks: []\n")
    response = client.get("/")
    assert response.status_code == 200
    assert "Hello" in response.text
    assert "World" in response.text


def test_concept_page_renders(client, tmp_content):
    content_dir, _ = tmp_content
    (content_dir / "hello.yaml").write_text(
        "title: Hello\ndescription: Greeting\nblocks:\n  - type: heading\n    level: 1\n    text: Hi\n"
    )
    response = client.get("/concept/hello")
    assert response.status_code == 200
    assert "<h1>Hi</h1>" in response.text


def test_missing_concept_returns_404(client, tmp_content):
    content_dir, _ = tmp_content
    (content_dir / "hello.yaml").write_text("title: Hello\nblocks: []\n")
    response = client.get("/concept/missing")
    assert response.status_code == 404
    assert "missing" in response.text.lower()
    assert "Hello" in response.text  # lists available


def test_broken_yaml_returns_500_with_message(client, tmp_content):
    content_dir, _ = tmp_content
    (content_dir / "bad.yaml").write_text("title: : :\nblocks: []\n")
    response = client.get("/concept/bad")
    assert response.status_code == 500
    assert "bad" in response.text


def test_static_css_served(client):
    response = client.get("/static/style.css")
    assert response.status_code == 200
    assert "background" in response.text


def test_local_image_served(client, tmp_content):
    _, images_dir = tmp_content
    (images_dir / "test.png").write_bytes(b"\x89PNG\r\n\x1a\nfake")
    response = client.get("/images/test.png")
    assert response.status_code == 200
    assert response.content.startswith(b"\x89PNG")

from scripts.explainer.server import find_available_port
from scripts.explainer.exceptions import PortInUseError


def test_find_available_port_returns_first_free():
    # Pretend 9876 is busy, 9877 is free
    def fake_bind(port):
        if port == 9876:
            raise OSError("in use")
        return None
    port = find_available_port(9876, fallbacks=[9877, 9878], _try_bind=fake_bind)
    assert port == 9877


def test_find_available_port_raises_when_all_busy(monkeypatch):
    def fake_bind(port):
        raise OSError("in use")
    with pytest.raises(PortInUseError):
        find_available_port(9876, fallbacks=[9877, 9878], _try_bind=fake_bind)


def test_find_available_port_returns_first_when_free(monkeypatch):
    def fake_bind(port):
        return None
    port = find_available_port(9876, fallbacks=[9877, 9878], _try_bind=fake_bind)
    assert port == 9876