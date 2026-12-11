/**
 * Popup mostrato allo scadere del tempo, sia sul Display che sul telefono
 * del conduttore. Il bottone di restart ricomincia subito una nuova ruota.
 */
export default function TimeoutPopup({
  onRestart,
  onClose,
}: {
  onRestart: () => void
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
      <div className="w-full max-w-md rounded-3xl bg-zinc-900 p-8 text-center ring-2 ring-red-500">
        <div className="text-6xl">⏰</div>
        <h2 className="mt-4 text-3xl font-extrabold text-red-400">Tempo scaduto!</h2>
        <p className="mt-2 text-zinc-300">
          Il tempo a disposizione è finito. Puoi ricominciare la ruota da capo.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button
            onClick={onRestart}
            className="rounded-full bg-amber-400 px-6 py-3 text-lg font-bold text-zinc-950 transition hover:bg-amber-300"
          >
            Ricomincia la ruota
          </button>
          <button
            onClick={onClose}
            className="rounded-full bg-zinc-700 px-6 py-2.5 font-bold text-white transition hover:bg-zinc-600"
          >
            Torna alla schermata iniziale
          </button>
        </div>
      </div>
    </div>
  )
}
