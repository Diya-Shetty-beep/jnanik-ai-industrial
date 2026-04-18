"""
Replicates the hackathon's generate-history.js logic in Python.
Run once to produce data.csv used by main.py
"""
import csv, math, random, os
from datetime import datetime, timedelta

MACHINES = ["CNC_01", "CNC_02", "PUMP_03", "CONVEYOR_04"]
BASELINES = {
    "CNC_01":      {"temp": 72,  "vib": 1.8, "rpm": 1480, "current": 12.5},
    "CNC_02":      {"temp": 68,  "vib": 1.5, "rpm": 1490, "current": 11.8},
    "PUMP_03":     {"temp": 55,  "vib": 2.2, "rpm": 2950, "current": 18.0},
    "CONVEYOR_04": {"temp": 45,  "vib": 0.9, "rpm":  720, "current":  8.5},
}

def rand(a, b): return random.uniform(a, b)
def noise(base, pct): return base + rand(-base * pct, base * pct)
def fix(n, d=2): return round(n, d)

def generate_reading(machine_id, timestamp, day_offset, progress):
    b = BASELINES[machine_id]
    temp    = noise(b["temp"],    0.03)
    vib     = noise(b["vib"],     0.04)
    rpm     = noise(b["rpm"],     0.015)
    current = noise(b["current"], 0.03)
    status  = "running"

    if machine_id == "CNC_01":
        degrade_days = max(0, 3 - day_offset)
        d = degrade_days / 3
        vib     += d * 3.5
        temp    += d * 12
        current += d * 2.5
        if d > 0.6: status = "warning"
        if d > 0.9 and progress > 0.8: status = "fault"

    if machine_id == "CNC_02":
        afternoon = 0.5 < progress < 0.75
        if afternoon and day_offset < 2:
            temp    += rand(15, 30)
            current += rand(2, 5)
            if temp > 95: status = "warning"
        if day_offset == 1 and 0.60 < progress < 0.65:
            temp    = 112 + rand(0, 8)
            current =  22 + rand(0, 3)
            status  = "fault"

    if machine_id == "PUMP_03":
        if random.random() < 0.08:
            vib     += rand(2, 6)
            current += rand(1, 3)
            if vib > 6: status = "warning"
        rpm_drop = ((7 - day_offset) / 7) * 180
        rpm -= rpm_drop
        if rpm < 2820: status = "warning"

    if machine_id == "CONVEYOR_04":
        if day_offset == 4 and 0.4 < progress < 0.45:
            vib    += rand(1, 2)
            status  = "warning"

    temp    = max(20,  min(130, temp))
    vib     = max(0.1, min(12,  vib))
    rpm     = max(100, min(4000, rpm))
    current = max(1,   min(30,  current))

    return {
        "machine_id":     machine_id,
        "timestamp":      timestamp.isoformat(),
        "temperature_C":  fix(temp),
        "vibration_mm_s": fix(vib),
        "rpm":            fix(rpm, 0),
        "current_A":      fix(current),
        "status":         status,
    }

def generate_all_history():
    now       = datetime.utcnow()
    days      = 7
    step_secs = 60          # 1 reading per minute
    total_secs = days * 24 * 3600
    rows = []
    for machine_id in MACHINES:
        for offset in range(total_secs, -1, -step_secs):
            ts         = now - timedelta(seconds=offset)
            day_offset = offset // (24 * 3600)
            progress   = (ts.hour * 3600 + ts.minute * 60 + ts.second) / 86400
            rows.append(generate_reading(machine_id, ts, day_offset, progress))
    return rows

if __name__ == "__main__":
    out = os.path.join(os.path.dirname(__file__), "data.csv")
    rows = generate_all_history()
    fields = ["machine_id","timestamp","temperature_C","vibration_mm_s","rpm","current_A","status"]
    with open(out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    print(f"✅  Generated {len(rows)} rows → {out}")
    for m in MACHINES:
        count = sum(1 for r in rows if r["machine_id"] == m)
        print(f"   {m}: {count} readings")
