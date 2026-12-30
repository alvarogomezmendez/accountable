from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, insert, select, update

from app import clock, db
from app.db import OPEN_STAGES, contacts, deals, organizations
from app.routes.common import RESPONSES, find
from app.routes.contacts import list_contacts
from app.routes.deals import list_deals
from app.schemas import OrganizationEdit, OrganizationNew, OrganizationPage, OrganizationRow

router = APIRouter(prefix="/organizations", tags=["organizations"], responses=RESPONSES)


def list_organizations(connection: Connection, *where) -> list[OrganizationRow]:
    people = (
        select(contacts.c.organization_id, func.count().label("total")).group_by(contacts.c.organization_id).subquery()
    )
    open_deals = (
        select(deals.c.organization_id, func.count().label("total"), func.sum(deals.c.value).label("value"))
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            func.coalesce(people.c.total, 0).label("contact_count"),
            func.coalesce(open_deals.c.total, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.value, 0).label("open_value"),
        )
        .outerjoin(people, people.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
        .where(*where)
        .order_by(func.lower(organizations.c.name), organizations.c.id)
    )
    return [
        OrganizationRow(
            id=row.id,
            name=row.name,
            website=row.website,
            industry=row.industry,
            contact_count=row.contact_count,
            open_deal_count=row.open_deal_count,
            open_value=row.open_value,
        )
        for row in connection.execute(query)
    ]


@router.get("")
def get_organizations() -> list[OrganizationRow]:
    with db.read() as connection:
        return list_organizations(connection)


@router.post("", status_code=201)
def add_organization(new: OrganizationNew) -> OrganizationRow:
    with db.write() as connection:
        id = connection.execute(insert(organizations).values(new.model_dump())).inserted_primary_key[0]
        return list_organizations(connection, organizations.c.id == id)[0]


@router.get("/{id}")
def get_organization(id: int) -> OrganizationPage:
    with db.read() as connection:
        notes = find(connection, organizations, id, "organization").notes
        return OrganizationPage(
            **dict(list_organizations(connection, organizations.c.id == id)[0]),
            notes=notes,
            contacts=list_contacts(connection, contacts.c.organization_id == id),
            deals=list_deals(connection, deals.c.organization_id == id),
        )


@router.patch("/{id}")
def edit_organization(id: int, edit: OrganizationEdit) -> OrganizationRow:
    changes = edit.model_dump(exclude_unset=True)
    with db.write() as connection:
        find(connection, organizations, id, "organization")
        connection.execute(
            update(organizations).where(organizations.c.id == id).values(**changes, updated_at=clock.now())
        )
        return list_organizations(connection, organizations.c.id == id)[0]


@router.delete("/{id}", status_code=204)
def delete_organization(id: int) -> None:
    with db.write() as connection:
        find(connection, organizations, id, "organization")
        for table in (contacts, deals):
            connection.execute(
                update(table)
                .where(table.c.organization_id == id)
                .values(organization_id=None, updated_at=clock.now())
            )
        connection.execute(delete(organizations).where(organizations.c.id == id))
