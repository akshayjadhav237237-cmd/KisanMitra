"""
Patch demoData.ts to add evidence[], weeklyOutlook, and alerts to all 3 demo advisory profiles.
Adds needsRetake: false to all triage responses.
"""
import re

DEMO_PATH = 'src/data/demoData.ts'

with open(DEMO_PATH, 'r', encoding='utf-8') as f:
    content = f.read()

# ── HELPER ────────────────────────────────────────────────────────────────────
def insert_after(content, marker, insertion):
    idx = content.find(marker)
    if idx == -1:
        raise ValueError(f'Marker not found: {marker!r}')
    end = idx + len(marker)
    return content[:end] + insertion + content[end:]

# ── 1. DHULE COTTON (en) — add evidence to each action + weeklyOutlook + alerts ──
dhule_act1_en = "        urgency: 'high',\n      },\n      {\n        id: 'dhule-act-2',"
dhule_evidence1 = """        evidence: [
          { label: 'Rain forecast 48h', value: '11.0 mm (62% peak prob)', source: 'Open-Meteo', date: TODAY },
          { label: 'Soil surface wetness', value: '0.31 (dry-to-moderate, drying trend)', source: 'NASA POWER', date: dhuleSoilEnd },
        ],\n"""
# Insert evidence after urgency: 'high' for dhule-act-1 (first occurrence)
marker1 = "        id: 'dhule-act-1',\n        category: 'irrigation',\n        title: 'Pause irrigation for 48 hours',\n        detail:\n          'Save water and pumping effort while watching tomorrow\u2019s 62% rain chance (9.5 mm forecast). Re-check soil wetness at 10 cm depth in 2 days.',\n        urgency: 'high',\n"
content = content.replace(
    marker1,
    marker1 + "        evidence: [\n          { label: 'Rain forecast 48h', value: '11.0 mm (62% peak prob)', source: 'Open-Meteo', date: TODAY },\n          { label: 'Soil surface wetness', value: '0.31 (dry-to-moderate, drying trend)', source: 'NASA POWER', date: dhuleSoilEnd },\n        ],\n",
    1  # only first occurrence
)

marker2 = "        id: 'dhule-act-2',\n        category: 'spray',\n        title: 'Hold non-urgent spraying until after rain',\n        detail:\n          'Day 2 rain probability (62%) can wash off foliar sprays. If urgent, consult KVK first and use only calm morning hours today (wind <= 11 km/h).',\n        urgency: 'medium',\n"
content = content.replace(
    marker2,
    marker2 + "        evidence: [\n          { label: 'Wind max 48h', value: '14 km/h', source: 'Open-Meteo', date: TODAY },\n          { label: 'Rain probability day 2', value: '62%', source: 'Open-Meteo', date: TODAY },\n        ],\n",
    1
)

marker3_en = "        id: 'dhule-act-3',\n        category: 'crop_stage',\n        title: 'Scout squares \u0026 pheromone traps',\n        detail:\n          'Check 10\u201315 plants for square drop and maintain 2\u20133 pheromone traps per acre for pink bollworm monitoring.',\n        urgency: 'medium',\n      },\n    ],\n    reasons: [\n      'Open-Meteo forecasts 11.0 mm rain"
marker3_en_new = "        id: 'dhule-act-3',\n        category: 'crop_stage',\n        title: 'Scout squares \u0026 pheromone traps',\n        detail:\n          'Check 10\u201315 plants for square drop and maintain 2\u20133 pheromone traps per acre for pink bollworm monitoring.',\n        urgency: 'medium',\n        evidence: [\n          { label: 'Crop stage day', value: 'Day 48 \u2014 Square Formation', source: 'KisanMitra Crop Rules', date: TODAY },\n        ],\n      },\n    ],\n    weeklyOutlook: {\n      windowLabel: '7-day outlook',\n      irrigationNote: 'Expect 11 mm rain in next 48 hours; re-evaluate irrigation need on Day 3 based on actual rainfall.',\n      sprayNote: 'Avoid spraying Days 1\u20132 (rain risk); window opens Day 3 if wind stays below 15 km/h.',\n      summary: 'Mixed week \u2014 shower risk early, drying mid-week. Monitor crop closely.',\n    },\n    alerts: {\n      heavyRain: { active: false, level: 'none' as const, maxRainMm: 9.5, date: isoDateOffset(1), message: '' },\n      heat: { active: false, maxTempC: 33, date: isoDateOffset(0), message: '' },\n    },\n    reasons: [\n      'Open-Meteo forecasts 11.0 mm rain"
content = content.replace(marker3_en, marker3_en_new, 1)

# ── 2. NASHIK ONION (en) — add evidence + weeklyOutlook + alerts ──
n1 = "        id: 'nashik-act-1',\n        category: 'spray',\n        title: 'Spray caution: high wind (22\u201324 km/h) next 48h',\n        detail:\n          'Strong winds above 15 km/h cause spray drift and uneven leaf coverage. Wait until wind drops to <= 14 km/h around Day 4 or verify calm dawn air first.',\n        urgency: 'high',\n"
content = content.replace(
    n1,
    n1 + "        evidence: [\n          { label: 'Wind max 48h', value: '24 km/h', source: 'Open-Meteo', date: TODAY },\n        ],\n",
    1
)
n2 = "        id: 'nashik-act-2',\n        category: 'irrigation',\n        title: 'Monitor topsoil and plan light irrigation',\n        detail:\n          'Satellite moisture is moderate (0.45 surface / 0.50 root) with 0 mm rain ahead. Check 5\u20137 cm soil depth and give light drip/furrow water if drying.',\n        urgency: 'medium',\n"
content = content.replace(
    n2,
    n2 + "        evidence: [\n          { label: 'Soil category', value: 'moderate (0.50 root-zone)', source: 'NASA POWER', date: nashikSoilEnd },\n          { label: 'Rain 48h', value: '0 mm (15% max prob)', source: 'Open-Meteo', date: TODAY },\n        ],\n",
    1
)
n3_marker = "        id: 'nashik-act-3',\n        category: 'crop_stage',\n        title: 'Monitor thrips on young central leaves',\n        detail:\n          'Dry, windy weather favors onion thrips. Place blue sticky traps and consult KVK Nashik before choosing any control measure.',\n        urgency: 'medium',\n      },\n    ],\n    reasons: [\n      'Open-Meteo predicts peak wind"
n3_new = "        id: 'nashik-act-3',\n        category: 'crop_stage',\n        title: 'Monitor thrips on young central leaves',\n        detail:\n          'Dry, windy weather favors onion thrips. Place blue sticky traps and consult KVK Nashik before choosing any control measure.',\n        urgency: 'medium',\n        evidence: [\n          { label: 'Crop stage day', value: 'Day 38 \u2014 Bulb Initiation', source: 'KisanMitra Crop Rules', date: TODAY },\n        ],\n      },\n    ],\n    weeklyOutlook: {\n      windowLabel: '7-day outlook',\n      irrigationNote: 'Dry week ahead \u2014 plan 2 irrigations (Days 2 and 5) for bulb-initiation water needs.',\n      sprayNote: 'Spray window opens Days 2\u20133 when wind drops to 14 km/h; avoid high-wind mornings.',\n      summary: 'Dry and windy week \u2014 prioritise irrigation schedule and choose low-wind spray windows.',\n    },\n    alerts: {\n      heavyRain: { active: false, level: 'none' as const, maxRainMm: 0, date: isoDateOffset(0), message: '' },\n      heat: { active: false, maxTempC: 31, date: isoDateOffset(1), message: '' },\n    },\n    reasons: [\n      'Open-Meteo predicts peak wind"
content = content.replace(n3_marker, n3_new, 1)

# ── 3. LATUR SOYBEAN (en) — add evidence + weeklyOutlook + alerts ──
l1 = "        id: 'latur-act-1',\n        category: 'weather_alert',\n        title: 'Heavy rain watch: open field drainage channels today',\n        detail:\n          '28 mm rain is forecast tomorrow (34 mm in 48h) onto already wet soil (0.69 surface). Clear bund outlets so rainwater does not stagnate.',\n        urgency: 'high',\n"
content = content.replace(
    l1,
    l1 + "        evidence: [\n          { label: 'Rain forecast 48h', value: '34.0 mm (85% peak prob)', source: 'Open-Meteo', date: TODAY },\n          { label: 'Soil surface wetness', value: '0.69 (wet, rising)', source: 'NASA POWER', date: laturSoilEnd },\n        ],\n",
    1
)
l2 = "        id: 'latur-act-2',\n        category: 'spray',\n        title: 'Avoid spraying over the next 72 hours',\n        detail:\n          'Rain probability is 65\u201385% with wind reaching 21 km/h, which will wash off sprays and reduce effectiveness.',\n        urgency: 'high',\n"
content = content.replace(
    l2,
    l2 + "        evidence: [\n          { label: 'Rain probability 48h', value: '65\u201385%', source: 'Open-Meteo', date: TODAY },\n          { label: 'Wind max 48h', value: '21 km/h', source: 'Open-Meteo', date: TODAY },\n        ],\n",
    1
)
l3_marker = "        id: 'latur-act-3',\n        category: 'crop_stage',\n        title: 'Fungal-risk caution: check lower leaves \u0026 pods after rain',\n        detail:\n          'Prolonged 80\u201388% humidity favors rust and pod blight. Inspect leaves after showers stop and consult KVK Manjra Latur before choosing any fungicide.',\n        urgency: 'medium',\n      },\n    ],\n    reasons: [\n      'Open-Meteo forecasts 34.0 mm rain"
l3_new = "        id: 'latur-act-3',\n        category: 'crop_stage',\n        title: 'Fungal-risk caution: check lower leaves \u0026 pods after rain',\n        detail:\n          'Prolonged 80\u201388% humidity favors rust and pod blight. Inspect leaves after showers stop and consult KVK Manjra Latur before choosing any fungicide.',\n        urgency: 'medium',\n        evidence: [\n          { label: 'Crop stage day', value: 'Day 55 \u2014 Pod Filling', source: 'KisanMitra Crop Rules', date: TODAY },\n          { label: 'Humidity 48h', value: '80\u201388%', source: 'Open-Meteo', date: TODAY },\n        ],\n      },\n    ],\n    weeklyOutlook: {\n      windowLabel: '7-day outlook',\n      irrigationNote: 'Stop irrigation entirely \u2014 soil is wet and 34 mm more rain is incoming. Resume only if 5+ dry days pass.',\n      sprayNote: 'Avoid all spraying for 72+ hours; check for fungal spray window once rain stops and wind calms.',\n      summary: 'High-risk week \u2014 drainage and fungal monitoring are top priorities.',\n    },\n    alerts: {\n      heavyRain: { active: true, level: 'watch' as const, maxRainMm: 34.0, date: isoDateOffset(1), message: 'Heavy rain watch (34 mm in 48h): protect standing soybean and clear drainage today.' },\n      heat: { active: false, maxTempC: 29, date: isoDateOffset(0), message: '' },\n    },\n    reasons: [\n      'Open-Meteo forecasts 34.0 mm rain"
content = content.replace(l3_marker, l3_new, 1)

# ── 4. Add needsRetake: false to all triage responses ──
# dhuleTriage
content = content.replace(
    "  usedFallback: false,\n  isDemo: true,\n};\n\nconst dhuleAskSamples",
    "  needsRetake: false,\n  usedFallback: false,\n  isDemo: true,\n};\n\nconst dhuleAskSamples",
    1
)
# nashikTriage
content = content.replace(
    "  usedFallback: false,\n  isDemo: true,\n};\n\nconst nashikAskSamples",
    "  needsRetake: false,\n  usedFallback: false,\n  isDemo: true,\n};\n\nconst nashikAskSamples",
    1
)
# laturTriage
content = content.replace(
    "  usedFallback: false,\n  isDemo: true,\n};\n\nconst laturAskSamples",
    "  needsRetake: false,\n  usedFallback: false,\n  isDemo: true,\n};\n\nconst laturAskSamples",
    1
)

with open(DEMO_PATH, 'w', encoding='utf-8') as f:
    f.write(content)

print('Done! Verifying counts...')
wc = content.count('weeklyOutlook:')
ac = content.count("'alerts'") + content.count('alerts: {')
ev = content.count("evidence: [")
nr = content.count('needsRetake: false')
print(f'weeklyOutlook: {wc}, alerts blocks: {ac}, evidence blocks: {ev}, needsRetake: {nr}')

# Check for const markers we expected
for marker in ['nashikSoilEnd', 'laturSoilEnd', 'dhuleSoilEnd']:
    if marker in content:
        print(f'  {marker}: FOUND (used in evidence dates)')
    else:
        print(f'  {marker}: NOT FOUND (replace with TODAY in evidence dates)')
