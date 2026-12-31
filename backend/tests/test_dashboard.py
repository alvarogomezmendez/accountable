"""Every figure, checked against a small set of deals worked out by hand. Today is June 17, 2026."""

from datetime import date, timedelta

import pytest

from app.routes.dashboard import months_until
from conftest import NOW, day


@pytest.fixture
def figures(api):
    # Open: 1,001 at 10%, 333 at 25%, 50 at 50% and 2,000 at 80%.
    api.deal("New", "new", 1001)
    api.deal("Qualified", "qualified", 333)
    api.deal("Proposal", "proposal", 50)
    api.deal("Negotiation", "negotiation", 2000, probability=80)
    # Won: two this month, one last month, one in the first of the 12 months and one just before it.
    api.deal("Won today", "won", 10_000)
    api.deal("Won on the 1st", "won", 5000, close_date="2026-06-01")
    api.deal("Won in May", "won", 700, close_date="2026-05-31")
    api.deal("Won at the edge", "won", 40, close_date="2025-07-01")
    api.deal("Won too long ago", "won", 900_000, close_date="2025-06-30")
    # Lost: one from Proposal, one that never got past New, and one too long ago.
    api.move(api.deal("Lost late", "proposal", 6000), "lost")
    api.deal("Lost early", "lost", 300)
    api.deal("Lost long ago", "lost", 800_000, close_date="2025-06-30")
    # Dragged to Negotiation by mistake and back, then one that skipped Qualified and was lost.
    mistake = api.deal("Moved by mistake", "new", 20)
    api.move(mistake, "negotiation")
    api.move(mistake, "new")
    skipped = api.deal("Skipped a stage", "new", 7)
    api.move(skipped, "proposal")
    api.move(skipped, "lost")
    return api.get("/dashboard")


def test_headline_figures(figures):
    assert figures["today"] == "2026-06-17"
    assert figures["this_month"] == {"revenue": 15_000, "deals": 2}
    assert figures["last_month"] == {"revenue": 700, "deals": 1}
    # 100.10 + 2 + 83.25 + 25 + 1,600 = 1,810.35
    assert figures["open"] == {"count": 5, "value": 3404, "expected": 1810}


def test_open_pipeline_by_stage(figures):
    assert figures["stages"] == [
        {"stage": "new", "count": 2, "value": 1021, "expected": 102},
        {"stage": "qualified", "count": 1, "value": 333, "expected": 83},
        {"stage": "proposal", "count": 1, "value": 50, "expected": 25},
        {"stage": "negotiation", "count": 1, "value": 2000, "expected": 1600},
    ]


def test_months_oldest_first_with_zero_for_none(figures):
    months = figures["months"]
    assert [month["month"] for month in months] == [
        *(f"2025-{month:02d}-01" for month in range(7, 13)),
        *(f"2026-{month:02d}-01" for month in range(1, 7)),
    ]
    assert months[0] == {"month": "2025-07-01", "revenue": 40, "deals": 1}
    assert months[1:10] == [{"month": month["month"], "revenue": 0, "deals": 0} for month in months[1:10]]
    assert months[10:] == [
        {"month": "2026-05-01", "revenue": 700, "deals": 1},
        {"month": "2026-06-01", "revenue": 15_000, "deals": 2},
    ]


def test_funnel(figures):
    won = 10_000 + 5000 + 700 + 40
    negotiation = won + 2000
    proposal = negotiation + 50 + 6000 + 7
    qualified = proposal + 333
    new = qualified + 1001 + 300 + 20
    assert figures["funnel"] == [
        {"stage": "new", "value": new},
        {"stage": "qualified", "value": qualified},
        {"stage": "proposal", "value": proposal},
        {"stage": "negotiation", "value": negotiation},
        {"stage": "won", "value": won},
    ]


def test_expected_revenue_is_rounded_once_after_adding_up(api):
    # Half a dollar each: 1 rounded once, and not 2.
    api.deal(stage="proposal", value=1)
    api.deal(stage="negotiation", value=1, probability=50)
    figures = api.get("/dashboard")
    assert figures["open"]["expected"] == 1
    assert [stage["expected"] for stage in figures["stages"]] == [0, 0, 1, 1]


def test_an_empty_database(api):
    figures = api.get("/dashboard")
    assert figures["this_month"] == figures["last_month"] == {"revenue": 0, "deals": 0}
    assert figures["open"] == {"count": 0, "value": 0, "expected": 0}
    assert [stage["stage"] for stage in figures["stages"]] == ["new", "qualified", "proposal", "negotiation"]
    assert len(figures["months"]) == 12
    assert [stage["value"] for stage in figures["funnel"]] == [0] * 5
    assert figures["follow_ups"] == figures["recent"] == []


def test_follow_ups_are_in_order_with_none_left_out(api):
    api.contact(), api.deal()
    for offset in [5, 0, -3, 40, -1, *range(100, 130)]:
        api.post("/activities", type="call", description=f"Due {offset}", contact_id=1, follow_up_date=day(offset))
    api.post("/activities", type="call", description="On a deal", deal_id=1, follow_up_date=day(0))
    api.post("/activities", type="call", description="Nothing to do", deal_id=1)
    follow_ups = api.get("/dashboard")["follow_ups"]
    assert len(follow_ups) == 36
    assert [(item["description"], item["state"]) for item in follow_ups[:6]] == [
        ("Due -3", "overdue"),
        ("Due -1", "overdue"),
        ("Due 0", "today"),
        ("On a deal", "today"),
        ("Due 5", "upcoming"),
        ("Due 40", "upcoming"),
    ]


def test_recent_activity_is_the_latest_10_of_everything(api):
    api.contact(), api.deal()
    for hours in range(12):
        occurred_at = (NOW - timedelta(hours=hours + 1)).isoformat()
        api.post("/activities", type="note", description=f"{hours}", contact_id=1, occurred_at=occurred_at)
    api.move({"id": 1}, "qualified")
    recent = api.get("/dashboard")["recent"]
    assert [item["type"] for item in recent] == ["stage_change", *["note"] * 9]
    assert [item["description"] for item in recent[1:]] == [str(hours) for hours in range(9)]


@pytest.mark.parametrize(
    ("today", "first", "last"),
    [
        (date(2026, 1, 31), date(2025, 2, 1), date(2026, 1, 1)),
        (date(2026, 12, 1), date(2026, 1, 1), date(2026, 12, 1)),
        (date(2028, 2, 29), date(2027, 3, 1), date(2028, 2, 1)),
    ],
)
def test_the_last_12_months(today, first, last):
    months = months_until(today)
    assert (len(months), months[0], months[-1]) == (12, first, last)
