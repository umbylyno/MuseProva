import type { QuestionSet } from './types'
import { LETTERS } from './types'

// Set di esempio precaricato: cultura generale, una domanda per lettera.
// Ogni risposta è una sola parola che inizia con la lettera della domanda.
export const EXAMPLE_SET: QuestionSet = {
  id: 'esempio-cultura-generale',
  name: 'Cultura generale — Esempio',
  createdAt: new Date().toISOString(),
  timerSeconds: 180,
  questions: [
    { letter: 'A', definition: 'Il continente dove si trova l\u2019Egitto', answer: 'Africa' },
    { letter: 'B', definition: 'La citt\u00e0 italiana famosa per le due torri', answer: 'Bologna' },
    { letter: 'C', definition: 'Lo strumento con sei corde suonato da Umberto', answer: 'Chitarra' },
    { letter: 'D', definition: 'Il fiume che attraversa Vienna', answer: 'Danubio' },
    { letter: 'E', definition: 'Il continente dove si trova l\u2019Italia', answer: 'Europa' },
    { letter: 'F', definition: 'Il capoluogo della Toscana', answer: 'Firenze' },
    { letter: 'G', definition: 'Il capoluogo della Liguria', answer: 'Genova' },
    { letter: 'H', definition: 'Lo sport sul ghiaccio con il disco', answer: 'Hockey' },
    { letter: 'I', definition: 'La lingua ufficiale dell\u2019Italia', answer: 'Italiano' },
    { letter: 'L', definition: 'Il satellite naturale della Terra', answer: 'Luna' },
    { letter: 'M', definition: 'Il pianeta rosso', answer: 'Marte' },
    { letter: 'N', definition: 'Il capoluogo della Campania', answer: 'Napoli' },
    { letter: 'O', definition: 'Il metallo prezioso di colore giallo', answer: 'Oro' },
    { letter: 'P', definition: 'La capitale della Francia', answer: 'Parigi' },
    { letter: 'Q', definition: 'Il numero dopo il tre', answer: 'Quattro' },
    { letter: 'R', definition: 'La capitale d\u2019Italia', answer: 'Roma' },
    { letter: 'S', definition: 'Il pi\u00f9 grande deserto caldo del mondo', answer: 'Sahara' },
    { letter: 'T', definition: 'Il mare che bagna Napoli', answer: 'Tirreno' },
    { letter: 'U', definition: 'Lo strumento a quattro corde originario delle Hawaii', answer: 'Ukulele' },
    { letter: 'V', definition: 'La citt\u00e0 dei canali in Italia', answer: 'Venezia' },
    { letter: 'Z', definition: 'L\u2019animale a strisce bianche e nere', answer: 'Zebra' },
  ],
}

export function assertExampleSetComplete(): boolean {
  return (
    EXAMPLE_SET.questions.length === LETTERS.length &&
    EXAMPLE_SET.questions.every(
      (q, i) => q.letter === LETTERS[i] && q.answer.length > 0,
    )
  )
}
