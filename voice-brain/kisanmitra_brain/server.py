"""Dual-mode entrypoint for the KisanMitra self-hosted Voqalize voice brain.

Modes:
- cortex (default for local dev & outbound-only hosting):
    Requires VOQALIZE_CORTEX_URL and VOQALIZE_AGENT_SECRET.
    Calls voqalize.sdk.serve(...) — no public URL or tunnel needed.
- inbound (for production WSS hosting behind TLS):
    Requires VOQALIZE_AGENT_ID.
    Serves FastAPI + WebSocket /voice using voqalize.sdk.run_session(...).
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import os
import sys

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket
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


def create_app() -> FastAPI:
    app = FastAPI(title="KisanMitra Voqalize Voice Brain", version="1.0.0")

    @app.get("/health")
    async def health() -> dict[str, object]:
        return {
            "ok": True,
            "service": "kisanmitra-voqalize-brain",
            "mode": "inbound",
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


app = create_app()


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
    parser.add_argument("--mode", choices=("cortex", "inbound"), default=os.environ.get("BRAIN_MODE", "cortex"))
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8080")))
    args = parser.parse_args()

    if args.mode == "cortex":
        asyncio.run(_run_cortex())
    else:
        import uvicorn

        uvicorn.run("kisanmitra_brain.server:app", host=args.host, port=args.port, reload=False)


if __name__ == "__main__":
    main()
