# MuseProva — Passaparola, Ruota Finale

Webapp che riproduce la ruota finale di Passaparola, pubblicata su GitHub Pages:
https://umbylyno.github.io/MuseProva/

## Come funziona

- **Display** (`#/display`): ruota con le 21 lettere dell'alfabeto italiano e
  video reale della webcam del concorrente al centro, ritagliato in cerchio
  (inquadratura fissa, con guida di posizionamento). Il video resta solo in
  locale e non viene mai caricato o trasmesso.
- **Conduttore** (`#/host`): console del conduttore sul telefono con nome del
  concorrente, domanda corrente, risposta corretta, pulsanti verde / rosso /
  giallo, correzione degli errori, pausa e reset. Timer in conto alla
  rovescia (durata configurabile per set, default 180 secondi) e popup di
  fine partita con statistiche. Sincronizzato in tempo reale con il Display
  via Supabase Realtime, anche su dispositivi diversi; se Supabase non è
  raggiungibile il gioco continua in locale. Suoni sintetizzati con WebAudio
  (silenzabili).
- **Admin** (`#/admin`): crea e modifica i set di domande e la durata del
  timer di ogni set, con import/export JSON dei set. I set vivono sulla
  tabella Supabase `question_sets` (progetto dedicato `wydzugcdisvtzmbatrcx`);
  se Supabase non è raggiungibile si usano i set in localStorage.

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
3. Sincronizzazione in tempo reale e domande su Supabase (completata).
4. Webcam vera con inquadratura fissa (completata).
5. Suoni (WebAudio), nome del concorrente, popup di fine partita con
   statistiche e import/export JSON dei set in Admin (completata).
6. Extra: musica di sottofondo da quiz sintetizzata con WebAudio, che parte
   all'avvio della ruota e accompagna il gioco fino alla fine (completata).
   Si può spegnere con il pulsante "Musica" su Display e Host.
