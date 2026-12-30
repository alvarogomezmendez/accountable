from fastapi import APIRouter
from sqlalchemy import Connection, delete, insert, select, update

from app import clock, db
from app.db import activities, contacts, deals
from app.errors import Invalid, Refused
from app.routes.common import RESPONSES, check_link, count, find, link
from app.schemas import Activity, ActivityEdit, ActivityNew

router = APIRouter(prefix="/activities", tags=["activities"], responses=RESPONSES)


def list_activities(connection: Connection, *where, limit: int | None = None) -> list[Activity]:
    """Newest first, by when things happened."""
    query = (
        select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .where(*where)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(limit)
    )
    return [
        Activity(
            id=row.id,
            type=row.type,
            description=row.description,
            from_stage=row.from_stage,
            to_stage=row.to_stage,
            occurred_at=row.occurred_at,
            follow_up_date=row.follow_up_date,
            done=row.done,
            contact=link(row.contact_id, row.contact_name),
            deal=link(row.deal_id, row.deal_name),
        )
        for row in connection.execute(query)
    ]


def activity_counts(connection: Connection, own) -> dict[str, int]:
    """How many activities a record has of its own, for the message shown before deleting it."""
    return {
        "activity_count": count(connection, activities, own),
        "open_follow_up_count": count(
            connection, activities, own, activities.c.follow_up_date.is_not(None), activities.c.done.is_(False)
        ),
    }


def _check_time(values: dict) -> None:
    occurred_at = values.get("occurred_at")
    if occurred_at is None:
        raise Invalid(occurred_at="Enter a date and time.")
    if occurred_at > clock.now():
        raise Invalid(occurred_at="This can't be in the future. Use a follow-up date for something still to do.")


def _editable(connection: Connection, id: int):
    row = find(connection, activities, id, "activity")
    if row.type == "stage_change":
        raise Refused("Stage changes can't be edited or deleted, so the history stays true.")
    return row


@router.post("", status_code=201)
def add_activity(new: ActivityNew) -> Activity:
    values = new.model_dump()
    values["occurred_at"] = values["occurred_at"] or clock.now()
    with db.write() as connection:
        check_link(connection, contacts, values, "contact_id", "contact")
        check_link(connection, deals, values, "deal_id", "deal")
        _check_time(values)
        id = connection.execute(insert(activities).values(values)).inserted_primary_key[0]
        return list_activities(connection, activities.c.id == id)[0]


@router.patch("/{id}")
def edit_activity(id: int, edit: ActivityEdit) -> Activity:
    changes = edit.model_dump(exclude_unset=True)
    with db.write() as connection:
        row = _editable(connection, id)
        if "occurred_at" in changes:
            _check_time(changes)
        follow_up_date = changes.get("follow_up_date", row.follow_up_date)
        if follow_up_date is None:
            if changes.get("done"):
                raise Invalid(done="Only an activity with a follow-up date can be marked done.")
            changes["done"] = False
        connection.execute(update(activities).where(activities.c.id == id).values(**changes, updated_at=clock.now()))
        return list_activities(connection, activities.c.id == id)[0]


@router.delete("/{id}", status_code=204)
def delete_activity(id: int) -> None:
    with db.write() as connection:
        _editable(connection, id)
        connection.execute(delete(activities).where(activities.c.id == id))
