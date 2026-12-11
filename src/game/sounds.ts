/**
 * Suoni sintetizzati con WebAudio: nessun file audio esterno da scaricare.
 *
 * - Risposta indovinata: due note ascendenti.
 * - Risposta sbagliata: nota bassa e aspra.
 * - Passaparola: una nota neutra.
 * - Ticchettio: un click per ogni secondo negli ultimi 10 secondi di gioco.
 * - Fine partita: piccolo arpeggio.
 * - Avvio: due note brevi.
 *
 * I suoni sono agganciati alle transizioni dello stato di gioco condiviso
 * (vedi useSharedGameState): quando lo stato cambia — anche se arriva via
 * Supabase Realtime da un altro dispositivo — l'effetto suona il suono
 * giusto, quindi partono sia sul Display che sul telefono del conduttore.
 *
 * I browser bloccano l'audio prima di un gesto dell'utente: l'AudioContext
 * viene creato e ripreso al primo gesto (click/tasto) in tutta l'app, e
 * ogni riproduzione riprova a riprenderlo; se è ancora bloccato, il suono
 * viene semplicemente saltato, senza errori in console.
 * La preferenza "silenzioso" è salvata in localStorage.
 */

const SOUND_MUTED_KEY = 'passaparola-sound-muted'

let audioCtx: AudioContext | null = null
let listenersAttached = false

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem(SOUND_MUTED_KEY) === '1'
  } catch {
    return false
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(SOUND_MUTED_KEY, muted ? '1' : '0')
  } catch {
    // localStorage non disponibile: la preferenza resta in memoria per la sessione.
  }
}

/**
 * AudioContext condiviso da suoni ed effetti e dalla musica di sottofondo
 * (vedi music.ts): un solo contesto per tutta l'app.
 */
export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!audioCtx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AC) return null
      audioCtx = new AC()
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        // Ancora bloccato (nessun gesto utente): il suono viene saltato.
      })
    }
    return audioCtx
  } catch {
    return null
  }
}

/** Da chiamare al primo gesto dell'utente per sbloccare l'audio. */
export function unlockAudio(): void {
  getAudioContext()
}

// Sblocca l'audio al primo gesto dell'utente, ovunque nell'app.
if (typeof window !== 'undefined' && !listenersAttached) {
  listenersAttached = true
  const unlock = () => unlockAudio()
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
}

function tone(
  freq: number,
  delaySeconds: number,
  durationSeconds: number,
  type: OscillatorType = 'sine',
  volume = 0.15,
): void {
  if (isSoundMuted()) return
  const ctx = getAudioContext()
  if (!ctx || ctx.state !== 'running') return
  try {
    const t0 = ctx.currentTime + delaySeconds
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    gain.gain.setValueAtTime(0, t0)
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + durationSeconds)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(t0)
    osc.stop(t0 + durationSeconds + 0.05)
  } catch {
    // Audio non disponibile: si gioca in silenzio.
  }
}

export function playCorrectSound(): void {
  tone(660, 0, 0.12)
  tone(880, 0.1, 0.2)
}

export function playWrongSound(): void {
  tone(150, 0, 0.35, 'sawtooth', 0.12)
  tone(110, 0.05, 0.3, 'sawtooth', 0.1)
}

export function playPassedSound(): void {
  tone(440, 0, 0.16)
}

export function playTickSound(): void {
  tone(1200, 0, 0.05, 'square', 0.06)
}

export function playStartSound(): void {
  tone(523, 0, 0.1)
  tone(784, 0.09, 0.16)
}

export function playEndSound(): void {
  tone(523, 0, 0.15)
  tone(659, 0.12, 0.15)
  tone(784, 0.24, 0.15)
  tone(1047, 0.36, 0.35)
}
