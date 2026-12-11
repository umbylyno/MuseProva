// Le 21 lettere dell'alfabeto italiano usate nella ruota finale di Passaparola
// (senza J, K, W, X, Y).
export const LETTERS: string[] = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'Z',
]

export type LetterStatus =
  | 'pending' // in attesa
  | 'current' // lettera corrente
  | 'correct' // indovinata (verde)
  | 'wrong' // sbagliata (rossa)
  | 'passed' // passaparola (giallo)

export type GameStatus = 'idle' | 'playing' | 'paused' | 'finished' | 'timeout'

export interface Question {
  letter: string
  definition: string
  answer: string
}

export interface QuestionSet {
  id: string
  name: string
  createdAt: string
  /** Durata del timer della partita in secondi (configurabile dall'admin). */
  timerSeconds: number
  questions: Question[]
}

export type LetterResult = 'correct' | 'wrong' | 'passed'
