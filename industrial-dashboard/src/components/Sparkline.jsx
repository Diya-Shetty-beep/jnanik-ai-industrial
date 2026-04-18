import { LineChart, Line, ResponsiveContainer, Tooltip, YAxis } from 'recharts'

const sensorColors = {
  temperature: '#f97316',
  vibration:   '#22d3ee',
  pressure:    '#a78bfa',
}

export default function Sparkline({ data = [], sensor = 'temperature' }) {
  const chartData = data.map((v, i) => ({ i, v }))
  const color = sensorColors[sensor] || '#60a5fa'

  return (
    <ResponsiveContainer width="100%" height={48}>
      <LineChart data={chartData} margin={{ top: 4, right: 4, left: -30, bottom: 0 }}>
        <YAxis domain={['auto', 'auto']} hide={false} tick={{ fontSize: 8, fill: 'rgba(148,163,184,0.5)' }} width={28} />
        <Tooltip
          contentStyle={{ background: '#0f1623', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, fontSize: 10 }}
          labelFormatter={() => ''}
          formatter={(v) => [v.toFixed(1), sensor]}
        />
        <Line
          type="monotone"
          dataKey="v"
          stroke={color}
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
