import pytest
from conftest import day

from app.db import activities, contacts, deals


@pytest.fixture
def linked(api):
    """An organization with two contacts and two deals, each with activities, and one of each elsewhere."""
    api.organization("Acme")
    api.contact("Ana", organization_id=1), api.contact("Ben", organization_id=1), api.contact("Elsewhere")
    api.deal("First", contact_id=1, organization_id=1)
    api.deal("Second", contact_id=1, organization_id=1)
    api.deal("Other", contact_id=3)
    api.post("/activities", type="note", description="Own", contact_id=1)
    api.post("/activities", type="call", description="Own, to do", contact_id=1, follow_up_date=day(2))
    api.post("/activities", type="call", description="On the deal", deal_id=1, follow_up_date=day(1))
    api.post("/activities", type="email", description="Elsewhere", contact_id=3)
    api.post("/activities", type="email", description="Other deal", deal_id=3)
    api.patch("/deals/1", stage="proposal")
    return api


def test_deleting_an_organization_keeps_its_contacts_and_deals(linked, rows):
    page = linked.get("/organizations/1")
    assert (len(page["contacts"]), len(page["deals"])) == (2, 2)
    linked.delete("/organizations/1")
    assert linked.get("/organizations") == []
    assert [contact["organization"] for contact in linked.get("/contacts")] == [None] * 3
    assert [deal["organization"] for deal in linked.get("/deals")] == [None] * 3
    assert len(rows(activities)) == 6
    assert not rows(contacts, contacts.c.organization_id.is_not(None))
    assert not rows(deals, deals.c.organization_id.is_not(None))


def test_deleting_a_contact_keeps_their_deals_and_removes_their_own_activities(linked, rows):
    page = linked.get("/contacts/1")
    assert (len(page["deals"]), page["activity_count"], page["open_follow_up_count"]) == (2, 2, 1)
    linked.delete("/contacts/1")
    assert {deal["name"]: deal["contact"] for deal in linked.get("/deals")} == {
        "First": None,
        "Second": None,
        "Other": {"id": 3, "name": "Elsewhere"},
    }
    assert not rows(deals, deals.c.contact_id == 1)
    left = {activity.description or "Stage change" for activity in rows(activities)}
    assert left == {"On the deal", "Elsewhere", "Other deal", "Stage change"}


def test_deleting_a_deal_keeps_its_links_and_removes_its_timeline(linked, rows):
    page = linked.get("/deals/1")
    # The call and the stage change.
    assert (page["activity_count"], page["open_follow_up_count"]) == (2, 1)
    linked.delete("/deals/1")
    linked.get("/deals/1", 404)
    assert linked.get("/organizations/1")["name"] == "Acme"
    assert linked.get("/contacts/1")["name"] == "Ana"
    assert not rows(activities, activities.c.deal_id == 1)
    assert len(rows(activities)) == 4


def test_deleting_an_activity_takes_its_follow_up_with_it(linked):
    linked.delete("/activities/3")
    assert linked.get("/deals/1")["open_follow_up_count"] == 0
    assert [follow_up["description"] for follow_up in linked.get("/dashboard")["follow_ups"]] == ["Own, to do"]
    linked.delete("/activities/3", 404)


def test_nothing_links_to_a_record_thats_gone(linked, rows):
    for path in ("/organizations/1", "/contacts/1", "/contacts/2", "/deals/2", "/deals/1", "/contacts/3", "/deals/3"):
        linked.delete(path)
        people, open_deals = ({row.id for row in rows(table)} for table in (contacts, deals))
        assert all(row.contact_id in people | {None} and row.deal_id in open_deals | {None} for row in rows(activities))
        assert all(row.contact_id in people | {None} for row in rows(deals))
    assert not rows(activities)
