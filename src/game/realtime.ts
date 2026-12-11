import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { PersistedGameState } from './sharedState'

/**
 * Sincronizzazione in tempo reale tra dispositivi diversi (telefono del
 * conduttore ↔ schermo) via Supabase Realtime Broadcast, canale fisso
 * `passaparola-room` (una sola partita alla volta).
 *
 * - Ogni cambio di stato viene trasmesso per intero (evento `state`).
 * - Quando un client si collega, chiede lo stato corrente (`request-state`):
 *   un client già collegato glielo rimanda (`state`). Vince lo stato con
 *   `updatedAt` più recente.
 * - Il timer usa una scadenza assoluta (deadlineMs), quindi ogni client
 *   calcola i secondi rimasti da solo: non serve trasmettere ogni secondo.
 * - localStorage resta la cache locale all'avvio; l'evento `storage` tra
 *   schede dello stesso browser resta come fallback.
 */

export const ROOM_CHANNEL = 'passaparola-room'

type StatusListener = (online: boolean) => void
type StateListener = (state: PersistedGameState) => void

export interface RoomConnection {
  online: boolean
  broadcastState: (state: PersistedGameState) => void
  unsubscribe: () => void
}

function isValidState(value: unknown): value is PersistedGameState {
  if (typeof value !== 'object' || value === null) return false
  const o = value as Record<string, unknown>
  return (
    typeof o.status === 'string' &&
    typeof o.letterStates === 'object' &&
    o.letterStates !== null &&
    Array.isArray(o.queue) &&
    Array.isArray(o.passedQueue) &&
    typeof o.updatedAt === 'number'
  )
}

export function connectRoom(
  getCurrentState: () => PersistedGameState,
  onRemoteState: StateListener,
  onStatus: StatusListener,
): RoomConnection {
  let online = false
  let channel: RealtimeChannel | null = null
  let closed = false

  const setOnline = (value: boolean) => {
    if (online === value) return
    online = value
    onStatus(value)
  }

  const broadcastState = (state: PersistedGameState) => {
    if (!channel || !online) return
    void channel.send({
      type: 'broadcast',
      event: 'state',
      payload: state,
    })
  }

  const requestState = () => {
    if (!channel || !online) return
    void channel.send({ type: 'broadcast', event: 'request-state', payload: {} })
  }

  channel = supabase
    .channel(ROOM_CHANNEL)
    .on('broadcast', { event: 'state' }, ({ payload }) => {
      if (isValidState(payload)) onRemoteState(payload)
    })
    .on('broadcast', { event: 'request-state' }, () => {
      // Qualcuno si è appena collegato: rimandiamogli lo stato corrente.
      broadcastState(getCurrentState())
    })
    .subscribe((status) => {
      if (closed) return
      if (status === 'SUBSCRIBED') {
        setOnline(true)
        // Chiedi lo stato a chi è già collegato (se c'è).
        window.setTimeout(requestState, 300)
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setOnline(false)
      } else if (status === 'CLOSED') {
        setOnline(false)
      }
    })

  // Se dopo 8 secondi non siamo ancora SUBSCRIBED, consideriamoci offline.
  const watchdog = window.setTimeout(() => {
    if (!closed && !online) setOnline(false)
  }, 8000)

  return {
    get online() {
      return online
    },
    broadcastState,
    unsubscribe: () => {
      closed = true
      window.clearTimeout(watchdog)
      if (channel) void supabase.removeChannel(channel)
      channel = null
    },
  }
}
