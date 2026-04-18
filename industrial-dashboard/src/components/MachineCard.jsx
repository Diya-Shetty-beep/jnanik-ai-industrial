import { memo, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import ExplainModal from './ExplainModal'

// Human-readable translations
const PLAIN_STATUS = {
  'Normal':               { label: 'Running fine',        badge: 'badge-green',  border: 'border-l-green-400'  },
  'Warning':              { label: 'Needs attention',      badge: 'badge-yellow', border: 'border-l-amber-400'  },
  'Schedule Maintenance': { label: 'Maintenance needed',   badge: 'badge-orange', border: 'border-l-orange-500' },
  'Critical Shutdown':    { label: 'Stop immediately',     badge: 'badge-red',    border: 'border-l-red-500'    },
}
const RISK_COLOR = {
  green: 'text-green-600', yellow: 'text-amber-600', orange: 'text-orange-600', red: 'text-red-600'
}
const RING_COLOR = {
  green: '#16a34a', yellow: '#ca8a04', orange: '#ea580c', red: '#dc2626'
}
const PLAIN_CAUSE = {
  'Bearing wear':                          'Machine is shaking more than normal',
  'RPM instability / Clog developing':     'Machine is slowing down — possible blockage',
  'Electrical issue / Multi-sensor failure':'Multiple sensors acting abnormally',
  'Cooling anomaly (transient)':           'Brief overheating detected',
  'Thermal drift':                         'Temperature slowly rising',
  'Electrical load spike':                 'Power usage spiked briefly',
  'Normal operation':                      'Everything looks good',
}

const MachineCard = memo(function MachineCard({ machine, isTopRisk, selected, onClick, onSimulate }) {
  const [showDetail, setShowDetail] = useState(false)
  if (!machine) return <SkeletonCard/>

  const sc     = PLAIN_STATUS[machine.status] || PLAIN_STATUS['Normal']
  const rc     = RISK_COLOR[machine.color]    || RISK_COLOR.green
  const stroke = RING_COLOR[machine.color]    || RING_COLOR.green
  const circ   = 2 * Math.PI * 38
  const offset = circ * (1 - (machine.risk || 0) / 100)
  const plainCause = PLAIN_CAUSE[machine.root_cause] || machine.root_cause

  return (
    <>
      <motion.div layout={false} whileHover={{ y: -2 }} transition={{ duration: 0.15 }}
        onClick={onClick}
        className={`machine-card-fixed card card-hover cursor-pointer flex flex-col p-5 border-l-4 ${sc.border} ${selected ? 'ring-2 ring-blue-400' : ''}`}>

        {/* Machine name + status */}
        <div className="flex items-start justify-between mb-4 shrink-0">
          <div>
            <p className="text-xs text-slate-400 mb-0.5">Industrial Machine</p>
            <h3 className="text-base font-bold text-slate-800">{machine.machine}</h3>
            {isTopRisk && <span className="text-[10px] text-red-600 font-bold">Highest risk right now</span>}
          </div>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${sc.badge}`}>{sc.label}</span>
        </div>

        {/* Risk gauge — centered, big */}
        <div className="flex items-center justify-center mb-4 shrink-0">
          <div className="relative">
            <svg width="90" height="90" viewBox="0 0 90 90">
              <circle cx="45" cy="45" r="38" fill="none" stroke="#f1f5f9" strokeWidth="7"/>
              <motion.circle cx="45" cy="45" r="38" fill="none"
                stroke={stroke} strokeWidth="7" strokeLinecap="round"
                strokeDasharray={circ}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                transform="rotate(-90 45 45)"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.p key={machine.risk} initial={{ scale: 0.9 }} animate={{ scale: 1 }}
                className={`text-xl font-black ${rc}`}>{machine.risk?.toFixed(0)}%</motion.p>
              <p className="text-[9px] text-slate-400 uppercase">Risk</p>
            </div>
          </div>
        </div>

        {/* Plain English issue */}
        <div className="flex-1 mb-3">
          <div className={`rounded-xl px-3 py-2 h-full flex items-center ${
            machine.root_cause === 'Normal operation'
              ? 'bg-green-50 border border-green-100'
              : 'bg-amber-50 border border-amber-100'
          }`}>
            <p className={`text-xs font-medium ${machine.root_cause === 'Normal operation' ? 'text-green-700' : 'text-amber-800'}`}>
              {machine.root_cause === 'Normal operation' ? '✓ ' : '⚠ '}{plainCause}
              {machine.predicted_failure && (
                <span className="text-red-600 ml-1">· {machine.predicted_failure}</span>
              )}
            </p>
          </div>
        </div>

        {/* View details button */}
        <button onClick={e => { e.stopPropagation(); setShowDetail(true) }}
          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 border border-slate-200 text-slate-600 hover:bg-slate-200 transition-all shrink-0">
          <ChevronRight size={12}/> View Details
        </button>
      </motion.div>

      {showDetail && <ExplainModal analysis={machine} onClose={() => setShowDetail(false)}/>}
    </>
  )
})

export default MachineCard

function SkeletonCard() {
  return (
    <div className="machine-card-fixed card p-5 animate-pulse flex flex-col gap-4">
      <div className="h-5 bg-slate-100 rounded w-2/3"/>
      <div className="h-20 bg-slate-100 rounded-full w-20 mx-auto"/>
      <div className="h-10 bg-slate-100 rounded"/>
      <div className="h-8 bg-slate-100 rounded"/>
    </div>
  )
}
