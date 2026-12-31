import sqlite3
from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from app import db, manage
from app.db import activities, contacts, deals, organizations
from app.main import app

TABLES = (organizations, contacts, deals, activities)


def start_the_app():
    with TestClient(app):
        pass


def count_in(file, table="deals"):
    with closing(sqlite3.connect(file)) as connection:
        return connection.execute(f"select count(*) from {table}").fetchone()[0]


def test_the_first_start_fills_the_database_and_later_starts_leave_it_alone(database_file, rows):
    assert not database_file.exists()
    start_the_app()
    assert len(rows(deals)) == 70
    with db.write() as connection:
        connection.execute(deals.delete().where(deals.c.id > 1))
    start_the_app()
    assert len(rows(deals)) == 1


def test_an_empty_database_stays_empty(rows):
    start_the_app()
    assert manage.main(["clear"]) == 0
    start_the_app()
    assert [len(rows(table)) for table in TABLES] == [0, 0, 0, 0]


def test_seed_and_clear_make_separate_backups_that_open(database_file, rows, capsys):
    start_the_app()
    with db.write() as connection:
        connection.execute(deals.delete().where(deals.c.id > 3))
    assert manage.main(["seed"]) == 0
    assert manage.main(["clear"]) == 0
    assert manage.main(["seed"]) == 0
    backups = sorted((database_file.parent / "backups").iterdir())
    # All in the same second, and none of them overwritten. The first holds what was there to begin with.
    assert sorted(count_in(backup) for backup in backups) == [0, 3, 70]
    printed = capsys.readouterr().out
    assert all(str(backup) in printed for backup in backups)
    assert "2026-06-17" in backups[0].name
    assert len(rows(deals)) == 70


def test_a_first_seed_or_clear_has_nothing_to_back_up(database_file, rows):
    assert manage.main(["clear"]) == 0
    assert len(rows(deals)) == 0
    assert not (database_file.parent / "backups").exists()


@pytest.mark.parametrize("command", ["seed", "clear"])
def test_a_failed_backup_changes_nothing(database_file, rows, monkeypatch, capsys, command):
    start_the_app()
    before = [rows(table) for table in TABLES]
    (database_file.parent / "backups").write_text("A file where the folder should go")
    assert manage.main([command]) == 1
    assert [rows(table) for table in TABLES] == before
    assert "Nothing was changed" in capsys.readouterr().err


@pytest.mark.parametrize("command", ["seed", "clear"])
def test_a_damaged_database_is_left_as_it_was(database_file, capsys, command):
    database_file.write_bytes(b"This isn't a database. " * 100)
    before = database_file.read_bytes()
    assert manage.main([command]) == 1
    assert database_file.read_bytes() == before
    assert "Nothing was changed" in capsys.readouterr().err


def test_a_failed_seed_leaves_the_old_data_in_place(rows, monkeypatch, capsys):
    start_the_app()
    before = [rows(table) for table in TABLES]

    def fail(connection):
        connection.execute(organizations.insert().values(name="Half finished"))
        connection.execute(organizations.insert().values(name=None))

    monkeypatch.setattr(manage.sample_data, "load", fail)
    assert manage.main(["seed"]) == 1
    assert [rows(table) for table in TABLES] == before
    assert "Nothing was changed" in capsys.readouterr().err


def test_a_first_start_that_fails_can_be_tried_again(rows, monkeypatch):
    from app import sample_data

    with monkeypatch.context() as broken:
        broken.setattr(sample_data, "load", lambda connection: 1 / 0)
        with pytest.raises(ZeroDivisionError):
            db.prepare()
    assert not db.exists()
    db.prepare()
    assert len(rows(deals)) == 70


def test_the_tests_never_use_real_data(monkeypatch):
    assert db.ROOT / "data" not in db.path().parents
    monkeypatch.delenv("ACCOUNTABLE_DB")
    assert db.path() == db.ROOT / "data" / "accountable.db"


def test_an_unknown_command_explains_itself(capsys):
    assert manage.main(["tidy"]) == 2
    assert "seed, clear" in capsys.readouterr().err
