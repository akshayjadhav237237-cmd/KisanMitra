"""Typed Voqalize Actions (brain -> UI) and AppEvents (UI -> brain).

Voice speaks concise actionable guidance; detailed numbers, source dates,
satellite lag, uncertainty badges, and expert referrals are rendered in the
existing KisanMitra UI via these typed RTVI commands.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field
from voqalize.sdk import Action, AppEvent, AppEvents


class EvidenceItem(BaseModel):
    label: str
    value: str
    source: str
    date: str


class SourceItem(BaseModel):
    name: str
    date: str
    note: str | None = None
    validated_by: str | None = None


class ShowAdvisoryCard(Action, name="show_advisory_card"):
    """Display supporting facts for the spoken crop advisory in the KisanMitra UI."""

    crop: str
    district_name: str
    stage_name: str | None = None
    days_after_sowing: int | None = None
    language: Literal["en", "hi", "mr"]
    headline: str
    spoken_summary: str
    irrigation_decision: Literal["irrigate", "hold", "monitor"]
    spray_decision: Literal["safe", "caution", "avoid"]
    heavy_rain_alert: Literal["none", "watch", "alert"]
    timing_note: str
    next_48h_rain_mm: float | None = None
    max_rain_prob_48h: float | None = None
    max_wind_48h: float | None = None
    soil_category: str | None = None
    soil_trend: str | None = None
    soil_lag_days: int | None = None
    soil_lag_note: str | None = None
    reasons: list[str] = Field(default_factory=list)
    confidence: Literal["high", "medium", "low"]
    uncertainty_label: str
    sources: list[SourceItem] = Field(default_factory=list)
    referral_name: str = "Kisan Call Centre / Krishi Vigyan Kendra"
    referral_phone: str = "1800-180-1551"
    expert_confirm_note: str = ""
    is_demo: bool = False
    is_cached: bool = False
    used_fallback: bool = False
    fetched_at: str = ""


class ShowDataNotice(Action, name="show_data_notice"):
    """Display a structured notice for demo mode, missing data, safety referrals, or errors."""

    kind: Literal["demo", "missing_data", "provider_unavailable", "safety_referral", "info"]
    language: Literal["en", "hi", "mr"]
    title: str
    message: str
    referral_phone: str | None = None


class ShowFollowupPrompt(Action, name="show_followup_prompt"):
    """Highlight a focused follow-up question when required farm context is missing."""

    field: Literal["crop", "district", "sowing_date"]
    language: Literal["en", "hi", "mr"]
    question: str
    suggestions: list[str] = Field(default_factory=list)


# --- App -> Brain events (non-PII farm context only; never send names/phones/secrets) ---


class FarmContextUpdated(AppEvent, name="farm_context_updated"):
    crop: str | None = None
    district_id: str | None = None
    district_name: str | None = None
    lat: float | None = None
    lon: float | None = None
    sowing_date: str | None = None
    language: Literal["en", "hi", "mr"] | None = None
    demo_mode: bool = False


class LanguageSwitched(AppEvent, name="language_switched"):
    language: Literal["en", "hi", "mr"]
    voice: str | None = None


class DemoModeChanged(AppEvent, name="demo_mode_changed"):
    enabled: bool
    profile_id: str | None = None


EVENTS = AppEvents(FarmContextUpdated, LanguageSwitched, DemoModeChanged)
