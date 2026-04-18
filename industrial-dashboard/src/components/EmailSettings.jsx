import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Settings, Mail, Phone, CheckCircle, X, Eye, EyeOff, ExternalLink } from 'lucide-react'

export default function EmailSettings() {
  const [open, setOpen]       = useState(false)
  const [status, setStatus]   = useState(null)
  const [appPass, setAppPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)

  useEffect(() => {
    if (open) {
      fetch('/email_config_status').then(r => r.json()).then(setStatus).catch(() => {})
    }
  }, [open])

  const save = async () => {
    setSaving(true)
    try {
      await fetch('/configure_email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app_password: appPass }),
      })
      setSaved(true)
      setStatus(s => ({ ...s, email_enabled: true }))
      setTimeout(() => setSaved(false), 3000)
    } catch {}
    setSaving(false)
  }

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all">
        <Settings size={12}/> Email Setup
      </button>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setOpen(false)}/>
            <motion.div
              className="relative bg-white rounded-2xl p-6 w-full max-w-md border border-slate-200 shadow-2xl"
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }} transition={{ type: 'spring', damping: 20 }}>

              <div className="flex items-start justify-between mb-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Notification Settings</h2>
                  <p className="text-xs text-slate-400">Configure real email & SMS delivery</p>
                </div>
                <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                  <X size={16}/>
                </button>
              </div>

              {/* Current status */}
              <div className="grid grid-cols-2 gap-3 mb-5">
                <div className={`rounded-xl p-3 border text-center ${
                  status?.email_enabled ? 'bg-green-50 border-green-200' : 'bg-slate-50 border-slate-200'
                }`}>
                  <Mail size={20} className={`mx-auto mb-1 ${status?.email_enabled ? 'text-green-600' : 'text-slate-400'}`}/>
                  <p className={`text-xs font-bold ${status?.email_enabled ? 'text-green-700' : 'text-slate-500'}`}>
                    Email {status?.email_enabled ? 'Active' : 'Not configured'}
                  </p>
                  {status?.email_enabled && <p className="text-[10px] text-green-600 mt-0.5">Sending to {status?.manager_email}</p>}
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 border text-center">
                  <Phone size={20} className="mx-auto mb-1 text-amber-500"/>
                  <p className="text-xs font-bold text-amber-700">SMS Simulated</p>
                  <p className="text-[10px] text-amber-600 mt-0.5">Add Fast2SMS key to enable</p>
                </div>
              </div>

              {/* Gmail setup */}
              <div className="space-y-3 mb-5">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                    Gmail App Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={appPass}
                      onChange={e => setAppPass(e.target.value)}
                      placeholder="xxxx xxxx xxxx xxxx"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400 transition-colors pr-10 font-mono"
                    />
                    <button onClick={() => setShowPass(s => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showPass ? <EyeOff size={14}/> : <Eye size={14}/>}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    From Google Account → Security → 2-Step Verification → App Passwords
                  </p>
                </div>

                <div className="bg-blue-50 border border-blue-100 rounded-xl p-3">
                  <p className="text-xs text-blue-700 font-medium mb-1">How to get App Password:</p>
                  <ol className="text-[10px] text-blue-600 space-y-0.5 list-decimal list-inside">
                    <li>Go to myaccount.google.com</li>
                    <li>Security → 2-Step Verification (enable if not done)</li>
                    <li>App Passwords → Select "Mail" → Generate</li>
                    <li>Copy the 16-character password here</li>
                  </ol>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={save} disabled={!appPass || saving}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-all disabled:opacity-30">
                  {saved ? <><CheckCircle size={14}/> Saved!</> : saving ? 'Saving...' : <><Mail size={14}/> Enable Real Email</>}
                </button>
                <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer"
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all flex items-center">
                  <ExternalLink size={14}/>
                </a>
              </div>

              <p className="text-[10px] text-slate-400 text-center mt-3">
                Emails auto-sent to <span className="font-medium">{status?.manager_email}</span> when risk &gt; 82%
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
