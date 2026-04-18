import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Zap } from 'lucide-react'
import { useMachineStore } from '../store/useMachineStore'
import MachineCard   from '../components/MachineCard'
import AlertPanel    from '../components/AlertPanel'
import HealthGraph   from '../components/HealthGraph'
import AgentSummary  from '../components/AgentSummary'
import SimulateModal from '../components/SimulateModal'
import DemoScenario  from '../components/DemoScenario'
import VoiceAlert       from '../components/VoiceAlert'
import CostCalculator   from '../components/CostCalculator'
import AgentDecisionLog from '../components/AgentDecisionLog'

export default function Dashboard() {
  const { machineIds, machines, history, alerts, selectedMachine,
          setSelectedMachine, sortedIds } = useMachineStore()
  const [simOpen, setSimOpen]       = useState(false)
  const [simMachine, setSimMachine] = useState(null)
  const topRiskId = sortedIds()[0]
  const openSim   = useCallback((id) => { setSimMachine(id); setSimOpen(true) }, [])

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
      className="space-y-4">

      {/* Agent summary */}
      <AgentSummary/>
      {/* Voice alert — speaks when critical */}
      <VoiceAlert/>

      {/* Action bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-800">Live Machine Monitor</h2>
          <p className="text-xs text-slate-400">4 machines · updates every 1.5 seconds</p>
        </div>
        <div className="flex gap-2">
          <DemoScenario/>
          <button onClick={() => openSim(null)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 transition-all">
            <Zap size={12}/> Simulate Failure
          </button>
        </div>
      </div>

      {/* Machine cards — full width grid */}
      <div className="grid grid-cols-4 gap-4">
        {machineIds.map(id => (
          <MachineCard key={id}
            machine={machines[id]}
            history={history[id]}
            selected={selectedMachine === id}
            isTopRisk={id === topRiskId && (machines[id]?.risk || 0) > 40}
            onClick={() => setSelectedMachine(id)}
            onSimulate={openSim}
          />
        ))}
      </div>

      {/* Health graph */}
      <HealthGraph/>

      {/* Cost calculator + Agent decision log */}
      <div className="grid grid-cols-[1fr_1fr] gap-4">
        <CostCalculator/>
        <AgentDecisionLog/>
      </div>

      {/* Bottom row: fleet bar + alerts */}
      <div className="grid grid-cols-[1fr_280px] gap-4">
        <FleetBar machines={machineIds.map(id => machines[id]).filter(Boolean)}/>
        <AlertPanel alerts={alerts}/>
      </div>

      {simOpen && <SimulateModal defaultMachine={simMachine} onClose={() => setSimOpen(false)}/>}
    </motion.div>
  )
}

function FleetBar({ machines }) {
  const avg      = machines.length ? (machines.reduce((s,m) => s+m.risk,0)/machines.length).toFixed(1) : 0
  const critical = machines.filter(m => m.color==='red').length
  const warning  = machines.filter(m => m.color==='yellow'||m.color==='orange').length
  const normal   = machines.filter(m => m.color==='green').length

  return (
    <div className="card p-4">
      <p className="text-xs text-slate-500 uppercase tracking-widest mb-3 font-medium">Fleet Overview</p>
      <div className="grid grid-cols-4 gap-3 mb-4">
        {[
          { label:'Avg Risk', value:`${avg}%`, color:'text-blue-600',   bg:'bg-blue-50 border-blue-200'   },
          { label:'Critical', value:critical,  color:'text-red-600',    bg:'bg-red-50 border-red-200'     },
          { label:'Warning',  value:warning,   color:'text-amber-600',  bg:'bg-amber-50 border-amber-200' },
          { label:'Normal',   value:normal,    color:'text-green-600',  bg:'bg-green-50 border-green-200' },
        ].map(s => (
          <div key={s.label} className={`rounded-xl p-2.5 text-center border ${s.bg}`}>
            <motion.p key={s.value} initial={{ scale:0.9 }} animate={{ scale:1 }}
              className={`text-xl font-bold ${s.color}`}>{s.value}</motion.p>
            <p className={`text-[10px] font-medium ${s.color} mt-0.5`}>{s.label}</p>
          </div>
        ))}
      </div>
      <div className="space-y-2">
        {machines.map(m => (
          <div key={m.machineId} className="flex items-center gap-2">
            <span className="text-[10px] text-slate-500 w-24 shrink-0 truncate">{m.machine}</span>
            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${m.color==='green'?'bg-green-500':m.color==='yellow'?'bg-amber-400':m.color==='orange'?'bg-orange-500':'bg-red-500'}`}
                animate={{ width:`${m.risk}%` }} transition={{ duration:0.5 }}
              />
            </div>
            <span className="text-[10px] font-mono text-slate-500 w-8 text-right">{m.risk?.toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}
