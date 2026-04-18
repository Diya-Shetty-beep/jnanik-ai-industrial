import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useMachineStore } from '../store/useMachineStore'
import { Bot, User, Send, Mic, MicOff, Trash2, ChevronRight,
         AlertTriangle, TrendingUp, Sparkles, Shield, Clock } from 'lucide-react'

const SUGGESTIONS = [
  { icon: AlertTriangle, text: "Which machine is critical?",   color: "text-red-500"    },
  { icon: TrendingUp,    text: "What should I fix first?",     color: "text-orange-500" },
  { icon: Sparkles,      text: "Give me a fleet summary",      color: "text-blue-500"   },
  { icon: Shield,        text: "What maintenance is needed?",  color: "text-green-500"  },
  { icon: Clock,         text: "When will the next failure?",  color: "text-purple-500" },
]

function localReply(q, machines) {
  const ql  = q.toLowerCase()
  const vals = Object.values(machines).filter(Boolean)
  if (!vals.length) return "No machine data yet — waiting for the stream to connect."
  const sorted   = [...vals].sort((a,b) => b.risk-a.risk)
  const critical = vals.filter(m => m.risk > 82)
  const warning  = vals.filter(m => m.risk > 40 && m.risk <= 82)
  const top      = sorted[0]

  if (/critical|worst|highest|danger/.test(ql)) {
    if (!critical.length) return `No critical machines. Highest risk: ${top.machine} at ${top.risk?.toFixed(0)}% (${top.status}).`
    return `${critical.map(m=>`${m.machine} at ${m.risk?.toFixed(0)}%`).join(', ')} ${critical.length>1?'are':'is'} critical.\nIssue: ${critical[0].root_cause}\nAction: ${critical[0].recommended_action}`
  }
  if (/fix|first|priority|should|action/.test(ql)) {
    return `Fix ${top.machine} first — ${top.risk?.toFixed(0)}% risk.\nIssue: ${top.root_cause}\nAction: ${top.recommended_action}${top.predicted_failure?`\nPrediction: ${top.predicted_failure}`:''}`
  }
  if (/summary|overview|all|fleet/.test(ql)) {
    return `Fleet summary:\n${sorted.map(m=>`• ${m.machine}: ${m.risk?.toFixed(0)}% — ${m.status}`).join('\n')}\n\n${critical.length} critical, ${warning.length} warning, ${vals.length-critical.length-warning.length} normal.`
  }
  if (/predict|fail|when|next/.test(ql)) {
    const preds = vals.filter(m => m.predicted_failure)
    if (!preds.length) return "No imminent failures predicted. All machines within safe parameters."
    return `Predicted failures:\n${preds.map(m=>`• ${m.machine}: ${m.predicted_failure}`).join('\n')}`
  }
  if (/maintain|schedule|repair/.test(ql)) {
    const need = sorted.filter(m => m.risk > 40)
    if (!need.length) return "No maintenance needed. All machines healthy."
    return `Maintenance needed:\n${need.map(m=>`• ${m.machine}: ${m.recommended_action} (${m.risk?.toFixed(0)}%)`).join('\n')}`
  }
  for (const m of vals) {
    if (ql.includes(m.machineId.toLowerCase()) || ql.includes(m.machine.toLowerCase())) {
      return `${m.machine}:\n• Risk: ${m.risk?.toFixed(0)}%\n• Status: ${m.status}\n• Issue: ${m.root_cause}\n• Action: ${m.recommended_action}${m.predicted_failure?`\n• Prediction: ${m.predicted_failure}`:''}`
    }
  }
  return `Top concern: ${top.machine} at ${top.risk?.toFixed(0)}% risk.\n${top.explanation}`
}

function Bubble({ msg }) {
  const isAI = msg.role === 'ai'
  return (
    <motion.div initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.2 }}
      className={`flex gap-3 ${isAI?'':'flex-row-reverse'}`}>
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${isAI?'bg-blue-100 border border-blue-200':'bg-slate-100 border border-slate-200'}`}>
        {isAI ? <Bot size={14} className="text-blue-600"/> : <User size={14} className="text-slate-500"/>}
      </div>
      <div className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
        isAI ? 'bg-white border border-slate-200 text-slate-700 rounded-tl-sm shadow-sm'
             : 'bg-blue-600 text-white rounded-tr-sm'
      }`}>
        <pre className="whitespace-pre-wrap font-sans text-sm">{msg.text}</pre>
        <p className={`text-[10px] mt-1.5 ${isAI?'text-slate-400':'text-blue-200'}`}>{msg.time}</p>
      </div>
    </motion.div>
  )
}

export default function AIAssistant() {
  const { machines, dataMode } = useMachineStore()
  const [messages, setMessages] = useState([{
    role:'ai', time: new Date().toLocaleTimeString(),
    text:"Hi! I'm Jnanik AI. Ask me about machine health, failures, or what to do next.",
  }])
  const [input, setInput]     = useState('')
  const [loading, setLoading] = useState(false)
  const [listening, setListening] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }) }, [messages, loading])

  const send = useCallback(async (text) => {
    const q = (text || input).trim()
    if (!q) return
    setInput('')
    const time = new Date().toLocaleTimeString()
    setMessages(m => [...m, { role:'user', text:q, time }])
    setLoading(true)
    await new Promise(r => setTimeout(r, 300))
    let reply = ''
    try {
      const res = await fetch(`/chat?q=${encodeURIComponent(q)}`)
      const d   = await res.json()
      reply = d.reply || ''
    } catch {}
    if (!reply || reply.includes('No data yet')) reply = localReply(q, machines)
    setMessages(m => [...m, { role:'ai', text:reply, time:new Date().toLocaleTimeString() }])
    setLoading(false)
  }, [input, machines])

  const handleVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) { alert('Speech not supported'); return }
    if (listening) { setListening(false); return }
    const rec = new SR()
    rec.onstart  = () => setListening(true)
    rec.onend    = () => setListening(false)
    rec.onerror  = () => setListening(false)
    rec.onresult = (e) => { setInput(e.results[0][0].transcript); setListening(false) }
    rec.start()
  }

  const vals = Object.values(machines).filter(Boolean).sort((a,b) => b.risk-a.risk)

  return (
    <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.25 }}
      className="flex flex-col gap-4" style={{ height:'calc(100vh - 90px)' }}>

      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-100 border border-blue-200 flex items-center justify-center">
            <Bot size={20} className="text-blue-600"/>
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">AI Assistant</h2>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"/>
              <p className="text-xs text-slate-400">Live · {dataMode === 'real' ? 'Real Data' : 'Simulation'}</p>
            </div>
          </div>
        </div>
        <button onClick={() => setMessages([{ role:'ai', text:'Chat cleared. How can I help?', time:new Date().toLocaleTimeString() }])}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-slate-400 hover:text-red-500 border border-slate-200 hover:border-red-200 transition-all">
          <Trash2 size={12}/> Clear
        </button>
      </div>

      <div className="flex gap-4 flex-1 min-h-0">
        {/* Chat */}
        <div className="flex-1 card flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m,i) => <Bubble key={i} msg={m}/>)}
            {loading && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-100 border border-blue-200 flex items-center justify-center">
                  <Bot size={14} className="text-blue-600"/>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
                  {[0,1,2].map(i => (
                    <motion.div key={i} className="w-2 h-2 bg-blue-400 rounded-full"
                      animate={{ y:[0,-5,0], opacity:[0.4,1,0.4] }}
                      transition={{ duration:0.7, repeat:Infinity, delay:i*0.15 }}/>
                  ))}
                </div>
              </div>
            )}
            <div ref={bottomRef}/>
          </div>

          <div className="px-4 py-2 border-t border-slate-100">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {SUGGESTIONS.map(s => {
                const Icon = s.icon
                return (
                  <button key={s.text} onClick={() => send(s.text)}
                    className="flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-800 hover:border-blue-300 transition-all whitespace-nowrap shrink-0 font-medium">
                    <Icon size={9} className={s.color}/>{s.text}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="p-4 border-t border-slate-100">
            <div className="flex gap-2">
              <input value={input} onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key==='Enter' && !e.shiftKey && send()}
                placeholder="Ask about machines, failures, predictions..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-700 placeholder-slate-400 outline-none focus:border-blue-400 transition-colors"
              />
              <button onClick={handleVoice}
                className={`px-3 rounded-xl border transition-all ${listening?'bg-red-50 border-red-200 text-red-500':'bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-600'}`}>
                {listening ? <MicOff size={16}/> : <Mic size={16}/>}
              </button>
              <button onClick={() => send()} disabled={!input.trim()||loading}
                className="px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-30 transition-all">
                <Send size={16}/>
              </button>
            </div>
          </div>
        </div>

        {/* Machine sidebar */}
        <div className="w-52 flex flex-col gap-3 shrink-0">
          <p className="text-xs text-slate-400 uppercase tracking-widest font-medium">Live Machines</p>
          {vals.map(m => (
            <motion.div key={m.machineId} whileHover={{ scale:1.02 }}
              onClick={() => send(`What's the status of ${m.machineId}?`)}
              className={`card cursor-pointer p-3 border-l-4 transition-all ${
                m.color==='red'?'border-l-red-500':m.color==='orange'?'border-l-orange-500':
                m.color==='yellow'?'border-l-amber-400':'border-l-green-500'
              }`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-700">{m.machineId}</span>
                <span className={`text-sm font-black ${m.color==='red'?'text-red-600':m.color==='orange'?'text-orange-600':m.color==='yellow'?'text-amber-600':'text-green-600'}`}>
                  {m.risk?.toFixed(0)}%
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mb-1">{m.status}</p>
              {m.root_cause !== 'Normal operation' && (
                <p className="text-[10px] text-amber-600 font-medium truncate">⚠ {m.root_cause}</p>
              )}
              <div className="flex items-center gap-1 mt-1.5">
                <ChevronRight size={9} className="text-slate-300"/>
                <span className="text-[9px] text-slate-400">Click to ask AI</span>
              </div>
            </motion.div>
          ))}
          {vals.length === 0 && <div className="card p-4 text-center text-slate-400 text-xs">Waiting for stream...</div>}
        </div>
      </div>
    </motion.div>
  )
}
