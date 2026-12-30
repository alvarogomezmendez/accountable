"""Today's date and the current time, in one place so tests can set them."""

from datetime import UTC, date, datetime


def now() -> datetime:
    return datetime.now(UTC)


def today() -> date:
    """The date on this computer, which late in the evening isn't always the date in UTC."""
    return now().astimezone().date()
