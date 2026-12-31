"""The four tables, the connection, and creating the database when it's new."""

import os
import threading
from collections.abc import Generator
from contextlib import contextmanager
from datetime import UTC, datetime
from functools import cache
from pathlib import Path
from typing import Final

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    TypeDecorator,
    create_engine,
    insert,
    inspect,
)

from app import clock

ROOT = Path(__file__).resolve().parents[2]

OPEN_STAGES: Final = ("new", "qualified", "proposal", "negotiation")
STAGES = (*OPEN_STAGES, "won", "lost")
STATUSES = ("lead", "qualified", "customer")
LOGGED_TYPES = ("note", "call", "email")
ACTIVITY_TYPES = (*LOGGED_TYPES, "stage_change")


class UtcDateTime(TypeDecorator):
    """SQLite has no time zones, so times go in as UTC and come out marked as UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect):
        return value.astimezone(UTC).replace(tzinfo=None) if value else None

    def process_result_value(self, value: datetime | None, dialect):
        return value.replace(tzinfo=UTC) if value else None


metadata = MetaData()


def _now() -> datetime:
    return clock.now()


def _table(name: str, *columns) -> Table:
    return Table(
        name,
        metadata,
        Column("id", Integer, primary_key=True),
        *columns,
        Column("created_at", UtcDateTime, nullable=False, default=_now),
        Column("updated_at", UtcDateTime, nullable=False, default=_now),
        # An id is never used again, so an old address can't open a different record.
        sqlite_autoincrement=True,
    )


organizations = _table(
    "organizations",
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
)

contacts = _table(
    "contacts",
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", ForeignKey("organizations.id"), index=True),
    Column("status", String, nullable=False, default="lead"),
)
contacts.append_constraint(CheckConstraint(contacts.c.status.in_(STATUSES), name="contact_status"))

deals = _table(
    "deals",
    Column("name", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("organization_id", ForeignKey("organizations.id"), index=True),
    Column("contact_id", ForeignKey("contacts.id"), index=True),
    Column("stage", String, nullable=False),
    # The open stage it's in, or was last in. The funnel counts a lost deal up to here.
    Column("last_open_stage", String, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    # Its place in the column, from 0 at the top.
    Column("position", Integer, nullable=False),
)
deals.append_constraint(CheckConstraint(deals.c.stage.in_(STAGES), name="deal_stage"))
deals.append_constraint(CheckConstraint(deals.c.last_open_stage.in_(OPEN_STAGES), name="deal_last_open_stage"))
deals.append_constraint(CheckConstraint(deals.c.value >= 0, name="deal_value"))
deals.append_constraint(CheckConstraint(deals.c.probability.between(0, 100), name="deal_probability"))

activities = _table(
    "activities",
    Column("type", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id"), index=True),
    Column("deal_id", ForeignKey("deals.id"), index=True),
    Column("description", Text, nullable=False, default=""),
    Column("from_stage", String),
    Column("to_stage", String),
    Column("occurred_at", UtcDateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
)
activities.append_constraint(CheckConstraint(activities.c.type.in_(ACTIVITY_TYPES), name="activity_type"))
activities.append_constraint(
    CheckConstraint(activities.c.contact_id.is_(None) != activities.c.deal_id.is_(None), name="activity_one_parent")
)
Index("activities_occurred_at", activities.c.occurred_at)


def path() -> Path:
    chosen = os.environ.get("ACCOUNTABLE_DB")
    return ROOT / chosen if chosen else ROOT / "data" / "accountable.db"


@cache
def _engine(file: Path) -> Engine:
    file.parent.mkdir(parents=True, exist_ok=True)
    # autocommit=False makes every change, creating the tables included, part of one transaction.
    return create_engine(f"sqlite:///{file}", connect_args={"autocommit": False, "timeout": 10})


def engine() -> Engine:
    return _engine(path())


# One change at a time, so two quick ones can't work from the same old data.
_writing = threading.Lock()


@contextmanager
def read() -> Generator[Connection]:
    with engine().connect() as connection:
        yield connection


@contextmanager
def write() -> Generator[Connection]:
    """One transaction: everything inside is saved together, or nothing is."""
    with _writing, engine().begin() as connection:
        yield connection


def add(connection: Connection, table: Table, values: dict) -> int:
    """Adds one row and returns its id."""
    key = connection.execute(insert(table).values(values)).inserted_primary_key
    assert key is not None
    return key[0]


def exists() -> bool:
    file = path()
    return file.exists() and inspect(engine()).has_table("activities")


def prepare() -> None:
    """Creates the database with the sample data if it's new. Otherwise leaves it alone, even if it's empty."""
    from app import sample_data

    if exists():
        return
    with write() as connection:
        metadata.create_all(connection)
        sample_data.load(connection)
