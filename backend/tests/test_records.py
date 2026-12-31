import pytest
from sqlalchemy.exc import IntegrityError

from app import db


def test_the_backend_says_when_it_is_ready(api):
    assert api.get("/health") == {"status": "ok"}


def test_an_organization_can_be_added_read_edited_and_cleared(api):
    added = api.organization("  Acme  ", website="www.acme.com", industry="Retail", notes="Call first")
    assert added == {
        "id": 1, "name": "Acme", "website": "https://www.acme.com", "industry": "Retail",
        "contact_count": 0, "open_deal_count": 0, "open_value": 0,
    }  # fmt: skip
    page = api.get("/organizations/1")
    assert page == {**added, "notes": "Call first", "contacts": [], "deals": []}
    assert api.patch("/organizations/1", industry="Energy")["name"] == "Acme"
    api.patch("/organizations/1", website="", notes=None)
    page = api.get("/organizations/1")
    assert (page["website"], page["notes"], page["industry"]) == (None, None, "Energy")


def test_a_contact_can_be_added_read_edited_and_cleared(api):
    api.organization()
    added = api.contact("Ana Silva", email="ana@example.com", phone="555-0100", job_title="Owner", organization_id=1)
    assert added == {
        "id": 1, "name": "Ana Silva", "email": "ana@example.com", "phone": "555-0100", "job_title": "Owner",
        "status": "lead", "organization": {"id": 1, "name": "Acme"},
    }  # fmt: skip
    assert api.get("/contacts/1") == {**added, "deals": [], "activity_count": 0, "open_follow_up_count": 0}
    edited = api.patch("/contacts/1", status="qualified", organization_id=None, phone="")
    assert (edited["status"], edited["organization"], edited["phone"]) == ("qualified", None, None)
    assert edited["email"] == "ana@example.com"


def test_a_deal_can_be_added_read_edited_and_cleared(api):
    api.organization()
    api.contact()
    added = api.deal("Website", value=0, close_date="2026-07-01", organization_id=1, contact_id=1)
    assert added == {
        "id": 1, "name": "Website", "value": 0, "stage": "new", "probability": 10, "close_date": "2026-07-01",
        "late": False, "position": 0, "organization": {"id": 1, "name": "Acme"}, "contact": {"id": 1, "name": "Ana"},
    }  # fmt: skip
    assert api.get("/deals/1") == {**added, "activity_count": 0, "open_follow_up_count": 0}
    edited = api.patch("/deals/1", close_date=None, contact_id=None, organization_id=None, value=250)
    assert (edited["close_date"], edited["contact"], edited["organization"], edited["value"]) == (None, None, None, 250)
    assert edited["name"] == "Website"


@pytest.mark.parametrize(
    ("path", "body", "fields"),
    [
        ("/organizations", {}, {"name": "Enter a name."}),
        ("/organizations", {"name": "   "}, {"name": "Enter a name."}),
        ("/organizations", {"name": "A" * 201}, {"name": "Use 200 characters or fewer."}),
        ("/contacts", {}, {"name": "Enter a name."}),
        ("/contacts", {"name": "A", "status": "friend"}, {"status": "Choose a status."}),
        ("/deals", {}, {"name": "Enter a name.", "value": "Enter a value in whole dollars, zero or more.", "stage": "Choose a stage."}),
        ("/deals", {"name": "A", "value": 1, "stage": "maybe"}, {"stage": "Choose a stage."}),
        ("/deals", {"name": "A", "value": 1, "stage": "new", "close_date": "soon"}, {"close_date": "Enter a date."}),
    ],
)  # fmt: skip
def test_required_fields_and_choices(api, path, body, fields):
    error = api.post(path, 422, **body)
    assert error["fields"] == fields
    assert error["message"] == (next(iter(fields.values())) if len(fields) == 1 else "Some fields need fixing.")


@pytest.mark.parametrize("record", ["organizations", "contacts", "deals"])
def test_a_name_cant_be_cleared(api, record):
    api.organization(), api.contact(), api.deal()
    for name in (None, "", "  "):
        assert api.patch(f"/{record}/1", 422, name=name)["fields"] == {"name": "Enter a name."}


@pytest.mark.parametrize("value", [-1, 10.5, "12", None, True, 10**13])
def test_a_value_is_whole_dollars(api, value):
    message = "Enter a value in whole dollars, zero or more."
    assert api.post("/deals", 422, name="A", stage="new", value=value)["fields"] == {"value": message}


@pytest.mark.parametrize("probability", [-1, 101, 12.5, "50"])
def test_a_probability_is_a_whole_number_to_100(api, probability):
    error = api.post("/deals", 422, name="A", stage="new", value=1, probability=probability)
    assert error["fields"] == {"probability": "Enter a whole number from 0 to 100."}


@pytest.mark.parametrize("email", ["ana", "ana@", "ana@example", "a b@example.com", "@example.com", "a@b..com"])
def test_an_email_must_look_like_one(api, email):
    message = "Enter an email address like name@example.com."
    assert api.post("/contacts", 422, name="A", email=email)["fields"] == {"email": message}


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("acme.com", "https://acme.com"),
        ("http://acme.com/shop?a=1", "http://acme.com/shop?a=1"),
        ("https://acme.com", "https://acme.com"),
        ("acme.com:8080/a", "https://acme.com:8080/a"),
        ("", None),
    ],
)
def test_a_website_gets_https_when_its_missing(api, typed, saved):
    assert api.organization(website=typed)["website"] == saved


@pytest.mark.parametrize(
    "website",
    ["javascript:alert(1)", "ftp://acme.com", "mailto:ana@acme.com", "acme", "https://", "a b.com", "http://a.com:x"],
)
def test_other_kinds_of_address_are_refused(api, website):
    message = "Enter a website address like www.example.com."
    assert api.post("/organizations", 422, name="A", website=website)["fields"] == {"website": message}


def test_linked_records_must_exist(api):
    assert api.post("/contacts", 422, name="A", organization_id=9)["fields"] == {
        "organization_id": "That organization no longer exists. Choose another."
    }
    api.deal()
    error = api.patch("/deals/1", 422, contact_id=9)
    assert error["fields"] == {"contact_id": "That contact no longer exists. Choose another."}


@pytest.mark.parametrize("record", ["organizations", "contacts", "deals"])
def test_unknown_records_give_404(api, record):
    kind = record.removesuffix("s")
    message = f"That {kind} doesn't exist. It may have been deleted."
    assert api.get(f"/{record}/9", 404) == {"message": message, "fields": {}}
    api.patch(f"/{record}/9", 404, name="A")
    api.delete(f"/{record}/9", 404)
    api.get(f"/{record}/words", 404)
    if record != "organizations":
        api.get(f"/{record}/9/timeline", 404)


def test_an_id_is_never_used_again(api):
    api.contact()
    api.delete("/contacts/1")
    assert api.contact()["id"] == 2


def test_lists_have_the_right_counts(api):
    api.organization("Busy")
    api.organization("Quiet")
    api.contact("One", organization_id=1)
    api.contact("Two", organization_id=1)
    api.contact("Elsewhere")
    for stage, value in [("new", 100), ("negotiation", 250), ("won", 5000), ("lost", 7000)]:
        api.deal(stage=stage, value=value, organization_id=1)
    busy, quiet = api.get("/organizations")
    assert (busy["contact_count"], busy["open_deal_count"], busy["open_value"]) == (2, 2, 350)
    assert (quiet["contact_count"], quiet["open_deal_count"], quiet["open_value"]) == (0, 0, 0)
    page = api.get("/organizations/1")
    assert [contact["name"] for contact in page["contacts"]] == ["One", "Two"]
    assert len(page["deals"]) == 4


def test_a_contacts_page_lists_the_deals_theyre_the_main_contact_for(api):
    api.contact("One"), api.contact("Two")
    api.deal("Theirs", contact_id=1)
    api.deal("Not theirs", contact_id=2)
    assert [deal["name"] for deal in api.get("/contacts/1")["deals"]] == ["Theirs"]


@pytest.mark.parametrize(
    ("table", "values"),
    [
        (
            db.deals,
            {"name": "A", "value": -1, "stage": "new", "last_open_stage": "new", "probability": 1, "position": 0},
        ),
        (
            db.deals,
            {"name": "A", "value": 1, "stage": "maybe", "last_open_stage": "new", "probability": 1, "position": 0},
        ),
        (
            db.deals,
            {"name": "A", "value": 1, "stage": "won", "last_open_stage": "won", "probability": 1, "position": 0},
        ),
        (
            db.deals,
            {"name": "A", "value": 1, "stage": "new", "last_open_stage": "new", "probability": 101, "position": 0},
        ),
        (db.contacts, {"name": "A", "status": "friend"}),
        (db.activities, {"type": "visit", "contact_id": 1, "occurred_at": None}),
        (db.activities, {"type": "note"}),
        (db.activities, {"type": "note", "contact_id": 1, "deal_id": 1}),
    ],
)
def test_the_database_has_checks_of_its_own(empty, table, values):
    from app import clock

    if table is db.activities:
        values = {**values, "occurred_at": clock.now()}
    with pytest.raises(IntegrityError), db.write() as connection:
        connection.execute(table.insert().values(values))
