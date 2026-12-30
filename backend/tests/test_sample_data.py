from datetime import UTC, datetime, timedelta
from itertools import groupby

import pytest

from app import clock, db
from app.db import OPEN_STAGES, activities, contacts, deals, organizations
from app.routes.dashboard import get_dashboard
from app.rules import is_late, is_open


@pytest.fixture(
    params=[
        datetime(2026, 12, 30, 12, tzinfo=UTC),
        datetime(2027, 1, 1, 12, tzinfo=UTC),
        datetime(2028, 2, 29, 12, tzinfo=UTC),
        datetime(2027, 3, 31, 12, tzinfo=UTC),
        datetime(2026, 7, 2, 12, tzinfo=UTC),
    ],
    ids=lambda moment: f"{moment:%Y-%m-%d}",
)
def sample(request, set_now):
    set_now(request.param)
    db.prepare()


def test_amounts_and_variety(sample, rows):
    companies, people, sales = rows(organizations), rows(contacts), rows(deals)
    assert len(companies) == 25
    assert len({company.industry for company in companies}) >= 6
    assert len(people) == 60
    assert {person.status for person in people} == {"lead", "qualified", "customer"}
    assert len(sales) == 70
    assert {deal.stage for deal in sales} == {*OPEN_STAGES, "won", "lost"}
    assert len(rows(activities, activities.c.type != "stage_change")) == 150


def test_nobody_real_can_be_contacted(sample, rows):
    people = rows(contacts)
    assert all(person.email.endswith("@example.com") for person in people)
    assert all("555-01" in person.phone for person in people if person.phone)
    assert all(".example.com" in company.website for company in rows(organizations) if company.website)
    assert len({person.name for person in people}) == len({person.email for person in people}) == 60


def test_every_part_of_the_dashboard_has_something(sample):
    figures = get_dashboard()
    assert all(month.deals > 0 for month in figures.months)
    assert all(stage.count > 0 for stage in figures.stages)
    values = [stage.value for stage in figures.funnel]
    assert values == sorted(values, reverse=True) and len(set(values)) == 5
    assert {item.state for item in figures.follow_ups} == {"overdue", "today", "upcoming"}
    assert len(figures.recent) == 10


def test_losses_late_deals_and_deals_to_come(sample, rows):
    sales, today = rows(deals), clock.today()
    assert len({(deal.close_date.year, deal.close_date.month) for deal in sales if deal.stage == "lost"}) >= 10
    assert sum(is_late(deal.stage, deal.close_date) for deal in sales) == 5
    assert sum(is_open(deal.stage) and deal.close_date is not None and deal.close_date > today for deal in sales) > 15


def test_it_follows_the_apps_own_rules(sample, rows):
    people, sales, history = rows(contacts), rows(deals), rows(activities)
    today, now = clock.today(), clock.now()
    status = {person.id: person.status for person in people}
    employer = {person.id: person.organization_id for person in people}
    for deal in sales:
        if deal.stage == "won":
            assert status[deal.contact_id] == "customer"
        if not is_open(deal.stage):
            assert deal.close_date <= today
            assert deal.probability == (100 if deal.stage == "won" else 0)
        else:
            assert deal.last_open_stage == deal.stage
        if deal.contact_id:
            assert deal.organization_id == employer[deal.contact_id]
        changes = [entry for entry in history if entry.deal_id == deal.id and entry.type == "stage_change"]
        changes.sort(key=lambda entry: entry.occurred_at)
        path = [entry.from_stage for entry in changes] + [deal.stage]
        assert path[0] == "new"
        assert path[1:] == [entry.to_stage for entry in changes]
        if not is_open(deal.stage):
            assert path[-2] == deal.last_open_stage
            assert changes[-1].occurred_at.astimezone().date() == deal.close_date
    for _, column in groupby(sorted(sales, key=lambda deal: (deal.stage, deal.position)), key=lambda deal: deal.stage):
        assert [deal.position for deal in column] == list(range(len([d for d in sales if d.stage == _])))
    assert all(entry.occurred_at <= now for entry in history)
    assert all((entry.contact_id is None) != (entry.deal_id is None) for entry in history)
    assert all(not entry.done for entry in history if entry.follow_up_date is None)


def test_no_timeline_says_the_same_thing_twice(sample, rows):
    said = [(entry.contact_id, entry.deal_id, entry.description) for entry in rows(activities) if entry.description]
    assert len(said) == len(set(said))


def test_its_the_same_every_time_apart_from_the_dates(tmp_path, monkeypatch, set_now, rows):
    def load(file, moment):
        monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / file))
        set_now(moment)
        db.prepare()
        return [(deal.name, deal.value, deal.stage, deal.contact_id) for deal in rows(deals)]

    first = datetime(2026, 12, 30, 12, tzinfo=UTC)
    assert load("a.db", first) == load("b.db", first + timedelta(days=77))
