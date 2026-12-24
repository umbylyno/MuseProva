import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  LETTERS,
  type LetterResult,
  type LetterStatus,
  type Question,
  type QuestionSet,
} from './types'
import {
  ensureSeeded,
  fetchSetById,
  fetchSets,
  getActiveSet,
  setActiveSetId,
} from './setsStore'
import { connectRoom, type RoomConnection } from './realtime'
import {
  currentLetterOf,
  defaultGameState,
  freshLetterStates,
  loadGameState,
  saveGameState,
  withSelectedSet,
  GAME_STATE_KEY,
  type PersistedGameState,
} from './sharedState'
import { remainingFromDeadline } from './time'
import {
  playCorrectSound,
  playEndSound,
  playPassedSound,
  playStartSound,
  playTickSound,
  playWrongSound,
} from './sounds'
import {
  isMusicEnabled,
  setMusicEnabled as persistMusicEnabled,
  startMusic,
  stopMusic,
} from './music'

export interface SharedGame {
  state: PersistedGameState
  /** Lettera corrente (null se il gioco non è in corso o in pausa). */
  currentLetter: string | null
  /** Domanda della lettera corrente, dal set attivo. */
  currentQuestion: Question | null
  /** Secondi rimasti sul timer (calcolati dalla scadenza mentre si gioca). */
  remainingSeconds: number
  /** Set di domande attivo (da Supabase, o dalla cache locale se offline). */
  activeSet: QuestionSet | null
  /** Tutti i set disponibili (da Supabase, o dalla cache locale se offline). */
  sets: QuestionSet[]
  /**
   * Seleziona il set per la prossima partita, aggiornando lo stato
   * condiviso (Host e Display, anche su altri dispositivi). A partita in
   * corso o in pausa non ha effetto: il set si cambia a gioco fermo.
   */
  selectSet: (setId: string) => void
  /** true se il set attivo ha tutte le 21 domande compilate. */
  setComplete: boolean
  /** true mentre i set si caricano da Supabase. */
  setsLoading: boolean
  /** true se il canale Realtime Supabase è collegato (sync tra dispositivi). */
  online: boolean
  /** true se l'ultima lettura dei set da Supabase è andata a buon fine. */
  setsOnline: boolean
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
  /** Nome del concorrente (modificabile solo a gioco fermo). */
  contestantName: string
  /** Imposta il nome del concorrente (solo quando il gioco è in idle). */
  setContestantName: (name: string) => void
  /** Musica di sottofondo attiva su questo dispositivo (default attiva). */
  musicEnabled: boolean
  /** Attiva/disattiva la musica di sottofondo su questo dispositivo. */
  setMusicEnabled: (enabled: boolean) => void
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
 * Macchina a stati completa del gioco, condivisa tra TUTTI i dispositivi
 * tramite Supabase Realtime Broadcast (canale `passaparola-room`):
 * Display e conduttore, anche su dispositivi diversi, restano allineati.
 * localStorage resta la cache locale all'avvio e l'evento `storage` il
 * fallback tra schede dello stesso browser.
 *
 *   idle → playing ⇄ paused → finished / timeout
 *
 * - In `playing` le lettere vengono affrontate in ordine; una lettera segnata
 *   come "passed" (passaparola) finisce in coda e viene riproposta dopo che
 *   tutte le altre sono state affrontate.
 * - Il timer usa una scadenza assoluta (deadlineMs) e la durata del set
 *   attivo (configurabile dall'admin): ogni client calcola i secondi
 *   rimasti da solo, senza doversi scrivere a vicenda ogni secondo.
 * - La correzione di un errore del conduttore cambia l'esito di una lettera
 *   già segnata e sistema la coda dei pass di conseguenza.
 * - Se Supabase non è raggiungibile, il gioco continua in locale come in
 *   fase 2 e le viste mostrano l'avviso di connessione assente.
 */
export function useSharedGameState(options?: {
  /** true per viste che osservano/selezionano senza suoni né musica (Admin). */
  silent?: boolean
}): SharedGame {
  const silent = options?.silent ?? false
  const [state, setState] = useState<PersistedGameState>(loadGameState)
  const [sets, setSets] = useState<QuestionSet[]>([])
  const [setsLoading, setSetsLoading] = useState(true)
  const [setsOnline, setSetsOnline] = useState(true)
  const [online, setOnline] = useState(false)
  // Musica di sottofondo: preferenza per dispositivo (localStorage).
  const [musicEnabled, setMusicEnabledState] = useState<boolean>(() =>
    isMusicEnabled(),
  )
  // Tick per ricalcolare il conto alla rovescia mentre si gioca.
  const [now, setNow] = useState(() => Date.now())

  const stateRef = useRef(state)
  stateRef.current = state
  const roomRef = useRef<RoomConnection | null>(null)

  /** Applica una transizione allo stato, la persiste e la trasmette. */
  const apply = useCallback((fn: (prev: PersistedGameState) => PersistedGameState) => {
    const prev = stateRef.current
    // Ogni transizione deve avere un updatedAt strettamente maggiore del
    // precedente: i client remoti scartano gli stati con updatedAt <= al loro
    // (anti-rimbalzo). Prima le transizioni non aggiornavano updatedAt, così
    // tutti i broadcast risultavano "vecchi" e venivano scartati: la sync in
    // tempo reale non funzionava e lo stato arrivava solo su refresh, con la
    // risposta a `request-state`. Math.max garantisce la monotonia anche se
    // due transizioni avvengono nello stesso millisecondo.
    const next = {
      ...fn(prev),
      updatedAt: Math.max(Date.now(), prev.updatedAt + 1),
    }
    stateRef.current = next
    setState(next)
    saveGameState(next)
    roomRef.current?.broadcastState(next)
  }, [])

  // Suoni agganciati alle transizioni dello stato condiviso: quando lo
  // stato cambia — anche se arriva via Supabase Realtime da un altro
  // dispositivo — suona il suono giusto su QUESTO dispositivo, quindi
  // partono sia sul Display che sul telefono del conduttore.
  const prevStateRef = useRef(state)
  useEffect(() => {
    const prev = prevStateRef.current
    prevStateRef.current = state
    if (silent) return
    if (prev.updatedAt === state.updatedAt) return
    for (const letter of LETTERS) {
      const from = prev.letterStates[letter]
      const to = state.letterStates[letter]
      if (from === to) continue
      if (to === 'correct') playCorrectSound()
      else if (to === 'wrong') playWrongSound()
      else if (to === 'passed') playPassedSound()
    }
    if (prev.status !== state.status) {
      if (state.status === 'playing' && prev.status === 'idle') playStartSound()
      else if (state.status === 'finished' || state.status === 'timeout') playEndSound()
    }
  }, [state, silent])

  // Musica di sottofondo agganciata allo stato condiviso: parte quando la
  // partita è in corso, si ferma in pausa e a fine partita. Come per gli
  // effetti, lo stato arriva via Supabase Realtime anche dall'altro
  // dispositivo, quindi la musica parte sia sul Display che sul telefono
  // del conduttore. Se l'audio è ancora bloccato (nessun gesto utente su
  // questo dispositivo), lo scheduler di music.ts resta in silenzio e
  // riparte da solo al primo click.
  useEffect(() => {
    if (!silent && state.status === 'playing' && musicEnabled) {
      startMusic()
    } else {
      stopMusic()
    }
  }, [state.status, musicEnabled, silent])

  const setMusicEnabled = useCallback((enabled: boolean) => {
    persistMusicEnabled(enabled)
    setMusicEnabledState(enabled)
    // L'effetto qui sopra avvia/ferma la musica in base allo stato corrente.
  }, [])

  // Carica i set da Supabase (con semina del set di esempio se vuoto).
  const reloadSets = useCallback(async () => {
    const seeded = await ensureSeeded()
    const { sets: loaded, online: ok } = await fetchSets()
    setSets(loaded)
    setSetsOnline(ok && seeded)
    setSetsLoading(false)
    return loaded
  }, [])

  useEffect(() => {
    void reloadSets()
  }, [reloadSets])

  // Collega il canale Realtime: riceve lo stato dagli altri dispositivi e
  // risponde alle richieste di stato dei client appena collegati.
  useEffect(() => {
    const room = connectRoom(
      () => stateRef.current,
      (incoming) => {
        // Accetta solo stati più recenti del nostro (evita cicli).
        if (incoming.updatedAt <= stateRef.current.updatedAt) return
        stateRef.current = incoming
        setState(incoming)
        saveGameState(incoming)
      },
      (isOnline) => setOnline(isOnline),
    )
    roomRef.current = room
    return () => {
      room.unsubscribe()
      roomRef.current = null
    }
  }, [])

  // Se lo stato di gioco punta a un set che non abbiamo, scaricalo.
  useEffect(() => {
    const id = state.activeSetId
    if (!id || setsLoading) return
    if (sets.some((s) => s.id === id)) return
    let cancelled = false
    void fetchSetById(id).then((set) => {
      if (!cancelled && set) setSets((prev) => [...prev, set])
    })
    return () => {
      cancelled = true
    }
  }, [state.activeSetId, sets, setsLoading])

  // Riceve gli aggiornamenti dalle altre schede dello stesso browser.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === GAME_STATE_KEY) {
        const next = loadGameState()
        stateRef.current = next
        setState(next)
      } else if (e.key === 'passaparola-active-set-id') {
        void reloadSets()
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [reloadSets])

  // Rilegge i set quando si torna sulla scheda (l'admin può averli cambiati).
  useEffect(() => {
    const onFocus = () => void reloadSets()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [reloadSets])

  // Set attivo: quello della partita in corso, altrimenti la preferenza locale.
  const activeSet = useMemo<QuestionSet | null>(() => {
    if (state.activeSetId) {
      return sets.find((s) => s.id === state.activeSetId) ?? null
    }
    return getActiveSet(sets)
  }, [sets, state.activeSetId])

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

  // Ticchettio negli ultimi 10 secondi di gioco (un click per secondo).
  const lastTickRef = useRef<number | null>(null)
  useEffect(() => {
    if (state.status !== 'playing') {
      lastTickRef.current = null
      return
    }
    if (
      remainingSeconds <= 10 &&
      remainingSeconds > 0 &&
      lastTickRef.current !== remainingSeconds
    ) {
      lastTickRef.current = remainingSeconds
      playTickSound()
    }
  }, [remainingSeconds, state.status])

  const setComplete = isSetComplete(activeSet)

  const currentLetter = useMemo(
    () => currentLetterOf(state),
    [state],
  )

  const currentQuestion = useMemo<Question | null>(() => {
    if (!currentLetter || !activeSet) return null
    return activeSet.questions.find((q) => q.letter === currentLetter) ?? null
  }, [currentLetter, activeSet])

  const selectSet = useCallback(
    (setId: string) => {
      const doSelect = (set: QuestionSet) => {
        // A partita in corso/in pausa il set è bloccato: niente cambi a
        // metà ruota (le viste disabilitano il selettore e lo spiegano).
        const status = stateRef.current.status
        if (status === 'playing' || status === 'paused') return
        // Preferenza locale allineata (fallback offline / primo avvio) e,
        // soprattutto, stato condiviso aggiornato e trasmesso: è quello
        // che Host e Display leggono, anche dopo una ricarica della pagina.
        setActiveSetId(set.id)
        apply((prev) => withSelectedSet(prev, set.id, set.timerSeconds))
      }
      const set = sets.find((s) => s.id === setId)
      if (set) {
        doSelect(set)
        return
      }
      // Set appena creato/importato in Admin e non ancora nella lista
      // locale: scaricalo e poi selezionalo.
      void fetchSetById(setId).then((fetched) => {
        if (!fetched) return
        setSets((prev) =>
          prev.some((s) => s.id === fetched.id) ? prev : [...prev, fetched],
        )
        doSelect(fetched)
      })
    },
    [sets, apply],
  )

  const startGame = useCallback(() => {
    const set = activeSet ?? getActiveSet(sets)
    if (!isSetComplete(set) || !set) return
    const timerSeconds = set.timerSeconds > 0 ? set.timerSeconds : 180
    const states = freshLetterStates()
    states[LETTERS[0]] = 'current'
    setActiveSetId(set.id)
    apply((prev) => ({
      ...defaultGameState(),
      contestantName: prev.contestantName,
      status: 'playing',
      letterStates: states,
      queue: [...LETTERS],
      queueIndex: 0,
      passedQueue: [],
      timerSeconds,
      remainingSeconds: timerSeconds,
      deadlineMs: Date.now() + timerSeconds * 1000,
      activeSetId: set.id,
    }))
  }, [activeSet, sets, apply])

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
    // Torna alla schermata iniziale, ma il nome del concorrente e il set
    // attivo restano: la prossima partita riparte dallo stesso concorrente.
    apply((prev) => ({
      ...defaultGameState(),
      contestantName: prev.contestantName,
      activeSetId: prev.activeSetId,
    }))
  }, [apply])

  const setContestantName = useCallback(
    (name: string) => {
      const clean = name.trim().slice(0, 40) || 'Concorrente'
      apply((prev) => {
        // Il nome si cambia solo a gioco fermo, non durante la partita.
        if (prev.status !== 'idle') return prev
        if (prev.contestantName === clean) return prev
        return { ...prev, contestantName: clean }
      })
    },
    [apply],
  )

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
    sets,
    selectSet,
    setComplete,
    setsLoading,
    online,
    setsOnline,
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
    contestantName: state.contestantName,
    setContestantName,
    musicEnabled,
    setMusicEnabled,
  }
}
