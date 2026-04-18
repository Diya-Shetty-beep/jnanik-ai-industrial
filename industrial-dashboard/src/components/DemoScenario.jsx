import { useState } from 'react'
import { motion } from 'framer-motion'
import { Play, CheckCircle } from 'lucide-react'

const STEPS = [
  { machine: 'CNC_01',      mode: 'spike', label: 'CNC_01: Temperature spike'      },
  { machine: 'CNC_02',      mode: 'drift', label: 'CNC_02: Vibration drift'         },
  { machine: 'PUMP_03',     mode: 'multi', label: 'PUMP_03: Multi-sensor fault'     },
  { machine: 'CONVEYOR_04', mode: 'spike', label: 'CONVEYOR_04: Current spike'      },
]

export default function DemoScenario() {
  const [running, setRunning] = useState(false)
  const [step, setStep] = useState(-1)
  const [done, setDone] = useState(false)

  const run = async () => {
    setRunning(true); setDone(false)
    for (let i = 0; i < STEPS.length; i++) {
      setStep(i)
      await fetch(`/simulate?machine_id=${STEPS[i].machine}&mode=${STEPS[i].mode}`, { method: 'POST' })
      await new Promise(r => setTimeout(r, 4000))
    }
    setStep(-1); setRunning(false); setDone(true)
    setTimeout(() => setDone(false), 3000)
  }

  return (
    <div className="relative">
      <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
        onClick={run} disabled={running}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
          done    ? 'bg-green-500/15 border-green-500/30 text-green-400' :
          running ? 'bg-blue-500/15 border-blue-500/30 text-blue-400 cursor-wait' :
                    'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
        }`}>
        {done ? <><CheckCircle size={11}/> Demo Done</> :
         running ? <><motion.span animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} className="inline-block">⚙</motion.span> {STEPS[step]?.label}</> :
         <><Play size={11}/> Run Demo Scenario</>}
      </motion.button>
    </div>
  )
}
