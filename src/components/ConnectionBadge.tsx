/**
 * Badge di connessione Supabase: verde quando il canale Realtime è
 * collegato (sync tra dispositivi attiva), ambra quando il gioco va in
 * locale perché Supabase non è raggiungibile.
 */
export default function ConnectionBadge({ online }: { online: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${
        online
          ? 'bg-green-950 text-green-300 ring-green-800'
          : 'bg-yellow-950 text-yellow-200 ring-yellow-800'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${online ? 'bg-green-400' : 'bg-yellow-400'}`}
      />
      {online ? 'Collegato — sync attiva' : 'Solo locale — Supabase non raggiungibile'}
    </span>
  )
}
