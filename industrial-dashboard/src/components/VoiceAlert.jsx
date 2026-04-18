import { useEffect, useRef } from 'react'
import { useMachineStore } from '../store/useMachineStore'

// Speaks aloud when a critical machine alert fires
export default function VoiceAlert() {
  const { machines } = useMachineStore()
  const lastSpoken   = useRef({})

  useEffect(() => {
    if (!('speechSynthesis' in window)) return

    Object.values(machines).forEach(m => {
      if (!m || m.risk < 82) return
      const key = `${m.machineId}-${m.status}`
      if (lastSpoken.current[key]) return   // don't repeat same alert
      lastSpoken.current[key] = true

      const msg = new SpeechSynthesisUtterance(
        `Warning. ${m.machine} is at ${Math.round(m.risk)} percent risk. ` +
        `${m.root_cause} detected. ${m.recommended_action}.`
      )
      msg.rate   = 0.95
      msg.pitch  = 1
      msg.volume = 1
      // Use a clear English voice if available
      const voices = window.speechSynthesis.getVoices()
      const eng    = voices.find(v => v.lang.startsWith('en'))
      if (eng) msg.voice = eng

      window.speechSynthesis.cancel()   // stop any current speech
      window.speechSynthesis.speak(msg)

      // Reset after 2 minutes so it can speak again if still critical
      setTimeout(() => { delete lastSpoken.current[key] }, 120000)
    })
  }, [machines])

  return null  // no UI — purely audio
}
