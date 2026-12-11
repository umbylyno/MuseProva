import { useCallback, useMemo, useState } from 'react'
import {
  LETTERS,
  type GameStatus,
  type LetterResult,
  type LetterStatus,
} from './types'

export interface GameState {
  status: GameStatus
  /** Stato di ogni lettera della ruota. */
  letterStates: Record<string, LetterStatus>
  /** Lettera corrente (null se il gioco non è in corso). */
  currentLetter: string | null
  /** Secondi totali del timer (default 180, configurabile dall'admin nelle fasi successive). */
  timerSeconds: number
  correctCount: number
  wrongCount: number
  passedCount: number
  remainingCount: number
  startGame: () => void
  markCurrent: (result: LetterResult) => void
  restart: () => void
}

function freshLetterStates(): Record<string, LetterStatus> {
  const states: Record<string, LetterStatus> = {}
  for (const letter of LETTERS) states[letter] = 'pending'
  return states
}

/**
 * Scheletro della macchina a stati del gioco (logica solo locale in fase 1).
 *
 *   idle → playing → esiti lettera → coda dei pass → finished / timeout
 *
 * - In `playing` le lettere vengono affrontate in ordine; una lettera segnata
 *   come "passed" (passaparola) finisce in coda e viene riproposta dopo che
 *   tutte le altre sono state affrontate.
 * - Quando non restano lettere in attesa né passate, il gioco è `finished`.
 * - Lo stato `timeout` viene impostato quando il timer scade (il conto alla
 *   rovescia vero arriva con il timer nelle fasi successive).
 */
export function useGameState(timerSeconds = 180): GameState {
  const [status, setStatus] = useState<GameStatus>('idle')
  const [letterStates, setLetterStates] = useState<Record<string, LetterStatus>>(
    freshLetterStates,
  )
  // Coda delle lettere da affrontare nel giro corrente.
  const [queue, setQueue] = useState<string[]>([])
  const [queueIndex, setQueueIndex] = useState(0)
  // Lettere passate, da riproporre alla fine del giro.
  const [passedQueue, setPassedQueue] = useState<string[]>([])

  const currentLetter = useMemo<string | null>(() => {
    if (status !== 'playing') return null
    return queue[queueIndex] ?? null
  }, [status, queue, queueIndex])

  const startGame = useCallback(() => {
    const states = freshLetterStates()
    states[LETTERS[0]] = 'current'
    setLetterStates(states)
    setQueue(LETTERS)
    setQueueIndex(0)
    setPassedQueue([])
    setStatus('playing')
  }, [])

  const markCurrent = useCallback(
    (result: LetterResult) => {
      if (status !== 'playing' || !currentLetter) return
      const letter = currentLetter

      setLetterStates((prev) => ({
        ...prev,
        [letter]: result === 'passed' ? 'passed' : result,
      }))

      const nextPassed =
        result === 'passed' ? [...passedQueue, letter] : passedQueue
      if (result === 'passed') setPassedQueue(nextPassed)

      const nextIndex = queueIndex + 1
      if (nextIndex < queue.length) {
        // Prossima lettera del giro corrente.
        const nextLetter = queue[nextIndex]
        setQueueIndex(nextIndex)
        setLetterStates((prev) => ({ ...prev, [nextLetter]: 'current' }))
      } else if (nextPassed.length > 0) {
        // Fine del giro: si ripassano le lettere messe in passaparola.
        // Le altre restano gialle finché non vengono riaffrontate.
        setQueue(nextPassed)
        setQueueIndex(0)
        setPassedQueue([])
        setLetterStates((prev) => ({ ...prev, [nextPassed[0]]: 'current' }))
      } else {
        // Ruota completata.
        setStatus('finished')
      }
    },
    [status, currentLetter, queue, queueIndex, passedQueue],
  )

  const restart = useCallback(() => {
    setStatus('idle')
    setLetterStates(freshLetterStates())
    setQueue([])
    setQueueIndex(0)
    setPassedQueue([])
  }, [])

  const { correctCount, wrongCount, passedCount, remainingCount } = useMemo(() => {
    let correct = 0
    let wrong = 0
    let passed = 0
    let remaining = 0
    for (const letter of LETTERS) {
      const s = letterStates[letter]
      if (s === 'correct') correct++
      else if (s === 'wrong') wrong++
      else if (s === 'passed') passed++
      else remaining++
    }
    return {
      correctCount: correct,
      wrongCount: wrong,
      passedCount: passed,
      remainingCount: remaining,
    }
  }, [letterStates])

  return {
    status,
    letterStates,
    currentLetter,
    timerSeconds,
    correctCount,
    wrongCount,
    passedCount,
    remainingCount,
    startGame,
    markCurrent,
    restart,
  }
}
