# KisanMitra — Agronomy & KVK Expert Validation Pack

Every crop rule file in `server/rules/*.json` currently carries:
`"validatedBy": "Validated by: [Agronomy Expert Placeholder — Pending local ICAR/MPKV verification]"`

Before promoting rules from draft prototype status to field advisory pilots, have a qualified **Krishi Vigyan Kendra (KVK) Subject Matter Specialist** or **State Agricultural University (e.g., MPKV Rahuri / PDKV Akola / VNMKV Parbhani) agronomist** sign off using this checklist.

---

## 1-Page Rule Validation Checklist

**Reviewer Name & Designation:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_  
**Institution / KVK:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_  
**District / Agro-Climatic Zone:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_  
**Date Reviewed:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_  

### Crop Scope Checked (`server/rules/<crop>.json`)
- [ ] Cotton (`cotton.json`)
- [ ] Soybean (`soybean.json`)
- [ ] Wheat (`wheat.json`)
- [ ] Maize (`maize.json`)
- [ ] Bajra (`bajra.json`)
- [ ] Onion (`onion.json`)
- [ ] Jowar (`jowar.json`)
- [ ] Gram (`gram.json`)

### Validation Criteria
1. **Growth Stage Windows (`stages[].startDay`, `endDay`):**
   - [ ] Day ranges after sowing accurately reflect local Kharif/Rabi varieties for this agro-climatic zone.
   - [ ] Irrigation sensitivity labels (`high` / `medium` / `low`) match critical moisture-sensitive stages (e.g., flowering, boll formation, bulb initiation, crown root initiation).
2. **Irrigation & Soil Wetness Thresholds (`drySoilThreshold`, `wetSoilThreshold`, `rainSkipMm48h`):**
   - [ ] `irrigate` triggers conservatively only when soil index is dry AND critical stage sensitivity warrants light irrigation.
   - [ ] `hold` triggers properly ahead of forecast rainfall (`rainSkipMm48h` / `rainSkipProbPct`) or waterlogging risk.
   - [ ] Soil-type disclaimer (black cotton/clay vs sandy loam) is clear and prompts physical hand-check due to satellite lag.
3. **Spray Window & Weather Alerts (`sprayMaxWindKmh`, `sprayMaxRainProbPct`, `heavyRainWatchMm`, `heavyRainAlertMm`):**
   - [ ] Wind speed cutoff (`14–16 km/h`) and rain cutoff (`35–40%`) safely prevent drift and washout.
   - [ ] Heavy rain alert (`>= 35 mm/day`) and heat alert (`>= 40 °C`) thresholds are appropriate for field drainage and crop safety.
4. **Safety & Non-Prescriptive Guardrails:**
   - [ ] App NEVER prescribes specific restricted pesticide names, chemical dosages, or guaranteed yield/savings numbers.
   - [ ] Marathi & Hindi translations accurately convey advisory intent without misleading farmers.
   - [ ] Officer confirmation note & KVK / Kisan Call Centre (`1800-180-1551`) referral are prominent.

**Suggested Threshold Edits / Notes:**
> \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_  

**Sign-Off Text to Embed in `server/rules/<crop>.json`:**  
`"validatedBy": "Validated by: Dr./Mr./Ms. <Name>, <Role>, <KVK/University> (<YYYY-MM-DD>)"`

---

## Email / WhatsApp Outreach Template

**Subject:** Request for 15-Minute Rule Review: KisanMitra Open-Source Farmer Decision PWA

> Respected Dr. / Sir / Madam,  
>  
> I am building **KisanMitra**, a free, open-source, offline-first mobile web app designed to help smallholder farmers in Maharashtra (Marathi, Hindi, and English) combine Open-Meteo 7-day forecasts, NASA POWER satellite soil wetness, and simple crop-stage rules for irrigation and spray timing decisions.  
>  
> Rather than letting an AI model guess agricultural advice, KisanMitra relies on transparent per-crop JSON rules (such as Cotton, Onion, and Soybean) and explicitly instructs farmers to confirm major actions with their local Krishi Vigyan Kendra or `1800-180-1551`.  
>  
> Would you be willing to spend 15 minutes reviewing our 1-page threshold checklist for **[Crop / District, e.g., Dhule Cotton]**? We will list your verified review attribution cleanly in the app's source list so farmers know an agronomist checked the underlying rules.  
>  
> Thank you for your time and guidance!  
> Warm regards,  
> **[Your Name]**  
> **[Phone / Email / Demo Link]**
