import { useEffect, useState } from 'react'
import { loadSets, getActiveSet } from '../game/storage'

/**
 * Vista Host (telefono del conduttore) — segnaposto della fase 1.
 * I controlli veri (domanda corrente, pulsanti verde/rosso/giallo,
 * correzione di un errore) arrivano in fase 2; la sincronizzazione
 * con lo schermo arriva in fase 3 (Supabase).
 */
export default function HostView() {
  const [activeSetName, setActiveSetName] = useState<string | null>(null)

  useEffect(() => {
    const sets = loadSets()
    const active = getActiveSet(sets)
    setActiveSetName(active ? active.name : null)
  }, [])

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-4 py-8">
      <div className="w-full rounded-3xl bg-zinc-900 p-6 text-center ring-1 ring-zinc-800 sm:p-8">
        <div className="text-5xl">🎙️</div>
        <h1 className="mt-4 text-2xl font-extrabold text-amber-300">
          Console del conduttore
        </h1>
        <p className="mt-3 text-zinc-300">
          Qui il conduttore vedrà la domanda della lettera corrente, la risposta
          corretta per verificare, e i pulsanti per segnare ogni lettera come{' '}
          <span className="font-bold text-green-400">indovinata</span>,{' '}
          <span className="font-bold text-red-400">sbagliata</span> o{' '}
          <span className="font-bold text-yellow-400">passaparola</span>.
        </p>
        <p className="mt-3 text-zinc-400">
          I controlli arrivano con la <strong className="text-zinc-200">fase 2</strong>;
          la sincronizzazione in tempo reale con lo schermo con la{' '}
          <strong className="text-zinc-200">fase 3</strong> (Supabase).
        </p>
        <div className="mt-6 rounded-2xl bg-zinc-950 p-4 text-sm ring-1 ring-zinc-800">
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Set di domande attivo
          </div>
          <div className="mt-1 text-lg font-bold text-white">
            {activeSetName ?? 'Nessun set — creane uno in Admin'}
          </div>
        </div>
        <a
          href="#/admin"
          className="mt-6 inline-block rounded-full bg-amber-400 px-6 py-3 font-bold text-zinc-950 transition hover:bg-amber-300"
        >
          Vai alla console Admin
        </a>
      </div>
    </div>
  )
}
