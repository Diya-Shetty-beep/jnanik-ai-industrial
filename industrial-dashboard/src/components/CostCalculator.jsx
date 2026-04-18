import { useEffect, useState, useRef } from 'react'
import { motion } from 'framer-motion'
import { IndianRupee, TrendingDown, TrendingUp } from 'lucide-react'
import { useMachineStore } from '../store/useMachineStore'

// Cost per hour of downtime per machine type (INR)
const DOWNTIME_COST_PER_HOUR = {
  CNC_01:      2400,
  CNC_02:      2400,
  PUMP_03:     1800,
  CONVEYOR_04: 1200,
}
// Cost saved per hour by early detection (vs reactive repair)
const SAVINGS_MULTIPLIER = 4.5  // early fix costs ~4.5x less than breakdown repair

function formatINR(n) {
  if (n >= 100000) return `₹${(n/100000).toFixed(1)}L`
  if (n >= 1000)   return `₹${(n/1000).toFixed(1)}K`
  return `₹${Math.round(n)}`
}

export default function CostCalculator() {
  const { machines, machineIds } = useMachineStore()
  const [sessionSaved, setSessionSaved] = useState(0)
  const [liveRisk, setLiveRisk]         = useState(0)
  const tickRef = useRef(null)
  const startRef = useRef(Date.now())

  // Accumulate savings every second based on current risk levels
  useEffect(() => {
    tickRef.current = setInterval(() => {
      const vals = machineIds.map(id => machines[id]).filter(Boolean)
      if (!vals.length) return

      // For each machine with risk > 40, we're "saving" money by detecting early
      let savingsPerSec = 0
      vals.forEach(m => {
        if (m.risk > 40) {
          const costPerHour = DOWNTIME_COST_PER_HOUR[m.machineId] || 1500
          const riskFactor  = m.risk / 100
          savingsPerSec += (costPerHour * SAVINGS_MULTIPLIER * riskFactor) / 3600
        }
      })
      setSessionSaved(s => s + savingsPerSec)

      // Live potential loss if ignored
      const totalRisk = vals.reduce((s, m) => s + (m.risk > 40 ? m.risk : 0), 0)
      setLiveRisk(totalRisk)
    }, 1000)
    return () => clearInterval(tickRef.current)
  }, [machines, machineIds])

  const vals          = machineIds.map(id => machines[id]).filter(Boolean)
  const criticalCost  = vals.filter(m => m.risk > 82)
                           .reduce((s, m) => s + (DOWNTIME_COST_PER_HOUR[m.machineId] || 1500), 0)
  const sessionMins   = Math.floor((Date.now() - startRef.current) / 60000)

  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 mb-3">
        <IndianRupee size={15} className="text-green-600"/>
        <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">Downtime Cost Intelligence</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {/* Savings this session */}
        <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            <TrendingDown size={12} className="text-green-600"/>
            <p className="text-[10px] text-green-600 font-semibold uppercase">Saved This Session</p>
          </div>
          <motion.p key={Math.floor(sessionSaved/100)}
            initial={{ scale: 0.95 }} animate={{ scale: 1 }}
            className="text-xl font-black text-green-700">
            {formatINR(sessionSaved)}
          </motion.p>
          <p className="text-[9px] text-green-600 mt-0.5">by early detection ({sessionMins}m)</p>
        </div>

        {/* Live risk cost if ignored */}
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            <TrendingUp size={12} className="text-red-600"/>
            <p className="text-[10px] text-red-600 font-semibold uppercase">Loss if Ignored</p>
          </div>
          <p className="text-xl font-black text-red-700">
            {formatINR(criticalCost)}<span className="text-xs font-normal">/hr</span>
          </p>
          <p className="text-[9px] text-red-600 mt-0.5">from critical machines</p>
        </div>

        {/* Per machine breakdown */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <p className="text-[10px] text-slate-500 font-semibold uppercase mb-1.5">Per Machine/hr</p>
          <div className="space-y-1">
            {vals.sort((a,b) => b.risk-a.risk).slice(0,3).map(m => (
              <div key={m.machineId} className="flex items-center justify-between">
                <span className="text-[10px] text-slate-600 truncate">{m.machineId}</span>
                <span className={`text-[10px] font-bold ${m.risk>82?'text-red-600':m.risk>40?'text-amber-600':'text-green-600'}`}>
                  {m.risk > 40 ? formatINR(DOWNTIME_COST_PER_HOUR[m.machineId]||1500) : 'OK'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
