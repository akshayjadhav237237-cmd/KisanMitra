"""Voqalize Brain subclass implementing real-time KisanMitra voice conversations.

Key Voqalize engineering rules implemented here:
- Both `stt` and `tts` legs are always configured together in `Config`.
- `on_session_start` reads non-PII `session.init` and prefetches weather/soil/advisory
  so turns respond fast without blocking on cold reads inside speech generation.
- `greet` returns a fixed template string (no LLM latency).
- `on_finalize` writes strictly `fin.heard` (heard truth) into history, never what was
  generated; unheard units are dropped so interrupted speech never corrupts follow-ups.
- `on_rtvi` folds typed AppEvents into state without speaking.
- Detailed facts are dispatched via typed `Action`s (`show_advisory_card`,
  `show_data_notice`, `show_followup_prompt`) while voice stays concise.
- Demo data is only used when `demo_mode` is explicitly enabled and is labelled.
"""

from __future__ import annotations

import asyncio
import re
from collections import deque
from collections.abc import AsyncGenerator
from typing import Any

from loguru import logger
from voqalize.sdk import (
    Brain,
    Error,
    Finalize,
    RequestRejected,
    RTVIMessage,
    Session,
    Speech,
    SpeechChunk,
    SpeechEnd,
    SpeechStart,
    UserIdle,
    UserMessage,
)
from voqalize.sdk.wire import Config, IdleConfig, RedialConfig, SttConfig, TtsConfig

from .actions import (
    EVENTS,
    DemoModeChanged,
    FarmContextUpdated,
    LanguageSwitched,
    ShowDataNotice,
)
from .advisor import (
    KNOWN_DISTRICTS,
    FarmContext,
    Lang,
    build_greeting,
    build_idle_prompt,
    extract_crop,
    extract_district,
    extract_sowing_date,
    normalize_lang,
    plan_turn,
)
from .api_client import FarmApiError, KisanMitraApiClient
from .catalog import default_voice_for_language, get_catalog_snapshot

IDLE_TIMEOUT_MS = 25000


class KisanMitraBrain(Brain):
    """Self-hosted KisanMitra farming voice brain speaking Voqalize wire v3."""

    def __init__(
        self,
        *,
        api_client: KisanMitraApiClient | None = None,
        configure_on_start: bool = True,
        prefetch_on_start: bool = True,
    ) -> None:
        self._api = api_client or KisanMitraApiClient()
        self._configure_on_start = configure_on_start
        self._prefetch_on_start = prefetch_on_start
        self.ctx = FarmContext()
        # Units opened, oldest first. One on_finalize arrives for each.
        self._awaiting: deque[dict[str, str]] = deque()
        self._bg_tasks: set[asyncio.Task[Any]] = set()
        self._data_dirty = True

    def _track_task(self, coro: Any) -> None:
        task = asyncio.create_task(coro)
        self._bg_tasks.add(task)
        task.add_done_callback(self._bg_tasks.discard)

    def _apply_init(self, init: dict[str, Any]) -> None:
        lang = normalize_lang(str(init.get("language") or "en"))
        self.ctx.language = lang
        if isinstance(init.get("voice"), str) and init["voice"].strip():
            self.ctx.voice = init["voice"].strip()
        if isinstance(init.get("crop"), str) and init["crop"].strip():
            self.ctx.crop = init["crop"].strip().lower()
        if isinstance(init.get("district_id"), str) and init["district_id"].strip():
            dist_id = init["district_id"].strip().lower()
            self.ctx.district_id = dist_id
            if dist_id in KNOWN_DISTRICTS and not init.get("district_name"):
                name, lat, lon = KNOWN_DISTRICTS[dist_id]
                self.ctx.district_name = name
                self.ctx.lat = lat
                self.ctx.lon = lon
        if isinstance(init.get("district_name"), str) and init["district_name"].strip():
            self.ctx.district_name = init["district_name"].strip()
        if _is_num(init.get("lat")):
            self.ctx.lat = round(float(init["lat"]), 2)
        if _is_num(init.get("lon")):
            self.ctx.lon = round(float(init["lon"]), 2)
        if isinstance(init.get("sowing_date"), str) and init["sowing_date"].strip():
            self.ctx.sowing_date = init["sowing_date"].strip()
        self.ctx.demo_mode = bool(init.get("demo_mode", False))

        # Allow pre-seeded demo payloads ONLY when demo_mode is explicitly True.
        if self.ctx.demo_mode:
            if isinstance(init.get("demo_weather"), dict):
                self.ctx.weather = {**init["demo_weather"], "isDemo": True}
            if isinstance(init.get("demo_soil"), dict):
                self.ctx.soil = {**init["demo_soil"], "isDemo": True}
            if isinstance(init.get("demo_advisory"), dict):
                self.ctx.advisory = {**init["demo_advisory"], "isDemo": True}
            if self.ctx.weather and self.ctx.soil and self.ctx.advisory:
                self._data_dirty = False

    async def _configure_language(self, session: Session, lang: Lang, voice: str | None = None) -> None:
        snapshot = await get_catalog_snapshot()
        chosen_voice = voice.strip() if voice and voice.strip() else default_voice_for_language(lang, snapshot)
        self.ctx.language = lang
        self.ctx.voice = chosen_voice
        try:
            await session.configure(
                Config(
                    stt=SttConfig(languages=(lang,)),
                    tts=TtsConfig(language=lang, voice=chosen_voice),
                    idle=IdleConfig(timeout_ms=IDLE_TIMEOUT_MS),
                )
            )
        except RequestRejected as exc:
            logger.warning("Voqalize rejected language config ({}): {}", exc.code, exc.detail)

    async def _refresh_farm_data(self, *, force: bool = False) -> None:
        """Fetch live weather, soil, and deterministic advisory from Express APIs."""
        if self.ctx.demo_mode:
            if self.ctx.weather and self.ctx.soil and self.ctx.advisory:
                self._data_dirty = False
                self.ctx.last_error = None
            return

        if not force and not self._data_dirty and self.ctx.advisory is not None:
            return

        if not (self.ctx.crop and self.ctx.lat is not None and self.ctx.lon is not None and self.ctx.sowing_date):
            return

        try:
            weather, soil = await asyncio.gather(
                self._api.get_weather(self.ctx.lat, self.ctx.lon),
                self._api.get_soil(self.ctx.lat, self.ctx.lon),
            )
            self.ctx.weather = weather
            self.ctx.soil = soil
            advisory = await self._api.get_advisory(
                crop=self.ctx.crop,
                sowing_date=self.ctx.sowing_date,
                weather=weather,
                soil=soil,
                language=self.ctx.language,
                district_name=self.ctx.district_name,
            )
            self.ctx.advisory = advisory
            self.ctx.last_error = None
            self._data_dirty = False
        except FarmApiError as exc:
            logger.warning("Farm API fetch failed ({}): {}", exc.service, exc.message)
            self.ctx.last_error = f"{exc.service}: {exc.message}"
        except Exception as exc:
            logger.warning("Unexpected farm API error: {}", type(exc).__name__)
            self.ctx.last_error = "provider_unavailable"

    async def on_session_start(self, session: Session) -> None:
        self._apply_init(session.init or {})
        logger.info(
            "KisanMitra session started (lang={}, crop={}, district={}, demo={})",
            self.ctx.language,
            self.ctx.crop or "unset",
            self.ctx.district_name or "unset",
            self.ctx.demo_mode,
        )

        if self._configure_on_start:
            await self._configure_language(session, self.ctx.language, self.ctx.voice)
            if session.can_redial:
                try:
                    await session.configure(Config(redial=RedialConfig(enabled=True)))
                except RequestRejected as exc:
                    logger.warning("Redial config rejected: {}", exc.detail)

        if self._prefetch_on_start:
            await self._refresh_farm_data()

    async def greet(self, session: Session) -> str | None:
        if self.ctx.demo_mode:
            session.dispatch(
                ShowDataNotice(
                    kind="demo",
                    language=self.ctx.language,
                    title={"mr": "डेमो मोड", "hi": "डेमो मोड", "en": "Demo Mode"}[self.ctx.language],
                    message={
                        "mr": "ही नमुना डेमो माहिती आहे — प्रत्यक्ष शेतातील मोजमाप नाही.",
                        "hi": "यह नमूना डेमो डेटा है — आपके असली खेत का माप नहीं।",
                        "en": "Showing sample demo data — not live field measurements.",
                    }[self.ctx.language],
                )
            )
        return build_greeting(self.ctx)

    async def _fold_slots_from_text(self, text: str) -> None:
        """Extract explicit crop/district/sowing date slots spoken by the farmer."""
        found_crop = extract_crop(text)
        found_dist = extract_district(text)
        found_date = extract_sowing_date(text)

        changed = False
        if found_crop and found_crop != self.ctx.crop:
            self.ctx.crop = found_crop
            changed = True
        if found_dist:
            dist_id, name, lat, lon = found_dist
            if dist_id != self.ctx.district_id:
                self.ctx.district_id = dist_id
                self.ctx.district_name = name
                self.ctx.lat = lat
                self.ctx.lon = lon
                changed = True
        if found_date and found_date != self.ctx.sowing_date:
            self.ctx.sowing_date = found_date
            changed = True

        if changed:
            self._data_dirty = True

    def _record_user_turn(self, text: str) -> None:
        if self.ctx.history and self.ctx.history[-1]["role"] == "user":
            self.ctx.history[-1]["text"] += " " + text
        else:
            self.ctx.history.append({"role": "user", "text": text})

    async def on_user_message(self, session: Session, msg: UserMessage) -> AsyncGenerator[Speech, None]:
        text = (msg.text or "").strip()
        if not text:
            return

        self._record_user_turn(text)
        await self._fold_slots_from_text(text)

        # Ensure live farm data is ready before planning a grounded answer.
        if self._data_dirty and not self.ctx.demo_mode:
            await self._refresh_farm_data()

        plan = plan_turn(self.ctx, text)
        if plan.topic:
            self.ctx.last_topic = plan.topic

        if plan.advisory_card is not None:
            session.dispatch(plan.advisory_card)
        if plan.notice is not None:
            session.dispatch(plan.notice)
        if plan.followup is not None:
            session.dispatch(plan.followup)

        if plan.switch_language and plan.switch_language != self.ctx.language:
            new_lang = plan.switch_language
            self._track_task(self._switch_and_refresh(session, new_lang))

        unit = {"role": "assistant", "text": ""}
        self.ctx.history.append(unit)
        self._awaiting.append(unit)

        yield SpeechStart()
        for chunk in _chunk_sentences(plan.spoken_text):
            unit["text"] += chunk
            yield SpeechChunk(chunk)
        yield SpeechEnd()

        if plan.should_end:
            session.end(reason="user_said_goodbye")

    async def _switch_and_refresh(self, session: Session, new_lang: Lang) -> None:
        await self._configure_language(session, new_lang)
        self._data_dirty = True
        await self._refresh_farm_data(force=True)

    async def on_user_idle(self, session: Session, idle: UserIdle) -> AsyncGenerator[Speech, None]:
        if idle.level > 1:
            return
        line = build_idle_prompt(self.ctx)
        unit = {"role": "assistant", "text": line}
        self.ctx.history.append(unit)
        self._awaiting.append(unit)
        yield SpeechStart()
        yield SpeechChunk(line)
        yield SpeechEnd()

    async def on_finalize(self, session: Session, fin: Finalize) -> None:
        if not self._awaiting:
            # First finalize with empty queue is the greeting.
            if fin.heard:
                self.ctx.history.append({"role": "assistant", "text": fin.heard})
            return

        unit = self._awaiting.popleft()
        if fin.heard:
            unit["text"] = fin.heard
        else:
            # Unheard unit leaves history so future turns never reference unheard advice.
            self.ctx.history = [item for item in self.ctx.history if item is not unit]

    async def on_rtvi(self, session: Session, msg: RTVIMessage) -> None:
        event = EVENTS.parse(msg)
        if event is None:
            return

        if isinstance(event, FarmContextUpdated):
            changed = False
            if event.crop and event.crop.lower() != self.ctx.crop:
                self.ctx.crop = event.crop.lower()
                changed = True
            if event.district_id and event.district_id != self.ctx.district_id:
                self.ctx.district_id = event.district_id
                changed = True
            if event.district_name and event.district_name != self.ctx.district_name:
                self.ctx.district_name = event.district_name
                changed = True
            if event.lat is not None and event.lon is not None:
                r_lat = round(float(event.lat), 2)
                r_lon = round(float(event.lon), 2)
                if r_lat != self.ctx.lat or r_lon != self.ctx.lon:
                    self.ctx.lat = r_lat
                    self.ctx.lon = r_lon
                    changed = True
            if event.sowing_date and event.sowing_date != self.ctx.sowing_date:
                self.ctx.sowing_date = event.sowing_date
                changed = True
            if event.demo_mode != self.ctx.demo_mode:
                self.ctx.demo_mode = event.demo_mode
                changed = True
            if event.language and event.language != self.ctx.language:
                self._track_task(self._switch_and_refresh(session, event.language))
            elif changed:
                self._data_dirty = True
                if not self.ctx.demo_mode:
                    self._track_task(self._refresh_farm_data(force=True))

        elif isinstance(event, LanguageSwitched):
            self._track_task(self._configure_language(session, event.language, event.voice))
            self._data_dirty = True
            if not self.ctx.demo_mode:
                self._track_task(self._refresh_farm_data(force=True))

        elif isinstance(event, DemoModeChanged):
            self.ctx.demo_mode = event.enabled
            self._data_dirty = True
            if not event.enabled:
                self.ctx.weather = None
                self.ctx.soil = None
                self.ctx.advisory = None
                self._track_task(self._refresh_farm_data(force=True))

    async def on_error(self, session: Session, error: Error) -> None:
        logger.warning("Voqalize wire error ({}): {}", error.code, error.message)

    async def on_session_end(self, session: Session) -> None:
        for task in list(self._bg_tasks):
            task.cancel()
        self._bg_tasks.clear()
        logger.info("KisanMitra session ended (turns={})", len(self.ctx.history))


def _chunk_sentences(text: str) -> list[str]:
    clean = text.strip()
    if not clean:
        return []
    # Split only at sentence boundaries followed by whitespace so decimals (16.5) stay intact.
    parts = [p for p in re.split(r"(?<=[।?!.])\s+", clean) if p]
    if not parts:
        return [clean]
    return [p + (" " if idx < len(parts) - 1 else "") for idx, p in enumerate(parts)]


def _is_num(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool)
