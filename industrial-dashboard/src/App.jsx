import { useEffect, useState, useCallback } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useMachineStore } from './store/useMachineStore'
import Navbar      from './components/Navbar'
import RoleLogin   from './components/RoleLogin'
import Dashboard   from './pages/Dashboard'
import Planner     from './pages/Planner'
import FleetCenter from './pages/FleetCenter'
import WhatIf      from './pages/WhatIf'
import Analytics   from './pages/Analytics'
import AIAssistant from './pages/AIAssistant'
import { CheckCircle, Phone, User } from 'lucide-react'

// ── Toast system ───────────────────────────────────────────────────────────────
function ToastContainer({ toasts, dismiss }) {
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 items-center">
      <AnimatePresence>
        {toasts.map(t => (
          <motion.div key={t.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-2.5 bg-slate-800 text-white px-4 py-2.5 rounded-2xl shadow-xl text-sm font-medium cursor-pointer"
            onClick={() => dismiss(t.id)}>
            {t.icon}
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

// ── SSE Provider ───────────────────────────────────────────────────────────────
function SSEProvider({ addToast }) {
  const { setConnected, updateMachine } = useMachineStore()
  useEffect(() => {
    let es
    const connect = () => {
      es = new EventSource('/stream')
      es.onopen    = () => setConnected(true)
      es.onerror   = () => { setConnected(false); es.close(); setTimeout(connect, 3000) }
      es.onmessage = (e) => {
        try {
          JSON.parse(e.data).forEach(m => {
            const prev = useMachineStore.getState().machines[m.machineId]
            updateMachine(m)
            // Show toast when agent takes action
            if (m.agent_action && m.agent_action.id !== prev?.agent_action?.id) {
              const a = m.agent_action
              if (a.sms_sent)   addToast({ icon: <Phone size={14}/>, message: `SMS sent to ${a.technician?.name}` })
              if (a.technician) addToast({ icon: <User size={14}/>, message: `Task assigned to ${a.technician.name} (${a.technician.role})` })
            }
          })
        } catch {}
      }
    }
    connect()
    return () => es?.close()
  }, [])
  return null
}

// ── Role-based nav ─────────────────────────────────────────────────────────────
const ROLE_ROUTES = {
  manager:    ['/', '/planner', '/fleet', '/whatif', '/analytics', '/ai'],
  technician: ['/', '/planner'],
  operator:   ['/'],
}

export default function App() {
  const [role, setRole]   = useState(() => localStorage.getItem('jnanik_role') || null)
  const [toasts, setToasts] = useState([])

  const addToast = useCallback((t) => {
    const id = Date.now()
    setToasts(ts => [...ts, { ...t, id }])
    setTimeout(() => setToasts(ts => ts.filter(x => x.id !== id)), 4000)
  }, [])

  const dismiss = useCallback((id) => setToasts(ts => ts.filter(x => x.id !== id)), [])

  const handleLogin  = (r) => { setRole(r); localStorage.setItem('jnanik_role', r) }
  const handleLogout = ()  => { setRole(null); localStorage.removeItem('jnanik_role') }

  if (!role) return <RoleLogin onLogin={handleLogin}/>

  const allowed = ROLE_ROUTES[role] || ['/']

  return (
    <BrowserRouter>
      <SSEProvider addToast={addToast}/>
      <div className="min-h-screen bg-slate-50">
        <Navbar role={role} onLogout={handleLogout} allowedRoutes={allowed}/>
        <main className="pt-14 px-5 py-5 max-w-[1500px] mx-auto">
          <Routes>
            <Route path="/"          element={<Dashboard  />}/>
            <Route path="/planner"   element={<Planner    />}/>
            {allowed.includes('/fleet')     && <Route path="/fleet"     element={<FleetCenter/>}/>}
            {allowed.includes('/whatif')    && <Route path="/whatif"    element={<WhatIf     />}/>}
            {allowed.includes('/analytics') && <Route path="/analytics" element={<Analytics  />}/>}
            {allowed.includes('/ai')        && <Route path="/ai"        element={<AIAssistant/>}/>}
          </Routes>
        </main>
        <footer className="text-center py-3 text-xs text-slate-400 border-t border-slate-200">
          Powered by <span className="text-blue-600 font-semibold">Jnanik AI</span> · Industrial Intelligence Platform
        </footer>
      </div>
      <ToastContainer toasts={toasts} dismiss={dismiss}/>
    </BrowserRouter>
  )
}
