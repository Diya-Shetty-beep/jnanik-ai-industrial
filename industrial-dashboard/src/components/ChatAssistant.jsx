import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Send, Mic, MicOff, Bot, User, ChevronDown,
         Sparkles, AlertTriangle, TrendingUp, Activity, RefreshCw, Trash2 } from 'lucide-react'
import { useMachineStore } from '../store/useMachineStore'

const SUGGESTIONS = [
  { icon: AlertTriangle, text: "Which machine is critical?",    color: "text-red-400"    },
  { icon: Activity,      text: "What's wrong with Machine A?",  color: "text-orange-400" },
  { icon: TrendingUp,    text: "Predict next failure",          color: "text-yellow-400" },
  { icon: Sparkles,      text: "Give me a fleet summary",       color: "text-cyan-400"   },
  { icon: Activity,      text: "What mode am I in?",            color: "text-violet-400" },
  { icon: AlertTriangle, text: "Show maintenance recommendations", color: "text-green-400" },
]

function TypingDots() {
  return (
    <div className="flex gap-1 items-center px-1">
      {[0,1,2].map(i => (
        <motion.div key={i} className="w-1.5 h-1.5 bg-cyan-400 rounded-full"
          animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </div>
  )
}

function MessageBubble({ msg, index }) {
  const isAI = msg.role === 'ai'
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2, delay: index * 0.02 }}
      className={`flex gap-2 ${isAI ? '' : 'flex-row-reverse'}`}
    >
      {/* Avatar */}
      <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
        isAI ? 'bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-500/40'
             : 'bg-gradient-to-br from-slate-600 to-slate-700 border border-slate-500/40'
      }`}>
        {isAI ? <Bot size={11} className="text-cyan-400"/> : <User size={11} className="text-slate-300"/>}
      </div>

      {/* Bubble */}
      <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
        isAI
          ? 'bg-white/6 border border-white/8 text-slate-200 rounded-tl-sm'
          : 'bg-gradient-to-br from-cyan-500/25 to-blue-600/20 border border-cyan-500/25 text-cyan-50 rounded-tr-sm'
      }`}>
        {msg.text}
        {msg.timestamp && (
          <p className="text-[9px] text-slate-600 mt-1">{msg.timestamp}</p>
        )}
      </div>
    </motion.div>
  )
}

export default function ChatAssistant() {
  const [open, setOpen]       = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [messages, setMessages] = useState([{
    role: 'ai',
    text: "Hi! I'm Jnanik AI — your industrial intelligence assistant. I can analyze machine health, predict failures, explain anomalies, and recommend actions. What would you like to know?",
    timestamp: new Date().toLocaleTimeString(),
  }])
  const [input, setInput]     = useState('')
  const [loading, setLoading] = useState(false)
  const [listening, setListening] = useState(false)
  const [unread, setUnread]   = useState(0)
  const bottomRef = useRef(null)
  const inputRef  = useRef(null)
  const { machines, dataMode } = useMachineStore()

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    if (open) { setUnread(0); setTimeout(() => inputRef.current?.focus(), 200) }
  }, [open])

  const buildContext = () => {
    const vals = Object.values(machines).filter(Boolean)
    if (!vals.length) return ''
    const top = vals.sort((a,b) => b.risk - a.risk)[0]
    return `[Context: ${vals.length} machines online. Highest risk: ${top.machine} at ${top.risk}%. Mode: ${dataMode}]`
  }

  const send = async (text) => {
    const q = (text || input).trim()
    if (!q) return
    setInput('')
    const ts = new Date().toLocaleTimeString()
    setMessages(m => [...m, { role: 'user', text: q, timestamp: ts }])
    setLoading(true)

    try {
      const ctx = buildContext()
      const res  = await fetch(`/chat?q=${encodeURIComponent(q + ' ' + ctx)}`)
      const data = await res.json()
      const reply = data.reply || 'No response from server.'
      setMessages(m => [...m, { role: 'ai', text: reply, timestamp: new Date().toLocaleTimeString() }])
      if (!open) setUnread(u => u + 1)
    } catch {
      setMessages(m => [...m, {
        role: 'ai',
        text: 'Unable to reach the backend. Make sure the FastAPI server is running on port 8000.',
        timestamp: new Date().toLocaleTimeString(),
      }])
    }
    setLoading(false)
  }

  const handleVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) { alert('Speech recognition not supported in this browser.'); return }
    if (listening) { setListening(false); return }
    const rec = new SR()
    rec.continuous = false
    rec.interimResults = false
    rec.onstart  = () => setListening(true)
    rec.onend    = () => setListening(false)
    rec.onerror  = () => setListening(false)
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript
      setInput(transcript)
      setListening(false)
    }
    rec.start()
  }

  const clearChat = () => setMessages([{
    role: 'ai',
    text: "Chat cleared. How can I help you?",
    timestamp: new Date().toLocaleTimeString(),
  }])

  const panelWidth  = expanded ? 420 : 320
  const panelHeight = expanded ? 560 : 440

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="glass-bright rounded-2xl border border-white/10 shadow-2xl flex flex-col overflow-hidden"
            style={{ width: panelWidth, height: panelHeight }}
          >
            {/* ── Header ── */}
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/6 shrink-0"
              style={{ background: 'linear-gradient(135deg, rgba(6,182,212,0.08), rgba(59,130,246,0.05))' }}>
              <motion.div
                animate={{ boxShadow: ['0 0 8px rgba(34,211,238,0.3)','0 0 16px rgba(34,211,238,0.6)','0 0 8px rgba(34,211,238,0.3)'] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-500/40 flex items-center justify-center"
              >
                <Bot size={15} className="text-cyan-400"/>
              </motion.div>
              <div className="flex-1">
                <p className="text-xs font-bold text-white leading-none">Jnanik AI Assistant</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"/>
                  <p className="text-[10px] text-slate-400">
                    {dataMode === 'real' ? 'Real Data Mode' : 'Simulation Mode'} · Online
                  </p>
                </div>
              </div>
              <button onClick={() => setExpanded(e => !e)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-all text-[10px] font-mono">
                {expanded ? '⊟' : '⊞'}
              </button>
              <button onClick={clearChat}
                className="p-1 rounded-lg text-slate-500 hover:text-red-400 hover:bg-white/5 transition-all">
                <Trash2 size={12}/>
              </button>
              <button onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-all">
                <ChevronDown size={14}/>
              </button>
            </div>

            {/* ── Messages ── */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {messages.map((m, i) => <MessageBubble key={i} msg={m} index={i}/>)}

              {loading && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center shrink-0">
                    <Bot size={11} className="text-cyan-400"/>
                  </div>
                  <div className="bg-white/6 border border-white/8 rounded-2xl rounded-tl-sm px-3 py-2">
                    <TypingDots/>
                  </div>
                </motion.div>
              )}
              <div ref={bottomRef}/>
            </div>

            {/* ── Quick suggestions ── */}
            <div className="px-3 pb-2 shrink-0">
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
                {SUGGESTIONS.map(s => {
                  const Icon = s.icon
                  return (
                    <button key={s.text} onClick={() => send(s.text)}
                      className="flex items-center gap-1 text-[10px] px-2 py-1 rounded-full bg-white/5 border border-white/8 text-slate-400 hover:text-white hover:bg-white/10 transition-all whitespace-nowrap shrink-0">
                      <Icon size={9} className={s.color}/>{s.text}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* ── Input ── */}
            <div className="px-3 pb-3 shrink-0 border-t border-white/5 pt-2">
              <div className="flex gap-2 items-center">
                <div className="flex-1 flex items-center bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 gap-2 focus-within:border-cyan-500/40 transition-colors">
                  <input
                    ref={inputRef}
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
                    placeholder="Ask about machines, failures, predictions..."
                    className="flex-1 bg-transparent text-xs text-white placeholder-slate-600 outline-none"
                  />
                  {input && (
                    <button onClick={() => setInput('')} className="text-slate-600 hover:text-slate-400">
                      <RefreshCw size={10}/>
                    </button>
                  )}
                </div>
                <button onClick={handleVoice}
                  className={`p-2 rounded-xl border transition-all ${
                    listening
                      ? 'bg-red-500/20 border-red-500/40 text-red-400 animate-pulse'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}>
                  {listening ? <MicOff size={13}/> : <Mic size={13}/>}
                </button>
                <button onClick={() => send()}
                  disabled={!input.trim() || loading}
                  className="p-2 rounded-xl bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-500/40 text-cyan-400 hover:from-cyan-500/40 hover:to-blue-600/40 disabled:opacity-30 transition-all">
                  <Send size={13}/>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Toggle button ── */}
      <motion.button
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen(o => !o)}
        className="relative w-13 h-13 rounded-2xl flex items-center justify-center shadow-xl"
        style={{
          width: 52, height: 52,
          background: 'linear-gradient(135deg, #06b6d4, #3b82f6)',
          boxShadow: '0 0 20px rgba(6,182,212,0.4), 0 4px 20px rgba(0,0,0,0.4)',
        }}
      >
        <AnimatePresence mode="wait">
          {open
            ? <motion.div key="close" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
                <ChevronDown size={20} className="text-white"/>
              </motion.div>
            : <motion.div key="open" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.15 }}>
                <Bot size={20} className="text-white"/>
              </motion.div>
          }
        </AnimatePresence>

        {/* Unread badge */}
        <AnimatePresence>
          {!open && unread > 0 && (
            <motion.span
              initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
              className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] text-white flex items-center justify-center font-bold shadow-lg"
            >
              {unread}
            </motion.span>
          )}
        </AnimatePresence>

        {/* Pulse ring */}
        <motion.div
          className="absolute inset-0 rounded-2xl"
          animate={{ boxShadow: ['0 0 0 0 rgba(6,182,212,0.4)', '0 0 0 8px rgba(6,182,212,0)', '0 0 0 0 rgba(6,182,212,0)'] }}
          transition={{ duration: 2.5, repeat: Infinity }}
        />
      </motion.button>
    </div>
  )
}
