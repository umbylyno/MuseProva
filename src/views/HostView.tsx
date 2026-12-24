import { useEffect, useState } from 'react'
import { LETTERS, type LetterResult, type LetterStatus } from '../game/types'
import { useSharedGameState } from '../game/useSharedGameState'
import { formatTime } from '../game/time'
import SessionEndPopup from '../components/SessionEndPopup'
import ConnectionBadge from '../components/ConnectionBadge'
import SoundToggle from '../components/SoundToggle'
import MusicToggle from '../components/MusicToggle'

const CHIP_STYLES: Record<LetterStatus, string> = {
  pending: 'bg-zinc-800 text-zinc-400 ring-zinc-700',
  current: 'bg-amber-400 text-zinc-950 ring-amber-200 scale-110',
  correct: 'bg-green-500 text-green-950 ring-green-400',
  wrong: 'bg-red-500 text-red-950 ring-red-400',
  passed: 'bg-yellow-400 text-yellow-950 ring-yellow-300',
}

function ActionButton({
  label,
  sub,
  className,
  onClick,
  disabled,
}: {
  label: string
  sub: string
  className: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`w-full rounded-3xl px-4 py-4 text-xl font-extrabold shadow-lg transition active:scale-95 disabled:opacity-40 ${className}`}
    >
      {label}
      <span className="block text-sm font-semibold opacity-80">{sub}</span>
    </button>
  )
}

/**
 * Vista Host (telefono del conduttore): nome del concorrente, domanda
 * corrente con risposta corretta, pulsanti verde/rosso/giallo, correzione
 * degli errori, riepilogo lettere, Avvia / Pausa / Reset, timer, suoni e
 * popup di fine partita con statistiche.
 * Lo stato è sincronizzato in tempo reale via Supabase Realtime con la
 * vista Display, anche su dispositivi diversi; se Supabase non è
 * raggiungibile il gioco continua in locale.
 */
export default function HostView() {
  const game = useSharedGameState()
  const [correctingLetter, setCorrectingLetter] = useState<string | null>(null)
  const [nameDraft, setNameDraft] = useState(game.contestantName)

  const status = game.state.status
  const isPlaying = status === 'playing'
  const isPaused = status === 'paused'

  // Se il nome condiviso cambia da un altro dispositivo mentre il gioco è
  // fermo, la bozza si allinea.
  useEffect(() => {
    if (status === 'idle') setNameDraft(game.contestantName)
  }, [game.contestantName, status])

  function handleResult(result: LetterResult) {
    if (correctingLetter) {
      game.correctLetter(correctingLetter, result)
      setCorrectingLetter(null)
      return
    }
    if (isPlaying) game.markCurrent(result)
  }

  function handleChipClick(letter: string) {
    const s = game.state.letterStates[letter]
    if (s !== 'correct' && s !== 'wrong' && s !== 'passed') return
    setCorrectingLetter((prev) => (prev === letter ? null : letter))
  }

  const correctingQuestion = correctingLetter
    ? game.activeSet?.questions.find((q) => q.letter === correctingLetter) ?? null
    : null

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-4 py-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-amber-300">
            Console conduttore
          </h1>
          <p className="text-sm text-zinc-400">
            {game.activeSet ? `Set: ${game.activeSet.name}` : 'Nessun set attivo'}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <ConnectionBadge online={game.online} />
            <SoundToggle />
            <MusicToggle
              enabled={game.musicEnabled}
              onToggle={() => game.setMusicEnabled(!game.musicEnabled)}
            />
          </div>
        </div>
        <div className="rounded-2xl bg-zinc-900 px-4 py-2 text-center ring-1 ring-zinc-800">
          <div
            className={`font-mono text-3xl font-extrabold tabular-nums ${
              game.remainingSeconds <= 30 && isPlaying ? 'text-red-400' : 'text-white'
            }`}
          >
            {formatTime(game.remainingSeconds)}
          </div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
            {status === 'idle' && 'in attesa'}
            {status === 'playing' && 'in corso'}
            {status === 'paused' && 'in pausa'}
            {status === 'finished' && 'ruota completata'}
            {status === 'timeout' && 'tempo scaduto'}
          </div>
        </div>
      </header>

      {game.setsLoading && (
        <p className="mt-6 text-center text-zinc-400">Caricamento dei set da Supabase…</p>
      )}

      {!game.online && !game.setsLoading && (
        <div className="mt-4 rounded-2xl bg-yellow-950 p-4 ring-1 ring-yellow-800">
          <p className="font-bold text-yellow-200">
            Connessione a Supabase assente: gioco in locale
          </p>
          <p className="mt-1 text-sm text-yellow-300">
            Il display su un altro dispositivo non vedrà le tue mosse finché la
            connessione non torna. Controlla la connessione internet.
          </p>
        </div>
      )}

      {/* Selettore set: a gioco fermo. La scelta aggiorna lo stato
          condiviso, quindi vale per Host e Display e resta dopo la
          ricarica della pagina. A partita in corso è bloccato. */}
      {!game.setsLoading && game.sets.length > 0 && (
        <div className="mt-6 rounded-3xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
          <label
            htmlFor="set-select"
            className="text-sm font-bold uppercase tracking-wide text-zinc-400"
          >
            Set di domande
          </label>
          <select
            id="set-select"
            value={game.activeSet?.id ?? ''}
            disabled={isPlaying || isPaused}
            onChange={(e) => game.selectSet(e.target.value)}
            className="mt-2 w-full rounded-2xl bg-zinc-950 px-4 py-3 text-lg font-bold text-white ring-1 ring-zinc-700 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-50"
          >
            {!game.activeSet && <option value="">Scegli un set…</option>}
            {game.sets.map((set) => {
              const complete =
                set.questions.length === LETTERS.length &&
                set.questions.every(
                  (q) => q.definition.trim() !== '' && q.answer.trim() !== '',
                )
              return (
                <option key={set.id} value={set.id} disabled={!complete}>
                  {set.name} · timer {set.timerSeconds}s
                  {complete ? '' : ' (incompleto)'}
                </option>
              )
            })}
          </select>
          <p className="mt-2 text-xs text-zinc-500">
            {isPlaying || isPaused
              ? 'Partita in corso: il set si cambia a gioco fermo (Reset o fine partita).'
              : 'La scelta vale subito per conduttore e display, anche dopo aver ricaricato la pagina.'}
          </p>
        </div>
      )}

      {!game.setComplete && !game.setsLoading && (
        <div className="mt-4 rounded-2xl bg-red-950 p-4 ring-1 ring-red-800">
          <p className="font-bold text-red-200">
            Set di domande mancante o incompleto
          </p>
          <p className="mt-1 text-sm text-red-300">
            Per giocare serve un set con tutte le 21 domande compilate.
            Preparalo nella console Admin prima di iniziare.
          </p>
          <a
            href="#/admin"
            className="mt-3 inline-block rounded-full bg-amber-400 px-5 py-2 font-bold text-zinc-950"
          >
            Vai alla console Admin
          </a>
        </div>
      )}

      {game.setComplete && status === 'idle' && (
        <>
          <div className="mt-6 rounded-3xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
            <label htmlFor="contestant-name" className="text-sm font-bold uppercase tracking-wide text-zinc-400">
              Nome del concorrente
            </label>
            <input
              id="contestant-name"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => game.setContestantName(nameDraft)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
              }}
              placeholder="Concorrente"
              maxLength={40}
              className="mt-2 w-full rounded-2xl bg-zinc-950 px-4 py-3 text-xl font-bold text-white ring-1 ring-zinc-700 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <p className="mt-2 text-xs text-zinc-500">
              Il nome appare sul display e nel riepilogo di fine partita. Se lo
              lasci vuoto, il concorrente si chiama “Concorrente”.
            </p>
          </div>
          <button
            onClick={() => {
              game.setContestantName(nameDraft)
              game.startGame()
            }}
            className="mt-6 rounded-3xl bg-amber-400 px-6 py-5 text-2xl font-extrabold text-zinc-950 shadow-lg transition hover:bg-amber-300 active:scale-95"
          >
            ▶ Avvia la ruota
          </button>
        </>
      )}

      {game.setComplete && (isPlaying || isPaused) && game.currentQuestion && (
        <>
          <div className="mt-5 rounded-3xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-amber-400 text-3xl font-extrabold text-zinc-950">
                {game.currentLetter}
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {correctingLetter ? 'Correzione lettera' : 'Domanda in corso'}
                </div>
                <p className="mt-1 text-lg font-bold leading-snug text-white">
                  {correctingLetter && correctingQuestion
                    ? correctingQuestion.definition
                    : game.currentQuestion.definition}
                </p>
              </div>
            </div>
            <div className="mt-4 rounded-2xl bg-zinc-950 p-4 ring-1 ring-zinc-800">
              <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Risposta corretta (solo per il conduttore)
              </div>
              <div className="mt-1 text-xl font-extrabold text-green-400">
                {correctingLetter && correctingQuestion
                  ? correctingQuestion.answer
                  : game.currentQuestion.answer}
              </div>
            </div>
          </div>

          {correctingLetter && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-yellow-950 p-3 ring-1 ring-yellow-700">
              <p className="text-sm font-bold text-yellow-200">
                Stai correggendo la lettera {correctingLetter}: scegli il nuovo esito.
              </p>
              <button
                onClick={() => setCorrectingLetter(null)}
                className="shrink-0 rounded-full bg-zinc-700 px-3 py-1.5 text-sm font-bold text-white"
              >
                Annulla
              </button>
            </div>
          )}

          {isPaused && (
            <div className="mt-4 rounded-2xl bg-zinc-800 p-3 text-center font-bold text-zinc-200 ring-1 ring-zinc-700">
              ⏸ Gioco in pausa — il timer è fermo
            </div>
          )}

          <div className="mt-5 space-y-3">
            <ActionButton
              label="✓ Indovinata"
              sub={correctingLetter ? 'segna come indovinata' : 'risposta giusta, lettera verde'}
              className="bg-green-500 text-green-950 hover:bg-green-400"
              onClick={() => handleResult('correct')}
              disabled={isPaused && !correctingLetter}
            />
            <ActionButton
              label="✗ Sbagliata"
              sub={correctingLetter ? 'segna come sbagliata' : 'risposta errata, lettera rossa'}
              className="bg-red-500 text-red-950 hover:bg-red-400"
              onClick={() => handleResult('wrong')}
              disabled={isPaused && !correctingLetter}
            />
            <ActionButton
              label="Passaparola"
              sub={correctingLetter ? 'rimanda alla fine del giro' : 'salta e ripassa alla fine del giro'}
              className="bg-yellow-400 text-yellow-950 hover:bg-yellow-300"
              onClick={() => handleResult('passed')}
              disabled={isPaused && !correctingLetter}
            />
          </div>
        </>
      )}

      {/* Riepilogo lettere */}
      {game.setComplete && (
        <div className="mt-6 rounded-3xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
          <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-400">
            Lettere — tocca una lettera già segnata per correggerla
          </h2>
          <div className="mt-3 grid grid-cols-7 gap-2">
            {LETTERS.map((letter) => {
              const s = game.state.letterStates[letter]
              const clickable = s === 'correct' || s === 'wrong' || s === 'passed'
              return (
                <button
                  key={letter}
                  onClick={() => handleChipClick(letter)}
                  disabled={!clickable}
                  aria-label={`Lettera ${letter}`}
                  className={`flex h-11 items-center justify-center rounded-xl text-lg font-extrabold ring-1 transition ${
                    CHIP_STYLES[s]
                  } ${clickable ? 'active:scale-90' : ''} ${
                    correctingLetter === letter ? 'ring-4 ring-white' : ''
                  }`}
                >
                  {letter}
                </button>
              )
            })}
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs font-semibold text-zinc-400">
            <span>🟢 {game.correctCount} indovinate</span>
            <span>🔴 {game.wrongCount} sbagliate</span>
            <span>🟡 {game.passedCount} in pass</span>
            <span>⚪ {game.remainingCount} rimanenti</span>
          </div>
        </div>
      )}

      {/* Controlli partita */}
      {game.setComplete && status !== 'idle' && status !== 'finished' && (
        <div className="mt-5 flex flex-wrap gap-3">
          {isPlaying && (
            <button
              onClick={game.pauseGame}
              className="flex-1 rounded-full bg-zinc-700 px-5 py-3 font-bold text-white"
            >
              ⏸ Pausa
            </button>
          )}
          {isPaused && (
            <button
              onClick={game.resumeGame}
              className="flex-1 rounded-full bg-amber-400 px-5 py-3 font-bold text-zinc-950"
            >
              ▶ Riprendi
            </button>
          )}
          <button
            onClick={() => {
              setCorrectingLetter(null)
              game.restart()
            }}
            className="flex-1 rounded-full bg-zinc-700 px-5 py-3 font-bold text-white"
          >
            ↺ Reset
          </button>
        </div>
      )}

      <p className="mt-6 text-center text-xs text-zinc-500">
        Fase 5: suoni, nome del concorrente e popup di fine partita con
        statistiche. Display e conduttore si sincronizzano in tempo reale via
        Supabase, anche su dispositivi diversi. Se la connessione cade, il
        gioco continua in locale.
      </p>

      {(status === 'finished' || status === 'timeout') && (
        <SessionEndPopup
          status={status}
          contestantName={game.contestantName}
          correct={game.correctCount}
          wrong={game.wrongCount}
          passed={game.passedCount}
          remainingSeconds={game.remainingSeconds}
          timerSeconds={game.state.timerSeconds}
          onReplay={() => {
            setCorrectingLetter(null)
            game.startGame()
          }}
          onHome={() => {
            setCorrectingLetter(null)
            game.restart()
          }}
        />
      )}
    </div>
  )
}
