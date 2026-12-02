from __future__ import annotations

import argparse
import secrets
import sys

from app.core.config import load_settings
from app.core.database import Database
from app.core.keyring import load_keyring, write_keyring
from app.repositories import vault
from app.services import pronote_check
from app.services.push import generate_vapid_keys


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli", description="ChatNote server utilities")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("vapid", help="print a new VAPID key pair for Web Push")
    commands.add_parser("secret", help="print a new CHATNOTE_SECRET_KEY")
    check = commands.add_parser("pronote", help="check that a PRONOTE server is reachable from this machine")
    check.add_argument("target", help="PRONOTE address or establishment UAI (e.g. 0160004T)")
    commands.add_parser("rotate-key", help="replace the master data key and re-wrap every conversation key")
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
    elif arguments.command == "rotate-key":
        rotate_key()


def rotate_key() -> None:
    settings = load_settings()
    current = load_keyring(settings.data_key_file)
    rotated = current.rotated()
    write_keyring(settings.data_key_file, rotated)
    vault.configure(rotated)
    database = Database(settings.database_url)
    database.open()
    try:
        with database.connection() as conn:
            count = vault.rewrap(conn, rotated)
    finally:
        database.close()
    write_keyring(settings.data_key_file, rotated.pruned())
    print(f"Nouvelle clé maîtresse {rotated.active_id} : {count} clés de données ré-enveloppées.")


if __name__ == "__main__":
    main()
