import { useEffect, useRef, useState } from 'react'
import { LETTERS, type QuestionSet } from '../game/types'
import { newEmptySet } from '../game/storage'
import { parseSetFile, setFileToJson } from '../game/setFile'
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
import { useSharedGameState } from '../game/useSharedGameState'

/**
 * Vista Admin: crea e modifica i set di domande (21 voci: lettera,
 * definizione, risposta corretta) e la durata del timer di ogni set.
 * I set vivono sulla tabella Supabase `question_sets` e sono visibili da
 * tutti i dispositivi; se Supabase non è raggiungibile si lavora sui set
 * in localStorage e viene mostrato un avviso.
 */
export default function AdminView() {
  // Stato di gioco condiviso (silenzioso: niente suoni/musica in Admin):
  // serve perché "Usa questo set" deve aggiornare lo stato che Host e
  // Display leggono, non solo una preferenza locale di questo browser.
  const game = useSharedGameState({ silent: true })
  const gameRunning =
    game.state.status === 'playing' || game.state.status === 'paused'
  const [sets, setSets] = useState<QuestionSet[]>([])
  const [loading, setLoading] = useState(true)
  const [online, setOnline] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [editingDraft, setEditingDraft] = useState<QuestionSet | null>(null)
  const [newName, setNewName] = useState('')
  const [savedMessage, setSavedMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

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

  // Il set attivo vero è quello nello stato condiviso: se cambia da Host o
  // da un altro dispositivo, il badge ATTIVO qui si allinea.
  useEffect(() => {
    if (game.state.activeSetId) setActiveId(game.state.activeSetId)
  }, [game.state.activeSetId])

  const effectiveActiveId = game.state.activeSetId ?? activeId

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
      if (effectiveActiveId === id) {
        const nextActive = next[0]?.id ?? null
        setActiveId(nextActive)
        if (nextActive) {
          setActiveSetId(nextActive)
          // Allinea anche lo stato condiviso, se il gioco è fermo.
          if (!gameRunning) game.selectSet(nextActive)
        }
      }
      return next
    })
    if (editingDraft?.id === id) setEditingDraft(null)
  }

  function selectActive(id: string) {
    if (gameRunning) return
    setActiveId(id)
    // Aggiorna stato condiviso (e preferenza locale): Host e Display
    // useranno questo set dalla prossima partita, anche dopo ricarica.
    game.selectSet(id)
  }

  /** Scarica il set come file .json (nome, timer, domande con risposte). */
  function exportSet(set: QuestionSet) {
    const blob = new Blob([setFileToJson(set)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `passaparola-set-${set.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'set'}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  /** Importa un set da un file .json, validandolo prima di salvarlo. */
  async function importSetFile(file: File) {
    setSavedMessage('')
    setErrorMessage('')
    let text: string
    try {
      text = await file.text()
    } catch {
      setErrorMessage('Non riesco a leggere il file.')
      return
    }
    const { set: parsed, error } = parseSetFile(text)
    if (error || !parsed) {
      setErrorMessage(error ?? 'File non valido.')
      return
    }
    const set = newEmptySet(parsed.name)
    set.timerSeconds = parsed.timerSeconds
    set.questions = parsed.questions
    const { set: saved, online: ok } = await createSetOnSupabase(set)
    setOnline(ok)
    const finalSet = saved ?? set
    setSets((prev) => [...prev, finalSet])
    setEditingDraft(finalSet)
    setSavedMessage(
      ok
        ? `Set “${finalSet.name}” importato e salvato su Supabase.`
        : `Set “${finalSet.name}” importato e salvato in locale (Supabase non raggiungibile).`,
    )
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
            {gameRunning && (
              <p className="mt-2 rounded-2xl bg-yellow-950 p-3 text-sm font-semibold text-yellow-200 ring-1 ring-yellow-800">
                Partita in corso: il set attivo si può cambiare solo a gioco
                fermo (Reset dalla console conduttore o fine partita).
              </p>
            )}
            <ul className="mt-3 space-y-2">
              {sets.map((set) => {
                const filled = set.questions.filter(
                  (q) => q.definition.trim() && q.answer.trim(),
                ).length
                const isActive = set.id === effectiveActiveId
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
                          disabled={gameRunning}
                          title={
                            gameRunning
                              ? 'Partita in corso: il set si cambia a gioco fermo'
                              : undefined
                          }
                          className="rounded-full bg-amber-400 px-4 py-1.5 text-sm font-bold text-zinc-950 hover:bg-amber-300 disabled:opacity-40"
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
                        onClick={() => exportSet(set)}
                        className="rounded-full bg-zinc-700 px-4 py-1.5 text-sm font-bold text-white hover:bg-zinc-600"
                      >
                        Esporta JSON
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

            {/* Importa / esporta */}
            <div className="mt-5 rounded-2xl bg-zinc-950 p-4 ring-1 ring-zinc-800">
              <h3 className="font-bold text-white">Importa / esporta JSON</h3>
              <p className="mt-1 text-sm text-zinc-400">
                Puoi preparare un set in un file JSON e importarlo qui, oppure
                esportare un set esistente per modificarlo o passarlo a qualcuno.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full bg-amber-400 px-5 py-2.5 font-bold text-zinc-950 hover:bg-amber-300"
                >
                  Importa JSON
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void importSetFile(file)
                  }}
                />
                {savedMessage && (
                  <span className="text-sm font-semibold text-green-400">{savedMessage}</span>
                )}
                {errorMessage && (
                  <span className="text-sm font-semibold text-red-400">{errorMessage}</span>
                )}
              </div>
              <details className="mt-3 text-xs text-zinc-500">
                <summary className="cursor-pointer font-bold text-zinc-300">
                  Formato del file JSON
                </summary>
                <pre className="mt-2 overflow-x-auto rounded-xl bg-zinc-900 p-3 text-zinc-300">
{`{
  "name": "Serata del 20 dicembre",
  "timer_seconds": 180,
  "questions": [
    { "letter": "A", "definition": "...", "answer": "..." },
    ... una domanda per ognuna delle 21 lettere
    A B C D E F G H I L M N O P Q R S T U V Z, in ordine
  ]
}`}
                </pre>
                <p className="mt-2">
                  Servono esattamente 21 domande, una per lettera e in ordine,
                  con definizione e risposta non vuote. “timer_seconds” è
                  opzionale (30–900 secondi, default 180); “name” se manca
                  diventa “Set importato”.
                </p>
              </details>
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
