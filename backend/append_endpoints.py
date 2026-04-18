"""Run this once to append endpoints to main.py"""
import os

endpoints = r'''

# ── SSE Stream ─────────────────────────────────────────────────────────────────
async def event_gen():
    global _csv_idx
    while True:
        if not _paused:
            payload = []
            for mid in MACHINES:
                if failure_modes[mid]:
                    failure_ticks[mid] += 1
                    if failure_ticks[mid] > 45:
                        failure_modes[mid] = None; failure_ticks[mid] = 0
                sensors = (observe_csv(mid) if _mode == "real" else None) or observe(mid)
                result  = run_agent_cycle(mid, sensors)
                payload.append({
                    **sensors, **result,
                    "timestamp":  time.time(),
                    "temperature": sensors.get("temperature_C", 0),
                    "vibration":   sensors.get("vibration_mm_s", 0),
                    "pressure":    sensors.get("current_A", 0),
                })
            if _mode == "real": _csv_idx += 1
            yield {"data": json.dumps(payload)}
        await asyncio.sleep(1.5)

@app.get("/stream")
async def stream(): return EventSourceResponse(event_gen())

# ── Control ────────────────────────────────────────────────────────────────────
class ModeReq(BaseModel):
    mode: str

@app.post("/set_mode")
async def set_mode(body: ModeReq):
    global _mode, _csv_idx
    if body.mode not in ("real","simulation"): return {"error": "invalid"}
    _mode = body.mode
    if _mode == "real": _csv_idx = 0; load_csv()
    return {"current_mode": _mode}

@app.get("/current_mode")
async def current_mode():
    return {"current_mode": _mode, "csv_loaded": _df is not None,
            "csv_rows": len(_df) if _df is not None else 0}

@app.post("/simulate")
async def simulate(machine_id: str = Query(...), mode: str = Query(...)):
    if machine_id not in MACHINES: return {"error": f"Unknown. Valid: {MACHINES}"}
    if mode not in ("spike","drift","multi"): return {"error": "Unknown mode"}
    failure_modes[machine_id] = mode; failure_ticks[machine_id] = 0
    return {"ok": True, "machine": machine_id, "mode": mode}

@app.post("/pause")
async def pause_stream(paused: bool = Query(...)):
    global _paused; _paused = paused; return {"paused": _paused}

# ── Agent endpoints ────────────────────────────────────────────────────────────
@app.get("/agent_log")
async def get_agent_log():
    return {"count": len(agent_log), "actions": agent_log[:30]}

@app.get("/agent_memory")
async def get_agent_memory():
    return {"memory": agent_memory}

@app.get("/email_log")
async def get_email_log():
    return {"emails": email_log}

class EmailReq(BaseModel):
    to: str
    subject: str
    body: str
    machine_id: str
    risk: float

@app.post("/send_email")
async def send_email(req: EmailReq):
    entry = {
        "id": f"EMAIL-{int(time.time()*1000)}",
        "to": req.to, "subject": req.subject, "body": req.body,
        "machine_id": req.machine_id, "risk": req.risk,
        "sent_at": time.strftime("%H:%M:%S"), "status": "delivered"
    }
    email_log.insert(0, entry)
    print(f"[EMAIL] -> {req.to} | {req.subject}")
    return {"success": True, "message": f"Report sent to {req.to}"}

# ── Standard endpoints ─────────────────────────────────────────────────────────
@app.get("/decision/{machine_id}")
async def get_decision(machine_id: str):
    return latest.get(machine_id, {"error": "No data yet"})

@app.get("/machines")
async def get_machines():
    return {"machines": MACHINES, "baselines": BASELINES, "display_names": DISPLAY}

@app.get("/history/{machine_id}")
async def get_history(machine_id: str):
    if machine_id not in MACHINES: return {"error": f"Unknown. Valid: {MACHINES}"}
    if _df is None: return {"error": "CSV not loaded"}
    rows = _df[_df["machine_id"] == machine_id].to_dict(orient="records")
    return {"machine_id": machine_id, "count": len(rows), "readings": rows[:500]}

@app.post("/alert")
async def post_alert(body: dict):
    mid = body.get("machine_id"); reason = body.get("reason")
    if not mid or not reason: return {"error": "Need machine_id and reason"}
    if mid not in MACHINES: return {"error": f"Unknown. Valid: {MACHINES}"}
    alert = {"id": f"ALERT-{int(time.time()*1000)}", "machine_id": mid,
             "reason": reason, "triggered_at": time.strftime("%Y-%m-%dT%H:%M:%S")}
    agent_log.insert(0, alert)
    return {"success": True, "alert": alert}

@app.post("/schedule-maintenance")
async def schedule_maintenance(body: dict):
    mid = body.get("machine_id")
    if not mid or mid not in MACHINES: return {"error": f"Unknown. Valid: {MACHINES}"}
    slot = _next_slot()
    booking = {"id": f"MAINT-{int(time.time()*1000)}", "machine_id": mid,
               "slot": slot, "booked_at": time.strftime("%Y-%m-%dT%H:%M:%S"), "technician": "Auto-assigned"}
    return {"success": True, "booking": booking}

@app.get("/alerts")
async def get_alerts():
    alerts = [a for a in agent_log if a.get("action_type") not in ("resolved",)]
    return {"count": len(alerts), "alerts": alerts[:20]}

@app.get("/fleet_stats")
async def fleet_stats():
    total = 10247; critical = random.randint(120,180); warning = random.randint(400,600)
    top10 = sorted([{"id": f"MCH-{random.randint(1000,9999)}",
                     "risk": round(random.uniform(75,99),1),
                     "root_cause": random.choice(["Bearing wear","Cooling failure","RPM instability","Electrical issue"]),
                     "location": random.choice(["Plant A","Plant B","Plant C","Unit 4","Unit 7"])}
                    for _ in range(10)], key=lambda x: -x["risk"])
    return {"total": total, "healthy": total-critical-warning, "warning": warning, "critical": critical,
            "top10": top10, "estimated_loss_inr": round(sum(t["risk"]*12000 for t in top10)),
            "uptime_pct": round(random.uniform(94,98),1)}

@app.get("/what_if")
async def what_if(machine_id: str = Query(...), temperature: float = Query(...),
                  vibration: float = Query(...), pressure: float = Query(...)):
    b = BASELINES.get(machine_id, {"temp":70,"vib":2,"rpm":1500,"current":12})
    fake_sensors = {"temperature_C": temperature, "vibration_mm_s": vibration,
                    "rpm": b["rpm"], "current_A": pressure}
    fake_hist = {
        "temperature_C":  deque([b["temp"]]*10    + [temperature], maxlen=60),
        "vibration_mm_s": deque([b["vib"]]*10     + [vibration],   maxlen=60),
        "rpm":            deque([b["rpm"]]*10     + [b["rpm"]],    maxlen=60),
        "current_A":      deque([b["current"]]*10 + [pressure],    maxlen=60),
    }
    old_hist = history[machine_id]
    history[machine_id] = fake_hist
    analysis = analyze(machine_id, fake_sensors)
    dr       = decide(machine_id, analysis, fake_sensors)
    history[machine_id] = old_hist
    mgr = _mgr_explain(dr["risk"], dr["root_cause"], dr["action"])
    hrs = None
    if temperature > b["temp"]:
        sl = (temperature - b["temp"]) / 10
        if sl > 0:
            rem = (CRIT_THRESHOLDS["temperature_C"] - temperature) / sl
            hrs = round(rem / 60, 1) if rem > 0 else 0
    return {"risk": dr["risk"], "status": dr["status"], "color": dr["color"],
            "root_cause": dr["root_cause"], "recommended_action": dr["action"],
            "reasoning": dr["reasoning"], "predicted_failure_hours": hrs, "manager_explain": mgr}

@app.get("/history_analytics")
async def history_analytics(machine_id: str = Query(default="CNC_01")):
    now = time.time(); base = random.uniform(20,45); points = []
    for i in range(48):
        t = now - (48-i)*1800; spike = 35 if 20 < i < 26 else 0
        r = round(max(0, min(100, base + random.gauss(0,4) + spike + i*0.25)), 1)
        b = BASELINES.get(machine_id, {"temp":70,"vib":2,"current":12})
        points.append({"time": time.strftime("%H:%M", time.localtime(t)), "risk": r,
                        "temperature": round(b["temp"] + random.gauss(0,2) + spike*0.2, 1),
                        "vibration":   round(b["vib"]  + random.gauss(0,0.2) + spike*0.02, 2),
                        "pressure":    round(b["current"] + random.gauss(0,0.5), 1)})
    freq = [{"hour": f"{h:02d}:00", "alerts": random.randint(0,4)} for h in range(24)]
    return {"machine_id": machine_id, "points": points, "alert_frequency": freq}

@app.get("/chat")
async def chat(q: str = Query(...)):
    ql = q.lower()
    if not latest: return {"reply": "No data yet. Please wait for stream to initialize."}
    if any(w in ql for w in ["critical","worst","highest","danger"]):
        w = max(latest.values(), key=lambda x: x["risk"])
        return {"reply": f"{w['machine']} is most critical at {w['risk']:.0f}% risk. {w['explanation']}"}
    if any(w in ql for w in ["summary","all","overview","fleet"]):
        lines = [f"{v['machine']}: {v['risk']:.0f}% ({v['status']})" for v in latest.values()]
        return {"reply": "Fleet status:\n" + "\n".join(lines)}
    if any(w in ql for w in ["fix","first","priority","should","action"]):
        top = max(latest.values(), key=lambda x: x["risk"])
        return {"reply": f"Fix {top['machine']} first — {top['risk']:.0f}% risk.\nReason: {top['agent_reasoning']}\nAction: {top['recommended_action']}"}
    if any(w in ql for w in ["predict","fail","when","next"]):
        preds = [(v["machine"], v["predicted_failure"]) for v in latest.values() if v.get("predicted_failure")]
        return {"reply": "; ".join(f"{m}: {p}" for m,p in preds) if preds else "No imminent failures predicted."}
    for mid in MACHINES:
        if mid.lower() in ql:
            a = latest.get(mid)
            if a: return {"reply": a["explanation"]}
    top = max(latest.values(), key=lambda x: x["risk"])
    return {"reply": f"Top concern: {top['machine']} at {top['risk']:.0f}% risk.\n{top['explanation']}"}
'''

with open('main.py', 'a', encoding='utf-8') as f:
    f.write(endpoints)
print("Done — endpoints appended")
