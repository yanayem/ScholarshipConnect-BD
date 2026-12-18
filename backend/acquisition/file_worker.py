"""Bounded parsing subprocess. No database access or inherited provider settings."""

import json
import sys
from itertools import islice


def main():
    if sys.platform.startswith("linux"):
        import resource

        memory = 512 * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (memory, memory))
        resource.setrlimit(resource.RLIMIT_CPU, (12, 12))
    from .documents import MAX, parse

    rows = []
    for ref, fields, _ in islice(
        parse("upload" + sys.argv[1], sys.stdin.buffer.read(MAX + 1)), int(sys.argv[2])
    ):
        rows.append((ref, fields))
    print(json.dumps(rows, default=str, allow_nan=False))


if __name__ == "__main__":
    main()
