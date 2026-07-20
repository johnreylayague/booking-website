import argparse
from scripts.explainer.__main__ import build_parser, main


def test_build_parser_has_serve_command():
    parser = build_parser()
    args = parser.parse_args(["serve"])
    assert args.command == "serve"
    assert args.port == 9876


def test_build_parser_accepts_custom_port():
    parser = build_parser()
    args = parser.parse_args(["serve", "--port", "7777"])
    assert args.port == 7777


def test_build_parser_has_validate_command():
    parser = build_parser()
    args = parser.parse_args(["validate", "path/to/file.yaml"])
    assert args.command == "validate"
    assert args.path == "path/to/file.yaml"


def test_validate_exits_nonzero_on_missing_file(tmp_path, capsys):
    parser = build_parser()
    args = parser.parse_args(["validate", str(tmp_path / "missing.yaml")])
    result = main(["validate", str(tmp_path / "missing.yaml")])
    assert result == 1