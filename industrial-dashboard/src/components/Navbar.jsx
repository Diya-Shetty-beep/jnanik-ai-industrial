import { useState, useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { useMachineStore } from '../store/useMachineStore'
import { NotificationPanel } from './AgentNotifications'
import {
  LayoutDashboard, Wrench, Globe, Sliders, BarChart2, ScrollText,
  Cpu, Wifi, WifiOff, Pause, Play, LogOut, User, Zap, Database
} from 'lucide-react'

const ALL_NAV = [
  { to: '/',          icon: LayoutDashboard, label: 'Dashboard'   },
  { to: '/planner',   icon: Wrench,          label: 'Maintenance' },
  { to: '/fleet',     icon: Globe,           label: 'Fleet'       },
  { to: '/whatif',    icon: Sliders,         label: 'What-If'     },
  { to: '/analytics', icon: BarChart2,       label: 'Analytics'   },
  { to: '/ai',        icon: ScrollText,      label: 'AI Chat'     },
]

const ROLE_COLOR = {
  manager:    'bg-blue-100 text-blue-700 border-blue-200',
  technician: 'bg-orange-100 text-orange-700 border-orange-200',
  operator:   'bg-green-100 text-green-700 border-green-200',
}

function Clock() {
  const [t, setT] = useState(new Date())
  useEffect(() => { const id = setInterval(() => setT(new Date()), 1000); return () => clearInterval(id) }, [])
  return <span className="font-mono text-xs text-slate-400">{t.toLocaleTimeString()}</span>
}

export default function Navbar({ role, onLogout, allowedRoutes = [] }) {
  const { connected, paused, dataMode, togglePause, setDataMode } = useMachineStore()
  const nav = ALL_NAV.filter(n => allowedRoutes.includes(n.to))

  return (
    <header className="navbar fixed top-0 left-0 right-0 z-30 h-14">
      <div className="h-full w-full px-4 flex items-center gap-3">
        {/* Logo */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center">
            <Cpu size={14} className="text-white"/>
          </div>
          <div className="hidden md:block">
            <p className="text-xs font-bold text-slate-800 leading-none">Jnanik AI</p>
            <p className="text-[9px] text-slate-400">Industrial Intelligence</p>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex items-center gap-0.5 ml-2 overflow-x-auto">
          {nav.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                  isActive ? 'bg-blue-50 text-blue-700 border border-blue-200'
                           : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}>
              <Icon size={12}/>{label}
            </NavLink>
          ))}
        </nav>

        <div className="flex-1"/>
        <Clock/>

        {/* Live status */}
        <div className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-medium ${
          connected ? 'bg-green-50 border-green-200 text-green-700'
                    : 'bg-red-50 border-red-200 text-red-600 animate-pulse'
        }`}>
          {connected ? <Wifi size={10}/> : <WifiOff size={10}/>}
          {connected ? (paused ? 'Paused' : 'Live') : 'Reconnecting...'}
        </div>

        {/* Data mode — manager only */}
        {role === 'manager' && (
          <div className="flex items-center gap-0.5 bg-slate-100 border border-slate-200 rounded-lg p-0.5">
            <button onClick={() => setDataMode('simulation')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-all ${
                dataMode==='simulation' ? 'bg-white shadow-sm text-orange-600 border border-orange-200' : 'text-slate-400 hover:text-slate-600'
              }`}><Zap size={10}/> Sim</button>
            <button onClick={() => setDataMode('real')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-all ${
                dataMode==='real' ? 'bg-white shadow-sm text-green-700 border border-green-200' : 'text-slate-400 hover:text-slate-600'
              }`}><Database size={10}/> Real</button>
            <button onClick={() => setDataMode('hackathon')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-all ${
                dataMode==='hackathon' ? 'bg-white shadow-sm text-blue-700 border border-blue-200' : 'text-slate-400 hover:text-slate-600'
              }`}><Wifi size={10}/> Live</button>
          </div>
        )}

        <NotificationPanel/>

        {/* Pause */}
        <button onClick={togglePause}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            paused ? 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100'
                   : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
          }`}>
          {paused ? <><Play size={11}/> Resume</> : <><Pause size={11}/> Pause</>}
        </button>

        {/* Role */}
        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${ROLE_COLOR[role]}`}>
          <User size={10}/>{role}
        </div>
        <button onClick={onLogout}
          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all border border-transparent hover:border-red-200">
          <LogOut size={14}/>
        </button>
      </div>
    </header>
  )
}
