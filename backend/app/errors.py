"""Problems the person using the app can fix, with a plain message for each field."""


class Invalid(Exception):
    def __init__(self, **fields: str):
        self.fields = fields
        super().__init__(fields)


class NotFound(Exception):
    def __init__(self, kind: str):
        self.kind = kind
        super().__init__(kind)


class Refused(Exception):
    """The request makes sense, but isn't allowed."""
