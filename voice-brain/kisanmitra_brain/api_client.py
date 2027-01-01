"""Async HTTP client calling KisanMitra's existing deterministic Express APIs.

The voice brain never invents weather, soil moisture, or agronomic rules.
It calls /api/weather, /api/soil, /api/advisory, and /api/ask directly and
preserves source dates, satellite lag, caching flags, and uncertainty labels.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Any

import httpx


def _default_api_base() -> str:
    return os.environ.get("KISANMITRA_API_BASE_URL", "http://localhost:3001").rstrip("/")


@dataclass
class FarmApiError(Exception):
    service: str
    message: str
    status_code: int | None = None

    def __str__(self) -> str:
        return f"{self.service}: {self.message}"


class KisanMitraApiClient:
    """Thin typed wrapper over the existing KisanMitra Express endpoints."""

    def __init__(
        self,
        base_url: str | None = None,
        *,
        timeout: float = 12.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.base_url = (base_url or _default_api_base()).rstrip("/")
        self._timeout = timeout
        self._transport = transport

    def _client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(
            base_url=self.base_url,
            timeout=self._timeout,
            transport=self._transport,
            headers={"Accept": "application/json"},
        )

    async def get_weather(self, lat: float, lon: float) -> dict[str, Any]:
        # Round coordinates to 2 decimals to match KisanMitra privacy rule.
        r_lat = round(float(lat), 2)
        r_lon = round(float(lon), 2)
        try:
            async with self._client() as client:
                resp = await client.get("/api/weather", params={"lat": r_lat, "lon": r_lon})
                if resp.status_code >= 400:
                    detail = _extract_error(resp)
                    raise FarmApiError("weather", detail, resp.status_code)
                data = resp.json()
                if not isinstance(data, dict) or not data.get("days"):
                    raise FarmApiError("weather", "Empty forecast payload")
                return data
        except FarmApiError:
            raise
        except httpx.TimeoutException as exc:
            raise FarmApiError("weather", "Weather provider timed out") from exc
        except httpx.HTTPError as exc:
            raise FarmApiError("weather", "Weather provider unreachable") from exc

    async def get_soil(self, lat: float, lon: float) -> dict[str, Any]:
        r_lat = round(float(lat), 2)
        r_lon = round(float(lon), 2)
        try:
            async with self._client() as client:
                resp = await client.get("/api/soil", params={"lat": r_lat, "lon": r_lon})
                if resp.status_code >= 400:
                    detail = _extract_error(resp)
                    raise FarmApiError("soil", detail, resp.status_code)
                data = resp.json()
                if not isinstance(data, dict) or "category" not in data:
                    raise FarmApiError("soil", "Empty soil moisture payload")
                return data
        except FarmApiError:
            raise
        except httpx.TimeoutException as exc:
            raise FarmApiError("soil", "Soil moisture provider timed out") from exc
        except httpx.HTTPError as exc:
            raise FarmApiError("soil", "Soil moisture provider unreachable") from exc

    async def get_advisory(
        self,
        *,
        crop: str,
        sowing_date: str,
        weather: dict[str, Any],
        soil: dict[str, Any],
        language: str,
        district_name: str | None = None,
    ) -> dict[str, Any]:
        body: dict[str, Any] = {
            "crop": crop,
            "sowingDate": sowing_date,
            "weather": weather,
            "soil": soil,
            "language": language,
            # Real-time voice turns use deterministic rule output directly so
            # slow LLM rewrites never stall a live call.
            "deterministicOnly": True,
        }
        if district_name:
            body["districtName"] = district_name
        try:
            async with self._client() as client:
                resp = await client.post("/api/advisory", json=body)
                if resp.status_code >= 400:
                    detail = _extract_error(resp)
                    raise FarmApiError("advisory", detail, resp.status_code)
                data = resp.json()
                if not isinstance(data, dict) or "decisions" not in data:
                    raise FarmApiError("advisory", "Invalid advisory payload")
                return data
        except FarmApiError:
            raise
        except httpx.TimeoutException as exc:
            raise FarmApiError("advisory", "Advisory service timed out") from exc
        except httpx.HTTPError as exc:
            raise FarmApiError("advisory", "Advisory service unreachable") from exc

    async def ask(
        self,
        *,
        question: str,
        crop: str,
        language: str,
        sowing_date: str | None = None,
        weather: dict[str, Any] | None = None,
        soil: dict[str, Any] | None = None,
        district_name: str | None = None,
    ) -> dict[str, Any]:
        body: dict[str, Any] = {
            "question": question,
            "crop": crop,
            "language": language,
            "sowingDate": sowing_date,
            "weather": weather,
            "soil": soil,
            "districtName": district_name,
        }
        try:
            async with self._client() as client:
                resp = await client.post("/api/ask", json=body)
                if resp.status_code >= 400:
                    detail = _extract_error(resp)
                    raise FarmApiError("ask", detail, resp.status_code)
                data = resp.json()
                if not isinstance(data, dict) or not data.get("answer"):
                    raise FarmApiError("ask", "Empty ask response")
                return data
        except FarmApiError:
            raise
        except httpx.TimeoutException as exc:
            raise FarmApiError("ask", "Ask service timed out") from exc
        except httpx.HTTPError as exc:
            raise FarmApiError("ask", "Ask service unreachable") from exc


def _extract_error(resp: httpx.Response) -> str:
    try:
        body = resp.json()
        if isinstance(body, dict):
            err = body.get("error")
            if isinstance(err, str) and err:
                return err
            if isinstance(err, dict) and err.get("message"):
                return str(err["message"])
    except Exception:
        pass
    return f"HTTP {resp.status_code}"
