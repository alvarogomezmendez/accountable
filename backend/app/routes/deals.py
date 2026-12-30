from fastapi import APIRouter
from sqlalchemy import Connection, delete, select

from app import db, rules
from app.db import activities, contacts, deals, organizations
from app.routes.activities import activity_counts, list_activities
from app.routes.common import RESPONSES, check_link, find, link
from app.schemas import Activity, DealEdit, DealNew, DealPage, DealRow, Move

router = APIRouter(prefix="/deals", tags=["deals"], responses=RESPONSES)


def list_deals(connection: Connection, *where) -> list[DealRow]:
    query = (
        select(deals, organizations.c.name.label("organization_name"), contacts.c.name.label("contact_name"))
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
        .where(*where)
        .order_by(deals.c.position, deals.c.id)
    )
    return [
        DealRow(
            id=row.id,
            name=row.name,
            value=row.value,
            stage=row.stage,
            probability=row.probability,
            close_date=row.close_date,
            late=rules.is_late(row.stage, row.close_date),
            position=row.position,
            organization=link(row.organization_id, row.organization_name),
            contact=link(row.contact_id, row.contact_name),
        )
        for row in connection.execute(query)
    ]


def _one(connection: Connection, id: int) -> DealRow:
    find(connection, deals, id, "deal")
    return list_deals(connection, deals.c.id == id)[0]


def _check_links(connection: Connection, values: dict) -> None:
    check_link(connection, organizations, values, "organization_id", "organization")
    check_link(connection, contacts, values, "contact_id", "contact")


@router.get("")
def get_deals() -> list[DealRow]:
    with db.read() as connection:
        return list_deals(connection)


@router.post("", status_code=201)
def add_deal(new: DealNew) -> DealRow:
    values = new.model_dump()
    with db.write() as connection:
        _check_links(connection, values)
        return _one(connection, rules.add_deal(connection, values))


@router.get("/{id}")
def get_deal(id: int) -> DealPage:
    with db.read() as connection:
        deal = _one(connection, id)
        return DealPage(**dict(deal), **activity_counts(connection, activities.c.deal_id == id))


@router.patch("/{id}")
def edit_deal(id: int, edit: DealEdit) -> DealRow:
    changes = edit.model_dump(exclude_unset=True)
    with db.write() as connection:
        deal = find(connection, deals, id, "deal")
        _check_links(connection, changes)
        rules.change_deal(connection, deal, changes)
        return _one(connection, id)


@router.post("/{id}/move")
def move_deal(id: int, move: Move) -> DealRow:
    with db.write() as connection:
        deal = find(connection, deals, id, "deal")
        rules.move_deal(connection, deal, move.stage, move.before_deal_id)
        return _one(connection, id)


@router.delete("/{id}", status_code=204)
def delete_deal(id: int) -> None:
    with db.write() as connection:
        deal = find(connection, deals, id, "deal")
        connection.execute(delete(activities).where(activities.c.deal_id == id))
        connection.execute(delete(deals).where(deals.c.id == id))
        rules.close_gaps(connection, deal.stage)


@router.get("/{id}/timeline")
def get_deal_timeline(id: int) -> list[Activity]:
    with db.read() as connection:
        find(connection, deals, id, "deal")
        return list_activities(connection, activities.c.deal_id == id)
