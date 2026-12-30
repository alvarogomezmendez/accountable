"""The rules for deals: stages, probabilities, close dates, customers, lateness, card places and rounding.

Every way of changing a deal (dragging, the form, or adding one) goes through this file.
"""

from datetime import date

from sqlalchemy import Connection, insert, select, update

from app import clock
from app.db import OPEN_STAGES, activities, contacts, deals
from app.errors import Invalid

USUAL_PROBABILITY = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None) -> bool:
    return is_open(stage) and close_date is not None and close_date < clock.today()


def expected(value_times_probability: int) -> int:
    """Expected revenue in whole dollars, from the sum of value times probability. Halves round up."""
    return (value_times_probability + 50) // 100


def _probability(stage: str, chosen: int | None) -> int:
    return chosen if is_open(stage) and chosen is not None else USUAL_PROBABILITY[stage]


def _close_date(old_stage: str | None, old_date: date | None, stage: str, changes: dict) -> date | None:
    """The close date after a change. A new deal has no old stage."""
    chosen = changes.get("close_date")
    if is_open(stage):
        if "close_date" in changes:
            return chosen
        # Reopening a won or lost deal clears its date.
        return old_date if old_stage is not None and is_open(old_stage) else None
    if chosen is None:
        if stage != old_stage:
            return clock.today()
        if "close_date" in changes:
            raise Invalid(close_date="A won or lost deal needs a close date.")
        return old_date
    if chosen > clock.today():
        raise Invalid(close_date="A won or lost deal can't have a close date in the future.")
    return chosen


def add_deal(connection: Connection, values: dict) -> int:
    stage = values["stage"]
    row = {
        **values,
        "probability": _probability(stage, values.get("probability")),
        "close_date": _close_date(None, None, stage, values),
        "last_open_stage": stage if is_open(stage) else "new",
        "position": 0,
    }
    _make_room(connection, stage)
    deal_id = connection.execute(insert(deals).values(row)).inserted_primary_key[0]
    if stage == "won":
        _make_customer(connection, row.get("contact_id"))
    return deal_id


def change_deal(connection: Connection, deal, changes: dict) -> None:
    """Applies an edit. `deal` is the row as it is now, and `changes` holds only the fields that were sent."""
    stage = changes.get("stage", deal.stage)
    if stage != deal.stage:
        _change_stage(connection, deal, stage, changes)
        _make_room(connection, stage)
        connection.execute(update(deals).where(deals.c.id == deal.id).values(position=0))
        close_gaps(connection, deal.stage)
        return
    row = {**changes, "close_date": _close_date(deal.stage, deal.close_date, stage, changes)}
    if "probability" in changes:
        row["probability"] = _probability(stage, changes["probability"])
    _save(connection, deal.id, row)
    new_contact = changes.get("contact_id")
    if stage == "won" and new_contact != deal.contact_id:
        _make_customer(connection, new_contact)


def move_deal(connection: Connection, deal, stage: str, before_deal_id: int | None) -> None:
    """Puts a card before another one, or at the end of the column."""
    column = [id for id in _column(connection, stage) if id != deal.id]
    if before_deal_id is None:
        place = len(column)
    elif before_deal_id in column:
        place = column.index(before_deal_id)
    else:
        raise Invalid(before_deal_id="The board has changed since you opened it. Try the move again.")
    if stage != deal.stage:
        _change_stage(connection, deal, stage, {})
    column.insert(place, deal.id)
    _number(connection, column)
    if stage != deal.stage:
        close_gaps(connection, deal.stage)


def _change_stage(connection: Connection, deal, stage: str, changes: dict) -> None:
    row = {
        **changes,
        "stage": stage,
        "probability": _probability(stage, changes.get("probability")),
        "close_date": _close_date(deal.stage, deal.close_date, stage, changes),
    }
    if is_open(stage):
        row["last_open_stage"] = stage
    _save(connection, deal.id, row)
    connection.execute(
        insert(activities).values(
            type="stage_change", deal_id=deal.id, from_stage=deal.stage, to_stage=stage, occurred_at=clock.now()
        )
    )
    if stage == "won":
        _make_customer(connection, changes.get("contact_id", deal.contact_id))


def _save(connection: Connection, deal_id: int, row: dict) -> None:
    connection.execute(update(deals).where(deals.c.id == deal_id).values(**row, updated_at=clock.now()))


def _make_customer(connection: Connection, contact_id: int | None) -> None:
    if contact_id is None:
        return
    connection.execute(
        update(contacts)
        .where(contacts.c.id == contact_id, contacts.c.status != "customer")
        .values(status="customer", updated_at=clock.now())
    )


def _column(connection: Connection, stage: str) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return list(connection.scalars(query))


def _number(connection: Connection, column: list[int]) -> None:
    places = {row.id: row.position for row in connection.execute(select(deals.c.id, deals.c.position).where(deals.c.id.in_(column)))}
    for place, id in enumerate(column):
        if places[id] != place:
            connection.execute(update(deals).where(deals.c.id == id).values(position=place))


def close_gaps(connection: Connection, stage: str) -> None:
    _number(connection, _column(connection, stage))


def _make_room(connection: Connection, stage: str) -> None:
    connection.execute(update(deals).where(deals.c.stage == stage).values(position=deals.c.position + 1))
