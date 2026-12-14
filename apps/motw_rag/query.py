"""Ask one question from the command line: uv run query.py "Who is Father Amherst?" """

import sys

import tokens
from archive import Archive
from errors import AppError


def main() -> None:
    question = " ".join(sys.argv[1:]).strip()
    if not question:
        raise AppError('Usage: uv run query.py "your question here"')
    _, warnings = tokens.check_budget(override=False)
    sources, answer = Archive().ask(question)
    used = 0
    for part in answer:
        if isinstance(part, int):
            used = part
        else:
            print(part, end="", flush=True)
    print("\n\nSources: " + ", ".join(dict.fromkeys(s["rel_path"] for s in sources)))
    for warning in warnings + tokens.report(used):
        print(f"Warning: {warning}", file=sys.stderr)


if __name__ == "__main__":
    try:
        main()
    except AppError as exc:
        sys.exit(f"Error: {exc.message}")
