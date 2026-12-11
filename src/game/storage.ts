import { EXAMPLE_SET } from './exampleSet'
import type { QuestionSet } from './types'

const STORAGE_SETS_KEY = 'passaparola-sets'
const STORAGE_ACTIVE_KEY = 'passaparola-active-set-id'

export function loadSets(): QuestionSet[] {
  try {
    const raw = localStorage.getItem(STORAGE_SETS_KEY)
    if (!raw) {
      // Primo avvio: precarica il set di esempio.
      saveSets([EXAMPLE_SET])
      return [EXAMPLE_SET]
    }
    const parsed = JSON.parse(raw) as QuestionSet[]
    if (!Array.isArray(parsed) || parsed.length === 0) return [EXAMPLE_SET]
    return parsed
  } catch {
    return [EXAMPLE_SET]
  }
}

export function saveSets(sets: QuestionSet[]): void {
  localStorage.setItem(STORAGE_SETS_KEY, JSON.stringify(sets))
}

export function getActiveSetId(): string | null {
  return localStorage.getItem(STORAGE_ACTIVE_KEY)
}

export function setActiveSetId(id: string): void {
  localStorage.setItem(STORAGE_ACTIVE_KEY, id)
}

export function getActiveSet(sets: QuestionSet[]): QuestionSet | null {
  const id = getActiveSetId()
  return sets.find((s) => s.id === id) ?? sets[0] ?? null
}

export function newEmptySet(name: string): QuestionSet {
  return {
    id: `set-${Date.now()}`,
    name,
    createdAt: new Date().toISOString(),
    timerSeconds: 180,
    questions: EXAMPLE_SET.questions.map((q) => ({
      letter: q.letter,
      definition: '',
      answer: '',
    })),
  }
}
