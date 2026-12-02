from __future__ import annotations

import argparse
import secrets
import sys

from app.services import pronote_check
from app.services.push import generate_vapid_keys


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli", description="ChatNote server utilities")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("vapid", help="print a new VAPID key pair for Web Push")
    commands.add_parser("secret", help="print a new CHATNOTE_SECRET_KEY")
    check = commands.add_parser("pronote", help="check that a PRONOTE server is reachable from this machine")
    check.add_argument("target", help="PRONOTE address or establishment UAI (e.g. 0160004T)")
    arguments = parser.parse_args()

    if arguments.command == "vapid":
        public_key, private_key = generate_vapid_keys()
        print(f"CHATNOTE_VAPID_PUBLIC_KEY={public_key}")
        print(f"CHATNOTE_VAPID_PRIVATE_KEY={private_key}")
    elif arguments.command == "secret":
        print(f"CHATNOTE_SECRET_KEY={secrets.token_urlsafe(48)}")
    elif arguments.command == "pronote":
        sys.stdout.reconfigure(encoding="utf-8")
        steps = pronote_check.run(arguments.target)
        for step in steps:
            print(f"{'OK ' if step.ok else 'KO '} {step.name} : {step.detail}")
        raise SystemExit(0 if all(step.ok for step in steps) else 1)


if __name__ == "__main__":
    main()
