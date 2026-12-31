"""The commands behind `npm run seed`, `npm run clear` and `npm run types`."""

import json
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

from sqlalchemy import delete
from sqlalchemy.exc import SQLAlchemyError

from app import clock, db, sample_data


def back_up() -> Path:
    """Copies the database to a file of its own, named after the date and time."""
    folder = db.path().parent / "backups"
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{db.path().stem}-{clock.now().astimezone():%Y-%m-%d-%H%M%S}"
    target = folder / f"{name}.db"
    number = 2
    while target.exists():
        target = folder / f"{name}-{number}.db"
        number += 1
    try:
        with closing(sqlite3.connect(db.path())) as source, closing(sqlite3.connect(target)) as copy:
            source.backup(copy)
    except BaseException:
        # Half a backup is worse than none.
        target.unlink(missing_ok=True)
        raise
    return target


def replace(with_sample_data: bool) -> Path | None:
    """Empties the database, and fills it with the sample data if asked. Saves a backup first, if there's anything to save."""
    backup = back_up() if db.exists() else None
    with db.write() as connection:
        db.metadata.create_all(connection)
        for table in reversed(db.metadata.sorted_tables):
            connection.execute(delete(table))
        if with_sample_data:
            sample_data.load(connection)
    return backup


def write_description(file: str) -> None:
    from app.main import app

    Path(file).write_text(json.dumps(app.openapi()), encoding="utf-8")


def main(arguments: list[str]) -> int:
    match arguments:
        case ["seed" | "clear" as command]:
            try:
                backup = replace(with_sample_data=command == "seed")
            except (OSError, sqlite3.Error, SQLAlchemyError) as error:
                print(f"Nothing was changed, because something went wrong: {error}", file=sys.stderr)
                return 1
            if backup:
                print(f"Saved a backup of your data: {backup}")
            print("Accountable now has the sample data." if command == "seed" else "Accountable is now empty.")
            print("If it's open in your browser, refresh the page.")
        case ["openapi", file]:
            write_description(file)
        case _:
            print("Use one of: seed, clear, openapi <file>", file=sys.stderr)
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
