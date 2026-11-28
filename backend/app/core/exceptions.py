"""Business errors, raised by services and the engine.

No FastAPI here: app/main.py maps each class to an HTTP status. The message of
these errors is written for the user and is sent to the client as is.
"""


class AppError(Exception):
    """Base class: an expected failure whose message is safe to show."""

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class InvalidRequestError(AppError):
    """The request cannot be honoured as sent (HTTP 400)."""


class PaymentRequiredError(AppError):
    """What is asked for is part of a paid package (HTTP 402)."""


class NotFoundError(AppError):
    """The thing asked for does not exist (HTTP 404)."""


class ConflictError(AppError):
    """The request clashes with the current state (HTTP 409)."""


class PayloadTooLargeError(AppError):
    """The file sent is over the limit (HTTP 413)."""


class ExternalServiceError(AppError):
    """A provider failed. The message stays generic (HTTP 502)."""


class ServiceUnavailableError(AppError):
    """A feature is not set up on this server (HTTP 503)."""
