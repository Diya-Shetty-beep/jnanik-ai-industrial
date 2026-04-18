import { useMemo, useState } from 'react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { useMachineStore } from '../store/useMachineStore'
import { TrendingUp } from 'lucide-react'

const MACHINES = ['CNC_01', 'CNC_02', 'PUMP_03', 'CONVEYOR_04']

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-lg px-3 py-2 text-xs">
      <span className="text-slate-500">Risk: </span>
      <span className="font-bold text-slate-800">{payload[0]?.value?.toFixed(1)}%</span>
    </div>
  )
}

export default function HealthGraph() {
  const { history } = useMachineStore()
  const [selected, setSelected] = useState('CNC_01')

  const chartData = useMemo(() => {
    const arr = history[selected]?.risk || []
    if (arr.length < 2) return []
    const step = Math.max(1, Math.floor(arr.length / 50))
    return arr.filter((_, i) => i % step === 0).map((v, i) => ({ i, risk: parseFloat(v.toFixed(1)) }))
  }, [selected, history[selected]?.risk?.length])

  const latest = history[selected]?.risk?.slice(-1)[0] ?? 0
  const color  = latest > 90 ? '#dc2626' : latest > 70 ? '#ea580c' : latest > 45 ? '#ca8a04' : '#16a34a'
  const fillColor = latest > 90 ? '#fee2e2' : latest > 70 ? '#ffedd5' : latest > 45 ? '#fef9c3' : '#dcfce7'

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <TrendingUp size={14} className="text-blue-600"/>
          <p className="text-sm font-bold text-slate-800">Machine Health Trend</p>
          <span className="text-[10px] text-slate-400">{history[selected]?.risk?.length || 0} readings</span>
        </div>
        <div className="flex gap-1">
          {MACHINES.map(id => (
            <button key={id} onClick={() => setSelected(id)}
              className={`text-[10px] px-2.5 py-1 rounded-full border transition-all font-medium ${
                selected === id
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white border-slate-200 text-slate-500 hover:border-blue-300'
              }`}>
              {id.replace('_0','').replace('CONVEYOR_04','CONV')}
            </button>
          ))}
        </div>
      </div>

      {chartData.length < 2 ? (
        <div className="h-36 flex items-center justify-center text-slate-400 text-sm">
          Collecting data...
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={130}>
          <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
            <defs>
              <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={color} stopOpacity={0.15}/>
                <stop offset="95%" stopColor={color} stopOpacity={0}/>
              </linearGradient>
            </defs>
            <XAxis dataKey="i" hide/>
            <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#94a3b8' }} tickCount={5}/>
            <Tooltip content={<CustomTooltip/>}/>
            <ReferenceLine y={70} stroke="#f97316" strokeDasharray="4 4" strokeOpacity={0.5}/>
            <ReferenceLine y={90} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.5}/>
            <Area type="monotoneX" dataKey="risk"
              stroke={color} strokeWidth={2.5}
              fill="url(#riskGrad)"
              dot={false} isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}

      <div className="flex items-center justify-between mt-2">
        <div className="flex items-center gap-3 text-[10px] text-slate-400">
          <span className="flex items-center gap-1"><span className="w-4 h-px bg-orange-400 inline-block"/>Warn 70%</span>
          <span className="flex items-center gap-1"><span className="w-4 h-px bg-red-400 inline-block"/>Critical 90%</span>
        </div>
        <span className="text-xs font-bold" style={{ color }}>Current: {latest.toFixed(1)}%</span>
      </div>
    </div>
  )
}
