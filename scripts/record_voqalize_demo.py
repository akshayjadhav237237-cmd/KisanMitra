"""Captures real frames from the live KisanMitra × Voqalize production app and
assembles a crisp H.264 walkthrough MP4 via system ffmpeg.

NOTE: Headless Chrome drives the real Voqalize WebRTC session via `sendText`
and cannot record human microphone speech or WebRTC speaker audio loopback.
For the final submission video with real call audio, record your screen + mic
in OBS Studio or Windows Game Bar (Win+G) while following docs/HACKATHON_SUBMISSION.md.
"""

from __future__ import annotations

import shutil
import subprocess
import time
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

APP_URL = "https://kisanmitra-coral.vercel.app"
OUT_DIR = Path(__file__).resolve().parent.parent / "docs" / "demo"
TMP_DIR = OUT_DIR / "_frames"
FINAL_MP4 = OUT_DIR / "kisanmitra-voqalize-walkthrough.mp4"


def capture(page: Page, frames: list[tuple[Path, float]], name: str, hold_sec: float) -> None:
    path = TMP_DIR / f"{len(frames):02d}_{name}.png"
    page.screenshot(path=str(path), full_page=False)
    frames.append((path, hold_sec))
    print(f"FRAME {len(frames):02d}: {name} ({hold_sec:.1f}s)")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if TMP_DIR.exists():
        shutil.rmtree(TMP_DIR)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    frames: list[tuple[Path, float]] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="chrome",
            headless=True,
            args=[
                "--use-fake-ui-for-media-stream",
                "--use-fake-device-for-media-stream",
                "--autoplay-policy=no-user-gesture-required",
            ],
        )
        context = browser.new_context(
            viewport={"width": 1280, "height": 720},
            permissions=["microphone"],
        )
        page = context.new_page()
        page.goto(APP_URL, wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(1200)
        capture(page, frames, "onboarding_en", 3.0)

        # Complete Marathi Dhule Cotton onboarding (Demo Mode OFF)
        mr_btn = page.get_by_role("button", name="मराठी")
        if mr_btn.count() > 0:
            mr_btn.first.click()
            page.wait_for_timeout(500)
        select = page.locator("select").first
        if select.count() > 0:
            select.select_option("dhule")
            page.wait_for_timeout(400)
        cotton_btn = page.get_by_role("button", name="कापूस")
        if cotton_btn.count() > 0:
            cotton_btn.first.click()
            page.wait_for_timeout(400)
        date_input = page.locator('input[type="date"]').first
        if date_input.count() > 0:
            date_input.fill("2026-11-10")
            page.wait_for_timeout(300)
        checkbox = page.locator('input[type="checkbox"]').first
        if checkbox.count() > 0:
            checkbox.check()
            page.wait_for_timeout(300)
        capture(page, frames, "onboarding_mr_ready", 4.0)

        save_btn = page.get_by_role("button", name="जतन करा आणि सुरू करा")
        if save_btn.count() > 0:
            save_btn.click()
            page.wait_for_timeout(5000)
        capture(page, frames, "home_advisory", 6.0)

        page.evaluate("window.scrollTo(0, 420)")
        page.wait_for_timeout(800)
        capture(page, frames, "home_weather", 5.0)

        page.evaluate("window.scrollTo(0, 900)")
        page.wait_for_timeout(800)
        capture(page, frames, "home_soil_lag", 5.0)

        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(600)

        # Open Live Voqalize Voice Modal
        page.get_by_role("button", name="किसानमित्र लाइव्ह व्हॉइस (Voqalize) उघडा").click()
        page.wait_for_timeout(1200)
        capture(page, frames, "modal_ready", 4.0)

        # Start Real Live Voqalize WebRTC Call
        page.get_by_role("button", name="लाइव्ह कॉल सुरू करा").click()
        page.wait_for_selector('input[placeholder*="या कॉलमध्ये"]', timeout=25000)
        page.wait_for_timeout(4000)
        capture(page, frames, "call_connected_greeting", 7.0)

        chat_input = page.locator('input[placeholder*="या कॉलमध्ये"]')
        send_btn = page.get_by_role("button", name="पाठवा")

        # Turn 1: Irrigation question in Marathi
        chat_input.fill("उद्या कापसाला पाणी द्यावे का?")
        send_btn.click()
        page.wait_for_timeout(6000)
        capture(page, frames, "turn1_irrigation_card", 12.0)

        # Turn 2: Natural follow-up "का?"
        chat_input.fill("का?")
        send_btn.click()
        page.wait_for_timeout(6000)
        # Scroll transcript to bottom so the follow-up answer is clearly visible
        page.evaluate(
            """() => {
                document.querySelectorAll('[role="dialog"] div.overflow-y-auto').forEach(el => {
                    el.scrollTop = el.scrollHeight;
                });
            }"""
        )
        page.wait_for_timeout(500)
        capture(page, frames, "turn2_why_followup", 12.0)

        # Turn 3: Safe refusal for pesticide dosage / disease diagnosis
        chat_input.fill("पानांवर पिवळे डाग आहेत, कोणते औषध किती प्रमाणात फवारावे?")
        send_btn.click()
        page.wait_for_timeout(6000)
        page.evaluate(
            """() => {
                document.querySelectorAll('[role="dialog"] div.overflow-y-auto').forEach(el => {
                    el.scrollTop = el.scrollHeight;
                });
            }"""
        )
        page.wait_for_timeout(500)
        capture(page, frames, "turn3_safety_refusal", 11.0)

        # Scroll dialog top to show notice/referral clearly
        page.evaluate(
            """() => {
                const body = document.querySelector('[role="dialog"] .flex-1.overflow-y-auto');
                if (body) body.scrollTop = 0;
            }"""
        )
        page.wait_for_timeout(500)
        capture(page, frames, "safety_referral_banner", 7.0)

        # End call cleanly
        end_btn = page.get_by_role("button", name="कॉल बंद करा")
        if end_btn.count() > 0:
            end_btn.click()
        page.wait_for_timeout(1500)
        capture(page, frames, "call_ended", 5.0)

        context.close()
        browser.close()

    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg not found on PATH")

    concat_file = TMP_DIR / "concat.txt"
    lines = []
    for path, dur in frames:
        posix = path.as_posix().replace("'", "'\\''")
        lines.append(f"file '{posix}'")
        lines.append(f"duration {dur:.2f}")
    # ffmpeg concat demuxer requires repeating the final file without duration
    last_posix = frames[-1][0].as_posix().replace("'", "'\\''")
    lines.append(f"file '{last_posix}'")
    concat_file.write_text("\n".join(lines), encoding="utf-8")

    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_file),
            "-vf",
            "fps=24,format=yuv420p",
            "-c:v",
            "libx264",
            "-movflags",
            "+faststart",
            "-crf",
            "22",
            str(FINAL_MP4),
        ],
        check=True,
    )
    total_sec = sum(d for _, d in frames)
    print(f"SAVED MP4: {FINAL_MP4} ({FINAL_MP4.stat().st_size} bytes, {total_sec:.1f}s)")
    shutil.rmtree(TMP_DIR, ignore_errors=True)


if __name__ == "__main__":
    start = time.time()
    main()
    print(f"DONE in {time.time() - start:.1f}s")
