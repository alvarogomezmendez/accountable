from app import rules
from app.db import activities, contacts, deals


def test_a_change_that_fails_partway_leaves_nothing_behind(api, rows, monkeypatch):
    contact = api.contact()
    first, second = api.deal("First", contact_id=contact["id"]), api.deal("Second")
    before = [rows(table) for table in (deals, contacts, activities)]

    def fail(*_):
        raise RuntimeError("Something broke")

    # The stage has changed and its entry has been added by the time this fails.
    monkeypatch.setattr(rules, "_make_customer", fail)
    message = "Something went wrong in Accountable. Nothing was changed."
    assert api.move(first, "won", status=500) == {"message": message, "fields": {}}
    api.patch(f"/deals/{first['id']}", 500, stage="won")
    api.post("/deals", 500, name="Third", value=1, stage="won")
    assert [rows(table) for table in (deals, contacts, activities)] == before

    # Renumbering the cards comes last.
    monkeypatch.setattr(rules, "_number", fail)
    api.move(second, "proposal", status=500)
    assert [rows(table) for table in (deals, contacts, activities)] == before


def test_a_refused_change_leaves_nothing_behind(api, rows):
    deal = api.deal()
    before = rows(deals)
    api.patch(f"/deals/{deal['id']}", 422, name="Renamed", stage="won", close_date="2030-01-01")
    assert rows(deals) == before
    assert rows(activities) == []
