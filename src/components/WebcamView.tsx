import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Webcam del concorrente, al centro della ruota (inquadratura FISSA, come
 * deciso con l'utente: la ruota non segue il concorrente se si muove).
 *
 * PRIVACY: il video resta SOLO in locale, nel browser del dispositivo che
 * mostra lo schermo. Non viene mai caricato, registrato o trasmesso da
 * nessuna parte: getUserMedia lavora interamente sul dispositivo.
 *
 * - L'avvio è esplicito (pulsante "Attiva webcam"): i browser richiedono
 *   un gesto dell'utente per la fotocamera, quindi non parte da solo.
 * - Fotocamera frontale di default (`facingMode: 'user'`), con effetto
 *   specchio, così il concorrente si vede come allo specchio.
 * - Lo stream viene fermato correttamente quando la webcam viene spenta
 *   o la vista viene chiusa (stop di tutte le tracce).
 * - Se la fotocamera si disconnette mentre è attiva, si torna allo stato
 *   iniziale con possibilità di riprovare.
 */

type WebcamStatus = 'idle' | 'requesting' | 'active' | 'error'

export default function WebcamView() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [status, setStatus] = useState<WebcamStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Questo browser non supporta l’accesso alla fotocamera.')
      setStatus('error')
      return
    }
    setStatus('requesting')
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play()
      }
      // Se la fotocamera viene disattivata o scollegata, torna allo stato
      // iniziale: il segnaposto con il pulsante per riattivarla.
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopStream()
        setStatus('idle')
        setError(null)
      })
      setStatus('active')
    } catch (e) {
      stopStream()
      const name = e instanceof DOMException ? e.name : ''
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError(
          'Permesso negato: consenti l’uso della fotocamera dalle impostazioni del browser, poi riprova.',
        )
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setError('Nessuna fotocamera trovata su questo dispositivo.')
      } else {
        setError('Impossibile avviare la fotocamera. Riprova.')
      }
      setStatus('error')
    }
  }, [stopStream])

  const stop = useCallback(() => {
    stopStream()
    setStatus('idle')
    setError(null)
  }, [stopStream])

  // Ferma lo stream quando la vista viene chiusa.
  useEffect(() => () => stopStream(), [stopStream])

  return (
    <div className="relative h-full w-full overflow-hidden rounded-full bg-zinc-950 ring-2 ring-zinc-700">
      {/* Il <video> resta sempre montato (nascosto quando non attivo) così
          il ref è disponibile quando lo stream viene assegnato. */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`h-full w-full object-cover [transform:scaleX(-1)] ${
          status === 'active' ? 'block' : 'hidden'
        }`}
        aria-label="Video della webcam del concorrente"
      />

      {status === 'active' && (
        <>
          {/* Guida di inquadratura: ovale leggero per posizionarsi al centro. */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-[88%] w-[68%] rounded-[50%] border-2 border-dashed border-white/40" />
          </div>
          <p className="pointer-events-none absolute inset-x-0 top-3 text-center text-xs font-bold uppercase tracking-wide text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            Mettiti al centro
          </p>
          <button
            type="button"
            onClick={stop}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/30 hover:bg-black/90"
          >
            Spegni webcam
          </button>
        </>
      )}

      {status === 'idle' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
          <span className="text-3xl" aria-hidden="true">
            🎥
          </span>
          <p className="text-sm font-bold text-zinc-300">Webcam del concorrente</p>
          <p className="text-xs text-zinc-500">inquadratura fissa</p>
          <button
            type="button"
            onClick={start}
            className="mt-1 rounded-full bg-amber-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-amber-300"
          >
            Attiva webcam
          </button>
        </div>
      )}

      {status === 'requesting' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
          <span className="text-3xl" aria-hidden="true">
            🎥
          </span>
          <p className="text-sm font-bold text-zinc-300">Avvio della fotocamera…</p>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
          <span className="text-3xl" aria-hidden="true">
            🚫
          </span>
          <p className="text-sm font-bold text-red-300">Fotocamera non disponibile</p>
          <p className="text-xs leading-relaxed text-zinc-400">{error}</p>
          <button
            type="button"
            onClick={start}
            className="mt-1 rounded-full bg-amber-400 px-5 py-2 text-sm font-bold text-zinc-950 hover:bg-amber-300"
          >
            Riprova
          </button>
        </div>
      )}
    </div>
  )
}
