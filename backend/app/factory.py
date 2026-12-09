import hmac
from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.ai.base import LLMProviderProtocol
from app.ai.factory import create_llm_provider
from app.api.routes.auth import router as auth_router
from app.api.routes.checkin_extraction import router as checkin_extraction_router
from app.api.routes.checkins import router as checkins_router
from app.config import Settings, load_settings
from app.core.google_oauth import GoogleOAuthClient, GoogleOAuthClientProtocol
from app.db.session import create_db_engine, create_session_factory
from app.schemas.health import HealthResponse


def create_app(
    settings: Settings | None = None,
    *,
    google_oauth_client: GoogleOAuthClientProtocol | None = None,
    llm_provider: LLMProviderProtocol | None = None,
) -> FastAPI:
    app_settings = settings or load_settings()
    db_engine = create_db_engine(
        app_settings.database_url,
        use_null_pool=app_settings.should_use_null_pool,
    )
    session_factory = create_session_factory(db_engine)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
        yield
        db_engine.dispose()

    app = FastAPI(title=app_settings.app_name, lifespan=lifespan)
    app.state.settings = app_settings
    app.state.db_engine = db_engine
    app.state.session_factory = session_factory
    app.state.google_oauth_client = google_oauth_client or GoogleOAuthClient()
    app.state.llm_provider = llm_provider or create_llm_provider(app_settings)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    if app_settings.origin_verify_secret:
        expected_origin_secret = app_settings.origin_verify_secret

        @app.middleware("http")
        async def verify_origin_header(
            request: Request,
            call_next: Callable[[Request], Awaitable[Response]],
        ) -> Response:
            if request.url.path == "/health":
                return await call_next(request)
            provided_secret = request.headers.get("x-origin-verify", "")
            if not hmac.compare_digest(provided_secret, expected_origin_secret):
                return JSONResponse(
                    status_code=403,
                    content={"detail": "Forbidden"},
                )
            return await call_next(request)

    @app.get("/health", response_model=HealthResponse, tags=["health"])
    def health_check() -> HealthResponse:
        return HealthResponse(status="ok", service="flourish-api")

    app.include_router(auth_router)
    app.include_router(checkins_router)
    app.include_router(checkin_extraction_router)

    return app
