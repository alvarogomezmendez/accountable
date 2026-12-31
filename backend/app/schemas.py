"""What each request accepts and each response returns."""

import re
from datetime import date, datetime
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StrictInt,
    model_validator,
)

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
OpenStage = Literal["new", "qualified", "proposal", "negotiation"]
FunnelStage = Literal["new", "qualified", "proposal", "negotiation", "won"]
Status = Literal["lead", "qualified", "customer"]
LoggedType = Literal["note", "call", "email"]
ActivityType = Literal["note", "call", "email", "stage_change"]
FollowUpState = Literal["overdue", "today", "upcoming"]

MOST = 1_000_000_000_000


# What people type


def _tidy(value: object) -> object:
    """Spaces around the text go, and text with nothing in it counts as empty."""
    if isinstance(value, str):
        return value.strip() or None
    return value


def _required(message: str):
    def check(value: object) -> object:
        if value is None:
            raise ValueError(message)
        return value

    return check


def _length(most: int):
    def check(value: str | None) -> str | None:
        if value and len(value) > most:
            raise ValueError(f"Use {most:,} characters or fewer.")
        return value

    return check


def _email(value: str | None) -> str | None:
    if value and not re.fullmatch(r"[^@\s]+@[^@\s.]+(\.[^@\s.]+)+", value):
        raise ValueError("Enter an email address like name@example.com.")
    return value


def _website(value: str | None) -> str | None:
    if not value:
        return value
    message = "Enter a website address like www.example.com."
    # "example.com:8080" has a port, but "mailto:name" is another kind of address.
    if "://" not in value:
        if re.match(r"[a-zA-Z][a-zA-Z0-9+.-]*:(?!\d)", value):
            raise ValueError(message)
        value = f"https://{value}"
    try:
        parts = urlsplit(value)
        _ = parts.port
    except ValueError:
        raise ValueError(message) from None
    host = parts.hostname or ""
    if parts.scheme.lower() not in ("http", "https") or not re.fullmatch(r"[^\s.@/]+(\.[^\s.@/]+)+", host):
        raise ValueError(message)
    if re.search(r"\s", value):
        raise ValueError(message)
    return value


Name = Annotated[str, BeforeValidator(_required("Enter a name.")), BeforeValidator(_tidy), AfterValidator(_length(200))]
Description = Annotated[
    str, BeforeValidator(_required("Enter a description.")), BeforeValidator(_tidy), AfterValidator(_length(5000))
]
ShortText = Annotated[str | None, BeforeValidator(_tidy), AfterValidator(_length(200))]
Notes = Annotated[str | None, BeforeValidator(_tidy), AfterValidator(_length(10_000))]
Email = Annotated[str | None, BeforeValidator(_tidy), AfterValidator(_length(200)), AfterValidator(_email)]
Website = Annotated[str | None, BeforeValidator(_tidy), AfterValidator(_length(500)), AfterValidator(_website)]
Value = Annotated[StrictInt, Field(ge=0, le=MOST)]
Probability = Annotated[StrictInt, Field(ge=0, le=100)]

# Used when a field is missing or has the wrong kind of value. The checks above say their own.
FIELD_MESSAGES = {
    "name": "Enter a name.",
    "description": "Enter a description.",
    "value": "Enter a value in whole dollars, zero or more.",
    "probability": "Enter a whole number from 0 to 100.",
    "stage": "Choose a stage.",
    "status": "Choose a status.",
    "type": "Choose a note, call or email.",
    "close_date": "Enter a date.",
    "follow_up_date": "Enter a date.",
    "occurred_at": "Enter a date and time.",
}


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")


class OrganizationNew(Request):
    name: Name
    website: Website = None
    industry: ShortText = None
    notes: Notes = None


class ContactNew(Request):
    name: Name
    email: Email = None
    phone: ShortText = None
    job_title: ShortText = None
    organization_id: int | None = None
    status: Status = "lead"


class DealNew(Request):
    name: Name
    value: Value
    stage: Stage
    organization_id: int | None = None
    contact_id: int | None = None
    probability: Probability | None = None
    close_date: date | None = None


class ActivityNew(Request):
    type: LoggedType
    description: Description
    occurred_at: AwareDatetime | None = None
    follow_up_date: date | None = None
    contact_id: int | None = None
    deal_id: int | None = None

    @model_validator(mode="after")
    def one_parent(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Log an activity on one contact or one deal.")
        return self


# Edits. A field left out stays as it is, and an empty one is cleared.
# The defaults are never used: only the fields that were sent are read.


class OrganizationEdit(Request):
    name: Name = ""
    website: Website = None
    industry: ShortText = None
    notes: Notes = None


class ContactEdit(Request):
    name: Name = ""
    email: Email = None
    phone: ShortText = None
    job_title: ShortText = None
    organization_id: int | None = None
    status: Status = "lead"


class DealEdit(Request):
    name: Name = ""
    value: Value = 0
    stage: Stage = "new"
    organization_id: int | None = None
    contact_id: int | None = None
    probability: Probability | None = None
    close_date: date | None = None


class ActivityEdit(Request):
    type: LoggedType = "note"
    description: Description = ""
    occurred_at: AwareDatetime | None = None
    follow_up_date: date | None = None
    done: bool = False


class Move(Request):
    stage: Stage
    before_deal_id: int | None = None


# What comes back


class Link(BaseModel):
    id: int
    name: str


class OrganizationRow(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    contact_count: int
    open_deal_count: int
    open_value: int


class ContactRow(BaseModel):
    id: int
    name: str
    job_title: str | None
    email: str | None
    phone: str | None
    status: Status
    organization: Link | None


class DealRow(BaseModel):
    id: int
    name: str
    value: int
    stage: Stage
    probability: int
    close_date: date | None
    late: bool
    position: int
    organization: Link | None
    contact: Link | None


class OrganizationPage(OrganizationRow):
    notes: str | None
    contacts: list[ContactRow]
    deals: list[DealRow]


class ContactPage(ContactRow):
    deals: list[DealRow]
    activity_count: int
    open_follow_up_count: int


class DealPage(DealRow):
    activity_count: int
    open_follow_up_count: int


class Activity(BaseModel, frozen=True):
    id: int
    type: ActivityType
    description: str
    from_stage: Stage | None
    to_stage: Stage | None
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    contact: Link | None
    deal: Link | None


class FollowUp(Activity, frozen=True):
    follow_up_date: date
    state: FollowUpState


class MonthWon(BaseModel):
    revenue: int
    deals: int


class MonthFigures(MonthWon):
    # The first day of the month.
    month: date


class OpenFigures(BaseModel):
    count: int
    value: int
    expected: int


class StageFigures(OpenFigures):
    stage: OpenStage


class FunnelFigures(BaseModel):
    stage: FunnelStage
    value: int


class Dashboard(BaseModel):
    today: date
    this_month: MonthWon
    last_month: MonthWon
    open: OpenFigures
    stages: list[StageFigures]
    months: list[MonthFigures]
    funnel: list[FunnelFigures]
    follow_ups: list[FollowUp]
    recent: list[Activity]


class Health(BaseModel):
    status: Literal["ok"]


class Error(BaseModel):
    message: str
    fields: dict[str, str]
