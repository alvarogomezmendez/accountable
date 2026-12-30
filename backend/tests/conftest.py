from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import clock, db
from app.main import app

NOW = datetime(2026, 6, 17, 12, 0, tzinfo=UTC)
TODAY = date(2026, 6, 17)


def day(offset: int) -> str:
    """A date so many days from today, as the app sends it."""
    return (TODAY + timedelta(days=offset)).isoformat()


@pytest.fixture
def set_now(monkeypatch):
    def set_now(moment: datetime) -> None:
        monkeypatch.setattr(clock, "now", lambda: moment)

    return set_now


@pytest.fixture(autouse=True)
def fixed_time(set_now):
    set_now(NOW)


@pytest.fixture(autouse=True)
def database_file(tmp_path, monkeypatch):
    """Every test has a database file of its own, so none of them can touch real data."""
    file = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(file))
    return file


@pytest.fixture
def empty(database_file):
    with db.write() as connection:
        db.metadata.create_all(connection)


class Api:
    """Short calls to the app that check they worked, and return what came back."""

    def __init__(self):
        self.client = TestClient(app, raise_server_exceptions=False)

    def _call(self, method: str, path: str, status: int, body=None):
        response = self.client.request(method, f"/api{path}", json=body)
        assert response.status_code == status, response.text
        return response.json() if response.content else None

    def get(self, path, status=200, /):
        return self._call("GET", path, status)

    def post(self, path, status=201, /, **body):
        return self._call("POST", path, status, body)

    def patch(self, path, status=200, /, **body):
        return self._call("PATCH", path, status, body)

    def delete(self, path, status=204, /):
        return self._call("DELETE", path, status)

    def organization(self, name="Acme", **fields):
        return self.post("/organizations", name=name, **fields)

    def contact(self, name="Ana", **fields):
        return self.post("/contacts", name=name, **fields)

    def deal(self, name="Deal", stage="new", value=1000, **fields):
        return self.post("/deals", name=name, stage=stage, value=value, **fields)

    def move(self, deal, stage, before=None, status=200):
        body = {"stage": stage, "before_deal_id": before and before["id"]}
        return self._call("POST", f"/deals/{deal['id']}/move", status, body)

    def column(self, stage):
        """The names in a column from top to bottom, after checking the places have no gaps or repeats."""
        cards = sorted((d for d in self.get("/deals") if d["stage"] == stage), key=lambda d: d["position"])
        assert [card["position"] for card in cards] == list(range(len(cards)))
        return [card["name"] for card in cards]


@pytest.fixture
def api(empty):
    return Api()


@pytest.fixture
def rows():
    """Reads a table straight from the database."""

    def rows(table, *where):
        with db.read() as connection:
            return connection.execute(select(table).where(*where)).all()

    return rows
