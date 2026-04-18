import { motion } from 'framer-motion'
import { Thermometer, Activity, Gauge, Cpu } from 'lucide-react'

const sensorDots = [
  { id: 'temp', label: 'Temp Sensor',    icon: Thermometer, cx: 72,  cy: 55,  sensor: 'temperature' },
  { id: 'vib',  label: 'Vibr Sensor',    icon: Activity,    cx: 148, cy: 80,  sensor: 'vibration'   },
  { id: 'pres', label: 'Pressure Valve', icon: Gauge,       cx: 72,  cy: 115, sensor: 'pressure'    },
  { id: 'cpu',  label: 'Control Unit',   icon: Cpu,         cx: 148, cy: 40,  sensor: null          },
]

const riskColor = (risk) => {
  if (risk < 40) return { fill: '#22c55e', glow: 'rgba(34,197,94,0.8)',  ring: '#22c55e33' }
  if (risk < 70) return { fill: '#eab308', glow: 'rgba(234,179,8,0.8)',  ring: '#eab30833' }
  if (risk < 90) return { fill: '#f97316', glow: 'rgba(249,115,22,0.8)', ring: '#f9731633' }
  return           { fill: '#ef4444', glow: 'rgba(239,68,68,0.9)',   ring: '#ef444433' }
}

const anomalyForSensor = (machine, sensor) => {
  if (!machine?.anomalies || !sensor) return false
  const a = machine.anomalies[sensor]
  return a?.spike || a?.drift
}

export default function DigitalTwin({ machine }) {
  if (!machine) {
    return (
      <div className="glass rounded-2xl border border-white/7 p-4 flex items-center justify-center h-full">
        <p className="text-slate-600 text-sm">Select a machine</p>
      </div>
    )
  }

  const rc = riskColor(machine.risk)

  return (
    <div className="glass rounded-2xl border border-white/7 p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-xs text-slate-500 uppercase tracking-widest">Digital Twin</p>
          <h3 className="text-sm font-bold text-white">{machine.machine}</h3>
        </div>
        <span className="text-xs font-mono" style={{ color: rc.fill }}>
          {machine.risk?.toFixed(1)}% risk
        </span>
      </div>

      {/* SVG machine body */}
      <div className="flex-1 flex items-center justify-center">
        <svg viewBox="0 0 220 160" className="w-full max-w-[220px]">
          <defs>
            <radialGradient id="bodyGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(30,58,138,0.6)" />
              <stop offset="100%" stopColor="rgba(15,23,42,0.8)" />
            </radialGradient>
            <filter id="twinGlow">
              <feGaussianBlur stdDeviation="4" result="blur"/>
              <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>

          {/* Machine body */}
          <rect x="40" y="25" width="140" height="110" rx="12" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

          {/* Inner panel */}
          <rect x="55" y="40" width="110" height="80" rx="8" fill="rgba(0,0,0,0.3)" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />

          {/* Rotating gear indicator */}
          <motion.g
            animate={{ rotate: machine.risk > 70 ? 360 : 0 }}
            transition={{ duration: machine.risk > 70 ? 2 : 0, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '110px 80px' }}
          >
            <circle cx="110" cy="80" r="18" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="2" strokeDasharray="4 4" />
          </motion.g>

          {/* Center status circle */}
          <motion.circle
            cx="110" cy="80" r="12"
            fill={rc.ring}
            stroke={rc.fill}
            strokeWidth="1.5"
            animate={{ r: [12, 14, 12] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            style={{ filter: `drop-shadow(0 0 6px ${rc.glow})` }}
          />
          <text x="110" y="84" textAnchor="middle" fontSize="8" fill={rc.fill} fontWeight="700">
            {machine.status?.slice(0, 3).toUpperCase()}
          </text>

          {/* Sensor dots */}
          {sensorDots.map(dot => {
            const anomaly = anomalyForSensor(machine, dot.sensor)
            const dotColor = anomaly ? '#ef4444' : '#22c55e'
            const dotGlow  = anomaly ? 'rgba(239,68,68,0.8)' : 'rgba(34,197,94,0.6)'
            return (
              <g key={dot.id}>
                {/* Pulse ring */}
                <motion.circle
                  cx={dot.cx} cy={dot.cy} r="8"
                  fill="none"
                  stroke={dotColor}
                  strokeWidth="1"
                  opacity="0.4"
                  animate={{ r: [8, 14, 8], opacity: [0.4, 0, 0.4] }}
                  transition={{ duration: 2, repeat: Infinity, delay: Math.random() }}
                />
                {/* Dot */}
                <circle
                  cx={dot.cx} cy={dot.cy} r="5"
                  fill={dotColor}
                  style={{ filter: `drop-shadow(0 0 4px ${dotGlow})` }}
                />
                {/* Label */}
                <text x={dot.cx} y={dot.cy + 16} textAnchor="middle" fontSize="6" fill="rgba(148,163,184,0.7)">
                  {dot.label.split(' ')[0]}
                </text>
              </g>
            )
          })}

          {/* Connection lines */}
          {sensorDots.map(dot => (
            <line
              key={`line-${dot.id}`}
              x1={dot.cx} y1={dot.cy}
              x2="110" y2="80"
              stroke="rgba(255,255,255,0.05)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ))}
        </svg>
      </div>

      {/* Sensor values */}
      <div className="grid grid-cols-3 gap-1.5 mt-2">
        {[
          { label: 'Temp', value: machine.temperature, unit: '°C', color: 'text-orange-400' },
          { label: 'Vibr', value: machine.vibration,   unit: 'mm/s', color: 'text-cyan-400' },
          { label: 'Pres', value: machine.pressure,    unit: 'bar', color: 'text-violet-400' },
        ].map(s => (
          <div key={s.label} className="bg-white/5 rounded-lg p-1.5 text-center">
            <p className="text-[9px] text-slate-500 uppercase">{s.label}</p>
            <p className={`text-xs font-mono font-bold ${s.color}`}>{s.value?.toFixed(1)}</p>
            <p className="text-[9px] text-slate-600">{s.unit}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
