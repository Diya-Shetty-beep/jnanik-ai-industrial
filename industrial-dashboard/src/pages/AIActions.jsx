import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bot, CheckCircle, AlertTriangle, Wrench, Mail, Phone,
         Clock, User, RefreshCw, TrendingUp, Shield } from 'lucide-react'

// Plain English translations
const PLAIN_ACTION = {
  critical_action:      'Stopped the machine immediately',
  schedule_maintenance: 'Scheduled a maintenance visit',
  monitor:              'Watching the machine closely',
  escalation:           'Escalated — urgent attention needed',
  resolved:             'Issue resolved — machine is healthy',
}
const PLAIN_PRIORITY = {
  critical: { label: 'Urgent',  color: 'text-red-600',    bg: 'bg-red-50 border-red-200'    },
  high:     { label: 'High',    color: 'text-orange-600', bg: 'bg-orange-50 border-orange-200' },
  medium:   { label: 'Medium',  color: 'text-amber-600',  bg: 'bg-amber-50 border-amber-200'  },
  low:      { label: 'Low',     color: 'text-blue-600',   bg: 'bg-blue-50 border-blue-200'    },
  none:     { label: 'Normal',  color: 'text-green-600',  bg: 'bg-green-50 border-green-200'  },
}

function ActionCard({ action, index }) {
  const [expanded, setExpanded] = useState(false)
  const pc = PLAIN_PRIORITY[action.priority] || PLAIN_PRIORITY.none
  const isResolved = action.action_type === 'resolved'

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`card border-l-4 overflow-hidden ${
        action.color === 'red'    ? 'border-l-red-500' :
        action.color === 'orange' ? 'border-l-orange-500' :
        action.color === 'yellow' ? 'border-l-amber-400' : 'border-l-green-500'
      }`}>

      <div className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isResolved ? 'bg-green-100' : action.color === 'red' ? 'bg-red-100' : 'bg-orange-100'
            }`}>
              {isResolved
                ? <CheckCircle size={16} className="text-green-600"/>
                : <AlertTriangle size={16} className={action.color === 'red' ? 'text-red-600' : 'text-orange-600'}/>
              }
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">{action.machine}</p>
              <p className="text-xs text-slate-400 flex items-center gap-1">
                <Clock size={10}/>{action.timestamp}
              </p>
            </div>
          </div>
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${pc.bg} ${pc.color}`}>
            {pc.label}
          </span>
        </div>

        {/* What happened — plain English */}
        <div className="space-y-2 mb-3">
          <Row icon={<AlertTriangle size={13} className="text-amber-500"/>}
               label="Issue" value={action.reasoning?.split('.')[0] || action.root_cause}/>
          {action.risk != null && (
            <Row icon={<TrendingUp size={13} className="text-blue-500"/>}
                 label="Risk level" value={`${action.risk?.toFixed(0)}% — ${action.action_type === 'resolved' ? 'Now resolved' : 'Action taken'}`}/>
          )}
          <Row icon={<Shield size={13} className="text-green-500"/>}
               label="AI decided" value={PLAIN_ACTION[action.action_type] || action.action_taken}/>
        </div>

        {/* Notifications sent */}
        <div className="flex gap-2 flex-wrap mb-3">
          {action.technician && (
            <span className="flex items-center gap-1.5 text-xs bg-blue-50 border border-blue-200 text-blue-700 px-2.5 py-1 rounded-full font-medium">
              <User size={10}/> Assigned to {action.technician.name}
            </span>
          )}
          {action.email_sent && (
            <span className="flex items-center gap-1.5 text-xs bg-green-50 border border-green-200 text-green-700 px-2.5 py-1 rounded-full font-medium">
              <Mail size={10}/> Email sent to manager
            </span>
          )}
          {action.sms_sent && (
            <span className="flex items-center gap-1.5 text-xs bg-purple-50 border border-purple-200 text-purple-700 px-2.5 py-1 rounded-full font-medium">
              <Phone size={10}/> SMS sent to technician
            </span>
          )}
          {action.maintenance_slot && (
            <span className="flex items-center gap-1.5 text-xs bg-orange-50 border border-orange-200 text-orange-700 px-2.5 py-1 rounded-full font-medium">
              <Wrench size={10}/> Scheduled: {action.maintenance_slot}
            </span>
          )}
        </div>

        {/* Expand for full report */}
        <button onClick={() => setExpanded(e => !e)}
          className="text-xs text-blue-600 hover:text-blue-700 font-medium">
          {expanded ? 'Hide details ↑' : 'Show full report ↓'}
        </button>

        <AnimatePresence>
          {expanded && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <pre className="mt-3 text-[11px] text-slate-600 whitespace-pre-wrap bg-slate-50 rounded-xl p-3 border border-slate-100 leading-relaxed font-sans">
                {action.report || action.reasoning}
              </pre>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

function Row({ icon, label, value }) {
  return (
    <div className="flex items-start gap-2">
      <span className="shrink-0 mt-0.5">{icon}</span>
      <div>
        <span className="text-[10px] text-slate-400 uppercase tracking-wider font-medium">{label}: </span>
        <span className="text-sm text-slate-700">{value}</span>
      </div>
    </div>
  )
}

export default function AIActions() {
  const [actions, setActions] = useState([])
  const [emails,  setEmails]  = useState([])
  const [sms,     setSms]     = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab]         = useState('actions')

  const load = async () => {
    setLoading(true)
    try {
      const [a, e, s] = await Promise.all([
        fetch('/agent_log').then(r => r.json()),
        fetch('/email_log').then(r => r.json()),
        fetch('/sms_log').then(r => r.json()),
      ])
      setActions(a.actions || [])
      setEmails(e.emails   || [])
      setSms(s.sms         || [])
    } catch {}
    setLoading(false)
  }

  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t) }, [])

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
      className="space-y-5">

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-800">AI Actions</h2>
          <p className="text-xs text-slate-400">Everything the AI agent has done — in plain English</p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all">
          <RefreshCw size={12}/> Refresh
        </button>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Actions taken', value: actions.length, color: 'text-blue-600',  bg: 'bg-blue-50 border-blue-200'  },
          { label: 'Emails sent',   value: emails.length,  color: 'text-green-600', bg: 'bg-green-50 border-green-200' },
          { label: 'SMS sent',      value: sms.length,     color: 'text-purple-600',bg: 'bg-purple-50 border-purple-200'},
        ].map(s => (
          <div key={s.label} className={`card p-4 border text-center ${s.bg}`}>
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className={`text-xs font-medium ${s.color} mt-0.5`}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {[['actions','Actions',actions.length],['emails','Emails',emails.length],['sms','SMS',sms.length]].map(([id,label,count]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              tab===id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'
            }`}>
            {label}
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${tab===id?'bg-white/20 text-white':'bg-slate-100 text-slate-500'}`}>{count}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      {tab === 'actions' && (
        <div className="space-y-3">
          {actions.length === 0 && (
            <div className="card p-10 text-center">
              <Bot size={36} className="mx-auto mb-3 text-slate-300"/>
              <p className="font-semibold text-slate-500">AI is monitoring all machines</p>
              <p className="text-sm text-slate-400 mt-1">Actions will appear here when issues are detected</p>
            </div>
          )}
          {actions.map((a, i) => <ActionCard key={a.id || i} action={a} index={i}/>)}
        </div>
      )}

      {tab === 'emails' && (
        <div className="space-y-3">
          {emails.length === 0 && (
            <div className="card p-10 text-center">
              <Mail size={36} className="mx-auto mb-3 text-slate-300"/>
              <p className="font-semibold text-slate-500">No emails sent yet</p>
              <p className="text-sm text-slate-400 mt-1">Emails are sent automatically when a machine needs urgent attention</p>
            </div>
          )}
          {emails.map((e, i) => (
            <div key={e.id||i} className="card p-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-green-100 flex items-center justify-center shrink-0">
                  <Mail size={16} className="text-green-600"/>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-bold text-slate-800 truncate">{e.subject}</p>
                    <span className="text-[10px] bg-green-50 border border-green-200 text-green-700 px-2 py-0.5 rounded-full font-medium shrink-0">Delivered</span>
                  </div>
                  <p className="text-xs text-slate-500 mb-1">Sent to: <span className="font-medium text-slate-700">{e.to}</span></p>
                  <p className="text-xs text-slate-400 flex items-center gap-1 mb-2"><Clock size={10}/>{e.sent_at}</p>
                  <details>
                    <summary className="text-xs text-blue-600 cursor-pointer font-medium">View email content</summary>
                    <pre className="mt-2 text-[11px] text-slate-600 whitespace-pre-wrap bg-slate-50 rounded-xl p-3 border border-slate-100 leading-relaxed font-sans">{e.body}</pre>
                  </details>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'sms' && (
        <div className="space-y-3">
          {sms.length === 0 && (
            <div className="card p-10 text-center">
              <Phone size={36} className="mx-auto mb-3 text-slate-300"/>
              <p className="font-semibold text-slate-500">No SMS sent yet</p>
              <p className="text-sm text-slate-400 mt-1">SMS is sent to the assigned technician when urgent action is needed</p>
            </div>
          )}
          {sms.map((s, i) => (
            <div key={s.id||i} className="card p-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center shrink-0">
                  <Phone size={16} className="text-purple-600"/>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-bold text-slate-800">{s.name}</p>
                    <span className="text-xs text-slate-400 font-mono">{s.to}</span>
                    <span className="text-[10px] bg-purple-50 border border-purple-200 text-purple-700 px-2 py-0.5 rounded-full font-medium">{s.status}</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 mb-2">
                    <p className="text-sm text-slate-700">{s.message}</p>
                  </div>
                  <p className="text-xs text-slate-400 flex items-center gap-1"><Clock size={10}/>{s.sent_at}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  )
}
