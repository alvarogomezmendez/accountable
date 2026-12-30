"""The app: its routes under /api, and plain messages when something is wrong."""

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app import db
from app.errors import Invalid, NotFound, Refused
from app.routes import activities, contacts, dashboard, deals, organizations
from app.schemas import FIELD_MESSAGES, Health


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.prepare()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)

api = APIRouter(prefix="/api")
for section in (organizations, contacts, deals, activities, dashboard):
    api.include_router(section.router)


@api.get("/health")
def health() -> Health:
    return Health(status="ok")


app.include_router(api)


def problem(status: int, message: str, fields: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse({"message": message, "fields": fields or {}}, status)


def _invalid(fields: dict[str, str]) -> JSONResponse:
    message = next(iter(fields.values())) if len(fields) == 1 else "Some fields need fixing."
    return problem(422, message, fields)


@app.exception_handler(Invalid)
async def invalid(request: Request, error: Invalid) -> JSONResponse:
    return _invalid(error.fields)


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, error: RequestValidationError) -> JSONResponse:
    fields: dict[str, str] = {}
    for detail in error.errors():
        place = detail["loc"]
        if place[0] == "path":
            # An address such as /deals/abc can't be a record.
            return problem(404, "That record doesn't exist.")
        # The checks in schemas.py say their own message. Anything else gets the one for its field.
        own_message = detail["ctx"]["error"] if detail["type"] == "value_error" else None
        if len(place) < 2:
            return problem(422, str(own_message or "That request couldn't be read."))
        field = str(place[1])
        fields.setdefault(field, str(own_message or FIELD_MESSAGES.get(field, "This isn't valid.")))
    return _invalid(fields)


@app.exception_handler(NotFound)
async def not_found(request: Request, error: NotFound) -> JSONResponse:
    return problem(404, f"That {error.kind} doesn't exist. It may have been deleted.")


@app.exception_handler(Refused)
async def refused(request: Request, error: Refused) -> JSONResponse:
    return problem(422, str(error))


@app.exception_handler(HTTPException)
async def http_error(request: Request, error: HTTPException) -> JSONResponse:
    return problem(error.status_code, str(error.detail))


@app.exception_handler(Exception)
async def unexpected(request: Request, error: Exception) -> JSONResponse:
    return problem(500, "Something went wrong in Accountable. Nothing was changed.")
