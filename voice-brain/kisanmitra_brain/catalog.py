"""Live Voqalize catalog client with 60s caching and safe defaults.

Reads voices and recognizer languages from https://app.voqalize.com/api/v1/catalog.get
so language/voice selection always matches what Voqalize serves right now.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass, field
from typing import Any

import httpx

CATALOG_URL = "https://app.voqalize.com/api/v1/catalog.get"
CACHE_TTL_SECONDS = 60.0
PREFERRED_VOICES = ("aurivox-1/aditya", "aurivox-1/ananya", "aurivox-1/priya")
TARGET_LANGUAGES = ("en", "hi", "mr")


@dataclass
class VoiceEntry:
    id: str
    display: str
    engine: str
    languages: list[str]
    locales: list[str]
    default_locale: str


@dataclass
class CatalogSnapshot:
    supported_languages: list[str] = field(default_factory=lambda: list(TARGET_LANGUAGES))
    voices: list[VoiceEntry] = field(default_factory=list)
    fetched_at: float = 0.0
    from_live: bool = False


_cached_snapshot: CatalogSnapshot | None = None


def _parse_catalog(data: dict[str, Any]) -> CatalogSnapshot:
    raw_langs = data.get("languages") or []
    stt_codes = {
        str(item.get("code", "")).lower()
        for item in raw_langs
        if isinstance(item, dict) and item.get("stt") is not False
    }
    supported = [code for code in TARGET_LANGUAGES if code in stt_codes] or list(TARGET_LANGUAGES)

    parsed_voices: list[VoiceEntry] = []
    for item in data.get("voices") or []:
        if not isinstance(item, dict):
            continue
        langs = [str(l).lower() for l in (item.get("languages") or [])]
        if not any(code in langs for code in supported):
            continue
        locales = [
            str(loc.get("locale"))
            for loc in (item.get("locales") or [])
            if isinstance(loc, dict) and loc.get("locale")
        ]
        parsed_voices.append(
            VoiceEntry(
                id=str(item.get("id") or item.get("name") or ""),
                display=str(item.get("display") or item.get("name") or ""),
                engine=str(item.get("engine") or ""),
                languages=langs,
                locales=locales,
                default_locale=str(item.get("default_locale") or ""),
            )
        )

    return CatalogSnapshot(
        supported_languages=supported,
        voices=parsed_voices,
        fetched_at=time.monotonic(),
        from_live=True,
    )


def default_voice_for_language(language: str, snapshot: CatalogSnapshot | None = None) -> str:
    """Choose the configured or best catalog voice that speaks `language`."""
    configured = os.environ.get("VOQALIZE_VOICE", "").strip()
    lang = language.split("-")[0].lower()

    if snapshot and snapshot.voices:
        if configured:
            for v in snapshot.voices:
                if v.id == configured and lang in v.languages:
                    return v.id
        for pref in PREFERRED_VOICES:
            for v in snapshot.voices:
                if v.id == pref and lang in v.languages:
                    return v.id
        for v in snapshot.voices:
            if lang in v.languages:
                return v.id

    return configured or PREFERRED_VOICES[0]


async def get_catalog_snapshot(*, force: bool = False) -> CatalogSnapshot:
    global _cached_snapshot
    now = time.monotonic()
    if (
        not force
        and _cached_snapshot is not None
        and (now - _cached_snapshot.fetched_at) < CACHE_TTL_SECONDS
    ):
        return _cached_snapshot

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(CATALOG_URL)
            resp.raise_for_status()
            payload = resp.json()
        snapshot = _parse_catalog(payload)
        _cached_snapshot = snapshot
        return snapshot
    except Exception:
        if _cached_snapshot is not None:
            return _cached_snapshot
        # Fallback verified against live catalog.get on 2027-01-01.
        return CatalogSnapshot(
            supported_languages=list(TARGET_LANGUAGES),
            voices=[
                VoiceEntry(
                    id="aurivox-1/aditya",
                    display="Aditya (male)",
                    engine="aurivox-1",
                    languages=["bn", "en", "gu", "hi", "kn", "mr", "pa", "ta", "te"],
                    locales=["bn-IN", "en-IN", "gu-IN", "hi-IN", "kn-IN", "mr-IN", "pa-IN", "ta-IN", "te-IN"],
                    default_locale="en-IN",
                ),
                VoiceEntry(
                    id="aurivox-1/ananya",
                    display="Ananya (female)",
                    engine="aurivox-1",
                    languages=["bn", "en", "gu", "hi", "mr", "or", "pa"],
                    locales=["bn-IN", "en-IN", "gu-IN", "hi-IN", "mr-IN", "or-IN", "pa-IN"],
                    default_locale="en-IN",
                ),
            ],
            fetched_at=now,
            from_live=False,
        )
