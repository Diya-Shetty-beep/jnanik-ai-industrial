import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bot, CheckCircle, AlertTriangle, Clock, Mail, Wrench,
         TrendingUp, RefreshCw, Phone, User, MessageSquare } from 'lucide-react'

const ACTION_CFG = {
  critical_action:      { icon: AlertTriangle, color:'text-red-600',    bg:'bg-red-50 border-red-200',      label:'Critical Action'       },
  schedule_maintenance: { icon: Wrench,        color:'text-orange-600', bg:'bg-orange-50 border-orange-200', label:'Maintenance Scheduled' },
  monitor:              { icon: TrendingUp,    color:'text-blue-600',   bg:'bg-blue-50 border-blue-200',    label:'Monitoring'            },
  escalation:           { icon: AlertTriangle, color:'text-red-700',    bg:'bg-red-100 border-red-300',     label:'Escalated'             },
  resolved:             { icon: CheckCircle,   color:'text-green-600',  bg:'bg-green-50 border-green-200',  label:'Resolved'              },
}

export default function AgentLog() {
  const [log, setLog]       = useState([])
  const [emails, setEmails] = useState([])
  const [sms, setSms]       = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab]       = useState('actions')

  const refresh = async () => {
    setLoading(true)
    try {
      const [l, e, s] = await Promise.all([
        fetch('/agent_log').then(r=>r.json()),
        fetch('/email_log').then(r=>r.json()),
        fetch('/sms_log').then(r=>r.json()),
      ])
      setLog(l.actions || []); setEmails(e.emails || []); setSms(s.sms || [])
    } catch {}
    setLoading(false)
  }

  useEffect(() => { refresh(); const t = setInterval(refresh, 5000); return () => clearInterval(t) }, [])

  const TABS = [
    ['actions', 'Agent Actions', log.length, Bot],
    ['emails',  'Emails Sent',   emails.length, Mail],
    ['sms',     'SMS Sent',      sms.length, Phone],
  ]

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      className="space-y-4">

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Agent Action Log</h2>
          <p className="text-xs text-slate-400">Full audit trail — every decision, email, and SMS</p>
        </div>
        <button onClick={refresh} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all">
          <RefreshCw size={12}/> Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {TABS.map(([id, label, count, Icon]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              tab===id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'
            }`}>
            <Icon size={13}/>
            {label}
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${tab===id?'bg-white/20 text-white':'bg-slate-100 text-slate-500'}`}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {/* Content */}
      {tab === 'actions' && (
        <div className="space-y-3">
          {log.length === 0 && (
            <div className="card p-8 text-center text-slate-400">
              <Bot size={32} className="mx-auto mb-2 opacity-30"/>
              <p>Agent is monitoring. Actions appear here when issues are detected.</p>
            </div>
          )}
          {log.map((action, i) => {
            const cfg = ACTION_CFG[action.action_type] || ACTION_CFG.monitor
            const Icon = cfg.icon
            return (
              <motion.div key={action.id||i}
                initial={{ opacity:0, x:-16 }} animate={{ opacity:1, x:0 }}
                transition={{ delay: i*0.03 }}
                className={`card p-4 border-l-4 ${
                  action.color==='red'?'border-l-red-500':action.color==='orange'?'border-l-orange-500':
                  action.color==='yellow'?'border-l-amber-400':'border-l-green-500'
                }`}>
                <div className="flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${cfg.bg}`}>
                    <Icon size={16} className={cfg.color}/>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-sm font-bold text-slate-800">{action.machine}</span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.color}`}>
                        {cfg.label}
                      </span>
                      {action.email_sent && (
                        <span className="text-[10px] text-blue-600 flex items-center gap-1 font-medium bg-blue-50 px-1.5 py-0.5 rounded-full border border-blue-200">
                          <Mail size={9}/> Email sent
                        </span>
                      )}
                      {action.sms_sent && (
                        <span className="text-[10px] text-green-600 flex items-center gap-1 font-medium bg-green-50 px-1.5 py-0.5 rounded-full border border-green-200">
                          <Phone size={9}/> SMS sent
                        </span>
                      )}
                    </div>

                    {/* Plain English reasoning */}
                    <p className="text-sm text-slate-700 mb-2 leading-relaxed">{action.reasoning}</p>

                    {/* Technician */}
                    {action.technician && (
                      <div className="flex items-center gap-3 text-xs text-slate-500 mb-1.5">
                        <span className="flex items-center gap-1">
                          <User size={10} className="text-blue-500"/>
                          <span className="font-medium text-slate-700">{action.technician.name}</span>
                          <span>({action.technician.role})</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Phone size={10} className="text-green-500"/>
                          {action.technician.phone}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span className="flex items-center gap-1"><Clock size={10}/>{action.timestamp}</span>
                      {action.risk != null && (
                        <span className={`font-bold ${
                          action.color==='red'?'text-red-600':action.color==='orange'?'text-orange-600':
                          action.color==='yellow'?'text-amber-600':'text-green-600'
                        }`}>{action.risk?.toFixed(0)}% risk</span>
                      )}
                      <span className="text-slate-500">{action.action_taken}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      {tab === 'emails' && (
        <div className="space-y-3">
          {emails.length === 0 && (
            <div className="card p-8 text-center text-slate-400">
              <Mail size={32} className="mx-auto mb-2 opacity-30"/>
              <p>No emails sent yet. Auto-sent when risk exceeds 82%.</p>
            </div>
          )}
          {emails.map((email, i) => (
            <motion.div key={email.id||i}
              initial={{ opacity:0, x:-16 }} animate={{ opacity:1, x:0 }}
              transition={{ delay: i*0.03 }}
              className="card p-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                  <Mail size={16} className="text-blue-600"/>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-bold text-slate-800 truncate">{email.subject}</span>
                    <span className="text-[10px] bg-green-50 border border-green-200 text-green-700 px-2 py-0.5 rounded-full font-medium shrink-0">
                      Delivered
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mb-1">
                    To: <span className="font-medium text-slate-700">{email.to}</span>
                    {email.technician && <span className="ml-2">Assigned: <span className="font-medium">{email.technician}</span></span>}
                  </p>
                  <p className="text-xs text-slate-400 flex items-center gap-1 mb-2"><Clock size={10}/>{email.sent_at}</p>
                  <details>
                    <summary className="text-xs text-blue-600 cursor-pointer hover:text-blue-700 font-medium">View full report</summary>
                    <pre className="mt-2 text-[10px] text-slate-600 whitespace-pre-wrap bg-slate-50 rounded-xl p-3 border border-slate-100 leading-relaxed font-sans">
                      {email.body}
                    </pre>
                  </details>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {tab === 'sms' && (
        <div className="space-y-3">
          {sms.length === 0 && (
            <div className="card p-8 text-center text-slate-400">
              <Phone size={32} className="mx-auto mb-2 opacity-30"/>
              <p>No SMS sent yet. Auto-sent to assigned technician on critical alerts.</p>
            </div>
          )}
          {sms.map((msg, i) => (
            <motion.div key={msg.id||i}
              initial={{ opacity:0, x:-16 }} animate={{ opacity:1, x:0 }}
              transition={{ delay: i*0.03 }}
              className="card p-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-green-50 border border-green-200 flex items-center justify-center shrink-0">
                  <Phone size={16} className="text-green-600"/>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-bold text-slate-800">{msg.name}</span>
                    <span className="text-xs text-slate-400 font-mono">{msg.to}</span>
                    <span className="text-[10px] bg-green-50 border border-green-200 text-green-700 px-2 py-0.5 rounded-full font-medium">
                      {msg.status}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 mb-2">
                    <p className="text-sm text-slate-700 font-medium">{msg.message}</p>
                  </div>
                  <p className="text-xs text-slate-400 flex items-center gap-1"><Clock size={10}/>{msg.sent_at}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  )
}
