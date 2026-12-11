# MuseProva — Passaparola, Ruota Finale

Webapp che riproduce la ruota finale di Passaparola, pubblicata su GitHub Pages:
https://umbylyno.github.io/MuseProva/

## Come funziona

- **Display** (`#/display`): ruota con le 21 lettere dell'alfabeto italiano e
  webcam del concorrente al centro (la webcam vera arriva in fase 4).
- **Conduttore** (`#/host`): console del conduttore sul telefono (controlli in
  arrivo con la fase 2).
- **Admin** (`#/admin`): crea e modifica i set di domande, salvati in
  localStorage (sincronizzazione via Supabase in arrivo con la fase 3).

## Sviluppo

```bash
npm install
npm run dev
npm run build
```

Stack: Vite + React + TypeScript + Tailwind CSS v4.

## Fasi

1. Scheletro, ruota statica, admin con set di esempio (questa fase).
2. Controlli del conduttore (verde / rosso / giallo, correzione errori).
3. Sincronizzazione in tempo reale e domande su Supabase.
4. Webcam vera con inquadratura fissa.
5. Timer, suoni e rifiniture.
