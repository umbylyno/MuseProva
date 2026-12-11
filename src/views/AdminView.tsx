import { useEffect, useState } from 'react'
import { LETTERS, type QuestionSet } from '../game/types'
import { newEmptySet } from '../game/storage'
import {
  createSetOnSupabase,
  deleteSetOnSupabase,
  ensureSeeded,
  fetchSets,
  getActiveSetId,
  setActiveSetId,
  updateSetOnSupabase,
} from '../game/setsStore'
import ConnectionBadge from '../components/ConnectionBadge'

/**
 * Vista Admin: crea e modifica i set di domande (21 voci: lettera,
 * definizione, risposta corretta) e la durata del timer di ogni set.
 * I set vivono sulla tabella Supabase `question_sets` e sono visibili da
 * tutti i dispositivi; se Supabase non è raggiungibile si lavora sui set
 * in localStorage e viene mostrato un avviso.
 */
export default function AdminView() {
  const [sets, setSets] = useState<QuestionSet[]>([])
  const [loading, setLoading] = useState(true)
  const [online, setOnline] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [editingDraft, setEditingDraft] = useState<QuestionSet | null>(null)
  const [newName, setNewName] = useState('')
  const [savedMessage, setSavedMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  async function reload() {
    setLoading(true)
    await ensureSeeded()
    const { sets: loaded, online: ok } = await fetchSets()
    setSets(loaded)
    setOnline(ok)
    setActiveId(getActiveSetId() ?? loaded[0]?.id ?? null)
    setLoading(false)
  }

  useEffect(() => {
    void reload()
  }, [])

  const editingSet = editingDraft

  async function createSet() {
    const name = newName.trim()
    if (!name) return
    const set = newEmptySet(name)
    const { set: saved, online: ok } = await createSetOnSupabase(set)
    setOnline(ok)
    const finalSet = saved ?? set
    setSets((prev) => [...prev, finalSet])
    setNewName('')
    setEditingDraft(finalSet)
    setSavedMessage('')
    setErrorMessage('')
  }

  async function deleteSet(id: string) {
    const ok = await deleteSetOnSupabase(id)
    setOnline(ok)
    setSets((prev) => {
      const next = prev.filter((s) => s.id !== id)
      if (activeId === id) {
        const nextActive = next[0]?.id ?? null
        setActiveId(nextActive)
        if (nextActive) setActiveSetId(nextActive)
      }
      return next
    })
    if (editingDraft?.id === id) setEditingDraft(null)
  }

  function selectActive(id: string) {
    setActiveId(id)
    setActiveSetId(id)
  }

  function updateQuestion(index: number, field: 'definition' | 'answer', value: string) {
    if (!editingSet) return
    setEditingDraft({
      ...editingSet,
      questions: editingSet.questions.map((q, i) =>
        i === index ? { ...q, [field]: value } : q,
      ),
    })
  }

  function updateTimer(value: number) {
    if (!editingSet) return
    const clamped = Math.min(900, Math.max(30, Number.isFinite(value) ? value : 180))
    setEditingDraft({ ...editingSet, timerSeconds: clamped })
  }

  async function saveEdits() {
    if (!editingSet) return
    const ok = await updateSetOnSupabase(editingSet)
    setOnline(ok)
    if (ok) {
      setSets((prev) => prev.map((s) => (s.id === editingSet.id ? editingSet : s)))
      setSavedMessage('Set salvato su Supabase.')
      setErrorMessage('')
    } else {
      setSets((prev) => prev.map((s) => (s.id === editingSet.id ? editingSet : s)))
      setSavedMessage('Set salvato in locale (Supabase non raggiungibile).')
      setErrorMessage('')
    }
    window.setTimeout(() => setSavedMessage(''), 3000)
  }

  const filledCount = editingSet
    ? editingSet.questions.filter((q) => q.definition.trim() && q.answer.trim()).length
    : 0

  return (
    <div className="mx-auto min-h-screen w-full max-w-4xl px-4 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-amber-300 sm:text-3xl">
            Console Admin — Set di domande
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Prepara le domande prima del gioco: una definizione e una risposta per
            ognuna delle 21 lettere, più la durata del timer. I set sono salvati
            su Supabase e condivisi tra tutti i dispositivi.
          </p>
        </div>
        <ConnectionBadge online={online} />
      </div>

      {!online && (
        <div className="mt-4 rounded-2xl bg-yellow-950 p-4 ring-1 ring-yellow-800">
          <p className="font-bold text-yellow-200">
            Connessione a Supabase assente: i set sono quelli in locale su questo
            dispositivo.
          </p>
          <p className="mt-1 text-sm text-yellow-300">
            Le modifiche restano in questo browser finché la connessione non
            torna. Controlla la connessione internet e ricarica la pagina.
          </p>
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-center text-zinc-400">Caricamento dei set da Supabase…</p>
      ) : (
        <>
          {/* Elenco set */}
          <section className="mt-6 rounded-3xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
            <h2 className="text-lg font-bold">I tuoi set</h2>
            <ul className="mt-3 space-y-2">
              {sets.map((set) => {
                const filled = set.questions.filter(
                  (q) => q.definition.trim() && q.answer.trim(),
                ).length
                const isActive = set.id === activeId
                return (
                  <li
                    key={set.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 ring-1 ${
                      isActive ? 'bg-zinc-800 ring-amber-400' : 'bg-zinc-950 ring-zinc-800'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-white">
                        {set.name}{' '}
                        {isActive && (
                          <span className="ml-1 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-zinc-950">
                            ATTIVO
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-400">
                        {filled}/21 domande compilate · timer {set.timerSeconds}s
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {!isActive && (
                        <button
                          onClick={() => selectActive(set.id)}
                          className="rounded-full bg-amber-400 px-4 py-1.5 text-sm font-bold text-zinc-950 hover:bg-amber-300"
                        >
                          Usa questo set
                        </button>
                      )}
                      <button
                        onClick={() => setEditingDraft(set)}
                        className="rounded-full bg-zinc-700 px-4 py-1.5 text-sm font-bold text-white hover:bg-zinc-600"
                      >
                        Modifica
                      </button>
                      <button
                        onClick={() => void deleteSet(set.id)}
                        className="rounded-full bg-red-900 px-4 py-1.5 text-sm font-bold text-red-200 hover:bg-red-800"
                      >
                        Elimina
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>

            <div className="mt-4 flex flex-wrap gap-2">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void createSet()}
                placeholder="Nome del nuovo set (es. Serata del 20 dicembre)"
                className="min-w-0 flex-1 rounded-full bg-zinc-950 px-4 py-2.5 text-white ring-1 ring-zinc-700 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                onClick={() => void createSet()}
                className="rounded-full bg-amber-400 px-5 py-2.5 font-bold text-zinc-950 hover:bg-amber-300"
              >
                + Nuovo set
              </button>
            </div>
          </section>

          {/* Modifica set */}
          {editingSet && (
            <section className="mt-6 rounded-3xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">
                  Modifica: {editingSet.name} ({filledCount}/21)
                </h2>
                <button
                  onClick={() => setEditingDraft(null)}
                  className="rounded-full bg-zinc-700 px-4 py-1.5 text-sm font-bold text-white hover:bg-zinc-600"
                >
                  Chiudi
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-zinc-950 p-4 ring-1 ring-zinc-800">
                <label htmlFor="timer" className="font-bold text-white">
                  Timer della partita (secondi)
                </label>
                <input
                  id="timer"
                  type="number"
                  min={30}
                  max={900}
                  step={30}
                  value={editingSet.timerSeconds}
                  onChange={(e) => updateTimer(Number(e.target.value))}
                  className="w-24 rounded-xl bg-zinc-900 px-3 py-2 text-white ring-1 ring-zinc-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <span className="text-xs text-zinc-500">
                  Da 30 a 900 secondi. Default: 180.
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {editingSet.questions.map((q, i) => (
                  <div
                    key={q.letter}
                    className="grid grid-cols-[2.5rem_1fr] gap-2 sm:grid-cols-[2.5rem_1fr_12rem] sm:items-center"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-800 text-lg font-extrabold text-amber-300 ring-1 ring-zinc-700">
                      {q.letter}
                    </div>
                    <input
                      value={q.definition}
                      onChange={(e) => updateQuestion(i, 'definition', e.target.value)}
                      placeholder={`Definizione per la lettera ${q.letter}`}
                      className="rounded-xl bg-zinc-950 px-3 py-2.5 text-white ring-1 ring-zinc-700 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                    <input
                      value={q.answer}
                      onChange={(e) => updateQuestion(i, 'answer', e.target.value)}
                      placeholder="Risposta (una parola)"
                      className="col-start-2 rounded-xl bg-zinc-950 px-3 py-2.5 text-white ring-1 ring-zinc-700 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400 sm:col-start-3"
                    />
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center gap-3">
                <button
                  onClick={() => void saveEdits()}
                  className="rounded-full bg-green-500 px-6 py-2.5 font-bold text-green-950 hover:bg-green-400"
                >
                  Salva il set
                </button>
                {savedMessage && <span className="text-sm font-semibold text-green-400">{savedMessage}</span>}
                {errorMessage && <span className="text-sm font-semibold text-red-400">{errorMessage}</span>}
              </div>
              <p className="mt-3 text-xs text-zinc-500">
                Le risposte devono essere una sola parola che inizia con la lettera
                della domanda. Lettere usate: {LETTERS.join(' ')}.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  )
}
