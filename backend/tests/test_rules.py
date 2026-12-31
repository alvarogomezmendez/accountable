import os
import time
from datetime import UTC, date, datetime

import pytest

from app import clock, rules
from conftest import day

USUAL = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}


def by_moving(api, deal, stage):
    return api.move(deal, stage)


def by_editing(api, deal, stage):
    return api.patch(f"/deals/{deal['id']}", stage=stage)


def by_adding(api, deal, stage):
    return api.deal(stage=stage, contact_id=deal["contact"] and deal["contact"]["id"])


ways_to_change = pytest.mark.parametrize("change", [by_moving, by_editing])
ways_to_reach = pytest.mark.parametrize("reach", [by_moving, by_editing, by_adding])


@ways_to_reach
@pytest.mark.parametrize("stage", USUAL)
def test_each_stage_gives_its_usual_probability(api, reach, stage):
    deal = api.deal(stage="qualified" if stage == "new" else "new")
    assert reach(api, deal, stage)["probability"] == USUAL[stage]


@ways_to_change
def test_a_probability_set_by_hand_stays_until_the_stage_changes(api, change):
    deal = api.deal(stage="proposal")
    assert api.patch(f"/deals/{deal['id']}", probability=60)["probability"] == 60
    assert api.patch(f"/deals/{deal['id']}", name="Renamed", value=5)["probability"] == 60
    assert change(api, deal, "negotiation")["probability"] == 75


def test_a_probability_can_be_set_along_with_an_open_stage(api):
    assert api.deal(stage="proposal", probability=65)["probability"] == 65
    deal = api.deal()
    assert api.patch(f"/deals/{deal['id']}", stage="qualified", probability=0)["probability"] == 0


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_and_lost_keep_their_probability(api, stage):
    deal = api.deal(stage=stage, probability=40)
    assert deal["probability"] == USUAL[stage]
    assert api.patch(f"/deals/{deal['id']}", probability=40)["probability"] == USUAL[stage]


def test_clearing_the_probability_brings_back_the_usual_one(api):
    deal = api.deal(stage="proposal", probability=65)
    assert api.patch(f"/deals/{deal['id']}", probability=None)["probability"] == 50


@ways_to_reach
@pytest.mark.parametrize("stage", ["won", "lost"])
def test_closing_sets_the_close_date_to_today(api, reach, stage):
    deal = api.deal(close_date=day(30))
    assert reach(api, deal, stage)["close_date"] == day(0)


def test_going_from_won_to_lost_sets_the_date_again(api):
    deal = api.deal(stage="won", close_date=day(-40))
    assert api.move(deal, "lost")["close_date"] == day(0)


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_a_past_close_date_can_be_typed_instead(api, stage):
    assert api.deal(stage=stage, close_date=day(-9))["close_date"] == day(-9)
    deal = api.deal()
    assert api.patch(f"/deals/{deal['id']}", stage=stage, close_date=day(-5))["close_date"] == day(-5)
    assert api.patch(f"/deals/{deal['id']}", close_date=day(-6))["close_date"] == day(-6)


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_a_closed_deal_needs_a_date_that_isnt_in_the_future(api, stage):
    future = "A won or lost deal can't have a close date in the future."
    assert api.post("/deals", 422, name="A", value=1, stage=stage, close_date=day(1))["fields"] == {
        "close_date": future
    }
    deal = api.deal()
    path = f"/deals/{deal['id']}"
    assert api.patch(path, 422, stage=stage, close_date=day(1))["fields"] == {"close_date": future}
    api.patch(path, stage=stage)
    assert api.patch(path, 422, close_date=day(1))["fields"] == {"close_date": future}
    assert api.patch(path, 422, close_date=None)["fields"] == {"close_date": "A won or lost deal needs a close date."}


@ways_to_change
@pytest.mark.parametrize("stage", ["won", "lost"])
def test_reopening_clears_the_close_date_and_leaves_the_contact_a_customer(api, change, stage):
    contact = api.contact()
    deal = api.deal(stage="won", contact_id=contact["id"])
    if stage == "lost":
        api.move(deal, "lost")
    reopened = change(api, deal, "proposal")
    assert reopened["close_date"] is None
    assert reopened["probability"] == 50
    assert api.get(f"/contacts/{contact['id']}")["status"] == "customer"


def test_moving_between_open_stages_keeps_the_close_date(api):
    deal = api.deal(close_date=day(30))
    assert api.move(deal, "proposal")["close_date"] == day(30)


@ways_to_reach
def test_winning_a_deal_makes_its_contact_a_customer(api, reach):
    contact = api.contact(status="lead")
    deal = api.deal(contact_id=contact["id"])
    assert api.get(f"/contacts/{contact['id']}")["status"] == "lead"
    reach(api, deal, "won")
    assert api.get(f"/contacts/{contact['id']}")["status"] == "customer"


def test_a_new_contact_on_a_won_deal_becomes_a_customer(api):
    first, second, third = (api.contact(name) for name in ("One", "Two", "Three"))
    deal = api.deal(stage="won", contact_id=first["id"])
    api.patch(f"/deals/{deal['id']}", contact_id=second["id"])
    assert api.get(f"/contacts/{second['id']}")["status"] == "customer"
    other = api.deal(contact_id=first["id"])
    api.patch(f"/deals/{other['id']}", contact_id=third["id"], stage="won")
    assert api.get(f"/contacts/{third['id']}")["status"] == "customer"


def test_losing_a_deal_leaves_the_contact_as_they_were(api):
    contact = api.contact(status="qualified")
    api.move(api.deal(contact_id=contact["id"]), "lost")
    assert api.get(f"/contacts/{contact['id']}")["status"] == "qualified"


def test_saving_a_won_deal_again_keeps_a_status_changed_by_hand(api):
    contact = api.contact()
    deal = api.deal(stage="won", contact_id=contact["id"])
    api.patch(f"/contacts/{contact['id']}", status="lead")
    api.patch(f"/deals/{deal['id']}", name="Renamed", stage="won", contact_id=contact["id"])
    api.move(deal, "won")
    assert api.get(f"/contacts/{contact['id']}")["status"] == "lead"


@pytest.mark.parametrize(
    ("stage", "offset", "late"),
    [("new", -1, True), ("negotiation", -30, True), ("new", 0, False), ("new", 1, False), ("new", None, False),
     ("won", -1, False), ("lost", -1, False)],
)  # fmt: skip
def test_late_means_open_with_a_close_date_before_today(api, stage, offset, late):
    deal = api.deal(stage=stage, close_date=None if offset is None else day(offset))
    assert deal["late"] is late


@pytest.mark.parametrize(
    ("total", "dollars"), [(0, 0), (49, 0), (50, 1), (149, 1), (150, 2), (250, 3), (350, 4), (12_345_650, 123_457)]
)
def test_halves_round_up(total, dollars):
    assert rules.expected(total) == dollars


@pytest.mark.skipif(not hasattr(time, "tzset"), reason="Windows can't change the time zone of a running program")
def test_today_is_the_date_on_this_computer_late_in_the_evening(set_now, monkeypatch):
    before = os.environ.get("TZ")
    try:
        monkeypatch.setenv("TZ", "America/Los_Angeles")
        time.tzset()
        set_now(datetime(2026, 6, 18, 5, 30, tzinfo=UTC))
        assert clock.today() == date(2026, 6, 17)
    finally:
        monkeypatch.delenv("TZ") if before is None else monkeypatch.setenv("TZ", before)
        time.tzset()
