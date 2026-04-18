import { motion, AnimatePresence } from 'framer-motion'
import { X, AlertTriangle, Clock, Wrench, Activity } from 'lucide-react'

export default function ExplainModal({ analysis, onClose }) {
  if (!analysis) return null
  const risk = analysis.risk || 0
  const barColor = risk > 90 ? 'bg-red-500' : risk > 70 ? 'bg-orange-500' : risk > 45 ? 'bg-amber-400' : 'bg-green-500'

  return (
    <AnimatePresence>
      <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose}/>
        <motion.div
          className="relative bg-white rounded-2xl p-6 w-full max-w-lg border border-slate-200 shadow-2xl"
          initial={{ scale: 0.95, opacity: 0, y: 16 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0 }}
          transition={{ type: 'spring', damping: 20 }}
        >
          <div className="flex items-start justify-between mb-5">
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-widest mb-1">AI Analysis</p>
              <h2 className="text-xl font-bold text-slate-800">{analysis.machine}</h2>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors">
              <X size={18}/>
            </button>
          </div>

          {/* Risk bar */}
          <div className="mb-5">
            <div className="flex justify-between text-xs text-slate-500 mb-1.5">
              <span>Risk Score</span>
              <span className="font-bold text-slate-800">{risk}%</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <motion.div className={`h-full rounded-full ${barColor}`}
                initial={{ width: 0 }} animate={{ width: `${risk}%` }} transition={{ duration: 0.8 }}/>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-5">
            {[
              { icon: AlertTriangle, label: 'Root Cause',  value: analysis.root_cause },
              { icon: Clock,         label: 'Prediction',  value: analysis.predicted_failure || 'No failure predicted' },
              { icon: Wrench,        label: 'Action',      value: analysis.recommended_action },
              { icon: Activity,      label: 'Evidence',    value: analysis.sensor_evidence },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <div className="flex items-center gap-1.5 text-xs text-blue-600 mb-1">
                  <Icon size={12}/><span className="uppercase tracking-wider font-medium">{label}</span>
                </div>
                <p className="text-sm text-slate-700 font-medium leading-snug">{value}</p>
              </div>
            ))}
          </div>

          <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
            <p className="text-xs text-blue-600 uppercase tracking-wider mb-2 font-medium">AI Explanation</p>
            <p className="text-sm text-slate-700 leading-relaxed">{analysis.explanation}</p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
