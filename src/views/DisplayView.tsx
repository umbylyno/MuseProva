import Wheel from '../components/Wheel'
import { useGameState } from '../game/useGameState'

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function Count({ label, value, colorClass }: { label: string; value: number; colorClass: string }) {
  return (
    <div className="rounded-xl bg-zinc-900 px-4 py-3 text-center ring-1 ring-zinc-800">
      <div className={`text-3xl font-extrabold ${colorClass}`}>{value}</div>
      <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{label}</div>
    </div>
  )
}

/**
 * Vista Display (schermo / TV / proiettore): ruota, timer e conteggi.
 * In fase 1 il timer è statico e la webcam è un segnaposto.
 */
export default function DisplayView() {
  const game = useGameState(180)

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center px-4 py-6">
      <header className="mb-4 flex w-full flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-amber-300 sm:text-3xl">
            Passaparola — Ruota Finale
          </h1>
          <p className="text-sm text-zinc-400">
            {game.status === 'idle' && 'In attesa di iniziare'}
            {game.status === 'playing' && `Lettera corrente: ${game.currentLetter}`}
            {game.status === 'finished' && 'Ruota completata!'}
            {game.status === 'timeout' && 'Tempo scaduto!'}
          </p>
        </div>
        <div className="rounded-2xl bg-zinc-900 px-5 py-2 text-center ring-1 ring-zinc-800">
          <div className="font-mono text-4xl font-extrabold tabular-nums text-white">
            {formatTime(game.timerSeconds)}
          </div>
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
            tempo a disposizione
          </div>
        </div>
      </header>

      <Wheel letterStates={game.letterStates} />

      <div className="mt-5 grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
        <Count label="Indovinate" value={game.correctCount} colorClass="text-green-400" />
        <Count label="Sbagliate" value={game.wrongCount} colorClass="text-red-400" />
        <Count label="Passaparola" value={game.passedCount} colorClass="text-yellow-400" />
        <Count label="Rimanenti" value={game.remainingCount} colorClass="text-zinc-200" />
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {game.status === 'idle' && (
          <button
            onClick={game.startGame}
            className="rounded-full bg-amber-400 px-6 py-3 text-base font-bold text-zinc-950 shadow-lg transition hover:bg-amber-300"
          >
            Avvia la ruota (demo locale)
          </button>
        )}
        {game.status === 'playing' && (
          <>
            <button
              onClick={() => game.markCurrent('correct')}
              className="rounded-full bg-green-500 px-5 py-2 font-bold text-green-950 transition hover:bg-green-400"
            >
              Indovinata (demo)
            </button>
            <button
              onClick={() => game.markCurrent('wrong')}
              className="rounded-full bg-red-500 px-5 py-2 font-bold text-red-950 transition hover:bg-red-400"
            >
              Sbagliata (demo)
            </button>
            <button
              onClick={() => game.markCurrent('passed')}
              className="rounded-full bg-yellow-400 px-5 py-2 font-bold text-yellow-950 transition hover:bg-yellow-300"
            >
              Passaparola (demo)
            </button>
          </>
        )}
        {game.status !== 'idle' && (
          <button
            onClick={game.restart}
            className="rounded-full bg-zinc-700 px-5 py-2 font-bold text-white transition hover:bg-zinc-600"
          >
            Ricomincia
          </button>
        )}
      </div>

      <p className="mt-4 text-center text-xs text-zinc-500">
        Fase 1: timer statico, controlli demo solo per provare la ruota. I controlli
        veri del conduttore arrivano in fase 2 e la sincronizzazione in fase 3.
      </p>
    </div>
  )
}
