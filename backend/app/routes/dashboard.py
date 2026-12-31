from datetime import date

from fastapi import APIRouter
from sqlalchemy import Connection, func, select

from app import clock, db
from app.db import OPEN_STAGES, activities, deals
from app.routes.activities import list_activities
from app.rules import expected, is_open
from app.schemas import (
    Dashboard,
    FollowUp,
    FollowUpState,
    FunnelFigures,
    FunnelStage,
    MonthFigures,
    MonthWon,
    OpenFigures,
    OpenStage,
    StageFigures,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

FUNNEL: tuple[FunnelStage, ...] = (*OPEN_STAGES, "won")


def months_until(today: date) -> list[date]:
    """The first day of each of the last 12 months, including this one, oldest first."""
    this_month = today.year * 12 + today.month - 1
    return [date(month // 12, month % 12 + 1, 1) for month in range(this_month - 11, this_month + 1)]


def _month_figures(connection: Connection, months: list[date]) -> list[MonthFigures]:
    totals = {month: [0, 0] for month in months}
    won = select(deals.c.value, deals.c.close_date).where(deals.c.stage == "won", deals.c.close_date >= months[0])
    for value, close_date in connection.execute(won):
        month = totals.get(close_date.replace(day=1))
        if month:
            month[0] += value
            month[1] += 1
    return [MonthFigures(month=month, revenue=revenue, deals=count) for month, (revenue, count) in totals.items()]


def _stage_sums(connection: Connection) -> dict[OpenStage, tuple[int, int, int]]:
    """Each open stage's number of deals, value, and value times probability."""
    query = (
        select(deals.c.stage, func.count(), func.sum(deals.c.value), func.sum(deals.c.value * deals.c.probability))
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.stage)
    )
    found = {stage: (count, value, weighted) for stage, count, value, weighted in connection.execute(query)}
    return {stage: found.get(stage, (0, 0, 0)) for stage in OPEN_STAGES}


def _funnel(connection: Connection, since: date) -> list[FunnelFigures]:
    """The value that reached each stage: open deals, and those closed in the last 12 months."""
    totals = dict.fromkeys(FUNNEL, 0)
    query = select(deals.c.stage, deals.c.last_open_stage, deals.c.close_date, deals.c.value)
    for stage, last_open_stage, close_date, value in connection.execute(query):
        if not is_open(stage) and close_date < since:
            continue
        furthest = "won" if stage == "won" else last_open_stage
        for reached in FUNNEL[: FUNNEL.index(furthest) + 1]:
            totals[reached] += value
    return [FunnelFigures(stage=stage, value=value) for stage, value in totals.items()]


def _state(due: date, today: date) -> FollowUpState:
    if due < today:
        return "overdue"
    return "today" if due == today else "upcoming"


def _follow_ups(connection: Connection, today: date) -> list[FollowUp]:
    waiting = list_activities(connection, activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
    waiting.sort(key=lambda activity: (activity.follow_up_date, activity.id))
    return [
        FollowUp(**dict(activity), state=_state(activity.follow_up_date, today))
        for activity in waiting
        if activity.follow_up_date
    ]


@router.get("")
def get_dashboard() -> Dashboard:
    today = clock.today()
    months = months_until(today)
    with db.read() as connection:
        month_figures = _month_figures(connection, months)
        sums = _stage_sums(connection)
        count, value, weighted = (sum(column) for column in zip(*sums.values(), strict=True))
        last_month, this_month = month_figures[-2:]
        return Dashboard(
            today=today,
            this_month=MonthWon(revenue=this_month.revenue, deals=this_month.deals),
            last_month=MonthWon(revenue=last_month.revenue, deals=last_month.deals),
            open=OpenFigures(count=count, value=value, expected=expected(weighted)),
            stages=[
                StageFigures(stage=stage, count=count, value=value, expected=expected(weighted))
                for stage, (count, value, weighted) in sums.items()
            ],
            months=month_figures,
            funnel=_funnel(connection, months[0]),
            follow_ups=_follow_ups(connection, today),
            recent=list_activities(connection, limit=10),
        )
