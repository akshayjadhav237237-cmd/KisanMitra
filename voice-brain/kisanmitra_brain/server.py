"""Multi-mode entrypoint for the KisanMitra self-hosted Voqalize voice brain.

Modes:
- cortex (local dev / outbound-only worker):
    Requires VOQALIZE_CORTEX_URL and VOQALIZE_AGENT_SECRET.
    Calls voqalize.sdk.serve(...) — no public URL or tunnel needed.
- inbound (production WSS hosting behind TLS):
    Requires VOQALIZE_AGENT_ID.
    Serves FastAPI + WebSocket /voice using voqalize.sdk.run_session(...).
- hybrid (Web Service hosts such as Render Free that require an open HTTP port):
    Serves FastAPI /health on $PORT AND runs outbound Cortex serve(...) in the
    lifespan background task so no inbound WSS route is needed.
    NOTE: On free web-service tiers that sleep after inactivity, the Cortex
    connection drops when the container sleeps and is NOT guaranteed always-on.
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import os
import sys
from collections.abc import AsyncIterator

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket
from loguru import logger
from starlette.websockets import WebSocketDisconnect
from voqalize.sdk import SessionRejected, configure_logging, run_session, serve

from .brain import KisanMitraBrain

load_dotenv()


class _WsChannel:
    """Adapts a FastAPI WebSocket to Voqalize SDK's Channel protocol."""

    def __init__(self, ws: WebSocket) -> None:
        self._ws = ws

    async def send(self, data: bytes) -> None:
        await self._ws.send_bytes(data)

    async def recv(self) -> bytes:
        return await self._ws.receive_bytes()


def create_app(*, run_cortex_bg: bool = False) -> FastAPI:
    state: dict[str, object] = {"cortex_running": False, "cortex_error": None}

    @contextlib.asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        task: asyncio.Task[None] | None = None
        if run_cortex_bg:
            cortex_url = os.environ.get("VOQALIZE_CORTEX_URL", "").strip()
            api_key = os.environ.get("VOQALIZE_AGENT_SECRET", "").strip()
            if cortex_url and api_key:
                configure_logging()

                async def _bg() -> None:
                    state["cortex_running"] = True
                    try:
                        await serve(
                            KisanMitraBrain,
                            version=os.environ.get("KISANMITRA_BRAIN_VERSION", "1.0.0"),
                            cortex_url=cortex_url,
                            api_key=api_key,
                        )
                    except asyncio.CancelledError:
                        raise
                    except Exception as exc:
                        state["cortex_error"] = type(exc).__name__
                        logger.error("Cortex background loop stopped: {}", type(exc).__name__)
                    finally:
                        state["cortex_running"] = False

                task = asyncio.create_task(_bg())
            else:
                state["cortex_error"] = "missing_cortex_credentials"
                logger.warning("Hybrid mode started without VOQALIZE_CORTEX_URL or VOQALIZE_AGENT_SECRET.")
        try:
            yield
        finally:
            if task is not None:
                task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await task

    app = FastAPI(title="KisanMitra Voqalize Voice Brain", version="1.0.0", lifespan=lifespan)

    @app.get("/health")
    async def health() -> dict[str, object]:
        mode = "hybrid" if run_cortex_bg else "inbound"
        return {
            "ok": True,
            "service": "kisanmitra-voqalize-brain",
            "mode": mode,
            "cortexRunning": bool(state["cortex_running"]),
            "cortexError": state["cortex_error"],
            "hasExpectAgent": bool(os.environ.get("VOQALIZE_AGENT_ID", "").strip()),
            "apiBaseConfigured": bool(os.environ.get("KISANMITRA_API_BASE_URL", "").strip()),
        }

    @app.websocket("/voice")
    async def voice(ws: WebSocket, session_id: str) -> None:
        expect_agent = os.environ.get("VOQALIZE_AGENT_ID", "").strip()
        if not expect_agent:
            await ws.close(code=1011)
            return

        await ws.accept()
        try:
            await run_session(
                _WsChannel(ws),
                brain=KisanMitraBrain,
                session_id=session_id,
                token=ws.headers.get("authorization"),
                expect_agent=expect_agent,
            )
        except SessionRejected:
            await ws.close(code=4000)
        except WebSocketDisconnect:
            pass
        except Exception:
            with contextlib.suppress(Exception):
                await ws.close(code=1011)

    return app


app = create_app(run_cortex_bg=os.environ.get("BRAIN_MODE", "cortex").strip().lower() == "hybrid")


async def _run_cortex() -> None:
    cortex_url = os.environ.get("VOQALIZE_CORTEX_URL", "").strip()
    api_key = os.environ.get("VOQALIZE_AGENT_SECRET", "").strip()
    if not cortex_url or not api_key:
        print(
            "Missing VOQALIZE_CORTEX_URL or VOQALIZE_AGENT_SECRET. "
            "Run create_agent_credentials via Voqalize MCP first.",
            file=sys.stderr,
        )
        raise SystemExit(1)

    configure_logging()
    await serve(
        KisanMitraBrain,
        version=os.environ.get("KISANMITRA_BRAIN_VERSION", "1.0.0"),
        cortex_url=cortex_url,
        api_key=api_key,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Run KisanMitra Voqalize Voice Brain")
    parser.add_argument(
        "--mode",
        choices=("cortex", "inbound", "hybrid"),
        default=os.environ.get("BRAIN_MODE", "cortex"),
    )
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8080")))
    args = parser.parse_args()

    if args.mode == "cortex":
        asyncio.run(_run_cortex())
    else:
        os.environ["BRAIN_MODE"] = args.mode
        import uvicorn

        uvicorn.run("kisanmitra_brain.server:app", host=args.host, port=args.port, reload=False)


if __name__ == "__main__":
    main()
