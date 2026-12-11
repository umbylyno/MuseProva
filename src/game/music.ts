import { getAudioContext, unlockAudio } from './sounds'

/**
 * Musica di sottofondo tipica da quiz televisivo, SINTETIZZATA con WebAudio:
 * nessun file audio esterno da scaricare, nessuna licenza da gestire.
 *
 * - Loop di 4 battute in La minore a 120 BPM (~8 secondi), che si ripete
 *   senza interruzioni: basso pulsante in ottavi + arpeggio incalzante in
 *   sedicesimi + tappeto di accordi. Progressione: Am – F – C – G.
 * - Scheduler con lookahead: le note vengono programmate in anticipo
 *   (0,35 s) con un timer ogni 100 ms, così il loop è pulito e senza buchi.
 * - Volume basso (sotto gli effetti sonori) e bus dedicato, così la musica
 *   non copre i suoni di risposta giusta/sbagliata/passaparola.
 *
 * La musica è agganciata alle transizioni dello stato di gioco condiviso
 * (vedi useSharedGameState): parte quando la partita passa a `playing`,
 * si ferma in pausa e a fine partita, su TUTTI i dispositivi collegati.
 *
 * Come per gli effetti, i browser bloccano l'audio prima di un gesto
 * dell'utente: finché l'AudioContext è sospeso lo scheduler non programma
 * note (senza errori) e riparte da solo al primo click/tasto, se la
 * partita è ancora in corso. Sul Display, dove nessuno preme "Avvia",
 * serve quindi un click qualsiasi (es. "Attiva webcam") prima che la
 * musica possa partire.
 * La preferenza "musica attiva" è salvata in localStorage (default attiva).
 */

const MUSIC_ENABLED_KEY = 'passaparola-music-enabled'

export function isMusicEnabled(): boolean {
  try {
    return localStorage.getItem(MUSIC_ENABLED_KEY) !== '0'
  } catch {
    return true
  }
}

export function setMusicEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(MUSIC_ENABLED_KEY, enabled ? '1' : '0')
  } catch {
    // localStorage non disponibile: la preferenza resta in memoria per la sessione.
  }
}

const BPM = 120
const STEP_SECONDS = 60 / BPM / 4 // Sedicesimo a 120 BPM.
const STEPS_PER_LOOP = 64 // 4 battute da 16 sedicesimi.
const LOOKAHEAD_SECONDS = 0.35
const TICK_MS = 100

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

interface Chord {
  /** Nota di basso (MIDI), quinta (MIDI) e arpeggio (4 note MIDI). */
  root: number
  fifth: number
  arp: [number, number, number, number]
}

// Am – F – C – G (una battuta ciascuno).
const CHORDS: Chord[] = [
  { root: 45, fifth: 52, arp: [57, 60, 64, 69] },
  { root: 41, fifth: 48, arp: [53, 57, 60, 65] },
  { root: 48, fifth: 55, arp: [60, 64, 67, 72] },
  { root: 43, fifth: 50, arp: [55, 59, 62, 67] },
]

// Basso in ottavi (8 posizioni per battuta): pulsante sulla tonica, con
// salto all'ottava e passaggio per la quinta.
const BASS_PATTERN: Array<'root' | 'fifth' | 'octave'> = [
  'root',
  'root',
  'root',
  'fifth',
  'root',
  'root',
  'octave',
  'fifth',
]

// Arpeggio in sedicesimi: gira sulle 4 note dell'accordo.
const ARP_PATTERN = [0, 1, 2, 3, 2, 1, 3, 2]

let masterGain: GainNode | null = null
let timerId: number | null = null
let playing = false
let nextStep = 0
let nextNoteTime = 0
const activeSources = new Set<OscillatorNode>()

function getMasterGain(ctx: AudioContext): GainNode {
  if (!masterGain) {
    masterGain = ctx.createGain()
    masterGain.gain.value = 0.9
    masterGain.connect(ctx.destination)
  }
  return masterGain
}

function note(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  durationSeconds: number,
  type: OscillatorType,
  volume: number,
  attackSeconds = 0.01,
): void {
  try {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, startTime)
    gain.gain.setValueAtTime(0, startTime)
    gain.gain.linearRampToValueAtTime(volume, startTime + attackSeconds)
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSeconds)
    osc.connect(gain)
    gain.connect(getMasterGain(ctx))
    activeSources.add(osc)
    osc.onended = () => activeSources.delete(osc)
    osc.start(startTime)
    osc.stop(startTime + durationSeconds + 0.05)
  } catch {
    // Audio non disponibile: si gioca in silenzio.
  }
}

function scheduleStep(ctx: AudioContext, step: number, time: number): void {
  const bar = Math.floor(step / 16) % CHORDS.length
  const chord = CHORDS[bar]

  // Tappeto: l'accordo tenuto per tutta la battuta, piano.
  if (step % 16 === 0) {
    for (const midi of chord.arp.slice(0, 3)) {
      note(ctx, midiToFreq(midi), time, 1.9, 'triangle', 0.02, 0.4)
    }
  }

  // Basso pulsante in ottavi.
  if (step % 2 === 0) {
    const eighthInBar = (step / 2) % 8
    const kind = BASS_PATTERN[eighthInBar]
    const midi =
      kind === 'octave' ? chord.root + 12 : kind === 'fifth' ? chord.fifth : chord.root
    note(ctx, midiToFreq(midi), time, 0.22, 'triangle', 0.16)
  }

  // Arpeggio incalzante in sedicesimi.
  const arpMidi = chord.arp[ARP_PATTERN[step % ARP_PATTERN.length]]
  note(ctx, midiToFreq(arpMidi), time, 0.11, 'triangle', 0.045)
}

function tick(): void {
  if (!playing) return
  const ctx = getAudioContext()
  if (!ctx || ctx.state !== 'running') {
    // Audio ancora bloccato (nessun gesto utente): riprovo al prossimo tick,
    // senza programmare note e senza errori.
    unlockAudio()
    return
  }
  // Se siamo rimasti indietro (scheda in background), riparti da ora.
  if (nextNoteTime < ctx.currentTime + 0.02) {
    nextNoteTime = ctx.currentTime + 0.05
  }
  while (nextNoteTime < ctx.currentTime + LOOKAHEAD_SECONDS) {
    scheduleStep(ctx, nextStep, nextNoteTime)
    nextStep = (nextStep + 1) % STEPS_PER_LOOP
    nextNoteTime += STEP_SECONDS
  }
}

/** Fa partire il loop di sottofondo (se la musica è attiva). */
export function startMusic(): void {
  if (playing || !isMusicEnabled()) return
  playing = true
  const ctx = getAudioContext()
  if (ctx && ctx.state === 'running') {
    nextStep = 0
    nextNoteTime = ctx.currentTime + 0.06
  } else {
    // Contesto sospeso: il tick riproverà finché l'utente non interagisce.
    nextNoteTime = 0
  }
  if (timerId === null) {
    timerId = window.setInterval(tick, TICK_MS)
  }
}

/** Ferma il loop di sottofondo (anche a metà partita). */
export function stopMusic(): void {
  playing = false
  if (timerId !== null) {
    window.clearInterval(timerId)
    timerId = null
  }
  // Ferma le note già programmate (al massimo 0,35 s di lookahead).
  for (const osc of activeSources) {
    try {
      osc.stop()
    } catch {
      // Già fermata: niente da fare.
    }
  }
  activeSources.clear()
}

export function isMusicPlaying(): boolean {
  return playing
}
