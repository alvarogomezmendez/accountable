from datetime import timedelta

import pytest

from conftest import NOW, day


def ago(**time) -> str:
    return (NOW - timedelta(**time)).isoformat()


@pytest.fixture
def records(api):
    api.contact("Ana"), api.contact("Ben")
    api.deal("Website", contact_id=1)
    return api


@pytest.mark.parametrize("type", ["note", "call", "email"])
def test_logging_an_activity(records, type):
    added = records.post("/activities", type=type, description=" Said hello ", contact_id=1)
    assert added == {
        "id": 1, "type": type, "description": "Said hello", "from_stage": None, "to_stage": None,
        "occurred_at": "2026-06-17T12:00:00Z", "follow_up_date": None, "done": False,
        "contact": {"id": 1, "name": "Ana"}, "deal": None,
    }  # fmt: skip
    assert records.get("/contacts/1/timeline") == [added]


def test_timelines_run_newest_first_by_when_things_happened(records):
    for description, hours in [("Middle", 5), ("Oldest", 50), ("Newest", 1)]:
        records.post("/activities", type="note", description=description, deal_id=1, occurred_at=ago(hours=hours))
    assert [entry["description"] for entry in records.get("/deals/1/timeline")] == ["Newest", "Middle", "Oldest"]


def test_times_keep_their_moment_whatever_zone_theyre_sent_in(records):
    added = records.post(
        "/activities", type="note", description="A", deal_id=1, occurred_at="2026-06-16T22:30:00-07:00"
    )
    assert added["occurred_at"] == "2026-06-17T05:30:00Z"


def test_a_contacts_timeline_includes_the_deals_theyre_the_main_contact_for_now(records):
    records.post("/activities", type="note", description="Own", contact_id=1, occurred_at=ago(days=2))
    records.post("/activities", type="call", description="On the deal", deal_id=1, occurred_at=ago(days=1))
    records.move({"id": 1}, "proposal")
    timeline = records.get("/contacts/1/timeline")
    assert [(entry["type"], entry["deal"] and entry["deal"]["name"]) for entry in timeline] == [
        ("stage_change", "Website"),
        ("call", "Website"),
        ("note", None),
    ]
    assert (timeline[0]["from_stage"], timeline[0]["to_stage"]) == ("new", "proposal")
    records.patch("/deals/1", contact_id=2)
    assert [entry["description"] for entry in records.get("/contacts/1/timeline")] == ["Own"]
    assert len(records.get("/contacts/2/timeline")) == 2


def test_every_stage_change_adds_one_entry(records):
    records.move({"id": 1}, "proposal")
    records.patch("/deals/1", stage="won", name="Renamed")
    records.patch("/deals/1", stage="won")
    changes = [(entry["from_stage"], entry["to_stage"]) for entry in records.get("/deals/1/timeline")]
    assert changes == [("proposal", "won"), ("new", "proposal")]


def test_nothing_can_have_happened_in_the_future(records):
    message = "This can't be in the future. Use a follow-up date for something still to do."
    later = (NOW + timedelta(minutes=1)).isoformat()
    body = {"type": "note", "description": "A", "contact_id": 1}
    assert records.post("/activities", 422, **body, occurred_at=later)["fields"] == {"occurred_at": message}
    records.post("/activities", **body)
    assert records.patch("/activities/1", 422, occurred_at=later)["fields"] == {"occurred_at": message}
    assert records.patch("/activities/1", 422, occurred_at=None)["fields"] == {"occurred_at": "Enter a date and time."}


def test_an_activity_needs_a_description_and_one_record(records):
    body = {"type": "note", "contact_id": 1}
    assert records.post("/activities", 422, **body, description=" ")["fields"] == {
        "description": "Enter a description."
    }
    one = "Log an activity on one contact or one deal."
    assert records.post("/activities", 422, type="note", description="A")["message"] == one
    assert records.post("/activities", 422, type="note", description="A", contact_id=1, deal_id=1)["message"] == one
    assert "contact_id" in records.post("/activities", 422, type="note", description="A", contact_id=9)["fields"]
    assert "type" in records.post("/activities", 422, type="stage_change", description="A", deal_id=1)["fields"]


def test_an_activity_can_be_edited(records):
    records.post("/activities", type="note", description="A", contact_id=1, follow_up_date=day(3))
    edited = records.patch(
        "/activities/1", type="call", description="B", occurred_at=ago(days=1), follow_up_date=day(5)
    )
    assert (edited["type"], edited["description"], edited["follow_up_date"]) == ("call", "B", day(5))
    assert edited["contact"] == {"id": 1, "name": "Ana"}


def test_a_follow_up_can_be_done_and_reopened(records):
    records.post("/activities", type="call", description="Ring back", contact_id=1, follow_up_date=day(-1))
    waiting = lambda: [entry["id"] for entry in records.get("/dashboard")["follow_ups"]]
    assert waiting() == [1]
    assert records.patch("/activities/1", done=True)["done"] is True
    assert waiting() == []
    assert records.patch("/activities/1", done=False)["done"] is False
    assert waiting() == [1]


def test_done_only_means_something_with_a_follow_up_date(records):
    records.post("/activities", type="call", description="A", contact_id=1)
    records.patch("/activities/1", 422, done=True)
    records.patch("/activities/1", follow_up_date=day(1), done=True)
    assert records.patch("/activities/1", follow_up_date=None)["done"] is False


def test_stage_changes_cant_be_edited_or_deleted(records):
    records.move({"id": 1}, "won")
    message = "Stage changes can't be edited or deleted, so the history stays true."
    assert records.patch("/activities/1", 422, description="Never happened")["message"] == message
    assert records.delete("/activities/1", 422)["message"] == message
    assert len(records.get("/deals/1/timeline")) == 1
