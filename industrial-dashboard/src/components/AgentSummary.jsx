import { motion } from 'framer-motion'
import { Bot, AlertTriangle, CheckCircle, Clock } from 'lucide-react'
import { useMachineStore } from '../store/useMachineStore'

export default function AgentSummary() {
  const { machines, sortedIds, agentSummary } = useMachineStore()
  const summary  = agentSummary()
  const sorted   = sortedIds()
  const vals     = Object.values(machines).filter(Boolean)
  const critical = vals.filter(m => m.risk > 82)
  const warning  = vals.filter(m => m.risk > 40 && m.risk <= 82)
  const isCrit   = critical.length > 0
  const isWarn   = warning.length > 0

  // Plain English summary
  const plainSummary = (() => {
    if (!vals.length) return 'Starting up — connecting to machines...'
    if (isCrit) {
      const m = critical[0]
      return `${m.machine} needs immediate attention. Risk is at ${m.risk?.toFixed(0)}%. The AI has already notified the team.`
    }
    if (isWarn) {
      const m = warning[0]
      return `${m.machine} is showing early signs of a problem. Monitoring closely and maintenance has been scheduled.`
    }
    return `All ${vals.length} machines are running normally. No action needed right now.`
  })()

  return (
    <div className={`card p-4 border-l-4 ${
      isCrit ? 'border-l-red-500' : isWarn ? 'border-l-amber-500' : 'border-l-green-500'
    }`}>
      <div className="flex items-start gap-3">
        <motion.div
          animate={isCrit ? { scale: [1, 1.06, 1] } : {}}
          transition={{ duration: 1.5, repeat: Infinity }}
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            isCrit ? 'bg-red-100' : isWarn ? 'bg-amber-100' : 'bg-green-100'
          }`}>
          {isCrit ? <AlertTriangle size={18} className="text-red-600"/>
           : isWarn ? <Clock size={18} className="text-amber-600"/>
           : <CheckCircle size={18} className="text-green-600"/>}
        </motion.div>

        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-xs text-slate-400 font-medium">Jnanik AI Agent</p>
            <span className="text-[9px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-bold border border-blue-200">
              AUTO-MONITORING
            </span>
          </div>
          <p className={`text-sm font-semibold leading-snug ${
            isCrit ? 'text-red-700' : isWarn ? 'text-amber-700' : 'text-green-700'
          }`}>{plainSummary}</p>
        </div>

        {/* Quick stats */}
        <div className="flex gap-2 shrink-0">
          {[
            { n: critical.length, label: 'Critical', color: 'text-red-600',   bg: 'bg-red-50 border-red-200'   },
            { n: warning.length,  label: 'Warning',  color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200'},
            { n: vals.length - critical.length - warning.length, label: 'Normal', color: 'text-green-600', bg: 'bg-green-50 border-green-200'},
          ].map(s => (
            <div key={s.label} className={`text-center px-3 py-1.5 rounded-xl border ${s.bg}`}>
              <p className={`text-lg font-bold ${s.color}`}>{s.n}</p>
              <p className={`text-[9px] font-medium ${s.color}`}>{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
