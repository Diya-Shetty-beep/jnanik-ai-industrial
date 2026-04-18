import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, IndianRupee, AlertTriangle, CheckCircle, Mail } from 'lucide-react'

export default function ManagerModal({ analysis, onClose }) {
  const [sent, setSent] = useState(false)
  if (!analysis) return null
  const mgr = analysis.manager_explain || {}

  const handleSend = () => { setSent(true); setTimeout(onClose, 2000) }

  return (
    <AnimatePresence>
      <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose}/>
        <motion.div
          className="relative bg-white rounded-2xl p-6 w-full max-w-md border border-slate-200 shadow-2xl"
          initial={{ scale: 0.95, opacity: 0, y: 16 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0 }}
          transition={{ type: 'spring', damping: 20 }}
        >
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-widest mb-1">Manager Report</p>
              <h2 className="text-lg font-bold text-slate-800">{analysis.machine}</h2>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors">
              <X size={16}/>
            </button>
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-3">
            <p className="text-xs text-blue-600 uppercase tracking-wider mb-1.5 font-medium">What's happening?</p>
            <p className="text-sm text-slate-700 leading-relaxed">{mgr.simple_explanation}</p>
          </div>

          <div className="bg-red-50 border border-red-100 rounded-xl p-4 mb-3 flex items-center gap-3">
            <IndianRupee size={20} className="text-red-500 shrink-0"/>
            <div>
              <p className="text-xs text-red-500 uppercase tracking-wider mb-0.5 font-medium">Estimated Loss if Ignored</p>
              <p className="text-2xl font-bold text-slate-800">{mgr.financial_loss_display || '₹0'}</p>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 mb-4 flex items-start gap-3">
            <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5"/>
            <div>
              <p className="text-xs text-amber-600 uppercase tracking-wider mb-1 font-medium">Recommended Action</p>
              <p className="text-sm text-slate-700 font-medium">{mgr.one_line_action}</p>
              <span className="text-xs font-bold text-amber-600 mt-1 block">{mgr.urgency}</span>
            </div>
          </div>

          {sent ? (
            <div className="flex items-center justify-center gap-2 py-3 rounded-xl bg-green-50 border border-green-200 text-green-700 text-sm font-semibold">
              <CheckCircle size={16}/> Report sent to manager@factory.com
            </div>
          ) : (
            <button onClick={handleSend}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-all shadow-sm">
              <Mail size={14}/> Send Report to Manager
            </button>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
