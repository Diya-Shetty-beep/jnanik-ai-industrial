import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { Globe, TrendingUp, AlertTriangle, CheckCircle, IndianRupee } from 'lucide-react'
import { useMachineStore } from '../store/useMachineStore'

export default function FleetCenter() {
  const { machines, machineIds } = useMachineStore()
  const [fleetData, setFleetData] = useState(null)

  useEffect(() => {
    fetch('/fleet_stats').then(r => r.json()).then(setFleetData).catch(() => {})
  }, [])

  const vals     = machineIds.map(id => machines[id]).filter(Boolean)
  const critical = vals.filter(m => m.risk > 82)
  const warning  = vals.filter(m => m.risk > 40 && m.risk <= 82)
  const normal   = vals.filter(m => m.risk <= 40)
  const avgRisk  = vals.length ? (vals.reduce((s,m) => s+m.risk,0)/vals.length).toFixed(1) : 0

  const pieData = [
    { name:'Normal',   value: normal.length,   color:'#16a34a' },
    { name:'Warning',  value: warning.length,  color:'#ca8a04' },
    { name:'Critical', value: critical.length, color:'#dc2626' },
  ].filter(d => d.value > 0)

  return (
    <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.25 }}
      className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-800">Fleet Command Center</h2>
        <p className="text-xs text-slate-400">Live status across all monitored machines</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label:'Avg Risk',  value:`${avgRisk}%`,   icon:TrendingUp,    color:'text-blue-600',  bg:'bg-blue-50 border-blue-200'   },
          { label:'Critical',  value:critical.length, icon:AlertTriangle, color:'text-red-600',   bg:'bg-red-50 border-red-200'     },
          { label:'Warning',   value:warning.length,  icon:AlertTriangle, color:'text-amber-600', bg:'bg-amber-50 border-amber-200' },
          { label:'Normal',    value:normal.length,   icon:CheckCircle,   color:'text-green-600', bg:'bg-green-50 border-green-200' },
        ].map(k => {
          const Icon = k.icon
          return (
            <motion.div key={k.label} whileHover={{ scale:1.02 }}
              className={`card p-4 border ${k.bg}`}>
              <div className={`flex items-center gap-2 mb-2 ${k.color}`}>
                <Icon size={16}/><span className="text-xs font-semibold uppercase tracking-wider">{k.label}</span>
              </div>
              <p className={`text-3xl font-bold ${k.color}`}>{k.value}</p>
            </motion.div>
          )
        })}
      </div>

      {/* Machine status + pie */}
      <div className="grid grid-cols-[1fr_300px] gap-4">
        <div className="card p-5">
          <p className="text-sm font-bold text-slate-800 mb-4">Live Machine Status</p>
          <div className="space-y-3">
            {vals.length === 0 && <p className="text-slate-400 text-sm text-center py-4">Waiting for data...</p>}
            {[...vals].sort((a,b) => b.risk-a.risk).map((m, i) => (
              <div key={m.machineId} className={`flex items-center gap-4 p-3 rounded-xl border ${
                m.color==='red'?'bg-red-50 border-red-200':m.color==='orange'?'bg-orange-50 border-orange-200':
                m.color==='yellow'?'bg-amber-50 border-amber-200':'bg-green-50 border-green-200'
              }`}>
                <span className={`text-sm font-black w-6 ${i===0?'text-red-600':i===1?'text-orange-600':'text-slate-400'}`}>#{i+1}</span>
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-800">{m.machine}</p>
                  <p className="text-xs text-slate-500">{m.root_cause}</p>
                </div>
                <div className="text-right">
                  <p className={`text-lg font-black ${m.color==='red'?'text-red-600':m.color==='orange'?'text-orange-600':m.color==='yellow'?'text-amber-600':'text-green-600'}`}>
                    {m.risk?.toFixed(0)}%
                  </p>
                  <p className="text-xs text-slate-400">{m.status}</p>
                </div>
                <div className="w-24">
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <motion.div className={`h-full rounded-full ${m.color==='red'?'bg-red-500':m.color==='orange'?'bg-orange-500':m.color==='yellow'?'bg-amber-400':'bg-green-500'}`}
                      animate={{ width:`${m.risk}%` }} transition={{ duration:0.5 }}/>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-4">
          <p className="text-sm font-bold text-slate-800 mb-3">Health Distribution</p>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>
                  {pieData.map((e,i) => <Cell key={i} fill={e.color} stroke="transparent"/>)}
                </Pie>
                <Tooltip contentStyle={{ background:'#fff', border:'1px solid #e2e8f0', borderRadius:8, fontSize:11 }}/>
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize:11 }}/>
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-slate-400 text-sm">Waiting for data...</div>
          )}
          {fleetData && (
            <div className="mt-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <p className="text-xs text-slate-500 mb-1">Fleet-wide ({fleetData.total?.toLocaleString()} machines)</p>
              <p className="text-sm font-bold text-slate-800">Est. loss: ₹{(fleetData.estimated_loss_inr/100000).toFixed(1)}L</p>
              <p className="text-xs text-slate-400">Uptime: {fleetData.uptime_pct}%</p>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
