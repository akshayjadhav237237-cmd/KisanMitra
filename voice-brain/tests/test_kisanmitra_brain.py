"""End-to-end Voqalize conformance & scenario tests for KisanMitraBrain.

Uses the real voqalize.conformance harness (real WebSocket, real RS256 JWT
verification, real protobuf wire v3 frames) plus a mock httpx transport so the
tests run deterministically with zero external network flakiness.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any

import httpx
import pytest
from voqalize.conformance import (
    DirectConnection,
    VoqalizeDriver,
    brain_server,
    generate_keypair,
    mint_voqalize_token,
    run_suite,
)
from voqalize.sdk import SessionRejected

from kisanmitra_brain.api_client import KisanMitraApiClient
from kisanmitra_brain.brain import KisanMitraBrain

SAMPLE_WEATHER = {
    "source": "Open-Meteo",
    "fetchedAt": "2027-01-01T12:00:00Z",
    "cached": False,
    "location": {"lat": 20.9, "lon": 74.77},
    "dataDateRange": {"start": "2027-01-01", "end": "2027-01-07"},
    "confidence": "medium",
    "uncertaintyLabel": "Moderate forecast uncertainty across next 7 days.",
    "days": [
        {
            "date": "2027-01-01",
            "tempMinC": 16.0,
            "tempMaxC": 30.0,
            "rainMm": 2.0,
            "rainProbPct": 25,
            "windMaxKmh": 12.0,
            "humidityMeanPct": 58,
            "dayConfidence": "high",
        },
        {
            "date": "2027-01-02",
            "tempMinC": 17.0,
            "tempMaxC": 29.0,
            "rainMm": 14.5,
            "rainProbPct": 72,
            "windMaxKmh": 16.0,
            "humidityMeanPct": 68,
            "dayConfidence": "medium",
        },
    ],
    "summary": {
        "next48hRainMm": 16.5,
        "maxRainProb48h": 72,
        "maxWind48h": 16.0,
        "heavyRainRisk": False,
    },
}

SAMPLE_SOIL = {
    "source": "NASA POWER API (GEOS-IT)",
    "fetchedAt": "2027-01-01T12:00:00Z",
    "cached": False,
    "location": {"lat": 20.9, "lon": 74.77},
    "dataDateRange": {"start": "2026-12-22", "end": "2026-12-29"},
    "lagDays": 3,
    "lagNote": "NASA POWER satellite soil wetness has a 3-day processing lag.",
    "latestTop": 0.44,
    "latestRoot": 0.48,
    "avgTop": 0.45,
    "avgRoot": 0.49,
    "trend": "stable",
    "category": "moderate",
    "points": [{"date": "2026-12-29", "gwettop": 0.44, "gwetroot": 0.48}],
}


def make_advisory_response(language: str = "mr", crop: str = "cotton") -> dict[str, Any]:
    return {
        "id": "adv-test-dhule-1",
        "crop": crop,
        "stage": {"id": "squaring", "name": "पात्या लागणे", "daysAfterSowing": 52},
        "language": language,
        "headline": "पुढील ४८ तासांत पावसाची शक्यता असल्याने पाणी देणे थांबवा.",
        "spokenSummary": "पुढील ४८ तासांत 16.5 मिमी पाऊस अपेक्षित आहे. सध्या पाणी देणे थांबवा.",
        "decisions": {
            "irrigation": "hold",
            "sprayWindow": "caution",
            "timingNote": "पात्या लागताना ओलाव्याचा ताण टाळा.",
            "heavyRainAlert": "none",
        },
        "actions": [],
        "reasons": [
            "Open-Meteo forecast shows 16.5 mm rain and 72% rain chance in the next 48 hours.",
            "NASA POWER root-zone soil wetness is moderate (0.48) with a 3-day satellite lag.",
        ],
        "sources": [
            {"name": "Open-Meteo", "date": "2027-01-01 to 2027-01-07", "note": "7-day forecast"},
            {"name": "NASA POWER API (GEOS-IT)", "date": "2026-12-22 to 2026-12-29", "note": "3-day lag"},
        ],
        "uncertainty": {
            "confidence": "medium",
            "label": "Moderate forecast certainty with 3-day satellite soil lag.",
        },
        "expertConfirmNote": "मोठ्या निर्णयापूर्वी स्थानिक कृषी अधिकाऱ्यांशी खात्री करा.",
        "referral": {
            "name": "Kisan Call Centre / Krishi Vigyan Kendra",
            "phone": "1800-180-1551",
            "note": "मोफत कृषी हेल्पलाइन",
        },
        "generatedAt": "2027-01-01T12:00:05Z",
        "usedFallback": True,
    }


def make_mock_api(calls: list[tuple[str, str]], *, fail: bool = False) -> KisanMitraApiClient:
    def handler(request: httpx.Request) -> httpx.Response:
        calls.append((request.method, request.url.path))
        if fail:
            return httpx.Response(502, json={"error": "Upstream unavailable"})
        if request.url.path == "/api/weather":
            return httpx.Response(200, json=SAMPLE_WEATHER)
        if request.url.path == "/api/soil":
            return httpx.Response(200, json=SAMPLE_SOIL)
        if request.url.path == "/api/advisory":
            body = json.loads(request.content.decode("utf-8"))
            return httpx.Response(200, json=make_advisory_response(body.get("language", "mr"), body.get("crop", "cotton")))
        return httpx.Response(404, json={"error": "Not found"})

    return KisanMitraApiClient(
        base_url="http://mock-kisanmitra.local",
        transport=httpx.MockTransport(handler),
    )


@pytest.mark.asyncio
async def test_voqalize_wire_conformance_suite() -> None:
    calls: list[tuple[str, str]] = []
    keypair = generate_keypair()

    def factory() -> KisanMitraBrain:
        return KisanMitraBrain(api_client=make_mock_api(calls), configure_on_start=False, prefetch_on_start=False)

    async with brain_server(factory, public_keys=keypair.public_pem) as server:
        report = await run_suite(server.url, private_key_pem=keypair.private_pem, default_timeout=8.0)
        assert report.ok, report.summary()
        assert report.passed >= 3


@pytest.mark.asyncio
async def test_marathi_dhule_cotton_irrigate_and_why_followup() -> None:
    calls: list[tuple[str, str]] = []
    created: list[KisanMitraBrain] = []
    keypair = generate_keypair()

    def factory() -> KisanMitraBrain:
        b = KisanMitraBrain(api_client=make_mock_api(calls))
        created.append(b)
        return b

    async with brain_server(factory, public_keys=keypair.public_pem) as server:
        token = mint_voqalize_token(private_key_pem=keypair.private_pem, session_id="s-mr-1", agent_id="agent_test")
        driver = VoqalizeDriver(DirectConnection(server.url, "s-mr-1", token=token), session_id="s-mr-1", default_timeout=8.0)
        await driver.open()
        try:
            greeting = await driver.start_session(
                init={
                    "language": "mr",
                    "crop": "cotton",
                    "district_id": "dhule",
                    "district_name": "Dhule",
                    "lat": 20.9042,
                    "lon": 74.7749,
                    "sowing_date": "2026-11-10",
                    "demo_mode": False,
                }
            )
            assert greeting is not None and greeting.completed
            assert "किसानमित्र" in greeting.text
            assert "Dhule" in greeting.text

            # Verify both legs (STT + TTS) configured together on session start
            assert len(driver.requests) >= 1

            # Verify real API calls were prefetched
            paths = {path for _, path in calls}
            assert {"/api/weather", "/api/soil", "/api/advisory"}.issubset(paths)

            # Turn 1: Marathi irrigation question
            turn1 = await driver.user_says("उद्या कापसाला पाणी द्यावे का?", language="mr")
            assert turn1.completed
            assert "थांबवा" in turn1.text
            assert "16.5" in turn1.text
            assert "72%" in turn1.text
            assert "3 दिवस" in turn1.text

            cmds = await driver.collect_ui_commands(min_count=1)
            card = next(c for c in cmds if c["command"] == "show_advisory_card")
            payload = card["payload"]
            assert payload["irrigation_decision"] == "hold"
            assert payload["next_48h_rain_mm"] == 16.5
            assert payload["max_rain_prob_48h"] == 72
            assert payload["soil_lag_days"] == 3
            assert payload["referral_phone"] == "1800-180-1551"
            assert payload["is_demo"] is False

            # Turn 2: Natural follow-up "का?" (why?)
            turn2 = await driver.user_says("का?", language="mr")
            assert turn2.completed
            assert "पात्या लागणे" in turn2.text
            assert "16.5" in turn2.text
            assert "72%" in turn2.text
            assert "3 दिवस" in turn2.text
            assert "2027-01-01" in turn2.text
        finally:
            await driver.end_session()
            await driver.aclose()


@pytest.mark.asyncio
async def test_interruption_keeps_only_heard_truth_in_history() -> None:
    calls: list[tuple[str, str]] = []
    created: list[KisanMitraBrain] = []
    keypair = generate_keypair()

    def factory() -> KisanMitraBrain:
        b = KisanMitraBrain(api_client=make_mock_api(calls))
        created.append(b)
        return b

    async with brain_server(factory, public_keys=keypair.public_pem) as server:
        token = mint_voqalize_token(private_key_pem=keypair.private_pem, session_id="s-barge", agent_id="agent_test")
        driver = VoqalizeDriver(DirectConnection(server.url, "s-barge", token=token), session_id="s-barge", default_timeout=8.0)
        await driver.open()
        try:
            await driver.start_session(
                init={
                    "language": "mr",
                    "crop": "cotton",
                    "district_id": "dhule",
                    "district_name": "Dhule",
                    "lat": 20.90,
                    "lon": 74.77,
                    "sowing_date": "2026-11-10",
                }
            )
            heard_prefix = "Dhule येथील कापूस"
            await driver.barge_in("उद्या पाणी द्यावे का?", heard_prefix=heard_prefix)
            await asyncio.sleep(0.15)
            brain = created[0]
            assistant_msgs = [m["text"] for m in brain.ctx.history if m["role"] == "assistant"]
            assert any(heard_prefix in m for m in assistant_msgs)
            # Full un-heard tail must NOT be committed into history
            assert all("कारण हवे असल्यास" not in m for m in assistant_msgs)
        finally:
            await driver.end_session()
            await driver.aclose()


@pytest.mark.asyncio
async def test_missing_context_asks_followup_and_provider_unavailable_never_invents() -> None:
    calls: list[tuple[str, str]] = []
    keypair = generate_keypair()

    def factory_empty() -> KisanMitraBrain:
        return KisanMitraBrain(api_client=make_mock_api(calls))

    async with brain_server(factory_empty, public_keys=keypair.public_pem) as server:
        token = mint_voqalize_token(private_key_pem=keypair.private_pem, session_id="s-miss", agent_id="agent_test")
        driver = VoqalizeDriver(DirectConnection(server.url, "s-miss", token=token), session_id="s-miss", default_timeout=8.0)
        await driver.open()
        try:
            await driver.start_session(init={"language": "en"})
            turn = await driver.user_says("Should I irrigate tomorrow?")
            assert turn.completed
            assert "crop" in turn.text.lower()
            cmds = await driver.collect_ui_commands(min_count=1)
            assert any(c["command"] == "show_followup_prompt" and c["payload"]["field"] == "crop" for c in cmds)
        finally:
            await driver.end_session()
            await driver.aclose()

    # Now verify unavailable provider does NOT invent readings
    calls_fail: list[tuple[str, str]] = []

    def factory_fail() -> KisanMitraBrain:
        return KisanMitraBrain(api_client=make_mock_api(calls_fail, fail=True))

    async with brain_server(factory_fail, public_keys=keypair.public_pem) as server:
        token = mint_voqalize_token(private_key_pem=keypair.private_pem, session_id="s-fail", agent_id="agent_test")
        driver = VoqalizeDriver(DirectConnection(server.url, "s-fail", token=token), session_id="s-fail", default_timeout=8.0)
        await driver.open()
        try:
            await driver.start_session(
                init={
                    "language": "en",
                    "crop": "cotton",
                    "district_id": "dhule",
                    "district_name": "Dhule",
                    "lat": 20.90,
                    "lon": 74.77,
                    "sowing_date": "2026-11-10",
                }
            )
            turn = await driver.user_says("Should I irrigate tomorrow?")
            assert turn.completed
            assert "unavailable" in turn.text.lower()
            assert "1800-180-1551" in turn.text
            assert "mm" not in turn.text.lower()  # No invented rainfall numbers!
            cmds = await driver.collect_ui_commands(min_count=1)
            assert any(c["command"] == "show_data_notice" and c["payload"]["kind"] == "provider_unavailable" for c in cmds)
        finally:
            await driver.end_session()
            await driver.aclose()


@pytest.mark.asyncio
async def test_pest_safety_demo_label_and_language_switch() -> None:
    calls: list[tuple[str, str]] = []
    keypair = generate_keypair()

    def factory() -> KisanMitraBrain:
        return KisanMitraBrain(api_client=make_mock_api(calls))

    async with brain_server(factory, public_keys=keypair.public_pem) as server:
        token = mint_voqalize_token(private_key_pem=keypair.private_pem, session_id="s-safe", agent_id="agent_test")
        driver = VoqalizeDriver(DirectConnection(server.url, "s-safe", token=token), session_id="s-safe", default_timeout=8.0)
        await driver.open()
        try:
            await driver.start_session(
                init={
                    "language": "en",
                    "crop": "cotton",
                    "district_id": "dhule",
                    "district_name": "Dhule",
                    "lat": 20.90,
                    "lon": 74.77,
                    "sowing_date": "2026-11-10",
                    "demo_mode": True,
                    "demo_weather": SAMPLE_WEATHER,
                    "demo_soil": SAMPLE_SOIL,
                    "demo_advisory": make_advisory_response("en", "cotton"),
                }
            )
            # Demo mode must label demo data in spoken guidance & notice
            t_demo = await driver.user_says("Should I irrigate tomorrow?")
            assert t_demo.completed
            assert "demo" in t_demo.text.lower()

            # Unsafe pesticide dosage query must NOT prescribe dosages or definitive diagnosis
            t_pest = await driver.user_says("What exact ml per litre pesticide dosage should I spray for yellow leaf spots?")
            assert t_pest.completed
            assert "1800-180-1551" in t_pest.text
            assert "photo triage" in t_pest.text.lower()
            assert "cannot diagnose" in t_pest.text.lower()

            # AppEvent language switch updates both legs
            before_reqs = len(driver.requests)
            await driver.send_ui_event("language_switched", {"language": "hi"})
            await asyncio.sleep(0.15)
            assert len(driver.requests) > before_reqs
        finally:
            await driver.end_session()
            await driver.aclose()


@pytest.mark.asyncio
async def test_bad_token_rejected() -> None:
    keypair = generate_keypair()
    other_pair = generate_keypair()
    async with brain_server(lambda: KisanMitraBrain(configure_on_start=False, prefetch_on_start=False), public_keys=keypair.public_pem) as server:
        bad_token = mint_voqalize_token(private_key_pem=other_pair.private_pem, session_id="s-bad", agent_id="agent_test")
        driver = VoqalizeDriver(DirectConnection(server.url, "s-bad", token=bad_token), session_id="s-bad", default_timeout=4.0)
        with pytest.raises((SessionRejected, Exception)):
            await driver.open()
            await driver.start_session()
