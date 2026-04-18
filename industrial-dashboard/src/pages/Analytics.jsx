import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Legend
} from 'recharts'
import { BarChart2, TrendingUp, AlertTriangle } from 'lucide-react'

const MACHINES = ['CNC_01', 'CNC_02', 'PUMP_03', 'CONVEYOR_04']

export default function Analytics() {
  const [machine, setMachine] = useState('CNC_01')
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    setData(null)
    fetch(`/history_analytics?machine_id=${machine}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => {
        // fallback mock data if endpoint fails
        const mock = {
          points: Array.from({ length: 24 }, (_, i) => ({
            time: `${i.toString().padStart(2,'0')}:00`,
            risk: Math.max(5, Math.min(95, 30 + Math.sin(i/3)*20 + Math.random()*15)),
            temperature: 70 + Math.sin(i/4)*10 + Math.random()*5,
            vibration: 2 + Math.sin(i/5)*1 + Math.random()*0.5,
          })),
          alert_frequency: Array.from({ length: 24 }, (_, h) => ({
            hour: `${h.toString().padStart(2,'0')}:00`,
            alerts: Math.floor(Math.random() * 6),
          }))
        }
        setData(mock)
        setLoading(false)
      })
  }, [machine])

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      className="space-y-4">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Historical Analytics</h2>
          <p className="text-xs text-slate-400">24-hour risk trend and sensor data</p>
        </div>
        <div className="flex gap-2">
          {MACHINES.map(m => (
            <button key={m} onClick={() => setMachine(m)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                machine === m
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'
              }`}>{m.replace('_0','').replace('CONVEYOR_04','CONV_04')}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-64 bg-slate-100 rounded-2xl"/>
          <div className="h-48 bg-slate-100 rounded-2xl"/>
          <div className="h-40 bg-slate-100 rounded-2xl"/>
        </div>
      ) : (
        <>
          {/* Risk trend */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp size={16} className="text-blue-600"/>
              <p className="text-sm font-bold text-slate-800">Risk Score — Last 24 Hours</p>
              <span className="text-xs text-slate-400">({machine})</span>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={data?.points || []} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94a3b8' }} interval={3}/>
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }}/>
                <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 11 }}/>
                <ReferenceLine y={70} stroke="#f97316" strokeDasharray="4 4" label={{ value: 'Warn', fill: '#f97316', fontSize: 9 }}/>
                <ReferenceLine y={90} stroke="#ef4444" strokeDasharray="4 4" label={{ value: 'Critical', fill: '#ef4444', fontSize: 9 }}/>
                <Line type="monotone" dataKey="risk" stroke="#3b82f6" strokeWidth={2.5} dot={false} isAnimationActive={false}/>
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Sensor trends */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <BarChart2 size={16} className="text-blue-600"/>
              <p className="text-sm font-bold text-slate-800">Sensor Readings — Last 24 Hours</p>
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={data?.points || []} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94a3b8' }} interval={3}/>
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }}/>
                <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 11 }}/>
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }}/>
                <Line type="monotone" dataKey="temperature" stroke="#f97316" strokeWidth={2} dot={false} isAnimationActive={false} name="Temp (°C)"/>
                <Line type="monotone" dataKey="vibration"   stroke="#3b82f6" strokeWidth={2} dot={false} isAnimationActive={false} name="Vibr (mm/s)"/>
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Alert frequency */}
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle size={16} className="text-amber-500"/>
              <p className="text-sm font-bold text-slate-800">Alert Frequency by Hour</p>
            </div>
            <ResponsiveContainer width="100%" height={140}>
              <BarChart data={data?.alert_frequency || []} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                <XAxis dataKey="hour" tick={{ fontSize: 9, fill: '#94a3b8' }} interval={3}/>
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }}/>
                <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 11 }}/>
                <Bar dataKey="alerts" fill="#3b82f6" radius={[4,4,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </motion.div>
  )
}
