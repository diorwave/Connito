"""Normalized error responses — every failure leaves the API in the same shape."""

from __future__ import annotations

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ApiError(Exception):
    """Application error with a stable code + HTTP status."""

    def __init__(self, code: str, message: str, http_status: int = status.HTTP_400_BAD_REQUEST):
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status


def _payload(code: str, message: str) -> dict:
    return {"error": {"code": code, "message": message}}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(status_code=exc.http_status, content=_payload(exc.code, exc.message))

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=_payload("validation_error", "Request validation failed"),
        )


# Common pre-built errors
def unauthorized(message: str = "Authentication required") -> ApiError:
    return ApiError("unauthorized", message, status.HTTP_401_UNAUTHORIZED)


def forbidden(message: str = "Not permitted") -> ApiError:
    return ApiError("forbidden", message, status.HTTP_403_FORBIDDEN)


def bad_request(code: str, message: str) -> ApiError:
    return ApiError(code, message, status.HTTP_400_BAD_REQUEST)
