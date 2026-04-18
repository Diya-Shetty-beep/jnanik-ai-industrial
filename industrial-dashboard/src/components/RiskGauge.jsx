import { motion } from 'framer-motion'

const colorMap = {
  green:  { stroke: '#22c55e', glow: 'rgba(34,197,94,0.6)',  text: '#22c55e' },
  yellow: { stroke: '#eab308', glow: 'rgba(234,179,8,0.6)',  text: '#eab308' },
  orange: { stroke: '#f97316', glow: 'rgba(249,115,22,0.6)', text: '#f97316' },
  red:    { stroke: '#ef4444', glow: 'rgba(239,68,68,0.7)',  text: '#ef4444' },
}

export default function RiskGauge({ risk = 0, color = 'green', size = 110 }) {
  const c = colorMap[color] || colorMap.green
  const r = 40
  const cx = size / 2
  const cy = size / 2 + 8
  const startAngle = -210
  const endAngle   = 30
  const totalArc   = endAngle - startAngle  // 240 deg
  const circumference = 2 * Math.PI * r
  const arcLength  = (totalArc / 360) * circumference
  const fillLength = (risk / 100) * arcLength

  const toRad = (deg) => (deg * Math.PI) / 180
  const polarToCart = (angle, radius) => ({
    x: cx + radius * Math.cos(toRad(angle)),
    y: cy + radius * Math.sin(toRad(angle)),
  })

  const describeArc = (startDeg, endDeg, rad) => {
    const s = polarToCart(startDeg, rad)
    const e = polarToCart(endDeg, rad)
    const large = endDeg - startDeg > 180 ? 1 : 0
    return `M ${s.x} ${s.y} A ${rad} ${rad} 0 ${large} 1 ${e.x} ${e.y}`
  }

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size * 0.75} viewBox={`0 0 ${size} ${size * 0.75}`}>
        <defs>
          <filter id={`glow-${color}`}>
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        {/* Track */}
        <path
          d={describeArc(startAngle, endAngle, r)}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* Fill arc */}
        <motion.path
          d={describeArc(startAngle, endAngle, r)}
          fill="none"
          stroke={c.stroke}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${arcLength}`}
          initial={{ strokeDashoffset: arcLength }}
          animate={{ strokeDashoffset: arcLength - fillLength }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          filter={`url(#glow-${color})`}
          style={{ filter: `drop-shadow(0 0 6px ${c.glow})` }}
        />

        {/* Risk number */}
        <motion.text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          fontSize="18"
          fontWeight="700"
          fill={c.text}
          style={{ filter: `drop-shadow(0 0 8px ${c.glow})` }}
          key={risk}
          initial={{ opacity: 0.5 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        >
          {Math.round(risk)}%
        </motion.text>

        <text x={cx} y={cy + 18} textAnchor="middle" fontSize="8" fill="rgba(148,163,184,0.7)">
          RISK
        </text>
      </svg>
    </div>
  )
}
