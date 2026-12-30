from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, insert, or_, select, update

from app import clock, db
from app.db import activities, contacts, deals, organizations
from app.routes.activities import activity_counts, list_activities
from app.routes.common import RESPONSES, check_link, find, link
from app.routes.deals import list_deals
from app.schemas import Activity, ContactEdit, ContactNew, ContactPage, ContactRow

router = APIRouter(prefix="/contacts", tags=["contacts"], responses=RESPONSES)


def list_contacts(connection: Connection, *where) -> list[ContactRow]:
    query = (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .where(*where)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    return [
        ContactRow(
            id=row.id,
            name=row.name,
            job_title=row.job_title,
            email=row.email,
            phone=row.phone,
            status=row.status,
            organization=link(row.organization_id, row.organization_name),
        )
        for row in connection.execute(query)
    ]


def _one(connection: Connection, id: int) -> ContactRow:
    find(connection, contacts, id, "contact")
    return list_contacts(connection, contacts.c.id == id)[0]


@router.get("")
def get_contacts() -> list[ContactRow]:
    with db.read() as connection:
        return list_contacts(connection)


@router.post("", status_code=201)
def add_contact(new: ContactNew) -> ContactRow:
    values = new.model_dump()
    with db.write() as connection:
        check_link(connection, organizations, values, "organization_id", "organization")
        return _one(connection, connection.execute(insert(contacts).values(values)).inserted_primary_key[0])


@router.get("/{id}")
def get_contact(id: int) -> ContactPage:
    with db.read() as connection:
        contact = _one(connection, id)
        return ContactPage(
            **dict(contact),
            deals=list_deals(connection, deals.c.contact_id == id),
            **activity_counts(connection, activities.c.contact_id == id),
        )


@router.patch("/{id}")
def edit_contact(id: int, edit: ContactEdit) -> ContactRow:
    changes = edit.model_dump(exclude_unset=True)
    with db.write() as connection:
        find(connection, contacts, id, "contact")
        check_link(connection, organizations, changes, "organization_id", "organization")
        connection.execute(update(contacts).where(contacts.c.id == id).values(**changes, updated_at=clock.now()))
        return _one(connection, id)


@router.delete("/{id}", status_code=204)
def delete_contact(id: int) -> None:
    with db.write() as connection:
        find(connection, contacts, id, "contact")
        connection.execute(delete(activities).where(activities.c.contact_id == id))
        connection.execute(update(deals).where(deals.c.contact_id == id).values(contact_id=None, updated_at=clock.now()))
        connection.execute(delete(contacts).where(contacts.c.id == id))


@router.get("/{id}/timeline")
def get_contact_timeline(id: int) -> list[Activity]:
    """Their own activities, and those of the deals they're the main contact for now."""
    with db.read() as connection:
        find(connection, contacts, id, "contact")
        their_deals = select(deals.c.id).where(deals.c.contact_id == id)
        return list_activities(connection, or_(activities.c.contact_id == id, activities.c.deal_id.in_(their_deals)))
