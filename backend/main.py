"""
Jnanik AI — Complete Agentic Industrial Intelligence Platform
Observe -> Analyze -> Decide -> Act -> Notify -> Track -> Learn
"""
import asyncio, json, random, time, os
from collections import deque
from typing import Dict, List, Optional
import numpy as np
import pandas as pd
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse
from notifier import notify_alert

app = FastAPI(title="Jnanik AI Platform")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ── Machines ───────────────────────────────────────────────────────────────────
MACHINES = ["CNC_01", "CNC_02", "PUMP_03", "CONVEYOR_04"]
DISPLAY  = {"CNC_01":"CNC Machine 1","CNC_02":"CNC Machine 2",
            "PUMP_03":"Pump Unit 3","CONVEYOR_04":"Conveyor Belt 4"}
BASELINES = {
    "CNC_01":      {"temp":72, "vib":1.8,"rpm":1480,"current":12.5},
    "CNC_02":      {"temp":68, "vib":1.5,"rpm":1490,"current":11.8},
    "PUMP_03":     {"temp":55, "vib":2.2,"rpm":2950,"current":18.0},
    "CONVEYOR_04": {"temp":45, "vib":0.9,"rpm": 720,"current": 8.5},
}
CRIT_TEMP = 100

# ── Technician roster ──────────────────────────────────────────────────────────
TECHNICIANS = {
    "mechanical":  {"name":"Ravi Kumar",   "phone":"9999999999","role":"Mechanical Engineer"},
    "electrical":  {"name":"Arun Sharma",  "phone":"8888888888","role":"Electrical Engineer"},
    "cnc":         {"name":"Kiran Patel",  "phone":"7777777777","role":"CNC Specialist"},
    "general":     {"name":"Suresh Nair",  "phone":"6666666666","role":"General Technician"},
}

def assign_technician(root_cause: str, machine_id: str) -> dict:
    if "bearing" in root_cause.lower() or "vibration" in root_cause.lower():
        return TECHNICIANS["mechanical"]
    if "electrical" in root_cause.lower() or "current" in root_cause.lower():
        return TECHNICIANS["electrical"]
    if "CNC" in machine_id:
        return TECHNICIANS["cnc"]
    return TECHNICIANS["general"]

# ── Global state ───────────────────────────────────────────────────────────────
_mode = "simulation"; _paused = False
EMA   = 0.12

smooth: Dict[str,dict] = {
    m: {"temp":BASELINES[m]["temp"],"vib":BASELINES[m]["vib"],
        "rpm":BASELINES[m]["rpm"],"current":BASELINES[m]["current"],"tick":0}
    for m in MACHINES
}
history: Dict[str,Dict[str,deque]] = {
    m: {s: deque(maxlen=60) for s in ["temperature_C","vibration_mm_s","rpm","current_A"]}
    for m in MACHINES
}

# Per-machine learned baselines (populated from CSV history)
learned_baselines: Dict[str,Dict[str,dict]] = {
    m: {s: {"mean": BASELINES[m].get({"temperature_C":"temp","vibration_mm_s":"vib","rpm":"rpm","current_A":"current"}.get(s,s), 70),
            "std":  1.0}
        for s in ["temperature_C","vibration_mm_s","rpm","current_A"]}
    for m in MACHINES
}

agent_memory: Dict[str,dict] = {
    m: {
        "last_decision":    None,
        "last_action_time": 0,
        "anomaly_streak":   0,
        "resolved_streak":  0,
        "status":           "monitoring",
        "maintenance_scheduled": False,
        "last_technician":  None,
        "escalation_count": 0,
        # ── Learning fields ──────────────────────────────────────────────────
        "action_history":   [],   # list of {decision, outcome, risk_before, risk_after}
        "baseline_update_count": 0,  # how many times baseline was updated
        "last_ntfy_time":   0,    # cooldown for push notifications
    }
    for m in MACHINES
}
latest:        Dict[str,dict] = {}
agent_log:     List[dict]     = []
email_log:     List[dict]     = []
sms_log:       List[dict]     = []
maint_tasks:   List[dict]     = []
failure_modes: Dict[str,Optional[str]] = {m:None for m in MACHINES}
failure_ticks: Dict[str,int]           = {m:0    for m in MACHINES}

_df: Optional[pd.DataFrame] = None
_csv_idx: int = 0

def load_csv():
    global _df, _csv_idx
    p = os.path.join(os.path.dirname(__file__), "data.csv")
    if os.path.exists(p):
        _df = pd.read_csv(p); _csv_idx = 0
        print(f"[CSV] Loaded {len(_df)} rows")
        _learn_baselines()
    else:
        _df = None

def _learn_baselines():
    """Learn per-machine baselines from CSV history."""
    if _df is None: return
    sensors = ["temperature_C","vibration_mm_s","rpm","current_A"]
    for mid in MACHINES:
        rows = _df[_df["machine_id"] == mid]
        if rows.empty: continue
        # Use first 30% of data as "normal" baseline (before any degradation)
        normal_rows = rows.head(max(30, len(rows)//3))
        for s in sensors:
            if s in normal_rows.columns:
                vals = normal_rows[s].dropna()
                if len(vals) > 5:
                    learned_baselines[mid][s]["mean"] = float(vals.mean())
                    learned_baselines[mid][s]["std"]  = max(float(vals.std()), 0.5)
        print(f"[BASELINE] {mid}: temp={learned_baselines[mid]['temperature_C']['mean']:.1f}C "
              f"vib={learned_baselines[mid]['vibration_mm_s']['mean']:.2f}mm/s")

def update_baseline_online(mid: str):
    """
    Online baseline learning — updates mean/std from recent normal readings.
    Called every 30 readings when machine is in normal state.
    This is what makes the agent truly learn over time.
    """
    mem = agent_memory[mid]
    if mem["status"] not in ("monitoring", "resolved"):
        return  # Don't update baseline during anomaly
    sensors = ["temperature_C","vibration_mm_s","rpm","current_A"]
    for s in sensors:
        buf = list(history[mid][s])
        if len(buf) < 20: continue
        recent_mean = float(np.mean(buf[-20:]))
        recent_std  = max(float(np.std(buf[-20:])), 0.3)
        # Slow EMA update — 10% weight on new data
        learned_baselines[mid][s]["mean"] = learned_baselines[mid][s]["mean"] * 0.9 + recent_mean * 0.1
        learned_baselines[mid][s]["std"]  = learned_baselines[mid][s]["std"]  * 0.9 + recent_std  * 0.1
    mem["baseline_update_count"] = mem.get("baseline_update_count", 0) + 1

load_csv()

# ── OBSERVE ────────────────────────────────────────────────────────────────────
def observe(mid: str) -> dict:
    s = smooth[mid]; b = BASELINES[mid]; s["tick"] += 1
    mode = failure_modes[mid]; t = failure_ticks[mid]
    tt = b["temp"]    + random.gauss(0, 0.6)
    tv = b["vib"]     + random.gauss(0, 0.12)
    tr = b["rpm"]     + random.gauss(0, 4)
    tc = b["current"] + random.gauss(0, 0.25)
    if mid == "CNC_01":
        ramp = min(s["tick"]/800, 1.0); tv += ramp*2.2; tt += ramp*7
    if mid == "CNC_02" and s["tick"] % 200 < 12:
        tt += random.uniform(6,14); tc += random.uniform(1,3)
    if mid == "PUMP_03":
        tr -= s["tick"]*0.008
        if random.random() < 0.015: tv += random.uniform(0.8,2.5)
    if mode == "spike":   tt += random.uniform(18,30); tc += random.uniform(3,7)
    elif mode == "drift": tv += t*0.05; tt += t*0.10
    elif mode == "multi": tt += random.gauss(0,5); tv += random.gauss(0,1.0); tc += random.gauss(0,2)
    s["temp"]    = s["temp"]   *(1-EMA) + tt*EMA
    s["vib"]     = s["vib"]    *(1-EMA) + tv*EMA
    s["rpm"]     = s["rpm"]    *(1-EMA) + tr*EMA
    s["current"] = s["current"]*(1-EMA) + tc*EMA
    return {
        "temperature_C":  round(max(20,min(130,s["temp"])),2),
        "vibration_mm_s": round(max(0.1,min(12,s["vib"])),3),
        "rpm":            round(max(100,min(4000,s["rpm"])),0),
        "current_A":      round(max(1,min(30,s["current"])),2),
    }

def observe_csv(mid: str) -> Optional[dict]:
    global _csv_idx
    if _df is None: return None
    rows = _df[_df["machine_id"]==mid]
    if rows.empty: return None
    row = rows.iloc[_csv_idx % len(rows)]
    return {
        "temperature_C":  round(float(row["temperature_C"]) +random.gauss(0,0.1),2),
        "vibration_mm_s": round(float(row["vibration_mm_s"])+random.gauss(0,0.015),3),
        "rpm":            round(float(row["rpm"])            +random.gauss(0,1.2),0),
        "current_A":      round(float(row["current_A"])      +random.gauss(0,0.04),2),
    }

# ── ANALYZE ────────────────────────────────────────────────────────────────────
def slope(vals):
    if len(vals)<3: return 0.0
    x=np.arange(len(vals),dtype=float); y=np.array(vals,dtype=float)
    return float(np.polyfit(x,y,1)[0]) if np.std(x) else 0.0

def analyze(mid: str, sensors: dict) -> dict:
    result = {}
    for sensor, val in sensors.items():
        buf = list(history[mid][sensor])
        if len(buf) < 6:
            result[sensor]={"anomaly":False,"type":"none","deviation":0,"slope":0,"trend":"stable"}
            continue
        # Use learned baseline if available, else rolling mean
        lb   = learned_baselines[mid][sensor]
        mean = lb["mean"]; std = max(lb["std"], 0.5)
        # Also compute rolling stats for trend
        roll_mean = float(np.mean(buf)); roll_std = float(np.std(buf)) or 0.001
        dev  = (val - mean) / std
        sl   = slope(buf[-8:])
        trend = "rising" if sl>0.3 else "falling" if sl<-0.3 else "stable"
        is_spike = abs(dev) > 2.8 and abs(slope(buf[-3:])) > abs(slope(buf[-8:]))
        is_drift = abs(sl) > 0.5 and len([v for v in buf[-6:] if (v>roll_mean)==(sl>0)]) >= 5
        atype = "spike" if is_spike else "drift" if is_drift else "none"
        result[sensor] = {"anomaly":is_spike or is_drift,"type":atype,
                          "deviation":round(dev,3),"slope":round(sl,4),
                          "trend":trend,"mean":round(mean,2),"std":round(std,2),"last":val}
    multi = sum(1 for v in result.values() if v["anomaly"]) >= 2
    return {"sensors":result,"multi_sensor":multi,
            "anomalous_sensors":[s for s,v in result.items() if v["anomaly"]]}

# ── DECIDE ─────────────────────────────────────────────────────────────────────
def decide(mid: str, analysis: dict, sensors: dict) -> dict:
    sa=analysis["sensors"]; multi=analysis["multi_sensor"]
    ta=sa.get("temperature_C",{}); va=sa.get("vibration_mm_s",{})
    ra=sa.get("rpm",{});           ca=sa.get("current_A",{})
    temp_rising=ta.get("trend")=="rising" and ta.get("slope",0)>0.4
    vib_high=va.get("anomaly") or sensors.get("vibration_mm_s",0)>4.5
    rpm_drop=ra.get("trend")=="falling" and ra.get("slope",0)<-0.5
    cur_spike=ca.get("type")=="spike"; temp_spike=ta.get("type")=="spike"

    if multi:
        dec,pri,reason,cause="critical_action","critical",\
            f"Multiple sensors ({', '.join(analysis['anomalous_sensors'])}) showing simultaneous anomalies — likely electrical fault.",\
            "Electrical issue / Multi-sensor failure"
    elif temp_rising and vib_high:
        dec,pri,reason,cause="schedule_maintenance","high",\
            "Temperature rising steadily while vibration is elevated — classic bearing wear pattern.",\
            "Bearing wear"
    elif rpm_drop and not vib_high:
        dec,pri,reason,cause="schedule_maintenance","medium",\
            "RPM declining steadily — developing clog or mechanical resistance.",\
            "RPM instability / Clog developing"
    elif temp_spike and not vib_high:
        dec,pri,reason,cause="monitor","medium",\
            "Temporary temperature spike. Vibration normal — likely transient thermal event.",\
            "Cooling anomaly (transient)"
    elif temp_rising:
        dec,pri,reason,cause="monitor","low",\
            "Temperature trending upward but vibration stable. Watching trend.",\
            "Thermal drift"
    elif cur_spike:
        dec,pri,reason,cause="monitor","medium",\
            "Current spike detected. Monitoring for sustained overload.",\
            "Electrical load spike"
    else:
        dec,pri,reason,cause="no_action","none","All sensors within normal range.","Normal operation"

    risk=_risk(analysis,sensors,mid)
    return {"decision":dec,"priority":pri,"reasoning":reason,"root_cause":cause,
            "action":{"critical_action":"Immediate shutdown required",
                      "schedule_maintenance":"Schedule maintenance in next shift",
                      "monitor":"Continue monitoring",
                      "no_action":"No action needed"}[dec],
            "risk":risk,"color":_color(risk),"status":_status(risk)}

def _risk(analysis,sensors,mid):
    sa=analysis["sensors"]; score=0.0
    for s,v in sa.items():
        dev=abs(v.get("deviation",0)); sl=abs(v.get("slope",0))
        if v.get("type")=="spike": score+=min(dev*12,30)
        if v.get("type")=="drift": score+=min(sl*15,25)
    if analysis["multi_sensor"]: score+=22
    prev=latest.get(mid,{}).get("risk",0)
    return round(min(100,max(0,prev*0.7+score*0.3)),1)

def _color(r): return "green" if r<35 else "yellow" if r<60 else "orange" if r<82 else "red"
def _status(r): return "Normal" if r<35 else "Warning" if r<60 else "Schedule Maintenance" if r<82 else "Critical Shutdown"

# ── ACT ────────────────────────────────────────────────────────────────────────
COOLDOWN=30; PERSIST=3; MANAGER_EMAIL="techtide321@gmail.com"

def act(mid: str, dr: dict, sensors: dict) -> Optional[dict]:
    mem=agent_memory[mid]; dec=dr["decision"]; risk=dr["risk"]; now=time.time()
    if dec=="no_action": mem["anomaly_streak"]=0; return None
    mem["anomaly_streak"]=mem.get("anomaly_streak",0)+1
    if mem["anomaly_streak"]<PERSIST: return None
    if (now-mem["last_action_time"])<COOLDOWN: return None
    if mem["last_decision"]==dec and mem["status"] not in ("resolved","escalated"):
        if mem["anomaly_streak"]>PERSIST*3:
            mem["escalation_count"]=mem.get("escalation_count",0)+1
            mem["status"]="escalated"; atype="escalation"
        else: return None
    else: atype=dec

    name=DISPLAY.get(mid,mid)
    tech=assign_technician(dr["root_cause"],mid)
    report=_report(mid,name,dr,sensors,tech)
    sms_msg=f"ALERT: {mid} - {dr['root_cause']}. Risk {risk:.0f}%. Check immediately. -JnanikAI"

    action={
        "id":f"ACT-{mid}-{int(now*1000)}","timestamp":time.strftime("%H:%M:%S"),
        "machineId":mid,"machine":name,"action_type":atype,
        "decision":dec,"priority":dr["priority"],"risk":risk,
        "color":dr["color"],"root_cause":dr["root_cause"],
        "reasoning":dr["reasoning"],"action_taken":dr["action"],
        "technician":tech,"report":report,"email_sent":False,"sms_sent":False,"status":"active",
    }
    if dec=="schedule_maintenance":
        action["maintenance_slot"]=_slot()
        mem["maintenance_scheduled"]=True
        _create_task(mid,name,dr,tech,action["maintenance_slot"])

    if dr["priority"] in ("critical","high"):
        action["email_sent"]=True; action["sms_sent"]=True
        _send_email(mid,name,risk,report,tech)
        _send_sms(tech,sms_msg,mid)

    # ── Real auto-notifications (ntfy + email + telegram) ─────────────────────
    if dr["priority"] in ("critical","high"):
        notif_cooldown = 60  # 1 min between push notifications per machine
        if (now - mem.get("last_ntfy_time", 0)) > notif_cooldown:
            mem["last_ntfy_time"] = now
            notif_results = notify_alert(
                machine_id=mid, machine_name=name, risk=risk,
                root_cause=dr["root_cause"], action=dr["action"],
                technician=tech, priority_level=dr["priority"]
            )
            action["notifications_sent"] = notif_results

    # ── Record decision for learning ──────────────────────────────────────────
    mem.setdefault("action_history", []).append({
        "decision": dec, "risk_before": risk,
        "root_cause": dr["root_cause"], "timestamp": now, "outcome": None,
    })
    if len(mem["action_history"]) > 20: mem["action_history"].pop(0)

    mem["last_decision"]=dec; mem["last_action_time"]=now
    mem["last_technician"]=tech; mem["status"]="acting"; mem["resolved_streak"]=0
    agent_log.insert(0,action)
    if len(agent_log)>100: agent_log.pop()
    return action

def _report(mid,name,dr,sensors,tech):
    return (
        f"JNANIK AI AGENT REPORT\n"
        f"Generated: {time.strftime('%Y-%m-%d %H:%M:%S')}\n\n"
        f"Machine:     {name} ({mid})\n"
        f"Risk Level:  {dr['risk']:.0f}% - {dr['status']}\n"
        f"Issue:       {dr['root_cause']}\n"
        f"AI Reason:   {dr['reasoning']}\n\n"
        f"Sensors:\n"
        f"  Temp:      {sensors.get('temperature_C',0):.1f}C\n"
        f"  Vibration: {sensors.get('vibration_mm_s',0):.2f} mm/s\n"
        f"  RPM:       {sensors.get('rpm',0):.0f}\n"
        f"  Current:   {sensors.get('current_A',0):.1f} A\n\n"
        f"Action:      {dr['action']}\n"
        f"Assigned To: {tech['name']} ({tech['role']})\n"
        f"Phone:       {tech['phone']}\n\n"
        f"-- Jnanik AI Agent"
    )

def _slot():
    from datetime import datetime, timedelta
    d=datetime.now()+timedelta(days=1); d=d.replace(hour=6,minute=0,second=0,microsecond=0)
    if d.weekday()==6: d+=timedelta(days=1)
    if d.weekday()==5: d+=timedelta(days=2)
    return d.strftime("%Y-%m-%d 06:00")

def _create_task(mid,name,dr,tech,slot):
    task={
        "id":f"TASK-{mid}-{int(time.time()*1000)}",
        "machineId":mid,"machine":name,
        "issue":dr["root_cause"],"priority":dr["priority"],
        "risk":dr["risk"],"reasoning":dr["reasoning"],
        "action":dr["action"],"technician":tech,
        "scheduled_slot":slot,"status":"Pending",
        "created_at":time.strftime("%H:%M:%S"),
        "updated_at":time.strftime("%H:%M:%S"),
    }
    maint_tasks.insert(0,task)
    if len(maint_tasks)>50: maint_tasks.pop()

def _send_email(mid, name, risk, body, tech):
    """Replaced with in-app notification — no SMTP needed."""
    # Log as in-app notification only (no real email)
    entry = {
        "id": f"NOTIF-{int(time.time()*1000)}",
        "type": "report",
        "machine": mid, "machine_name": name, "risk": risk,
        "body": body, "technician": tech["name"],
        "sent_at": time.strftime("%H:%M:%S"),
    }
    email_log.insert(0, entry)
    if len(email_log) > 50: email_log.pop()
    print(f"[REPORT] In-app report generated for {name} | {risk:.0f}%")


def _send_sms(tech, msg, mid):
    """Simulated SMS — logs the message, no real API needed."""
    entry = {
        "id": f"SMS-{int(time.time()*1000)}", "to": tech["phone"],
        "name": tech["name"], "message": msg, "machine": mid,
        "sent_at": time.strftime("%H:%M:%S"), "status": "simulated",
    }
    sms_log.insert(0, entry)
    if len(sms_log) > 50: sms_log.pop()
    print(f"[SMS SIMULATED] -> {tech['phone']} ({tech['name']}): {msg}")

# ── VERIFY ─────────────────────────────────────────────────────────────────────
def verify(mid: str, dr: dict) -> str:
    mem=agent_memory[mid]; risk=dr["risk"]
    if mem["status"]=="monitoring": return "monitoring"
    if risk<30:
        mem["resolved_streak"]=mem.get("resolved_streak",0)+1
        if mem["resolved_streak"]>=8:
            mem["status"]="resolved"; mem["anomaly_streak"]=0
            mem["last_decision"]=None; mem["maintenance_scheduled"]=False
            # ── Record outcome in action history (learning) ────────────────
            history_list = mem.get("action_history", [])
            for entry in reversed(history_list):
                if entry.get("outcome") is None:
                    entry["outcome"] = "resolved"
                    entry["risk_after"] = risk
                    break
            # ── Trigger online baseline update after resolution ────────────
            update_baseline_online(mid)
            agent_log.insert(0,{
                "id":f"RESOLVE-{mid}-{int(time.time()*1000)}",
                "timestamp":time.strftime("%H:%M:%S"),
                "machineId":mid,"machine":DISPLAY.get(mid,mid),
                "action_type":"resolved","decision":"resolved","priority":"none",
                "risk":risk,"color":"green","root_cause":"Resolved",
                "reasoning":"Machine returned to normal. Baseline updated from new observations.",
                "action_taken":"Issue resolved - baseline updated - monitoring resumed",
                "status":"resolved",
                "baseline_updates": mem.get("baseline_update_count", 0),
            })
    else:
        mem["resolved_streak"]=0
        if mem["status"]=="resolved": mem["status"]="acting"

    # ── Periodic online learning every 30 ticks ────────────────────────────
    tick = smooth[mid].get("tick", 0)
    if tick > 0 and tick % 30 == 0 and mem["status"] == "monitoring":
        update_baseline_online(mid)

    return mem["status"]

# ── FULL AGENT CYCLE ───────────────────────────────────────────────────────────
def run_cycle(mid: str, sensors: dict) -> dict:
    for s,v in sensors.items():
        if s in history[mid]: history[mid][s].append(v)
    analysis=analyze(mid,sensors); dr=decide(mid,analysis,sensors)
    action=act(mid,dr,sensors); agent_status=verify(mid,dr)
    pred=_predict(mid); mgr=_mgr(dr["risk"],dr["root_cause"],dr["action"])
    evid=_evid(analysis); name=DISPLAY.get(mid,mid)
    result={
        "machineId":mid,"machine":name,"risk":dr["risk"],
        "status":dr["status"],"color":dr["color"],
        "root_cause":dr["root_cause"],"predicted_failure":pred,
        "recommended_action":dr["action"],"sensor_evidence":evid,
        "anomalies":analysis["sensors"],"manager_explain":mgr,"data_mode":_mode,
        "agent_decision":dr["decision"],"agent_priority":dr["priority"],
        "agent_reasoning":dr["reasoning"],"agent_status":agent_status,
        "agent_action":action,"maintenance_scheduled":agent_memory[mid]["maintenance_scheduled"],
        "assigned_technician":agent_memory[mid]["last_technician"],
        "explanation":(f"{name}: {dr['reasoning']} Risk: {dr['risk']:.0f}%. Action: {dr['action']}."
                       f"{(' Prediction: '+pred+'.') if pred else ''}"),
    }
    latest[mid]=result; return result

def _predict(mid):
    vals=list(history[mid]["temperature_C"])
    if len(vals)<8: return None
    sl=slope(vals[-8:])
    if sl<=0.04: return None
    rem=(CRIT_TEMP-vals[-1])/sl
    if rem>0:
        hrs=round(rem/3600,1)
        return "Failure imminent" if hrs<0.1 else f"Failure in ~{hrs}h"
    return None

def _evid(analysis):
    parts=[f"{s} {'+' if v['deviation']>0 else ''}{v['deviation']:.1f}s ({v.get('trend','stable')})"
           for s,v in analysis["sensors"].items() if abs(v.get("deviation",0))>1]
    return ", ".join(parts) if parts else "All sensors nominal"

def _mgr(risk,cause,action):
    loss=0 if risk<35 else 50000 if risk<60 else 200000 if risk<82 else 1000000
    simple={
        "Bearing wear":"The machine's rotating parts are wearing out.",
        "RPM instability / Clog developing":"The machine is slowing down due to a blockage.",
        "Electrical issue / Multi-sensor failure":"Multiple sensors abnormal — electrical fault.",
        "Cooling anomaly (transient)":"Brief temperature spike. Being monitored.",
        "Thermal drift":"Temperature slowly rising. Being watched.",
        "Electrical load spike":"Machine drew extra current briefly.",
        "Normal operation":"Everything looks fine.",
    }
    return {"simple_explanation":simple.get(cause,"An anomaly was detected."),
            "financial_loss_inr":loss,"financial_loss_display":f"Rs.{loss:,}",
            "one_line_action":action,"urgency":_status(risk)}


# ── SSE Stream ─────────────────────────────────────────────────────────────────
async def event_gen():
    global _csv_idx
    while True:
        if not _paused:
            payload=[]
            for mid in MACHINES:
                if failure_modes[mid]:
                    failure_ticks[mid]+=1
                    if failure_ticks[mid]>45: failure_modes[mid]=None; failure_ticks[mid]=0

                # Priority: hackathon server > CSV > simulation
                hackathon_data = get_hackathon_sensors(mid) if _mode == "hackathon" else None
                if hackathon_data:
                    sensors = hackathon_data
                elif _mode == "real":
                    sensors = observe_csv(mid) or observe(mid)
                else:
                    sensors = observe(mid)

                result=run_cycle(mid,sensors)
                payload.append({**sensors,**result,"timestamp":time.time(),
                                 "temperature":sensors.get("temperature_C",0),
                                 "vibration":sensors.get("vibration_mm_s",0),
                                 "pressure":sensors.get("current_A",0)})
            if _mode=="real": _csv_idx+=1
            yield {"data":json.dumps(payload)}
        await asyncio.sleep(1.5)

@app.get("/stream")
async def stream(): return EventSourceResponse(event_gen())

# ── Control ────────────────────────────────────────────────────────────────────
class ModeReq(BaseModel):
    mode: str

@app.post("/set_mode")
async def set_mode(body: ModeReq):
    global _mode,_csv_idx
    if body.mode not in ("real","simulation","hackathon"): return {"error":"invalid"}
    _mode=body.mode
    if _mode=="real": _csv_idx=0; load_csv()
    if _mode=="hackathon": print("[MODE] Switched to hackathon server data")
    return {"current_mode":_mode}

@app.get("/current_mode")
async def current_mode():
    return {"current_mode":_mode,"csv_loaded":_df is not None,
            "hackathon_connected": any(v is not None for v in hackathon_latest.values()),
            "csv_rows":len(_df) if _df is not None else 0}

@app.post("/simulate")
async def simulate(machine_id: str=Query(...), mode: str=Query(...)):
    if machine_id not in MACHINES: return {"error":f"Unknown. Valid: {MACHINES}"}
    if mode not in ("spike","drift","multi"): return {"error":"Unknown mode"}
    failure_modes[machine_id]=mode; failure_ticks[machine_id]=0
    return {"ok":True,"machine":machine_id,"mode":mode}

@app.post("/pause")
async def pause_stream(paused: bool=Query(...)):
    global _paused; _paused=paused; return {"paused":_paused}

# ── Agent endpoints ────────────────────────────────────────────────────────────
@app.get("/agent_log")
async def get_agent_log(): return {"count":len(agent_log),"actions":agent_log[:30]}

@app.get("/agent_memory")
async def get_agent_memory(): return {"memory":agent_memory}

@app.get("/email_log")
async def get_email_log(): return {"emails":email_log}

@app.get("/sms_log")
async def get_sms_log(): return {"sms":sms_log}

@app.post("/test_notify")
async def test_notify(machine_id: str = Query(default="CNC_01")):
    """Force-send a test notification immediately — for demo purposes."""
    mid  = machine_id.upper() if machine_id.upper() in MACHINES else "CNC_01"
    name = DISPLAY.get(mid, mid)
    tech = assign_technician("bearing wear", mid)
    results = notify_alert(
        machine_id=mid, machine_name=name, risk=95.0,
        root_cause="Bearing wear (Demo)", action="Immediate shutdown required",
        technician=tech, priority_level="critical"
    )
    sms_log.insert(0, {
        "id": f"TEST-{int(time.time()*1000)}", "to": tech["phone"],
        "name": tech["name"], "message": f"DEMO ALERT: {mid} critical. Check immediately.",
        "machine": mid, "sent_at": time.strftime("%H:%M:%S"), "status": "simulated",
    })
    return {"ok": True, "notifications": results, "message": f"Test notification sent for {name}"}

@app.get("/maintenance_tasks")
async def get_tasks(): return {"count":len(maint_tasks),"tasks":maint_tasks}

@app.patch("/maintenance_tasks/{task_id}")
async def update_task(task_id: str, body: dict):
    for t in maint_tasks:
        if t["id"]==task_id:
            t["status"]=body.get("status",t["status"])
            t["updated_at"]=time.strftime("%H:%M:%S")
            return {"ok":True,"task":t}
    return {"error":"Task not found"}

class EmailReq(BaseModel):
    to: str; subject: str; body: str; machine_id: str; risk: float

@app.post("/send_email")
async def send_email(req: EmailReq):
    # Kept for backward compat — logs as in-app report only
    entry = {"id": f"NOTIF-{int(time.time()*1000)}", "type": "report",
             "machine": req.machine_id, "risk": req.risk,
             "body": req.body, "sent_at": time.strftime("%H:%M:%S")}
    email_log.insert(0, entry)
    return {"success": True, "message": "Report logged (in-app)"}

@app.get("/reports")
async def get_reports():
    return {"count": len(email_log), "reports": email_log[:20]}

@app.get("/machines")
async def get_machines(): return {"machines":MACHINES,"baselines":BASELINES,"display_names":DISPLAY,"technicians":TECHNICIANS}

@app.get("/baselines")
async def get_baselines(): return {"learned_baselines": learned_baselines}

@app.get("/learning_status")
async def learning_status():
    """Show what the agent has learned about each machine."""
    result = {}
    for mid in MACHINES:
        mem = agent_memory[mid]
        history_list = mem.get("action_history", [])
        resolved = [h for h in history_list if h.get("outcome") == "resolved"]
        result[mid] = {
            "machine": DISPLAY.get(mid, mid),
            "baseline_updates": mem.get("baseline_update_count", 0),
            "actions_taken": len(history_list),
            "resolved_count": len(resolved),
            "current_baselines": {
                s: {"mean": round(learned_baselines[mid][s]["mean"], 2),
                    "std":  round(learned_baselines[mid][s]["std"],  3)}
                for s in ["temperature_C","vibration_mm_s","rpm","current_A"]
            },
            "agent_status": mem["status"],
        }
    return {"learning": result}

@app.get("/history/{machine_id}")
async def get_history(machine_id: str):
    if machine_id not in MACHINES: return {"error":f"Unknown. Valid: {MACHINES}"}
    if _df is None: return {"error":"CSV not loaded"}
    rows=_df[_df["machine_id"]==machine_id].to_dict(orient="records")
    return {"machine_id":machine_id,"count":len(rows),"readings":rows[:500]}

@app.get("/hackathon_status")
async def hackathon_status():
    connected = {mid: hackathon_latest[mid] is not None for mid in MACHINES}
    return {"server": HACKATHON_URL, "connected": connected,
            "all_connected": all(connected.values())}

@app.post("/alert")
async def post_alert(body: dict):
    mid = body.get("machine_id"); reason = body.get("reason")
    if not mid or not reason: return {"error":"Need machine_id and reason"}
    if mid not in MACHINES: return {"error":f"Unknown. Valid: {MACHINES}"}
    alert = {"id":f"ALERT-{int(time.time()*1000)}","machine_id":mid,
             "reason":reason,"triggered_at":time.strftime("%Y-%m-%dT%H:%M:%S")}
    agent_log.insert(0, alert)
    # Also forward to hackathon server
    try:
        import httpx
        httpx.post(f"{HACKATHON_URL}/alert", json=body, timeout=3)
        print(f"[HACKATHON] Alert forwarded: {mid} — {reason}")
    except Exception:
        pass
    return {"success":True,"alert":alert}

@app.post("/schedule-maintenance")
async def schedule_maintenance(body: dict):
    mid=body.get("machine_id")
    if not mid or mid not in MACHINES: return {"error":f"Unknown. Valid: {MACHINES}"}
    slot=_slot()
    booking={"id":f"MAINT-{int(time.time()*1000)}","machine_id":mid,
             "slot":slot,"booked_at":time.strftime("%Y-%m-%dT%H:%M:%S"),"technician":"Auto-assigned"}
    return {"success":True,"booking":booking}

@app.get("/alerts")
async def get_alerts():
    alerts=[a for a in agent_log if a.get("action_type") not in ("resolved",)]
    return {"count":len(alerts),"alerts":alerts[:20]}

@app.get("/fleet_stats")
async def fleet_stats():
    total=10247; critical=random.randint(120,180); warning=random.randint(400,600)
    top10=sorted([{"id":f"MCH-{random.randint(1000,9999)}","risk":round(random.uniform(75,99),1),
                   "root_cause":random.choice(["Bearing wear","Cooling failure","RPM instability","Electrical issue"]),
                   "location":random.choice(["Plant A","Plant B","Plant C","Unit 4","Unit 7"])}
                  for _ in range(10)],key=lambda x:-x["risk"])
    return {"total":total,"healthy":total-critical-warning,"warning":warning,"critical":critical,
            "top10":top10,"estimated_loss_inr":round(sum(t["risk"]*12000 for t in top10)),
            "uptime_pct":round(random.uniform(94,98),1)}

@app.get("/what_if")
async def what_if(machine_id: str=Query(...), temperature: float=Query(...),
                  vibration: float=Query(...), pressure: float=Query(...)):
    b=BASELINES.get(machine_id,{"temp":70,"vib":2,"rpm":1500,"current":12})

    # Direct risk calculation from absolute values — no history needed
    def sensor_score(val, baseline, warn, crit):
        if val <= baseline: return 0.0
        if val >= crit:     return 40.0
        if val >= warn:     return 20.0 + 20.0 * (val - warn) / (crit - warn)
        return 10.0 * (val - baseline) / (warn - baseline)

    temp_score = sensor_score(temperature, b["temp"],    85,  100)
    vib_score  = sensor_score(vibration,   b["vib"],     4.5, 6.5)
    cur_score  = sensor_score(pressure,    b["current"], 22,  26)
    multi      = sum(1 for s in [temp_score, vib_score, cur_score] if s > 10) >= 2
    raw_risk   = min(100, temp_score + vib_score + cur_score + (15 if multi else 0))

    # Root cause from values
    temp_bad = temperature > 85; vib_bad = vibration > 4.5; cur_bad = pressure > 22
    if temp_bad and vib_bad:   cause = "Bearing wear"
    elif cur_bad and temp_bad: cause = "Electrical overload"
    elif temp_bad:             cause = "Cooling failure"
    elif vib_bad:              cause = "Mechanical vibration issue"
    elif cur_bad:              cause = "Electrical load spike"
    else:                      cause = "Normal operation"

    risk  = round(raw_risk, 1)
    color = _color(risk); status = _status(risk)
    action_map = {
        "green":  "No action needed",
        "yellow": "Inspect within 24 hours",
        "orange": "Plan maintenance in next shift",
        "red":    "Immediate shutdown required",
    }
    action = action_map[color]
    reasoning = (
        f"Temperature is {'above' if temp_bad else 'within'} safe range ({temperature:.1f}C). "
        f"Vibration is {'elevated' if vib_bad else 'normal'} ({vibration:.2f} mm/s). "
        f"Current is {'high' if cur_bad else 'normal'} ({pressure:.1f}A). "
        f"{'Multiple sensors abnormal — high confidence issue.' if multi else ''}"
    )
    mgr=_mgr(risk, cause, action)
    hrs=None
    if temperature > b["temp"]:
        sl=(temperature-b["temp"])/10
        if sl>0:
            rem=(CRIT_TEMP-temperature)/sl
            hrs=round(rem/60,1) if rem>0 else 0
    return {"risk":risk,"status":status,"color":color,
            "root_cause":cause,"recommended_action":action,
            "reasoning":reasoning,"predicted_failure_hours":hrs,"manager_explain":mgr}

@app.get("/history_analytics")
async def history_analytics(machine_id: str=Query(default="CNC_01")):
    now=time.time(); base=random.uniform(20,45); points=[]
    for i in range(48):
        t=now-(48-i)*1800; spike=35 if 20<i<26 else 0
        r=round(max(0,min(100,base+random.gauss(0,4)+spike+i*0.25)),1)
        b=BASELINES.get(machine_id,{"temp":70,"vib":2,"current":12})
        points.append({"time":time.strftime("%H:%M",time.localtime(t)),"risk":r,
                        "temperature":round(b["temp"]+random.gauss(0,2)+spike*0.2,1),
                        "vibration":round(b["vib"]+random.gauss(0,0.2)+spike*0.02,2),
                        "pressure":round(b["current"]+random.gauss(0,0.5),1)})
    freq=[{"hour":f"{h:02d}:00","alerts":random.randint(0,4)} for h in range(24)]
    return {"machine_id":machine_id,"points":points,"alert_frequency":freq}

@app.get("/chat")
async def chat(q: str=Query(...)):
    ql=q.lower()
    if not latest: return {"reply":"No data yet. Please wait for stream to initialize."}
    if any(w in ql for w in ["critical","worst","highest","danger"]):
        w=max(latest.values(),key=lambda x:x["risk"])
        return {"reply":f"{w['machine']} is most critical at {w['risk']:.0f}% risk. {w['explanation']}"}
    if any(w in ql for w in ["summary","all","overview","fleet"]):
        lines=[f"{v['machine']}: {v['risk']:.0f}% ({v['status']})" for v in latest.values()]
        return {"reply":"Fleet status:\n"+"\n".join(lines)}
    if any(w in ql for w in ["fix","first","priority","should","action"]):
        top=max(latest.values(),key=lambda x:x["risk"])
        return {"reply":f"Fix {top['machine']} first - {top['risk']:.0f}% risk.\nReason: {top['agent_reasoning']}\nAction: {top['recommended_action']}"}
    if any(w in ql for w in ["predict","fail","when","next"]):
        preds=[(v["machine"],v["predicted_failure"]) for v in latest.values() if v.get("predicted_failure")]
        return {"reply":"; ".join(f"{m}: {p}" for m,p in preds) if preds else "No imminent failures predicted."}
    if any(w in ql for w in ["technician","assigned","who"]):
        lines=[f"{v['machine']}: {v.get('assigned_technician',{}).get('name','Unassigned') if v.get('assigned_technician') else 'No action needed'}"
               for v in latest.values()]
        return {"reply":"Assigned technicians:\n"+"\n".join(lines)}
    for mid in MACHINES:
        if mid.lower() in ql:
            a=latest.get(mid)
            if a: return {"reply":a["explanation"]}
    top=max(latest.values(),key=lambda x:x["risk"])
    return {"reply":f"Top concern: {top['machine']} at {top['risk']:.0f}% risk.\n{top['explanation']}"}

@app.get("/agent_memory")
async def get_agent_memory(): return {"memory": agent_memory}

@app.get("/email_log")
async def get_email_log(): return {"emails": email_log}

@app.get("/sms_log")
async def get_sms_log(): return {"sms": sms_log}

@app.get("/reports")
async def get_reports(): return {"count": len(email_log), "reports": email_log[:20]}

@app.get("/maintenance_tasks")
async def get_tasks(): return {"count": len(maint_tasks), "tasks": maint_tasks}

@app.patch("/maintenance_tasks/{task_id}")
async def update_task(task_id: str, body: dict):
    for t in maint_tasks:
        if t["id"] == task_id:
            t["status"]     = body.get("status", t["status"])
            t["updated_at"] = time.strftime("%H:%M:%S")
            return {"ok": True, "task": t}
    return {"error": "Task not found"}

@app.get("/baselines")
async def get_baselines(): return {"learned_baselines": learned_baselines}

@app.get("/learning_status")
async def learning_status():
    result = {}
    for mid in MACHINES:
        mem = agent_memory[mid]
        history_list = mem.get("action_history", [])
        resolved = [h for h in history_list if h.get("outcome") == "resolved"]
        result[mid] = {
            "machine": DISPLAY.get(mid, mid),
            "baseline_updates": mem.get("baseline_update_count", 0),
            "actions_taken": len(history_list),
            "resolved_count": len(resolved),
            "current_baselines": {
                s: {"mean": round(learned_baselines[mid][s]["mean"], 2),
                    "std":  round(learned_baselines[mid][s]["std"],  3)}
                for s in ["temperature_C", "vibration_mm_s", "rpm", "current_A"]
            },
            "agent_status": mem["status"],
        }
    return {"learning": result}

