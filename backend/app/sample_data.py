"""The sample records: a business selling design, consulting and training to other companies.

They're the same every time, apart from the dates, which are worked out from the day they're loaded.
They follow the app's own rules, so a won deal's contact is a customer and each history leads to the deal's stage.
"""

from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from itertools import pairwise

from sqlalchemy import Connection, insert

from app import clock
from app.db import OPEN_STAGES, activities, contacts, deals, organizations
from app.rules import USUAL_PROBABILITY

# Name, industry, website, notes, then its people: name, job title and status.
# Anyone with a won deal is a customer, whatever it says here.
ORGANIZATIONS = [
    ("Harbor Street Clinics", "Healthcare", "harborstreet.example.com", "Six clinics. Buys through the operations team, and the board signs off anything over $50,000.", [
        ("Priya Nair", "Operations Director", "customer"), ("Tom Ashdown", "Patient Services Manager", "qualified"), ("Lena Fischer", "Head of IT", "lead")]),
    ("Larkfield Dental", "Healthcare", "larkfield.example.com", "Family-run. Prefers short projects with a fixed price.", [
        ("Grace Okafor", "Practice Manager", "customer"), ("Simon Pell", "Owner", "lead")]),
    ("Juniper Care Homes", "Healthcare", "junipercare.example.com", None, [
        ("Helen Marsh", "Training Lead", "qualified"), ("Dev Anand", "Regional Manager", "lead")]),
    ("Tidewater Logistics", "Logistics", "tidewater.example.com", "Runs three warehouses. Marcus is the best way in.", [
        ("Marcus Bell", "Head of Operations", "customer"), ("Ines Duarte", "Warehouse Manager", "customer"), ("Paul Renner", "Finance Manager", "lead")]),
    ("Longhaul Freight", "Logistics", "longhaul.example.com", None, [
        ("Kofi Mensah", "Fleet Director", "qualified"), ("Rita Sandoval", "HR Manager", "lead")]),
    ("Pier Nine Shipping", "Logistics", "piernine.example.com", "Asked us to get back in touch after their office move.", [
        ("Anders Holm", "Managing Director", "lead"), ("Yuki Tanaka", "Operations Analyst", "lead")]),
    ("Copperline Brewing", "Food and drink", "copperline.example.com", "Two taprooms, with a third planned. Decides quickly.", [
        ("Dana Whitlock", "Marketing Director", "customer"), ("Joel Carver", "Head Brewer", "lead"), ("Nadia Rahman", "Retail Manager", "customer")]),
    ("Bright Acre Farms", "Food and drink", "brightacre.example.com", "Quiet during harvest, from August to October.", [
        ("Owen Prichard", "Farm Shop Manager", "customer"), ("Maya Lindqvist", "Commercial Lead", "qualified")]),
    ("Saltmarsh Kitchens", "Food and drink", "saltmarsh.example.com", None, [
        ("Bruno Costa", "Founder", "qualified"), ("Ellie Marsden", "Events Manager", "lead")]),
    ("Kestrel Hotels", "Hospitality", "kestrelhotels.example.com", "Eleven hotels. New website budget agreed for the year.", [
        ("Amelia Stone", "Group Marketing Manager", "customer"), ("Victor Hale", "Head of People", "customer"), ("Chloe Baptiste", "Guest Experience Lead", "lead")]),
    ("Lantern House Inns", "Hospitality", "lanternhouse.example.com", None, [
        ("Rory McAllister", "General Manager", "lead"), ("Sofia Moretti", "Events Director", "qualified")]),
    ("Meridian Software", "Technology", "meridian.example.com", "Has its own design team, and brings us in when it's short of time.", [
        ("Hannah Brandt", "Head of Design", "customer"), ("Isaac Boateng", "Product Manager", "customer"), ("Li Wei", "Chief Technology Officer", "lead")]),
    ("Fathom Analytics Group", "Technology", "fathomgroup.example.com", None, [
        ("Zara Qureshi", "Customer Success Lead", "qualified"), ("Ben Oduya", "Engineering Manager", "lead")]),
    ("Quillstack", "Technology", "quillstack.example.com", "Small team, growing fast. Pays by card.", [
        ("Tess Moreau", "Co-founder", "customer"), ("Arjun Mehta", "Head of Growth", "lead"), ("Priscilla Owens", "Finance Lead", "qualified")]),
    ("Solway Energy", "Energy", "solwayenergy.example.com", "Needs three quotes for anything over $25,000.", [
        ("Fiona Garrick", "Communications Manager", "customer"), ("Daniel Reyes", "Data Lead", "customer"), ("Martha Quill", "Procurement Officer", "qualified")]),
    ("Brightwater Solar", "Energy", "brightwater.example.com", None, [
        ("Caleb Winters", "Sales Director", "lead"), ("Noor Haddad", "Marketing Manager", "qualified")]),
    ("Granite Peak Builders", "Construction", "granitepeak.example.com", "Site teams use phones, not laptops.", [
        ("Rosa Delgado", "Operations Manager", "customer"), ("Mike Tranter", "Safety Officer", "qualified")]),
    ("Oakridge Homes", "Construction", "oakridgehomes.example.com", None, [
        ("Laura Penn", "Sales and Marketing Director", "customer"), ("Gareth Lowe", "Project Manager", "lead")]),
    ("Northgate Schools", "Education", "northgate.example.com", "Budgets are set in spring. Terms and holidays drive every date.", [
        ("Samuel Adeyemi", "Head of Staff Development", "customer"), ("Beth Lomax", "Deputy Principal", "customer")]),
    ("Westbrook College", "Education", "westbrook.example.com", None, [
        ("Irene Kowalski", "Director of Learning", "qualified"), ("Theo Grant", "Digital Lead", "lead")]),
    ("Fenwick Legal", "Professional services", "fenwicklegal.example.com", "Careful with wording. Send drafts early.", [
        ("Charlotte Fenwick", "Managing Partner", "customer"), ("Omar Siddiqui", "Practice Manager", "lead")]),
    ("Ashcombe Accounting", "Professional services", "ashcombe.example.com", "Busy from January to April.", [
        ("Julia Novak", "Partner", "customer"), ("Peter Lindgren", "Office Manager", "lead")]),
    ("Otterburn Motors", "Automotive", "otterburn.example.com", "Four showrooms. Wants everything to look the same in each one.", [
        ("Alice Romero", "Brand Manager", "customer"), ("Jack Thornton", "Sales Director", "customer")]),
    ("Velo Republic", "Retail", "velorepublic.example.com", None, [
        ("Camille Laurent", "Store Operations Lead", "customer"), ("Finn O'Rourke", "Buyer", "lead")]),
    ("Thistle and Thread", "Retail", None, "Met at the spring trade fair. No website yet.", [
        ("Morag Sinclair", "Owner", "lead"), ("Isla Drummond", "Shop Manager", "lead")]),
]  # fmt: skip

# People who don't belong to an organization yet.
INDEPENDENT = [
    ("Nina Petrova", "Consultant", "lead"),
    ("Leo Castellanos", None, "lead"),
    ("Ruth Abernathy", "Interim HR Director", "qualified"),
]

# Main contact (or just the organization), name, value, probability if it was set by hand,
# and days until the expected close date. A date in the past makes the deal late.
OPEN_DEALS = {
    "new": [
        ("Tom Ashdown", "Service blueprint", 32_000, None, 98),
        ("Dana Whitlock", "Third taproom launch", 44_000, None, 74),
        ("Simon Pell", "Onboarding redesign", 18_000, None, 84),
        ("Rory McAllister", "Booking page review", 7_500, None, 41),
        ("Beth Lomax", "Leadership workshop", 9_500, None, None),
        ("Fenwick Legal", "Website audit", 6_000, None, 38),
        ("Caleb Winters", "Sales training", 14_000, 5, -4),
    ],
    "qualified": [
        ("Daniel Reyes", "Reporting build", 58_000, None, 62),
        ("Victor Hale", "Manager coaching", 16_500, None, -9),
        ("Ines Duarte", "Intranet rollout", 46_000, 30, 91),
        ("Maya Lindqvist", "Customer research", 21_000, None, 49),
        ("Kofi Mensah", "Driver app discovery", 27_500, None, 56),
        ("Mike Tranter", "Safety training", 12_000, None, 35),
        ("Irene Kowalski", "Course design sprint", 24_000, None, 68),
        ("Ruth Abernathy", "Hiring toolkit", 8_000, None, None),
    ],
    "proposal": [
        ("Amelia Stone", "Booking site redesign", 72_000, 60, 41),
        ("Marcus Bell", "Operations review", 38_000, None, -13),
        ("Hannah Brandt", "Design system", 54_000, None, 53),
        ("Samuel Adeyemi", "Training, year two", 27_000, None, 32),
        ("Fiona Garrick", "Process mapping", 22_500, None, 20),
        ("Zara Qureshi", "Help center rewrite", 19_500, 40, 27),
        ("Sofia Moretti", "Wedding brochure", 11_000, None, 24),
    ],
    "negotiation": [
        ("Priya Nair", "Patient portal", 96_000, None, 5),
        ("Isaac Boateng", "Support retainer", 36_000, None, -3),
        ("Alice Romero", "Rebrand and launch", 64_000, 80, 25),
        ("Rosa Delgado", "Site inspection app", 48_000, None, 39),
        ("Laura Penn", "Show home signage", 23_500, 90, 9),
        ("Helen Marsh", "Care team training", 31_000, None, -18),
    ],
}

# Main contact, name, value, months ago, and day of the month. In this month it's days ago instead.
WON_DEALS = [
    ("Ines Duarte", "Warehouse signage", 34_000, 0, 2),
    ("Dana Whitlock", "Menu and packaging", 58_000, 0, 8),
    ("Grace Okafor", "Reception training", 12_500, 0, 15),
    ("Charlotte Fenwick", "Case intake review", 29_000, 1, 24),
    ("Amelia Stone", "Guest survey", 16_000, 1, 17),
    ("Rosa Delgado", "Field app pilot", 38_500, 1, 5),
    ("Priya Nair", "Clinic wayfinding", 63_000, 2, 21),
    ("Jack Thornton", "Showroom coaching", 19_000, 2, 8),
    ("Hannah Brandt", "Usability testing", 26_000, 3, 25),
    ("Fiona Garrick", "Tariff explainer", 47_000, 3, 16),
    ("Owen Prichard", "Farm shop audit", 11_000, 3, 3),
    ("Samuel Adeyemi", "Term planning days", 14_000, 4, 19),
    ("Tess Moreau", "Pricing page test", 9_500, 4, 12),
    ("Camille Laurent", "Store opening guide", 21_000, 4, 4),
    ("Marcus Bell", "Driver handbook", 24_000, 5, 22),
    ("Isaac Boateng", "Product discovery", 41_000, 6, 7),
    ("Julia Novak", "Client portal copy", 15_500, 6, 20),
    ("Nadia Rahman", "Taproom launch", 36_000, 7, 18),
    ("Laura Penn", "Brochure and floor plans", 18_000, 7, 11),
    ("Daniel Reyes", "Outage updates", 22_000, 7, 26),
    ("Victor Hale", "Front desk course", 18_500, 8, 12),
    ("Priya Nair", "Patient letters", 28_000, 8, 23),
    ("Charlotte Fenwick", "Template library", 9_000, 9, 8),
    ("Rosa Delgado", "Bid support", 44_000, 10, 19),
    ("Owen Prichard", "Seasonal brand", 15_000, 10, 4),
    ("Beth Lomax", "Teacher coaching", 12_000, 10, 27),
    ("Alice Romero", "Service audit", 31_000, 11, 24),
    ("Grace Okafor", "Practice website", 12_000, 11, 14),
]

# The same, plus the last open stage each one reached.
LOST_DEALS = [
    ("Marcus Bell", "Fleet dashboard", 67_000, 0, 9, "negotiation"),
    ("Chloe Baptiste", "Loyalty scheme", 33_000, 1, 12, "proposal"),
    ("Li Wei", "Developer portal", 52_000, 1, 27, "qualified"),
    ("Martha Quill", "Careers site", 41_000, 2, 15, "proposal"),
    ("Omar Siddiqui", "Client newsletter", 8_500, 3, 9, "qualified"),
    ("Joel Carver", "Export branding", 29_000, 4, 26, "qualified"),
    ("Gareth Lowe", "Tender library", 25_000, 5, 4, "proposal"),
    ("Bruno Costa", "Delivery menu", 13_500, 6, 25, "new"),
    ("Theo Grant", "Exam portal", 52_000, 7, 22, "new"),
    ("Maya Lindqvist", "Harvest app", 38_000, 8, 17, "qualified"),
    ("Rita Sandoval", "Induction course", 17_000, 8, 6, "proposal"),
    ("Noor Haddad", "Installer website", 34_500, 9, 21, "negotiation"),
    ("Peter Lindgren", "Office move support", 6_500, 10, 13, "new"),
    ("Ellie Marsden", "Events calendar", 10_500, 11, 9, "proposal"),
]

# Follow-ups still to do: type, deal or contact, what happened, days ago it happened, and days until it's due.
FOLLOW_UPS = [
    ("call", "Support retainer", "Chase the signed retainer", 6, -3),
    ("email", "Operations review", "Send the revised scope", 7, -2),
    ("call", "Manager coaching", "Call about coaching dates", 5, -1),
    ("note", "Patient portal", "Confirm contract terms", 3, 0),
    ("email", "Tom Ashdown", "Email two case studies", 2, 0),
    ("call", "Booking site redesign", "Walk through the proposal", 2, 1),
    ("note", "Site inspection app", "Ask for a site contact", 4, 4),
    ("email", "Show home signage", "Send final prices for approval", 1, 6),
    ("call", "Kofi Mensah", "Book a visit to the depot", 8, 9),
    ("email", "Paul Renner", "Share training outline", 9, 19),
    ("call", "Reporting build", "Check budget sign-off", 5, 25),
    ("note", "Anders Holm", "Get back in touch after the office move", 20, 40),
]

# What happened lately: type, deal or contact, what happened, and hours ago.
LATELY = [
    ("call", "Rebrand and launch", "Agreed the budget range", 3),
    ("email", "Patient portal", "Sent the first draft contract", 22),
    ("note", "Priya Nair", "Wants to start after the holidays", 47),
    ("call", "Design system", "Talked through the open questions", 71),
    ("email", "Process mapping", "Shared prices for two options", 98),
    ("note", "Marcus Bell", "A new operations lead joins next quarter", 146),
]

# Everyday activity on deals. Each deal takes the next few, so none repeats within a timeline.
ON_DEALS = [
    ("call", "First call. They'd like to start small and see how it goes"),
    ("email", "Sent an introduction and two examples of similar work"),
    ("note", "Two other suppliers are quoting. Price matters, but timing matters more"),
    ("call", "Went through the brief and agreed what's in scope"),
    ("email", "Shared a rough timeline and what we'd need from them"),
    ("note", "Decision sits with the finance team. They meet every second Tuesday"),
    ("call", "Answered questions about the team and how we work"),
    ("email", "Sent the proposal with three options"),
    ("note", "Keen on the middle option. Wants training included"),
    ("call", "Talked about payment terms. Half up front is fine"),
    ("email", "Sent references from two recent clients"),
]

ON_CONTACTS = [
    ("call", "Caught up about plans for the coming quarter"),
    ("email", "Sent our latest work and a note about the workshop"),
    ("note", "Prefers a call to an email, and mornings are best"),
    ("email", "Introduced them to our training lead"),
    ("note", "Met at an industry event. Interested in customer research"),
    ("call", "Quick check-in. Nothing needed for now"),
    ("note", "Mentioned a possible project for next year"),
]

LOGGED = 150
AREA_CODES = (206, 312, 415, 503, 617, 720)


def load(connection: Connection) -> None:
    """Adds the sample records to empty tables."""
    calendar = _Calendar(clock.now(), clock.today())
    organization_rows, contact_rows = _companies_and_people(calendar)
    deal_rows, stage_changes = _deals(calendar, organization_rows, contact_rows)
    entries = stage_changes + _logged(calendar, contact_rows, deal_rows)
    entries.sort(key=lambda entry: entry["occurred_at"])
    connection.execute(insert(organizations), organization_rows)
    connection.execute(insert(contacts), contact_rows)
    connection.execute(insert(deals), deal_rows)
    connection.execute(insert(activities), entries)


@dataclass(frozen=True)
class _Calendar:
    """Works out every date and time from the same moment, so they agree."""

    now: datetime
    today: date

    def days_ago(self, days: int) -> date:
        return self.today - timedelta(days=days)

    def at(self, day: date, minutes: int) -> datetime:
        """A time in working hours on a day, and never later than now."""
        moment = datetime.combine(day, time(9)) + timedelta(minutes=minutes % 480)
        return min(moment.astimezone(), self.now - timedelta(minutes=5))

    def closed_on(self, months_ago: int, day: int) -> date:
        if months_ago == 0:
            return max(self.today.replace(day=1), self.days_ago(day))
        month = self.today.year * 12 + self.today.month - 1 - months_ago
        return date(month // 12, month % 12 + 1, day)


def _companies_and_people(calendar: _Calendar) -> tuple[list[dict], list[dict]]:
    long_ago = calendar.at(calendar.days_ago(420), 0)
    winners = {contact for contact, *_ in WON_DEALS}
    organization_rows, contact_rows = [], []
    for name, industry, website, notes, people in [*ORGANIZATIONS, (None, None, None, None, INDEPENDENT)]:
        if name:
            organization_rows.append(
                {
                    "id": len(organization_rows) + 1,
                    "name": name,
                    "industry": industry,
                    "notes": notes,
                    "website": website and f"https://{website}",
                    "created_at": long_ago,
                    "updated_at": long_ago,
                }
            )
        for person, job_title, status in people:
            place = len(contact_rows)
            contact_rows.append(
                {
                    "id": place + 1,
                    "name": person,
                    "job_title": job_title,
                    "email": f"{person.lower().replace(' ', '.').replace(chr(39), '')}@example.com",
                    "phone": None if place % 11 == 7 else f"({AREA_CODES[place % 6]}) 555-01{place:02d}",
                    "organization_id": len(organization_rows) if name else None,
                    "status": "customer" if person in winners else status,
                    "created_at": long_ago,
                    "updated_at": long_ago,
                }
            )
    return organization_rows, contact_rows


def _deals(
    calendar: _Calendar, organization_rows: list[dict], contact_rows: list[dict]
) -> tuple[list[dict], list[dict]]:
    """Every deal, and the stage changes that brought each one here from New."""
    links = {row["name"]: {"contact_id": None, "organization_id": row["id"]} for row in organization_rows}
    links |= {row["name"]: {"contact_id": row["id"], "organization_id": row["organization_id"]} for row in contact_rows}
    deal_rows, stage_changes = [], []
    for number, (who, last_change, deal) in enumerate(_deals_by_stage(calendar), start=1):
        path = _path(number, deal["stage"], deal["last_open_stage"])
        gap = 6 + number * 5 % 9
        steps = len(path) - 1
        for step, (before, after) in enumerate(pairwise(path), start=1):
            day = last_change - timedelta(days=gap * (steps - step))
            stage_changes.append(
                {
                    "type": "stage_change",
                    "contact_id": None,
                    "deal_id": number,
                    "description": "",
                    "from_stage": before,
                    "to_stage": after,
                    "occurred_at": calendar.at(day, number * 53 + 240),
                    "follow_up_date": None,
                    "done": False,
                }
            )
        deal_rows.append(
            {
                "id": number,
                **deal,
                **links[who],
                "created_at": calendar.at(last_change - timedelta(days=gap * steps + 3), number * 31),
                "updated_at": calendar.at(last_change, number * 53 + 240),
            }
        )
    return deal_rows, stage_changes


def _deals_by_stage(calendar: _Calendar) -> Iterator[tuple[str, date, dict]]:
    """Each deal's contact or organization, the day its stage last changed, and its own fields."""
    for stage, rows in OPEN_DEALS.items():
        for position, (who, name, value, probability, days) in enumerate(rows):
            # Later stages changed more recently, so recent activity has some of each.
            last_change = calendar.days_ago(2 + position * 5 + (3 - OPEN_STAGES.index(stage)) * 2)
            yield (
                who,
                last_change,
                {
                    "name": name,
                    "value": value,
                    "stage": stage,
                    "last_open_stage": stage,
                    "probability": USUAL_PROBABILITY[stage] if probability is None else probability,
                    "close_date": None if days is None else calendar.today + timedelta(days=days),
                    "position": position,
                },
            )
    won = [(*row, "negotiation") for row in WON_DEALS]
    for stage, rows in (("won", won), ("lost", LOST_DEALS)):
        for position, (who, name, value, months_ago, day, reached) in enumerate(_newest_first(rows)):
            close_date = calendar.closed_on(months_ago, day)
            yield (
                who,
                close_date,
                {
                    "name": name,
                    "value": value,
                    "stage": stage,
                    "last_open_stage": reached,
                    "probability": USUAL_PROBABILITY[stage],
                    "close_date": close_date,
                    "position": position,
                },
            )


def _path(number: int, stage: str, last_open_stage: str) -> list[str]:
    path: list[str] = list(OPEN_STAGES[: OPEN_STAGES.index(last_open_stage) + 1])
    # Real deals sometimes skip a stage.
    if len(path) == 4 and number % 3 == 0:
        path.remove("qualified")
    if stage != last_open_stage:
        path.append(stage)
    return path


def _logged(calendar: _Calendar, contact_rows: list[dict], deal_rows: list[dict]) -> list[dict]:
    """The notes, calls and emails, on deals and on contacts."""
    contact_ids = {row["name"]: row["id"] for row in contact_rows}
    deal_ids = {row["name"]: row["id"] for row in deal_rows}
    logged = []

    def log(type, on, description, occurred_at, follow_up_date=None, done=False):
        logged.append(
            {
                "type": type,
                "description": description,
                "occurred_at": occurred_at,
                "follow_up_date": follow_up_date,
                "done": done,
                "deal_id": deal_ids.get(on),
                "contact_id": None if on in deal_ids else contact_ids[on],
                "from_stage": None,
                "to_stage": None,
            }
        )

    for index, (type, on, description, days_ago, due) in enumerate(FOLLOW_UPS):
        occurred_at = calendar.at(calendar.days_ago(days_ago), index * 67 + 30)
        log(type, on, description, occurred_at, calendar.today + timedelta(days=due))
    for type, on, description, hours_ago in LATELY:
        log(type, on, description, calendar.now - timedelta(hours=hours_ago, minutes=hours_ago * 7 % 60))
    # The rest is history: about four in ten on contacts, and the others on deals while they were moving.
    for index in range(LOGGED - len(logged)):
        # Some had a follow-up, which has been done.
        followed_up = index % 6 == 0
        if index % 5 < 2:
            type, description = ON_CONTACTS[index % len(ON_CONTACTS)]
            on = contact_rows[index * 7 % len(contact_rows)]["name"]
            day = calendar.days_ago(12 + index * 11 % 260)
        else:
            type, description = ON_DEALS[index % len(ON_DEALS)]
            deal = deal_rows[index * 3 % len(deal_rows)]
            on = deal["name"]
            first, last = deal["created_at"], deal["updated_at"]
            day = (first + (last - first) * (index % 4 + 1) / 5).astimezone().date()
        done_by = min(day + timedelta(days=4), calendar.today)
        log(type, on, description, calendar.at(day, index * 41), done_by if followed_up else None, followed_up)
    return logged


def _newest_first(rows: list[tuple]) -> list[tuple]:
    return sorted(rows, key=lambda row: (row[3], row[4] if row[3] == 0 else -row[4]))
