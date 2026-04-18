import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Brain, ChevronDown, ChevronUp, CheckCircle, AlertTriangle,
         Eye, BarChart2, Lightbulb, Zap, Phone, Clock } from 'lucide-react'
import { useMachineStore } from '../store/useMachineStore'

// Build reasoning chain from machine data
function buildChain(m) {
  if (!m || !m.anomalies) return []
  const chain = []
  const anom  = m.anomalies

  // Step 1: Observe
  const sensors = Object.entries(anom)
    .filter(([,v]) => v.anomaly)
    .map(([s,v]) => `${s} ${v.deviation > 0 ? '+' : ''}${v.deviation?.toFixed(1)}σ (${v.trend})`)
  chain.push({
    step: 1, icon: Eye, color: 'text-blue-600', bg: 'bg-blue-50 border-blue-200',
    label: 'OBSERVE',
    text: sensors.length
      ? `Detected anomalies: ${sensors.join(', ')}`
      : `All ${Object.keys(anom).length} sensors within normal range`,
  })

  // Step 2: Analyze
  const multi = Object.values(anom).filter(v => v.anomaly).length >= 2
  chain.push({
    step: 2, icon: BarChart2, color: 'text-purple-600', bg: 'bg-purple-50 border-purple-200',
    label: 'ANALYZE',
    text: multi
      ? `Multi-sensor anomaly confirmed. Cross-correlation indicates ${m.root_cause}.`
      : m.root_cause !== 'Normal operation'
        ? `Single-sensor pattern matches ${m.root_cause} signature.`
        : 'No anomaly pattern detected. Machine operating normally.',
  })

  // Step 3: Decide
  const conf = Math.min(99, Math.round(50 + m.risk * 0.5))
  chain.push({
    step: 3, icon: Lightbulb, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200',
    label: 'DECIDE',
    text: `Decision: "${m.agent_decision?.replace(/_/g,' ') || 'monitor'}" — ${conf}% confidence. Risk score: ${m.risk?.toFixed(1)}%.${m.predicted_failure ? ` Prediction: ${m.predicted_failure}.` : ''}`,
  })

  // Step 4: Act
  const acted = m.agent_action
  chain.push({
    step: 4, icon: Zap, color: acted ? 'text-orange-600' : 'text-slate-400',
    bg: acted ? 'bg-orange-50 border-orange-200' : 'bg-slate-50 border-slate-200',
    label: 'ACT',
    text: acted
      ? `${m.recommended_action}. Assigned ${acted.technician?.name || 'technician'} (${acted.technician?.role || ''}).`
      : `No action taken — risk below threshold or cooldown active.`,
  })

  // Step 5: Notify
  chain.push({
    step: 5, icon: Phone, color: acted?.sms_sent ? 'text-green-600' : 'text-slate-400',
    bg: acted?.sms_sent ? 'bg-green-50 border-green-200' : 'bg-slate-50 border-slate-200',
    label: 'NOTIFY',
    text: acted?.sms_sent
      ? `SMS sent to ${acted.technician?.name} (${acted.technician?.phone}). Push notification sent via ntfy.`
      : 'No notification sent — action not required.',
  })

  return chain
}

export default function AgentDecisionLog() {
  const { machines, machineIds, sortedIds } = useMachineStore()
  const [selected, setSelected] = useState(null)
  const [expanded, setExpanded] = useState(true)

  // Auto-select highest risk machine
  useEffect(() => {
    const top = sortedIds()[0]
    if (top && machines[top]) setSelected(top)
  }, [machines])

  const m     = selected ? machines[selected] : null
  const chain = buildChain(m)

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Brain size={15} className="text-blue-600"/>
          <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">Agent Decision Log</p>
          <span className="text-[9px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-bold border border-blue-200">
            LIVE
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* Machine selector */}
          <div className="flex gap-1">
            {machineIds.map(id => (
              <button key={id} onClick={() => setSelected(id)}
                className={`text-[10px] px-2 py-0.5 rounded-full border transition-all font-medium ${
                  selected === id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white border-slate-200 text-slate-500 hover:border-blue-300'
                }`}>
                {id.replace('_0','').replace('CONVEYOR_04','CONV')}
              </button>
            ))}
          </div>
          <button onClick={() => setExpanded(e => !e)} className="text-slate-400 hover:text-slate-600">
            {expanded ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height:0, opacity:0 }} animate={{ height:'auto', opacity:1 }}
            exit={{ height:0, opacity:0 }} className="overflow-hidden">

            {!m ? (
              <p className="text-xs text-slate-400 text-center py-4">Waiting for data...</p>
            ) : (
              <div className="space-y-2">
                {chain.map((step, i) => {
                  const Icon = step.icon
                  return (
                    <motion.div key={step.step}
                      initial={{ opacity:0, x:-10 }} animate={{ opacity:1, x:0 }}
                      transition={{ delay: i*0.05 }}
                      className={`flex items-start gap-3 p-2.5 rounded-xl border ${step.bg}`}>
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${step.bg}`}>
                        <Icon size={12} className={step.color}/>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className={`text-[9px] font-black uppercase tracking-widest ${step.color}`}>
                            Step {step.step}: {step.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{step.text}</p>
                      </div>
                    </motion.div>
                  )
                })}

                {/* Timestamp */}
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400 pt-1">
                  <Clock size={9}/>
                  Last updated: {new Date().toLocaleTimeString()} · Machine: {m.machine}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
