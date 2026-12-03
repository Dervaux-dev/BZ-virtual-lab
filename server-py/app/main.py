from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.responses import JSONResponse

from .config import settings
from .errors import ApiError
from .routers import auth, billing, catalog, experiments
from .services.store import get_store


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.use_postgres and settings.auto_migrate:
        get_store().init_schema()
    yield


app = FastAPI(
    title="BZ Virtual Lab API (FastAPI)",
    description="Python API for physics, chemistry, and biology virtual laboratory.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.cors_origin.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiError)
async def api_error_handler(_request: Request, error: ApiError) -> JSONResponse:
    return JSONResponse(
        status_code=error.status_code,
        content={"error": {"message": error.message, "code": error.code}},
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, _error: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=400,
        content={"error": {"message": "Invalid request payload", "code": "VALIDATION_ERROR"}},
    )


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(_request: Request, error: StarletteHTTPException) -> JSONResponse:
    if error.status_code == 404:
        message = "Route not found"
    else:
        message = str(error.detail)
    return JSONResponse(
        status_code=error.status_code,
        content={"error": {"message": message, "code": "HTTP_ERROR"}},
    )


@app.get("/api/health")
def health():
    return {
        "data": {
            "status": "ok",
            "backend": "fastapi",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    }


app.include_router(auth.router, prefix="/api")
app.include_router(catalog.router, prefix="/api")
app.include_router(experiments.router, prefix="/api")
app.include_router(billing.router, prefix="/api")


class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict[str, Any]) -> None:
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception:
                self.disconnect(connection)


manager = ConnectionManager()


@app.websocket("/ws/telemetry")
async def websocket_telemetry(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_json()
            await manager.broadcast(
                {
                    "type": "TELEMETRY_SYNC",
                    "data": data,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            )
    except WebSocketDisconnect:
        manager.disconnect(websocket)
