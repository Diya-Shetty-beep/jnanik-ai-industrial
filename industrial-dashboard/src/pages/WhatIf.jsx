import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Zap, CheckCircle, TrendingUp } from 'lucide-react'

const MACHINES = ['CNC_01', 'CNC_02', 'PUMP_03', 'CONVEYOR_04']
const MACHINE_LABELS = {
  CNC_01: 'CNC 1', CNC_02: 'CNC 2', PUMP_03: 'Pump 3', CONVEYOR_04: 'Conveyor 4'
}
const DEFAULTS = {
  CNC_01:      { temperature: 72,  vibration: 1.8, current: 12.5 },
  CNC_02:      { temperature: 68,  vibration: 1.5, current: 11.8 },
  PUMP_03:     { temperature: 55,  vibration: 2.2, current: 18.0 },
  CONVEYOR_04: { temperature: 45,  vibration: 0.9, current: 8.5  },
}
const WARN  = { temperature: 85,  vibration: 4.5, current: 22 }
const CRIT  = { temperature: 100, vibration: 6.5, current: 26 }

// Compute risk purely on the frontend — instant, no API needed
function computeRisk(vals, baseline) {
  let score = 0

  const sensors = ['temperature', 'vibration', 'current']
  const anomalous = []

  for (const s of sensors) {
    const val  = vals[s]
    const base = baseline[s]
    const warn = WARN[s]
    const crit = CRIT[s]

    if (val >= crit) {
      score += 35; anomalous.push(s)
    } else if (val >= warn) {
      score += 20 + 15 * (val - warn) / (crit - warn)
      anomalous.push(s)
    } else if (val > base) {
      score += 8 * (val - base) / (warn - base)
    }
  }

  // Multi-sensor bonus
  if (anomalous.length >= 2) score += 15

  const risk = Math.min(100, Math.round(score * 10) / 10)

  // Root cause
  const tempBad = vals.temperature >= WARN.temperature
  const vibBad  = vals.vibration   >= WARN.vibration
  const curBad  = vals.current     >= WARN.current

  let rootCause = 'Normal operation'
  if (tempBad && vibBad)   rootCause = 'Bearing wear'
  else if (tempBad && curBad) rootCause = 'Electrical overload'
  else if (tempBad)        rootCause = 'Cooling failure'
  else if (vibBad)         rootCause = 'Mechanical vibration issue'
  else if (curBad)         rootCause = 'Electrical load spike'

  // Color + status
  const color  = risk > 82 ? 'red' : risk > 60 ? 'orange' : risk > 40 ? 'yellow' : 'green'
  const status = risk > 82 ? 'Critical Shutdown' : risk > 60 ? 'Schedule Maintenance' : risk > 40 ? 'Warning' : 'Normal'
  const action = risk > 82 ? 'Immediate shutdown required'
               : risk > 60 ? 'Plan maintenance in next shift'
               : risk > 40 ? 'Inspect within 24 hours'
               : 'No action needed'

  // Failure prediction
  let prediction = null
  if (vals.temperature > baseline.temperature) {
    const slope = (vals.temperature - baseline.temperature) / 10
    if (slope > 0) {
      const rem = (CRIT.temperature - vals.temperature) / slope
      if (rem > 0 && rem < 200) prediction = `Failure in ~${Math.round(rem / 60 * 10) / 10}h`
    }
  }

  // Plain English reasoning
  const parts = []
  if (tempBad) parts.push(`temperature is ${vals.temperature.toFixed(1)}°C (above safe limit of ${WARN.temperature}°C)`)
  if (vibBad)  parts.push(`vibration is ${vals.vibration.toFixed(2)} mm/s (elevated)`)
  if (curBad)  parts.push(`current draw is ${vals.current.toFixed(1)}A (high)`)
  const reasoning = parts.length
    ? `Machine is showing: ${parts.join(', ')}. This indicates ${rootCause.toLowerCase()}.`
    : 'All sensors within normal operating range.'

  const loss = risk > 82 ? 1000000 : risk > 60 ? 200000 : risk > 40 ? 50000 : 0

  return { risk, color, status, action, rootCause, prediction, reasoning, loss }
}

export default function WhatIf() {
  const [machine, setMachine] = useState('CNC_01')
  const [vals, setVals]       = useState({ ...DEFAULTS.CNC_01 })
  const [applied, setApplied] = useState(false)

  // Reset when machine changes
  useEffect(() => {
    setVals({ ...DEFAULTS[machine] })
  }, [machine])

  // Compute instantly — no API, no loading state
  const result = useMemo(() => computeRisk(vals, DEFAULTS[machine]), [vals, machine])

  const applyToLive = async () => {
    await fetch(`/simulate?machine_id=${machine}&mode=spike`, { method: 'POST' })
    setApplied(true)
    setTimeout(() => setApplied(false), 3000)
  }

  const rc = result.color === 'red' ? 'text-red-600' : result.color === 'orange' ? 'text-orange-600' :
             result.color === 'yellow' ? 'text-amber-600' : 'text-green-600'
  const rb = result.color === 'red' ? 'bg-red-50 border-red-200' : result.color === 'orange' ? 'bg-orange-50 border-orange-200' :
             result.color === 'yellow' ? 'bg-amber-50 border-amber-200' : 'bg-green-50 border-green-200'
  const stroke = result.color === 'red' ? '#dc2626' : result.color === 'orange' ? '#ea580c' :
                 result.color === 'yellow' ? '#ca8a04' : '#16a34a'
  const circ = 2 * Math.PI * 44

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
      className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-slate-800">What-If Simulator</h2>
        <p className="text-xs text-slate-400">Adjust sensor values — risk score updates instantly</p>
      </div>

      <div className="grid grid-cols-[340px_1fr] gap-5">
        {/* ── Controls ── */}
        <div className="card p-5 space-y-5">
          {/* Machine selector */}
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-widest mb-2 font-medium">Select Machine</p>
            <div className="grid grid-cols-2 gap-2">
              {MACHINES.map(m => (
                <button key={m} onClick={() => setMachine(m)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    machine === m ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'
                  }`}>{MACHINE_LABELS[m]}</button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          {[
            { key:'temperature', label:'Temperature', unit:'°C',   min:40,  max:120, step:0.5, color:'text-orange-600' },
            { key:'vibration',   label:'Vibration',   unit:'mm/s', min:0,   max:12,  step:0.1, color:'text-blue-600'   },
            { key:'current',     label:'Current',     unit:'A',    min:5,   max:28,  step:0.5, color:'text-purple-600' },
          ].map(s => (
            <div key={s.key}>
              <div className="flex justify-between mb-2">
                <span className={`text-sm font-semibold ${s.color}`}>{s.label}</span>
                <span className={`text-sm font-mono font-bold ${s.color}`}>
                  {vals[s.key]?.toFixed(s.key === 'vibration' ? 2 : 1)} {s.unit}
                </span>
              </div>
              <input type="range" min={s.min} max={s.max} step={s.step}
                value={vals[s.key]}
                onChange={e => setVals(v => ({ ...v, [s.key]: parseFloat(e.target.value) }))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-blue-600"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>{s.min}{s.unit}</span>
                <span className="text-slate-300">|</span>
                <span className={`font-medium ${s.color}`}>Warn: {WARN[s.key]}{s.unit}</span>
                <span className="text-slate-300">|</span>
                <span>{s.max}{s.unit}</span>
              </div>
            </div>
          ))}

          <button onClick={applyToLive}
            className={`w-full py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              applied ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-600 hover:bg-red-700 text-white'
            }`}>
            {applied ? <><CheckCircle size={14}/> Applied to live machine!</> : <><Zap size={14}/> Apply to Live Machine</>}
          </button>
        </div>

        {/* ── Result — always shows, no loading ── */}
        <div className="space-y-3">
          {/* Risk gauge */}
          <div className={`card p-5 border-2 ${rb}`}>
            <p className="text-sm font-bold text-slate-700 mb-4">Predicted Risk Score</p>
            <div className="flex items-center gap-6">
              <div className="relative shrink-0">
                <svg width="110" height="110" viewBox="0 0 110 110">
                  <circle cx="55" cy="55" r="44" fill="none" stroke="#f1f5f9" strokeWidth="8"/>
                  <motion.circle cx="55" cy="55" r="44" fill="none"
                    stroke={stroke} strokeWidth="8" strokeLinecap="round"
                    strokeDasharray={circ}
                    animate={{ strokeDashoffset: circ * (1 - result.risk / 100) }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    transform="rotate(-90 55 55)"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <motion.p key={result.risk} initial={{ scale: 0.85 }} animate={{ scale: 1 }}
                    className={`text-3xl font-black ${rc}`}>{result.risk.toFixed(0)}%</motion.p>
                  <p className="text-[10px] text-slate-400 uppercase">Risk</p>
                </div>
              </div>

              <div className="space-y-2.5 flex-1">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">Status</p>
                  <p className={`text-sm font-bold ${rc}`}>{result.status}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">Issue Detected</p>
                  <p className="text-sm font-semibold text-slate-700">{result.rootCause}</p>
                </div>
                {result.prediction && (
                  <div className="flex items-center gap-1.5 text-sm font-bold text-red-600">
                    <TrendingUp size={13}/>{result.prediction}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Reasoning */}
          <div className="card p-4">
            <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-2 font-medium">AI Reasoning</p>
            <p className="text-sm text-slate-700 leading-relaxed">{result.reasoning}</p>
          </div>

          {/* Action */}
          <div className="card p-4">
            <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-2 font-medium">Recommended Action</p>
            <p className={`text-sm font-bold ${rc}`}>{result.action}</p>
          </div>

          {/* Financial impact */}
          {result.loss > 0 && (
            <div className="card p-4 bg-red-50 border-red-100">
              <p className="text-[10px] text-red-500 uppercase tracking-wider mb-1 font-medium">Financial Impact if Ignored</p>
              <p className="text-2xl font-bold text-slate-800">₹{result.loss.toLocaleString('en-IN')}</p>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
