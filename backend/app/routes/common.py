"""What the endpoints share: finding a record, and checking the records it links to."""

from sqlalchemy import Connection, Row, Table, func, select

from app.errors import Invalid, NotFound
from app.schemas import Error, Link

RESPONSES: dict[int | str, dict] = {404: {"model": Error}, 422: {"model": Error}}


def find(connection: Connection, table: Table, id: int, kind: str) -> Row:
    row = connection.execute(select(table).where(table.c.id == id)).one_or_none()
    if row is None:
        raise NotFound(kind)
    return row


def check_link(connection: Connection, table: Table, values: dict, field: str, kind: str) -> None:
    """The database doesn't enforce links, so make sure the other record exists before linking to it."""
    id = values.get(field)
    if id is not None and connection.scalar(select(table.c.id).where(table.c.id == id)) is None:
        raise Invalid(**{field: f"That {kind} no longer exists. Choose another."})


def link(id: int | None, name: str | None) -> Link | None:
    return None if id is None else Link(id=id, name=name or "")


def count(connection: Connection, table: Table, *where) -> int:
    return connection.scalar(select(func.count()).select_from(table).where(*where)) or 0
