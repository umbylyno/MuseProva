import Wheel from '../components/Wheel'
import SessionEndPopup from '../components/SessionEndPopup'
import ConnectionBadge from '../components/ConnectionBadge'
import SoundToggle from '../components/SoundToggle'
import MusicToggle from '../components/MusicToggle'
import { useSharedGameState } from '../game/useSharedGameState'
import { formatTime } from '../game/time'

function Count({ label, value, colorClass }: { label: string; value: number; colorClass: string }) {
  return (
    <div className="rounded-xl bg-zinc-900 px-4 py-3 text-center ring-1 ring-zinc-800">
      <div className={`text-3xl font-extrabold ${colorClass}`}>{value}</div>
      <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{label}</div>
    </div>
  )
}

/**
 * Vista Display (schermo / TV / proiettore): ruota con la webcam del
 * concorrente al centro, timer e conteggi, aggiornati in tempo reale
 * dalla console del conduttore via Supabase Realtime, anche su dispositivi
 * diversi. Il video della webcam resta solo in locale (vedi WebcamView).
 */
export default function DisplayView() {
  const game = useSharedGameState()
  const status = game.state.status

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center px-4 py-6">
      <header className="mb-4 flex w-full flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-amber-300 sm:text-3xl">
            Passaparola — Ruota Finale
          </h1>
          <p className="text-sm text-zinc-400">
            {game.setsLoading && 'Caricamento dei set…'}
            {!game.setsLoading && status === 'idle' && 'In attesa di iniziare'}
            {!game.setsLoading && status === 'playing' && `Lettera corrente: ${game.currentLetter}`}
            {status === 'paused' && 'Gioco in pausa'}
            {status === 'finished' && 'Ruota completata!'}
            {status === 'timeout' && 'Tempo scaduto!'}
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
        <div className="rounded-2xl bg-zinc-900 px-5 py-2 text-center ring-1 ring-zinc-800">
          <div
            className={`font-mono text-4xl font-extrabold tabular-nums ${
              game.remainingSeconds <= 30 && status === 'playing' ? 'text-red-400' : 'text-white'
            }`}
          >
            {formatTime(game.remainingSeconds)}
          </div>
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
            tempo a disposizione
          </div>
        </div>
      </header>

      {!game.online && !game.setsLoading && (
        <div className="mt-4 w-full max-w-xl rounded-2xl bg-yellow-950 p-4 text-center ring-1 ring-yellow-800">
          <p className="font-bold text-yellow-200">
            Connessione a Supabase assente: gioco in locale
          </p>
          <p className="mt-1 text-sm text-yellow-300">
            Le mosse del conduttore su un altro dispositivo non arriveranno
            finché la connessione non torna.
          </p>
        </div>
      )}

      {game.setsLoading ? (
        <p className="mt-8 text-center text-zinc-400">Caricamento dei set da Supabase…</p>
      ) : !game.setComplete ? (
        <div className="mt-8 w-full max-w-xl rounded-3xl bg-red-950 p-6 text-center ring-1 ring-red-800">
          <p className="text-xl font-bold text-red-200">
            Set di domande mancante o incompleto
          </p>
          <p className="mt-2 text-zinc-300">
            Per giocare serve un set con tutte le 21 domande compilate.
            Il set si prepara nella console Admin.
          </p>
          <a
            href="#/admin"
            className="mt-4 inline-block rounded-full bg-amber-400 px-6 py-3 font-bold text-zinc-950"
          >
            Vai alla console Admin
          </a>
        </div>
      ) : (
        <>
          <Wheel letterStates={game.state.letterStates} />

          <div className="mt-5 rounded-full bg-zinc-900 px-6 py-2 text-lg font-extrabold text-white ring-1 ring-zinc-800">
            🎯 Gioca: <span className="text-amber-300">{game.contestantName}</span>
          </div>

          <div className="mt-5 grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
            <Count label="Indovinate" value={game.correctCount} colorClass="text-green-400" />
            <Count label="Sbagliate" value={game.wrongCount} colorClass="text-red-400" />
            <Count label="Passaparola" value={game.passedCount} colorClass="text-yellow-400" />
            <Count label="Rimanenti" value={game.remainingCount} colorClass="text-zinc-200" />
          </div>
        </>
      )}

      <p className="mt-4 text-center text-xs text-zinc-500">
        Fase 5: suoni, nome del concorrente e statistiche di fine partita;
        lo stato arriva dalla console del conduttore in tempo reale via
        Supabase, anche da un altro dispositivo. Se la connessione cade,
        il gioco continua in locale. Il video resta solo su questo
        dispositivo e non viene mai caricato o trasmesso.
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
          onReplay={game.startGame}
          onHome={game.restart}
        />
      )}
    </div>
  )
}
