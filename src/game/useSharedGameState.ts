import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  LETTERS,
  type LetterResult,
  type LetterStatus,
  type Question,
  type QuestionSet,
} from './types'
import { getActiveSet, loadSets } from './storage'
import {
  currentLetterOf,
  defaultGameState,
  freshLetterStates,
  loadGameState,
  saveGameState,
  GAME_STATE_KEY,
  type PersistedGameState,
} from './sharedState'
import { remainingFromDeadline } from './time'

export interface SharedGame {
  state: PersistedGameState
  /** Lettera corrente (null se il gioco non è in corso o in pausa). */
  currentLetter: string | null
  /** Domanda della lettera corrente, dal set attivo. */
  currentQuestion: Question | null
  /** Secondi rimasti sul timer (calcolati dalla scadenza mentre si gioca). */
  remainingSeconds: number
  /** Set di domande attivo in questo browser. */
  activeSet: QuestionSet | null
  /** true se il set attivo ha tutte le 21 domande compilate. */
  setComplete: boolean
  correctCount: number
  wrongCount: number
  passedCount: number
  remainingCount: number
  startGame: () => void
  pauseGame: () => void
  resumeGame: () => void
  markCurrent: (result: LetterResult) => void
  /** Corregge l'esito di una lettera già segnata (non corrente). */
  correctLetter: (letter: string, result: LetterResult) => void
  restart: () => void
}

function isSetComplete(set: QuestionSet | null): boolean {
  if (!set) return false
  if (set.questions.length !== LETTERS.length) return false
  return set.questions.every(
    (q, i) =>
      q.letter === LETTERS[i] && q.definition.trim() !== '' && q.answer.trim() !== '',
  )
}

/**
 * Macchina a stati completa del gioco, condivisa tra le viste dello stesso
 * browser tramite localStorage + evento `storage` (Display e Host aperti in
 * schede diverse restano allineati).
 *
 *   idle → playing ⇄ paused → finished / timeout
 *
 * - In `playing` le lettere vengono affrontate in ordine; una lettera segnata
 *   come "passed" (passaparola) finisce in coda e viene riproposta dopo che
 *   tutte le altre sono state affrontate.
 * - Il timer usa una scadenza assoluta (deadlineMs): ogni scheda calcola i
 *   secondi rimasti da sola, senza doversi scrivere a vicenda ogni secondo.
 * - La correzione di un errore del conduttore cambia l'esito di una lettera
 *   già segnata e sistema la coda dei pass di conseguenza.
 */
export function useSharedGameState(): SharedGame {
  const [state, setState] = useState<PersistedGameState>(loadGameState)
  const [activeSet, setActiveSet] = useState<QuestionSet | null>(() =>
    getActiveSet(loadSets()),
  )
  // Tick per ricalcolare il conto alla rovescia mentre si gioca.
  const [now, setNow] = useState(() => Date.now())

  const stateRef = useRef(state)
  stateRef.current = state

  /** Applica una transizione allo stato e la persiste (arriva alle altre schede). */
  const apply = useCallback((fn: (prev: PersistedGameState) => PersistedGameState) => {
    const next = fn(stateRef.current)
    stateRef.current = next
    setState(next)
    saveGameState(next)
  }, [])

  // Riceve gli aggiornamenti dalle altre schede dello stesso browser.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === GAME_STATE_KEY) {
        const next = loadGameState()
        stateRef.current = next
        setState(next)
      } else if (e.key === 'passaparola-sets' || e.key === 'passaparola-active-set-id') {
        setActiveSet(getActiveSet(loadSets()))
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Rilegge il set attivo quando si torna sulla scheda (l'admin può averlo cambiato).
  useEffect(() => {
    const onFocus = () => setActiveSet(getActiveSet(loadSets()))
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  const remainingSeconds = useMemo(() => {
    if (state.status === 'playing' && state.deadlineMs !== null) {
      return remainingFromDeadline(state.deadlineMs, now)
    }
    return state.remainingSeconds
  }, [state.status, state.deadlineMs, state.remainingSeconds, now])

  // Conto alla rovescia: tick locale + passaggio a timeout quando scade.
  useEffect(() => {
    if (state.status !== 'playing' || state.deadlineMs === null) return
    const id = window.setInterval(() => {
      const nowMs = Date.now()
      setNow(nowMs)
      if (remainingFromDeadline(state.deadlineMs as number, nowMs) <= 0) {
        apply((prev) => {
          if (prev.status !== 'playing') return prev
          return {
            ...prev,
            status: 'timeout',
            remainingSeconds: 0,
            deadlineMs: null,
          }
        })
      }
    }, 250)
    return () => window.clearInterval(id)
  }, [state.status, state.deadlineMs, apply])

  const setComplete = isSetComplete(activeSet)

  const currentLetter = useMemo(
    () => currentLetterOf(state),
    [state],
  )

  const currentQuestion = useMemo<Question | null>(() => {
    if (!currentLetter || !activeSet) return null
    return activeSet.questions.find((q) => q.letter === currentLetter) ?? null
  }, [currentLetter, activeSet])

  const startGame = useCallback(() => {
    const set = getActiveSet(loadSets())
    if (!isSetComplete(set)) return
    const states = freshLetterStates()
    states[LETTERS[0]] = 'current'
    apply(() => ({
      ...defaultGameState(),
      status: 'playing',
      letterStates: states,
      queue: [...LETTERS],
      queueIndex: 0,
      passedQueue: [],
      remainingSeconds: defaultGameState().timerSeconds,
      deadlineMs: Date.now() + defaultGameState().timerSeconds * 1000,
      activeSetId: set ? set.id : null,
    }))
  }, [apply])

  const pauseGame = useCallback(() => {
    apply((prev) => {
      if (prev.status !== 'playing' || prev.deadlineMs === null) return prev
      return {
        ...prev,
        status: 'paused',
        remainingSeconds: remainingFromDeadline(prev.deadlineMs, Date.now()),
        deadlineMs: null,
      }
    })
  }, [apply])

  const resumeGame = useCallback(() => {
    apply((prev) => {
      if (prev.status !== 'paused') return prev
      return {
        ...prev,
        status: 'playing',
        deadlineMs: Date.now() + prev.remainingSeconds * 1000,
      }
    })
  }, [apply])

  const markCurrent = useCallback(
    (result: LetterResult) => {
      apply((prev) => {
        if (prev.status !== 'playing') return prev
        const letter = prev.queue[prev.queueIndex]
        if (!letter) return prev

        const letterStates: Record<string, LetterStatus> = {
          ...prev.letterStates,
          [letter]: result === 'passed' ? 'passed' : result,
        }
        const nextPassed =
          result === 'passed' ? [...prev.passedQueue, letter] : prev.passedQueue

        const nextIndex = prev.queueIndex + 1
        if (nextIndex < prev.queue.length) {
          const nextLetter = prev.queue[nextIndex]
          return {
            ...prev,
            letterStates: { ...letterStates, [nextLetter]: 'current' },
            queueIndex: nextIndex,
            passedQueue: nextPassed,
          }
        }
        if (nextPassed.length > 0) {
          // Fine del giro: si ripassano le lettere messe in passaparola.
          return {
            ...prev,
            letterStates: { ...letterStates, [nextPassed[0]]: 'current' },
            queue: nextPassed,
            queueIndex: 0,
            passedQueue: [],
          }
        }
        // Ruota completata.
        return {
          ...prev,
          letterStates,
          status: 'finished',
          remainingSeconds:
            prev.deadlineMs !== null
              ? remainingFromDeadline(prev.deadlineMs, Date.now())
              : prev.remainingSeconds,
          deadlineMs: null,
        }
      })
    },
    [apply],
  )

  const correctLetter = useCallback(
    (letter: string, result: LetterResult) => {
      apply((prev) => {
        if (prev.status === 'idle') return prev
        const current = prev.queue[prev.queueIndex]
        // La lettera corrente si segna con markCurrent, non con la correzione.
        if (letter === current && prev.status === 'playing') return prev
        const previous = prev.letterStates[letter]
        if (previous !== 'correct' && previous !== 'wrong' && previous !== 'passed') {
          return prev
        }
        const letterStates: Record<string, LetterStatus> = {
          ...prev.letterStates,
          [letter]: result === 'passed' ? 'passed' : result,
        }
        // Sistema le code: una lettera corretta non va più riproposta,
        // una rimessa in passaparola torna in coda (se non è già in gioco).
        const futureQueue = prev.queue.slice(prev.queueIndex + 1)
        let queue = prev.queue
        let passedQueue = prev.passedQueue.filter((l) => l !== letter)
        if (result === 'passed') {
          if (!futureQueue.includes(letter) && !passedQueue.includes(letter)) {
            passedQueue = [...passedQueue, letter]
          }
        } else {
          // Toglila dalla coda futura se ci si trova (es. in attesa di ripasso).
          queue = prev.queue.filter(
            (l, i) => !(l === letter && i > prev.queueIndex),
          )
        }
        return { ...prev, letterStates, queue, passedQueue }
      })
    },
    [apply],
  )

  const restart = useCallback(() => {
    apply(() => defaultGameState())
  }, [apply])

  const { correctCount, wrongCount, passedCount, remainingCount } = useMemo(() => {
    let correct = 0
    let wrong = 0
    let passed = 0
    let remaining = 0
    for (const letter of LETTERS) {
      const s = state.letterStates[letter]
      if (s === 'correct') correct++
      else if (s === 'wrong') wrong++
      else if (s === 'passed') passed++
      else remaining++
    }
    return { correctCount: correct, wrongCount: wrong, passedCount: passed, remainingCount: remaining }
  }, [state.letterStates])

  return {
    state,
    currentLetter,
    currentQuestion,
    remainingSeconds,
    activeSet,
    setComplete,
    correctCount,
    wrongCount,
    passedCount,
    remainingCount,
    startGame,
    pauseGame,
    resumeGame,
    markCurrent,
    correctLetter,
    restart,
  }
}
