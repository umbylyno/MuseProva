import { EXAMPLE_SET } from './exampleSet'
import { LETTERS, type Question, type QuestionSet } from './types'
import { supabase } from '../lib/supabase'
import {
  getActiveSet as getLocalActiveSet,
  getActiveSetId as getLocalActiveSetId,
  loadSets as loadLocalSets,
  saveSets as saveLocalSets,
  setActiveSetId as setLocalActiveSetId,
} from './storage'

/**
 * Set di domande su Supabase (tabella `question_sets`):
 *   id uuid, name text, timer_seconds int, questions jsonb, created_at.
 * Le policy RLS permettono lettura/scrittura pubblica: è un gioco da serata,
 * i set non contengono dati sensibili.
 *
 * Se Supabase non è raggiungibile si ricade sui set in localStorage
 * (stessi file della fase 2): il gioco continua in locale e l'Admin lo
 * segnala con un avviso.
 */

const TABLE = 'question_sets'

export const STORAGE_ACTIVE_KEY = 'passaparola-active-set-id'

interface SetRow {
  id: string
  name: string
  timer_seconds: number | null
  questions: unknown
  created_at: string
}

function isValidQuestion(q: unknown): q is Question {
  if (typeof q !== 'object' || q === null) return false
  const o = q as Record<string, unknown>
  return (
    typeof o.letter === 'string' &&
    LETTERS.includes(o.letter) &&
    typeof o.definition === 'string' &&
    typeof o.answer === 'string'
  )
}

function rowToSet(row: SetRow): QuestionSet | null {
  if (!Array.isArray(row.questions)) return null
  const questions = (row.questions as unknown[]).filter(isValidQuestion)
  if (questions.length !== LETTERS.length) return null
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    timerSeconds:
      typeof row.timer_seconds === 'number' && row.timer_seconds > 0
        ? row.timer_seconds
        : 180,
    questions: LETTERS.map(
      (letter) =>
        questions.find((q) => q.letter === letter) ?? {
          letter,
          definition: '',
          answer: '',
        },
    ),
  }
}

function setToRow(set: QuestionSet): {
  name: string
  timer_seconds: number
  questions: Question[]
} {
  return {
    name: set.name,
    timer_seconds: set.timerSeconds,
    questions: set.questions,
  }
}

/** true se l'ultima operazione su Supabase è andata a buon fine. */
let lastOnline = true
export function isSetsOnline(): boolean {
  return lastOnline
}

export async function fetchSets(): Promise<{
  sets: QuestionSet[]
  online: boolean
}> {
  try {
    const { data, error } = await supabase
      .from(TABLE)
      .select('id, name, timer_seconds, questions, created_at')
      .order('created_at', { ascending: true })
    if (error) throw error
    lastOnline = true
    const sets = ((data ?? []) as SetRow[])
      .map(rowToSet)
      .filter((s): s is QuestionSet => s !== null)
    return { sets, online: true }
  } catch {
    lastOnline = false
    return { sets: loadLocalSets(), online: false }
  }
}

export async function fetchSetById(id: string): Promise<QuestionSet | null> {
  try {
    const { data, error } = await supabase
      .from(TABLE)
      .select('id, name, timer_seconds, questions, created_at')
      .eq('id', id)
      .single()
    if (error) throw error
    lastOnline = true
    return rowToSet(data as SetRow)
  } catch {
    lastOnline = false
    return loadLocalSets().find((s) => s.id === id) ?? null
  }
}

/** Al primo avvio con tabella vuota, semina il set di esempio su Supabase. */
export async function ensureSeeded(): Promise<boolean> {
  try {
    const { count, error } = await supabase
      .from(TABLE)
      .select('id', { count: 'exact', head: true })
    if (error) throw error
    if ((count ?? 0) > 0) {
      lastOnline = true
      return true
    }
    const { error: insertError } = await supabase
      .from(TABLE)
      .insert(setToRow(EXAMPLE_SET))
    if (insertError) throw insertError
    lastOnline = true
    return true
  } catch {
    lastOnline = false
    return false
  }
}

export async function createSetOnSupabase(
  set: QuestionSet,
): Promise<{ set: QuestionSet | null; online: boolean }> {
  try {
    const { data, error } = await supabase
      .from(TABLE)
      .insert(setToRow(set))
      .select('id, name, timer_seconds, questions, created_at')
      .single()
    if (error) throw error
    lastOnline = true
    return { set: rowToSet(data as SetRow), online: true }
  } catch {
    lastOnline = false
    const local = loadLocalSets()
    saveLocalSets([...local, set])
    return { set, online: false }
  }
}

export async function updateSetOnSupabase(
  set: QuestionSet,
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from(TABLE)
      .update(setToRow(set))
      .eq('id', set.id)
    if (error) throw error
    lastOnline = true
    return true
  } catch {
    lastOnline = false
    const local = loadLocalSets().map((s) => (s.id === set.id ? set : s))
    saveLocalSets(local)
    return false
  }
}

export async function deleteSetOnSupabase(id: string): Promise<boolean> {
  try {
    const { error } = await supabase.from(TABLE).delete().eq('id', id)
    if (error) throw error
    lastOnline = true
    return true
  } catch {
    lastOnline = false
    saveLocalSets(loadLocalSets().filter((s) => s.id !== id))
    return false
  }
}

// Id del set attivo: preferenza locale del dispositivo (come in fase 2).
export function getActiveSetId(): string | null {
  return getLocalActiveSetId()
}

export function setActiveSetId(id: string): void {
  setLocalActiveSetId(id)
}

export function getActiveSet(sets: QuestionSet[]): QuestionSet | null {
  return getLocalActiveSet(sets)
}
