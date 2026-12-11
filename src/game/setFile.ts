import { LETTERS, type QuestionSet } from './types'

/**
 * Formato JSON per importare/esportare un set di domande (Admin).
 *
 * Esempio:
 * {
 *   "name": "Serata del 20 dicembre",
 *   "timer_seconds": 180,
 *   "questions": [
 *     { "letter": "A", "definition": "Città della Campania...", "answer": "Avellino" },
 *     ... una domanda per ognuna delle 21 lettere A B C D E F G H I L M N O P Q R S T U V Z, in ordine
 *   ]
 * }
 *
 * - `name`: nome del set (se manca: "Set importato").
 * - `timer_seconds`: opzionale, secondi del timer (30–900, default 180).
 * - `questions`: esattamente 21 domande, una per lettera, in ordine;
 *   definizione e risposta devono essere non vuote.
 */

export interface SetFileData {
  name: string
  timer_seconds?: number
  questions: {
    letter: string
    definition: string
    answer: string
  }[]
}

export function setToFileData(set: QuestionSet): SetFileData {
  return {
    name: set.name,
    timer_seconds: set.timerSeconds,
    questions: set.questions.map((q) => ({
      letter: q.letter,
      definition: q.definition,
      answer: q.answer,
    })),
  }
}

export function setFileToJson(set: QuestionSet): string {
  return JSON.stringify(setToFileData(set), null, 2)
}

export function parseSetFile(text: string): {
  set: { name: string; timerSeconds: number; questions: SetFileData['questions'] } | null
  error: string | null
} {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { set: null, error: 'Il file non è un JSON valido.' }
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return {
      set: null,
      error: 'Il file deve contenere un oggetto con "name", "timer_seconds" e "questions".',
    }
  }
  const o = data as Record<string, unknown>
  const name =
    typeof o.name === 'string' && o.name.trim() ? o.name.trim() : 'Set importato'

  let timerSeconds = 180
  if (o.timer_seconds !== undefined) {
    if (
      typeof o.timer_seconds !== 'number' ||
      !Number.isFinite(o.timer_seconds) ||
      o.timer_seconds < 30 ||
      o.timer_seconds > 900
    ) {
      return {
        set: null,
        error: 'Il campo "timer_seconds" deve essere un numero tra 30 e 900 secondi.',
      }
    }
    timerSeconds = Math.round(o.timer_seconds)
  }

  if (!Array.isArray(o.questions)) {
    return {
      set: null,
      error: 'Il campo "questions" deve essere una lista di 21 domande.',
    }
  }
  if (o.questions.length !== LETTERS.length) {
    return {
      set: null,
      error: `Il file contiene ${o.questions.length} domande: ne servono esattamente 21, una per lettera.`,
    }
  }

  const questions: SetFileData['questions'] = []
  for (let i = 0; i < LETTERS.length; i++) {
    const expected = LETTERS[i]
    const q = o.questions[i] as Record<string, unknown> | null
    if (!q || typeof q !== 'object') {
      return { set: null, error: `La domanda numero ${i + 1} non è valida.` }
    }
    if (q.letter !== expected) {
      return {
        set: null,
        error: `La domanda numero ${i + 1} deve essere per la lettera ${expected}, non "${String(q.letter ?? '')}".`,
      }
    }
    if (typeof q.definition !== 'string' || !q.definition.trim()) {
      return { set: null, error: `Manca la definizione per la lettera ${expected}.` }
    }
    if (typeof q.answer !== 'string' || !q.answer.trim()) {
      return { set: null, error: `Manca la risposta per la lettera ${expected}.` }
    }
    questions.push({
      letter: expected,
      definition: q.definition.trim(),
      answer: q.answer.trim(),
    })
  }

  return { set: { name, timerSeconds, questions }, error: null }
}
