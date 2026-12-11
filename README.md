# MuseProva — Passaparola, Ruota Finale

Webapp che riproduce la ruota finale di Passaparola, pubblicata su GitHub Pages:
https://umbylyno.github.io/MuseProva/

## Come funziona

- **Display** (`#/display`): ruota con le 21 lettere dell'alfabeto italiano e
  webcam del concorrente al centro (la webcam vera arriva in fase 4).
- **Conduttore** (`#/host`): console del conduttore sul telefono con domanda
  corrente, risposta corretta, pulsanti verde / rosso / giallo, correzione
  degli errori, pausa e reset. Timer in conto alla rovescia (durata
  configurabile per set, default 180 secondi) con popup di tempo scaduto.
  Sincronizzato in tempo reale con il Display via Supabase Realtime, anche
  su dispositivi diversi; se Supabase non è raggiungibile il gioco continua
  in locale.
- **Admin** (`#/admin`): crea e modifica i set di domande e la durata del
  timer di ogni set. I set vivono sulla tabella Supabase `question_sets`
  (progetto dedicato `wydzugcdisvtzmbatrcx`); se Supabase non è
  raggiungibile si usano i set in localStorage.

## Sviluppo

```bash
npm install
npm run dev
npm run build
```

Stack: Vite + React + TypeScript + Tailwind CSS v4.

## Fasi

1. Scheletro, ruota statica, admin con set di esempio (completata).
2. Controlli del conduttore (verde / rosso / giallo, correzione errori) e timer
   con popup di tempo scaduto (completata).
3. Sincronizzazione in tempo reale e domande su Supabase (questa fase).
4. Webcam vera con inquadratura fissa.
5. Timer, suoni e rifiniture.
