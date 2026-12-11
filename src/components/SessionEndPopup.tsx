import { formatTime } from '../game/time'

/**
 * Popup unico di fine sessione, mostrato sia sul Display che sul telefono
 * del conduttore quando la partita termina: per ruota completata e per
 * tempo scaduto. Sostituisce il vecchio popup di solo timeout: non ci sono
 * più due popup diversi per gli stessi casi.
 *
 * Mostra nome del concorrente, statistiche (giuste, sbagliate, passate,
 * lettere completate su 21, tempo impiegato e tempo rimasto) e l'esito.
 * "Rigioca" ricomincia una nuova partita con lo stesso set e lo stesso
 * concorrente; "Torna alla schermata iniziale" riporta il gioco in idle.
 */
export default function SessionEndPopup({
  status,
  contestantName,
  correct,
  wrong,
  passed,
  remainingSeconds,
  timerSeconds,
  onReplay,
  onHome,
}: {
  status: 'finished' | 'timeout'
  contestantName: string
  correct: number
  wrong: number
  passed: number
  remainingSeconds: number
  timerSeconds: number
  onReplay: () => void
  onHome: () => void
}) {
  const isTimeout = status === 'timeout'
  const completed = correct + wrong
  const elapsedSeconds = Math.max(0, timerSeconds - remainingSeconds)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 px-4 py-6">
      <div
        className={`w-full max-w-md rounded-3xl bg-zinc-900 p-8 text-center ring-2 ${
          isTimeout ? 'ring-red-500' : 'ring-amber-400'
        }`}
      >
        <div className="text-6xl">{isTimeout ? '⏰' : '🏆'}</div>
        <h2
          className={`mt-4 text-3xl font-extrabold ${
            isTimeout ? 'text-red-400' : 'text-amber-300'
          }`}
        >
          {isTimeout ? 'Tempo scaduto — Gioco terminato' : 'Gioco terminato'}
        </h2>
        <p className="mt-2 text-lg font-bold text-white">
          {isTimeout
            ? `${contestantName} non ha completato la ruota in tempo.`
            : `${contestantName} ha completato la ruota!`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-zinc-950 p-3 ring-1 ring-zinc-800">
            <div className="text-3xl font-extrabold text-green-400">{correct}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Indovinate
            </div>
          </div>
          <div className="rounded-2xl bg-zinc-950 p-3 ring-1 ring-zinc-800">
            <div className="text-3xl font-extrabold text-red-400">{wrong}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Sbagliate
            </div>
          </div>
          <div className="rounded-2xl bg-zinc-950 p-3 ring-1 ring-zinc-800">
            <div className="text-3xl font-extrabold text-yellow-400">{passed}</div>
            <div className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Passaparola
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-2xl bg-zinc-950 p-4 text-left ring-1 ring-zinc-800">
          <p className="text-sm text-zinc-300">
            Lettere completate:{' '}
            <strong className="text-white">
              {completed} su 21
            </strong>
          </p>
          <p className="mt-1 text-sm text-zinc-300">
            Tempo impiegato:{' '}
            <strong className="text-white">{formatTime(elapsedSeconds)}</strong>
            {' · '}Tempo rimasto:{' '}
            <strong className="text-white">{formatTime(remainingSeconds)}</strong>
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            onClick={onReplay}
            className="rounded-full bg-amber-400 px-6 py-3 text-lg font-bold text-zinc-950 transition hover:bg-amber-300"
          >
            Rigioca
          </button>
          <button
            onClick={onHome}
            className="rounded-full bg-zinc-700 px-6 py-2.5 font-bold text-white transition hover:bg-zinc-600"
          >
            Torna alla schermata iniziale
          </button>
        </div>
      </div>
    </div>
  )
}
