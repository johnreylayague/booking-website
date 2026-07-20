"""Offline text-to-speech using pyttsx3 (Windows SAPI5).

Usage:
    python .claude/scripts/speak.py "text to speak"
    python .claude/scripts/speak.py --stdin < file.txt
    python .claude/scripts/speak.py --list-voices
    python .claude/scripts/speak.py "text" --voice "Microsoft Zira Desktop" --rate 200
    python .claude/scripts/speak.py "text" --save out.wav
"""
from __future__ import annotations

import argparse
import sys

import pyttsx3


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="speak",
        description="Speak text aloud using offline TTS (pyttsx3 / SAPI5).",
    )
    parser.add_argument(
        "text",
        nargs="*",
        default=None,
        help="Text to speak (one or more words). If omitted, use --stdin.",
    )
    parser.add_argument(
        "--stdin",
        action="store_true",
        help="Read text from stdin instead of an argument.",
    )
    parser.add_argument(
        "--voice",
        default=None,
        help="SAPI5 voice name (see --list-voices). Default: system default.",
    )
    parser.add_argument(
        "--rate",
        type=int,
        default=None,
        help="Speech rate in words per minute. Default: engine default.",
    )
    parser.add_argument(
        "--save",
        default=None,
        help="Also save the audio to this file (extension determines format).",
    )
    parser.add_argument(
        "--list-voices",
        action="store_true",
        help="Print available voices and exit.",
    )
    return parser


def _resolve_text(args: argparse.Namespace) -> str | None:
    if args.text:
        return " ".join(args.text)
    if args.stdin:
        return sys.stdin.read()
    return None


def main(argv: list[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)

    try:
        engine = pyttsx3.init()
    except Exception as e:
        print(f"Error: failed to init TTS engine: {e}", file=sys.stderr)
        return 1

    if args.list_voices:
        for voice in engine.getProperty("voices"):
            print(f"{voice.name}\t{voice.id}")
        return 0

    text = _resolve_text(args)
    if text is None or not text.strip():
        print(
            "Error: no text provided. Pass text as an argument or use --stdin.",
            file=sys.stderr,
        )
        parser.print_usage(sys.stderr)
        return 1

    if args.voice:
        try:
            engine.setProperty("voice", args.voice)
        except Exception as e:
            print(f"Error: invalid voice {args.voice!r}: {e}", file=sys.stderr)
            return 1
    if args.rate is not None:
        engine.setProperty("rate", args.rate)

    if args.save:
        try:
            engine.save_to_file(text, args.save)
            engine.runAndWait()
        except Exception as e:
            print(f"Error: failed to save audio: {e}", file=sys.stderr)
            return 1
        print(f"Saved: {args.save}")

    engine.say(text)
    engine.runAndWait()
    return 0


if __name__ == "__main__":
    sys.exit(main())
