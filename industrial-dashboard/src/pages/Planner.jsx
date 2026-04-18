import { useEffect, useState, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Wrench, Clock, User, CheckCircle, AlertTriangle, Phone, Bot, TrendingUp, Info } from 'lucide-react'
import { useMachineStore } from '../store/useMachineStore'

const TECHNICIANS = {
  mechanical: { name: 'Ravi Kumar',  phone: '9999999999', role: 'Mechanical Engineer' },
  electrical: { name: 'Arun Sharma', phone: '8888888888', role: 'Electrical Engineer'  },
  cnc:        { name: 'Kiran Patel', phone: '7777777777', role: 'CNC Specialist'       },
  general:    { name: 'Suresh Nair', phone: '6666666666', role: 'General Technician'   },
}

function getTech(rootCause, machineId) {
  if (/bearing|vibration/i.test(rootCause))           return TECHNICIANS.mechanical
  if (/electrical|current|overload/i.test(rootCause)) return TECHNICIANS.electrical
  if (/CNC/i.test(machineId))                         return TECHNICIANS.cnc
  return TECHNICIANS.general
}

function getSlot(priority) {
  if (priority === 'critical') return 'Today — Immediate'
  const d = new Date()
  d.setDate(d.getDate() + (priority === 'high' ? 1 : 2))
  d.setHours(6, 0, 0, 0)
  if (d.getDay() === 0) d.setDate(d.getDate() + 1)
  if (d.getDay() === 6) d.setDate(d.getDate() + 2)
  return d.toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short' }) + ' at 06:00'
}

function getPriority(risk) {
  if (risk > 82) return 'critical'
  if (risk > 60) return 'high'
  if (risk > 40) return 'medium'
  return 'low'
}

function getDecision(risk) {
  if (risk > 82) return { label:'Immediate Action',     color:'text-red-600',    bg:'bg-red-50 border-red-200'     }
  if (risk > 60) return { label:'Schedule Maintenance', color:'text-orange-600', bg:'bg-orange-50 border-orange-200'}
  if (risk > 40) return { label:'Inspect Soon',         color:'text-amber-600',  bg:'bg-amber-50 border-amber-200' }
  return               { label:'Monitoring',            color:'text-green-600',  bg:'bg-green-50 border-green-200' }
}

const STATUS_CFG = {
  Pending:      { color:'text-amber-600', bg:'bg-amber-50 border-amber-200',  dot:'bg-amber-400',  label:'Pending'      },
  'In Progress':{ color:'text-blue-600',  bg:'bg-blue-50 border-blue-200',    dot:'bg-blue-400',   label:'In Progress'  },
  Completed:    { color:'text-green-600', bg:'bg-green-50 border-green-200',  dot:'bg-green-400',  label:'Completed'    },
}

// How status is determined:
// Pending      → task created, risk > 40, no action yet
// In Progress  → technician clicked "Start Work" OR risk is dropping (agent detects improvement)
// Completed    → agent auto-marks when risk drops below 35 (machine healthy again)
//                OR technician clicks "Mark Done"

export default function Planner() {
  const { machines, machineIds } = useMachineStore()
  const [manualStatuses, setManualStatuses] = useState({})  // overrides from technician
  const [agentLog, setAgentLog]             = useState([])
  const [filter, setFilter]                 = useState('all')
  const prevRisks = useRef({})

  // Load agent log for context
  useEffect(() => {
    fetch('/agent_log').then(r => r.json()).then(d => setAgentLog(d.actions || [])).catch(() => {})
    const t = setInterval(() => {
      fetch('/agent_log').then(r => r.json()).then(d => setAgentLog(d.actions || [])).catch(() => {})
    }, 5000)
    return () => clearInterval(t)
  }, [])

  // Agent auto-updates status based on live risk
  useEffect(() => {
    machineIds.forEach(id => {
      const m = machines[id]
      if (!m) return
      const prev = prevRisks.current[id] || m.risk
      const curr = m.risk

      // Auto-complete: risk dropped below 35 and was previously high
      if (curr <= 35 && prev > 40 && manualStatuses[id] !== 'Completed') {
        setManualStatuses(s => ({ ...s, [id]: 'Completed' }))
      }
      // Auto In Progress: risk is dropping (agent is working on it)
      else if (curr < prev - 5 && curr > 35 && manualStatuses[id] === 'Pending') {
        setManualStatuses(s => ({ ...s, [id]: 'In Progress' }))
      }
      // Reset to Pending if risk spikes again after completion
      else if (curr > 50 && manualStatuses[id] === 'Completed') {
        setManualStatuses(s => ({ ...s, [id]: 'Pending' }))
      }

      prevRisks.current[id] = curr
    })
  }, [machines])

  // Determine effective status
  const getStatus = (machineId, risk) => {
    if (manualStatuses[machineId]) return manualStatuses[machineId]
    if (risk <= 35) return 'Completed'
    return 'Pending'
  }

  // Build tasks from all machines
  const tasks = useMemo(() => {
    return machineIds.map(id => {
      const m        = machines[id]
      const risk     = m?.risk || 0
      const status   = getStatus(id, risk)
      const priority = getPriority(risk)
      const decision = getDecision(risk)
      const tech     = getTech(m?.root_cause || '', id)

      // Find matching agent action
      const agentAction = agentLog.find(a => a.machineId === id && a.action_type !== 'resolved')

      return {
        id:          `task-${id}`,
        machineId:   id,
        machine:     m?.machine || id,
        issue:       m?.root_cause === 'Normal operation' ? 'No issues detected' : (m?.root_cause || 'Loading...'),
        priority,
        risk,
        reasoning:   m?.agent_reasoning || m?.explanation || `${m?.machine || id} is at ${risk.toFixed(0)}% risk.`,
        action:      m?.recommended_action || 'No action needed',
        technician:  tech,
        scheduled_slot: risk > 40 ? getSlot(priority) : '—',
        decision,
        status,
        predicted:   m?.predicted_failure,
        sms_sent:    agentAction?.sms_sent || false,
        agent_acted: !!agentAction,
        statusSource: manualStatuses[id] ? 'manual' : (risk <= 35 ? 'agent-auto' : 'pending'),
      }
    }).sort((a, b) => b.risk - a.risk)
  }, [machines, machineIds, manualStatuses, agentLog])

  const counts = {
    all:          tasks.length,
    Pending:      tasks.filter(t => t.status === 'Pending').length,
    'In Progress':tasks.filter(t => t.status === 'In Progress').length,
    Completed:    tasks.filter(t => t.status === 'Completed').length,
  }

  const filtered       = filter === 'all' ? tasks : tasks.filter(t => t.status === filter)
  const needsAttention = tasks.filter(t => t.risk > 40)

  return (
    <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.25 }}
      className="space-y-4">

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-800">Maintenance Planner</h2>
          <p className="text-xs text-slate-400">AI-managed tasks · auto-updates based on live sensor data</p>
        </div>
      </div>

      {/* How status works */}
      <div className="card p-3 bg-blue-50 border-blue-200 flex items-start gap-3">
        <Info size={15} className="text-blue-600 shrink-0 mt-0.5"/>
        <div className="text-xs text-blue-700 space-y-0.5">
          <p><span className="font-bold">How status updates:</span></p>
          <p>🟡 <strong>Pending</strong> — Task created, waiting for action</p>
          <p>🔵 <strong>In Progress</strong> — Risk is dropping (agent detects improvement) OR technician clicked "Start Work"</p>
          <p>🟢 <strong>Completed</strong> — Agent auto-marks when machine risk drops below 35% (healthy again) OR technician clicks "Mark Done"</p>
        </div>
      </div>

      {/* Priority alert */}
      {needsAttention.length > 0 && (
        <div className="card p-3 bg-red-50 border-red-200 border-l-4 border-l-red-500 flex items-start gap-3">
          <AlertTriangle size={15} className="text-red-600 shrink-0 mt-0.5"/>
          <div>
            <p className="text-sm font-bold text-red-700">
              Priority: Fix {tasks[0]?.machine} first
            </p>
            <p className="text-xs text-red-600 mt-0.5">
              {needsAttention.length} machine{needsAttention.length>1?'s':''} need attention.
              {tasks.filter(t=>t.risk>82).length > 0 ? ' Immediate action required.' : ' Schedule maintenance soon.'}
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          ['all',         'Total',       'text-slate-700', 'bg-white border-slate-200',          counts.all          ],
          ['Pending',     'Pending',     'text-amber-700', 'bg-amber-50 border-amber-200',        counts.Pending      ],
          ['In Progress', 'In Progress', 'text-blue-700',  'bg-blue-50 border-blue-200',          counts['In Progress']],
          ['Completed',   'Completed',   'text-green-700', 'bg-green-50 border-green-200',        counts.Completed    ],
        ].map(([id, label, tc, bg, count]) => (
          <button key={id} onClick={() => setFilter(id)}
            className={`card p-3 text-center border transition-all ${bg} ${filter===id?'ring-2 ring-blue-400':''}`}>
            <p className={`text-2xl font-bold ${tc}`}>{count}</p>
            <p className={`text-xs font-medium ${tc}`}>{label}</p>
          </button>
        ))}
      </div>

      {/* Task list */}
      <div className="space-y-3">
        <AnimatePresence>
          {filtered.map((task, i) => {
            const sc = STATUS_CFG[task.status] || STATUS_CFG.Pending
            return (
              <motion.div key={task.id}
                initial={{ opacity:0, x:-16 }} animate={{ opacity:1, x:0 }}
                transition={{ delay: i*0.04 }}
                className={`card p-4 border-l-4 ${
                  task.priority==='critical'?'border-l-red-500':
                  task.priority==='high'    ?'border-l-orange-500':
                  task.priority==='medium'  ?'border-l-amber-400':'border-l-green-400'
                }`}>

                <div className="flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Header */}
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-800">{task.machine}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${task.decision.bg} ${task.decision.color}`}>
                        {task.decision.label}
                      </span>
                      {/* Status badge with source indicator */}
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border flex items-center gap-1 ${sc.bg} ${sc.color}`}>
                        <motion.span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`}
                          animate={task.status==='In Progress' ? { scale:[1,1.4,1] } : {}}
                          transition={{ duration:1, repeat:Infinity }}/>
                        {sc.label}
                        {task.statusSource === 'agent-auto' && (
                          <span className="ml-1 text-[8px] opacity-70">(AI)</span>
                        )}
                      </span>
                      {task.risk > 0 && (
                        <span className={`text-xs font-bold ${
                          task.risk>82?'text-red-600':task.risk>60?'text-orange-600':task.risk>40?'text-amber-600':'text-green-600'
                        }`}>{task.risk?.toFixed(0)}% risk</span>
                      )}
                      {task.agent_acted && (
                        <span className="text-[9px] bg-blue-50 border border-blue-200 text-blue-600 px-1.5 py-0.5 rounded-full font-medium flex items-center gap-0.5">
                          <Bot size={8}/> Agent acted
                        </span>
                      )}
                      {task.sms_sent && (
                        <span className="text-[9px] bg-purple-50 border border-purple-200 text-purple-600 px-1.5 py-0.5 rounded-full font-medium">
                          📱 SMS sent
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-slate-700 mb-1">{task.issue}</p>
                    <p className="text-xs text-slate-500 mb-2 leading-relaxed line-clamp-2">{task.reasoning}</p>

                    {task.predicted && (
                      <div className="flex items-center gap-1.5 text-xs text-red-600 font-medium mb-2">
                        <TrendingUp size={11}/> {task.predicted}
                      </div>
                    )}

                    {task.risk > 40 && task.technician && (
                      <div className="flex items-center gap-4 text-xs text-slate-500 mb-2">
                        <span className="flex items-center gap-1">
                          <User size={11} className="text-blue-500"/>
                          <span className="font-medium text-slate-700">{task.technician.name}</span>
                          <span className="text-slate-400">({task.technician.role})</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Phone size={11} className="text-green-500"/>
                          {task.technician.phone}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      {task.scheduled_slot !== '—' && (
                        <span className="flex items-center gap-1 text-blue-600 font-medium">
                          <Wrench size={10}/> Scheduled: {task.scheduled_slot}
                        </span>
                      )}
                      {task.risk <= 40 && (
                        <span className="text-green-600 font-medium">✓ No maintenance needed</span>
                      )}
                    </div>
                  </div>

                  {/* Manual action buttons */}
                  <div className="flex flex-col gap-1.5 shrink-0 items-end">
                    {task.status === 'Pending' && task.risk > 40 && (
                      <button onClick={() => setManualStatuses(s => ({ ...s, [task.machineId]: 'In Progress' }))}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-all whitespace-nowrap">
                        Start Work
                      </button>
                    )}
                    {task.status === 'In Progress' && (
                      <button onClick={() => setManualStatuses(s => ({ ...s, [task.machineId]: 'Completed' }))}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-green-600 text-white hover:bg-green-700 transition-all whitespace-nowrap">
                        Mark Done
                      </button>
                    )}
                    {task.status === 'Completed' && (
                      <div className="flex flex-col items-end gap-1">
                        <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
                          <CheckCircle size={12}/> Done
                        </span>
                        {task.statusSource === 'agent-auto' && (
                          <span className="text-[9px] text-slate-400">Auto by AI</span>
                        )}
                      </div>
                    )}
                    {task.status === 'Pending' && task.risk <= 40 && (
                      <span className="text-xs text-slate-400">No action</span>
                    )}
                  </div>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
