import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, ChevronRight } from 'lucide-react'
import ExplainModal from './ExplainModal'

const LEFT_BORDER = { green: 'border-l-green-400', yellow: 'border-l-amber-400', orange: 'border-l-orange-500', red: 'border-l-red-500' }
const RISK_TEXT   = { green: 'text-green-600', yellow: 'text-amber-600', orange: 'text-orange-600', red: 'text-red-600' }

export default function AlertPanel({ alerts, compact }) {
  const [selected, setSelected] = useState(null)
  const listRef = useRef(null)

  useEffect(() => { if (listRef.current) listRef.current.scrollTop = 0 }, [alerts.length])

  return (
    <>
      <div className="card flex flex-col h-full">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
          <Bell size={14} className="text-blue-600"/>
          <span className="text-sm font-bold text-slate-800">Alert Feed</span>
          {alerts.length > 0 && (
            <span className="ml-auto text-xs bg-red-100 text-red-600 border border-red-200 px-2 py-0.5 rounded-full font-semibold">
              {alerts.length}
            </span>
          )}
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto p-2 space-y-1.5">
          <AnimatePresence initial={false}>
            {alerts.length === 0 && (
              <div className="flex flex-col items-center justify-center h-32 text-slate-400 text-sm">
                <Bell size={24} className="mb-2 opacity-30"/>No alerts
              </div>
            )}
            {alerts.map(alert => (
              <motion.div key={alert.id}
                initial={{ opacity: 0, x: 16, height: 0 }}
                animate={{ opacity: 1, x: 0, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className={`border-l-2 ${LEFT_BORDER[alert.color] || 'border-l-slate-300'} bg-slate-50 hover:bg-slate-100 rounded-r-xl px-3 py-2 cursor-pointer transition-all group`}
                onClick={() => setSelected(alert.analysis)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-semibold text-slate-800 truncate">{alert.machine}</span>
                      <span className={`text-xs font-bold ${RISK_TEXT[alert.color]}`}>{Math.round(alert.risk)}%</span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">{alert.message}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{alert.timestamp}</p>
                  </div>
                  <ChevronRight size={12} className="text-slate-300 group-hover:text-slate-500 mt-1 shrink-0 transition-colors"/>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
      {selected && <ExplainModal analysis={selected} onClose={() => setSelected(null)}/>}
    </>
  )
}
