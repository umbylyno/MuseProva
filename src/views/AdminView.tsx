import { useEffect, useState } from 'react'
import { LETTERS, type QuestionSet } from '../game/types'
import {
  getActiveSetId,
  loadSets,
  newEmptySet,
  saveSets,
  setActiveSetId,
} from '../game/storage'

/**
 * Vista Admin: crea e modifica i set di domande (21 voci: lettera,
 * definizione, risposta corretta), salvataggio in localStorage,
 * elenco dei set e selezione del set attivo.
 * La sincronizzazione dei set via Supabase arriva in fase 3.
 */
export default function AdminView() {
  const [sets, setSets] = useState<QuestionSet[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [savedMessage, setSavedMessage] = useState('')

  useEffect(() => {
    setSets(loadSets())
    setActiveId(getActiveSetId())
  }, [])

  const editingSet = sets.find((s) => s.id === editingId) ?? null

  function persist(next: QuestionSet[]) {
    setSets(next)
    saveSets(next)
  }

  function createSet() {
    const name = newName.trim()
    if (!name) return
    const set = newEmptySet(name)
    persist([...sets, set])
    setNewName('')
    setEditingId(set.id)
    setSavedMessage('')
  }

  function deleteSet(id: string) {
    const next = sets.filter((s) => s.id !== id)
    persist(next)
    if (editingId === id) setEditingId(null)
    if (activeId === id) {
      setActiveId(next[0]?.id ?? null)
      if (next[0]) setActiveSetId(next[0].id)
    }
  }

  function selectActive(id: string) {
    setActiveId(id)
    setActiveSetId(id)
  }

  function updateQuestion(index: number, field: 'definition' | 'answer', value: string) {
    if (!editingSet) return
    const questions = editingSet.questions.map((q, i) =>
      i === index ? { ...q, [field]: value } : q,
    )
    persist(sets.map((s) => (s.id === editingSet.id ? { ...s, questions } : s)))
  }

  function saveEdits() {
    setSavedMessage('Set salvato.')
    window.setTimeout(() => setSavedMessage(''), 2500)
  }

  const filledCount = editingSet
    ? editingSet.questions.filter((q) => q.definition.trim() && q.answer.trim()).length
    : 0

  return (
    <div className="mx-auto min-h-screen w-full max-w-4xl px-4 py-6">
      <h1 className="text-2xl font-extrabold tracking-tight text-amber-300 sm:text-3xl">
        Console Admin — Set di domande
      </h1>
      <p className="mt-1 text-sm text-zinc-400">
        Prepara le domande prima del gioco: una definizione e una risposta per
        ognuna delle 21 lettere. I set sono salvati in questo browser
        (localStorage); la condivisione via Supabase arriva in fase 3.
      </p>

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
                    {filled}/21 domande compilate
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
                    onClick={() => setEditingId(set.id)}
                    className="rounded-full bg-zinc-700 px-4 py-1.5 text-sm font-bold text-white hover:bg-zinc-600"
                  >
                    Modifica
                  </button>
                  <button
                    onClick={() => deleteSet(set.id)}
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
            onKeyDown={(e) => e.key === 'Enter' && createSet()}
            placeholder="Nome del nuovo set (es. Serata del 20 dicembre)"
            className="min-w-0 flex-1 rounded-full bg-zinc-950 px-4 py-2.5 text-white ring-1 ring-zinc-700 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          <button
            onClick={createSet}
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
              onClick={() => setEditingId(null)}
              className="rounded-full bg-zinc-700 px-4 py-1.5 text-sm font-bold text-white hover:bg-zinc-600"
            >
              Chiudi
            </button>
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
              onClick={saveEdits}
              className="rounded-full bg-green-500 px-6 py-2.5 font-bold text-green-950 hover:bg-green-400"
            >
              Salva il set
            </button>
            {savedMessage && <span className="text-sm font-semibold text-green-400">{savedMessage}</span>}
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            Le risposte devono essere una sola parola che inizia con la lettera
            della domanda. Lettere usate: {LETTERS.join(' ')}.
          </p>
        </section>
      )}
    </div>
  )
}
