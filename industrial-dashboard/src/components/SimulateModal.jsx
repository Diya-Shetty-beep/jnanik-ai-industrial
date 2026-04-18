import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Zap, TrendingUp, Radio } from 'lucide-react'

const MACHINES = ['CNC_01', 'CNC_02', 'PUMP_03', 'CONVEYOR_04']
const MODES = [
  { id: 'spike',  label: 'Spike',       icon: Zap,        desc: 'Sudden sensor spike — simulates shock load',       color: 'text-red-400    border-red-500/30    bg-red-500/10'    },
  { id: 'drift',  label: 'Drift',       icon: TrendingUp, desc: 'Gradual sensor drift — simulates wear over time',   color: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10' },
  { id: 'multi',  label: 'Multi-sensor',icon: Radio,      desc: 'Multiple sensors anomaly — simulates electrical',   color: 'text-orange-400 border-orange-500/30 bg-orange-500/10' },
]

export default function SimulateModal({ onClose, defaultMachine }) {
  const [machine, setMachine] = useState(defaultMachine || 'A')
  const [mode, setMode] = useState('spike')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  const trigger = async () => {
    setLoading(true)
    try {
      await fetch(`/simulate?machine_id=${machine}&mode=${mode}`, { method: 'POST' })
      setDone(true)
      setTimeout(onClose, 1500)
    } catch {
      alert('Backend unavailable')
    }
    setLoading(false)
  }

  return (
    <AnimatePresence>
      <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
        <motion.div
          className="relative glass-bright rounded-2xl p-6 w-full max-w-md border border-white/10 shadow-2xl"
          initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: 'spring', damping: 20 }}
        >
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-widest mb-1">Failure Simulation</p>
              <h2 className="text-xl font-bold text-white">Trigger Failure Mode</h2>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
              <X size={18} />
            </button>
          </div>

          {/* Machine selector */}
          <div className="mb-4">
            <p className="text-xs text-slate-500 uppercase tracking-widest mb-2">Select Machine</p>
            <div className="flex gap-2 flex-wrap">
              {MACHINES.map(m => (
                <button key={m} onClick={() => setMachine(m)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all min-w-[80px] ${
                    machine === m
                      ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}>
                  {m.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Mode selector */}
          <div className="mb-5">
            <p className="text-xs text-slate-500 uppercase tracking-widest mb-2">Failure Mode</p>
            <div className="space-y-2">
              {MODES.map(m => {
                const Icon = m.icon
                return (
                  <button key={m.id} onClick={() => setMode(m.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${
                      mode === m.id ? m.color : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/8'
                    }`}>
                    <Icon size={16} />
                    <div>
                      <p className="text-sm font-semibold">{m.label}</p>
                      <p className="text-xs opacity-70">{m.desc}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <button
            onClick={trigger}
            disabled={loading || done}
            className={`w-full py-3 rounded-xl font-bold text-sm transition-all ${
              done
                ? 'bg-green-500/20 border border-green-500/40 text-green-400'
                : 'bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white shadow-lg'
            }`}
          >
            {done ? '✓ Simulation Triggered' : loading ? 'Triggering...' : `Trigger ${mode} on Machine ${machine}`}
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
