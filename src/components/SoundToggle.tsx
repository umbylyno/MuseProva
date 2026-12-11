import { useState } from 'react'
import { isSoundMuted, setSoundMuted, unlockAudio } from '../game/sounds'

/**
 * Pulsante per silenziare/riattivare i suoni. La preferenza è salvata in
 * localStorage, quindi resta anche dopo aver ricaricato la pagina.
 * Il click sblocca anche l'AudioContext (gesto dell'utente).
 */
export default function SoundToggle() {
  const [muted, setMutedState] = useState<boolean>(isSoundMuted())

  function toggle() {
    unlockAudio()
    const next = !muted
    setSoundMuted(next)
    setMutedState(next)
  }

  return (
    <button
      onClick={toggle}
      aria-label={muted ? 'Riattiva i suoni' : 'Silenzia i suoni'}
      title={muted ? 'Suoni disattivati — clicca per riattivarli' : 'Suoni attivi — clicca per silenziarli'}
      className="rounded-full bg-zinc-800 px-3 py-1.5 text-sm font-bold text-white ring-1 ring-zinc-700 transition hover:bg-zinc-700"
    >
      {muted ? '🔇 Suoni off' : '🔊 Suoni on'}
    </button>
  )
}
