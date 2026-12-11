import { unlockAudio } from '../game/sounds'

/**
 * Pulsante per attivare/disattivare SOLO la musica di sottofondo (separato
 * dal silenzia effetti). La preferenza è gestita dall'hook di gioco
 * (useSharedGameState) e salvata in localStorage.
 * Il click sblocca anche l'AudioContext (gesto dell'utente).
 */
export default function MusicToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean
  onToggle: () => void
}) {
  function toggle() {
    unlockAudio()
    onToggle()
  }

  return (
    <button
      onClick={toggle}
      aria-label={enabled ? 'Disattiva la musica' : 'Attiva la musica'}
      title={
        enabled
          ? 'Musica attiva — clicca per spegnerla'
          : 'Musica spenta — clicca per riaccenderla'
      }
      className="rounded-full bg-zinc-800 px-3 py-1.5 text-sm font-bold text-white ring-1 ring-zinc-700 transition hover:bg-zinc-700"
    >
      {enabled ? '🎵 Musica on' : '🔇 Musica off'}
    </button>
  )
}
