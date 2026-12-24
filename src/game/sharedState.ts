import { LETTERS, type GameStatus, type LetterStatus } from './types'

/**
 * Stato di gioco condiviso tra le viste (Display, Host) dello stesso browser.
 * Viene persistito in localStorage e sincronizzato tra schede tramite
 * l'evento `storage`: ogni modifica fatta in una scheda arriva alle altre.
 * La sincronizzazione tra dispositivi diversi (telefono ↔ schermo) arriva
 * in fase 3 con Supabase.
 */
export const GAME_STATE_KEY = 'passaparola-game-state'

/** Durata di default del timer (secondi), decisa con l'admin in fase 1. */
export const DEFAULT_TIMER_SECONDS = 180

export interface PersistedGameState {
  status: GameStatus
  letterStates: Record<string, LetterStatus>
  /** Coda delle lettere da affrontare nel giro corrente. */
  queue: string[]
  queueIndex: number
  /** Lettere passate, da riproporre alla fine del giro. */
  passedQueue: string[]
  /** Secondi totali del timer. */
  timerSeconds: number
  /** Secondi rimasti quando il gioco è in pausa, fermo o finito. */
  remainingSeconds: number
  /** Scadenza del timer (ms epoch) quando il gioco è in corso, altrimenti null. */
  deadlineMs: number | null
  /** Id del set di domande usato nella partita corrente. */
  activeSetId: string | null
  /** Nome del concorrente (inserito dal conduttore a gioco fermo). */
  contestantName: string
  updatedAt: number
}

export function freshLetterStates(): Record<string, LetterStatus> {
  const states: Record<string, LetterStatus> = {}
  for (const letter of LETTERS) states[letter] = 'pending'
  return states
}

export function defaultGameState(): PersistedGameState {
  return {
    status: 'idle',
    letterStates: freshLetterStates(),
    queue: [],
    queueIndex: 0,
    passedQueue: [],
    timerSeconds: DEFAULT_TIMER_SECONDS,
    remainingSeconds: DEFAULT_TIMER_SECONDS,
    deadlineMs: null,
    activeSetId: null,
    contestantName: 'Concorrente',
    updatedAt: Date.now(),
  }
}

function isValidStatus(value: unknown): value is GameStatus {
  return (
    value === 'idle' ||
    value === 'playing' ||
    value === 'paused' ||
    value === 'finished' ||
    value === 'timeout'
  )
}

export function loadGameState(): PersistedGameState {
  try {
    const raw = localStorage.getItem(GAME_STATE_KEY)
    if (!raw) return defaultGameState()
    const parsed = JSON.parse(raw) as Partial<PersistedGameState>
    if (!isValidStatus(parsed.status)) return defaultGameState()
    const base = defaultGameState()
    const letterStates: Record<string, LetterStatus> = { ...base.letterStates }
    if (parsed.letterStates) {
      for (const letter of LETTERS) {
        const s = parsed.letterStates[letter]
        if (
          s === 'pending' ||
          s === 'current' ||
          s === 'correct' ||
          s === 'wrong' ||
          s === 'passed'
        ) {
          letterStates[letter] = s
        }
      }
    }
    return {
      ...base,
      ...parsed,
      letterStates,
      contestantName:
        typeof parsed.contestantName === 'string' && parsed.contestantName.trim()
          ? parsed.contestantName.trim().slice(0, 40)
          : 'Concorrente',
      queue: Array.isArray(parsed.queue)
        ? parsed.queue.filter((l) => LETTERS.includes(l))
        : [],
      passedQueue: Array.isArray(parsed.passedQueue)
        ? parsed.passedQueue.filter((l) => LETTERS.includes(l))
        : [],
      deadlineMs:
        typeof parsed.deadlineMs === 'number' ? parsed.deadlineMs : null,
    }
  } catch {
    return defaultGameState()
  }
}

export function saveGameState(state: PersistedGameState): void {
  try {
    localStorage.setItem(
      GAME_STATE_KEY,
      JSON.stringify({ ...state, updatedAt: Date.now() }),
    )
  } catch {
    // localStorage pieno o non disponibile: il gioco resta in memoria.
  }
}

/**
 * Seleziona il set di domande per la prossima partita.
 *
 * Il set scelto vive nello stato condiviso (`activeSetId`), non solo in una
 * preferenza locale del browser: è lo stato condiviso che Host e Display
 * leggono (e che sopravvive a ricarica e sincronizzazione tra dispositivi).
 * In precedenza la console Admin scriveva solo la preferenza locale, che
 * veniva ignorata appena `activeSetId` era valorizzato (cioè dopo la prima
 * partita): il gioco restava bloccato sul set precedente.
 *
 * A partita in corso o in pausa la selezione non cambia nulla (restituisce
 * lo stato invariato): il set si cambia a gioco fermo. Da `finished` /
 * `timeout` la selezione riporta il gioco in `idle`, pronto per la nuova
 * partita, conservando il nome del concorrente.
 */
export function withSelectedSet(
  prev: PersistedGameState,
  setId: string,
  timerSeconds: number,
): PersistedGameState {
  if (prev.status === 'playing' || prev.status === 'paused') return prev
  const timer = timerSeconds > 0 ? timerSeconds : DEFAULT_TIMER_SECONDS
  return {
    ...defaultGameState(),
    contestantName: prev.contestantName,
    status: 'idle',
    timerSeconds: timer,
    remainingSeconds: timer,
    activeSetId: setId,
    updatedAt: prev.updatedAt,
  }
}

/** Lettera corrente in base a coda e indice (solo mentre si gioca). */
export function currentLetterOf(state: PersistedGameState): string | null {
  if (state.status !== 'playing' && state.status !== 'paused') return null
  return state.queue[state.queueIndex] ?? null
}
