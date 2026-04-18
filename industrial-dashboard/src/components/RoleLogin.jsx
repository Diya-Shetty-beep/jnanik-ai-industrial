import { useState } from 'react'
import { motion } from 'framer-motion'
import { Bot, Eye, Wrench, BarChart2, ChevronRight } from 'lucide-react'

const ROLES = [
  {
    id: 'manager',
    label: 'Manager',
    icon: BarChart2,
    desc: 'Full access — analytics, reports, all machines',
    color: 'border-blue-300 bg-blue-50',
    badge: 'bg-blue-600 text-white',
  },
  {
    id: 'technician',
    label: 'Technician',
    icon: Wrench,
    desc: 'View assigned tasks, update status, receive alerts',
    color: 'border-orange-300 bg-orange-50',
    badge: 'bg-orange-600 text-white',
  },
  {
    id: 'operator',
    label: 'Operator',
    icon: Eye,
    desc: 'View machine status only — no technical details',
    color: 'border-green-300 bg-green-50',
    badge: 'bg-green-600 text-white',
  },
]

export default function RoleLogin({ onLogin }) {
  const [selected, setSelected] = useState(null)

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Bot size={28} className="text-white"/>
          </div>
          <h1 className="text-2xl font-bold text-slate-800">Jnanik AI</h1>
          <p className="text-slate-400 text-sm mt-1">Industrial Intelligence Platform</p>
        </div>

        <div className="card p-6">
          <p className="text-sm font-semibold text-slate-700 mb-4">Select your role to continue</p>

          <div className="space-y-3 mb-6">
            {ROLES.map(role => {
              const Icon = role.icon
              return (
                <motion.button key={role.id} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                  onClick={() => setSelected(role.id)}
                  className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left ${
                    selected === role.id ? role.color + ' border-opacity-100' : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    selected === role.id ? role.badge : 'bg-slate-100'
                  }`}>
                    <Icon size={18} className={selected === role.id ? 'text-white' : 'text-slate-500'}/>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-slate-800">{role.label}</p>
                    <p className="text-xs text-slate-400">{role.desc}</p>
                  </div>
                  {selected === role.id && (
                    <div className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
                      <div className="w-2 h-2 rounded-full bg-white"/>
                    </div>
                  )}
                </motion.button>
              )
            })}
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            onClick={() => selected && onLogin(selected)}
            disabled={!selected}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-sm">
            Enter Dashboard <ChevronRight size={16}/>
          </motion.button>
        </div>

        <p className="text-center text-xs text-slate-400 mt-4">
          Powered by Jnanik AI · Industrial Intelligence Platform
        </p>
      </motion.div>
    </div>
  )
}
