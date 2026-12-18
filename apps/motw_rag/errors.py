class AppError(Exception):
    """A failure with a message meant for the Keeper and a code meant for the UI."""

    def __init__(self, message: str, code: str = "error", status: int = 500, **details):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status = status
        self.details = details

    def to_dict(self) -> dict:
        return {"code": self.code, "message": self.message, **self.details}
