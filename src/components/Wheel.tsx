import { LETTERS, type LetterStatus } from '../game/types'
import WebcamView from './WebcamView'

const STATUS_STYLES: Record<LetterStatus, { fill: string; text: string; ring?: string }> = {
  pending: { fill: '#3f3f46', text: '#d4d4d8' },
  current: { fill: '#fbbf24', text: '#18181b', ring: '#fde68a' },
  correct: { fill: '#22c55e', text: '#052e16' },
  wrong: { fill: '#ef4444', text: '#450a0a' },
  passed: { fill: '#eab308', text: '#422006' },
}

interface WheelProps {
  letterStates: Record<string, LetterStatus>
}

/**
 * Ruota finale: le 21 lettere disposte in cerchio, al centro il video reale
 * della webcam del concorrente (inquadratura fissa), ritagliato in cerchio.
 * Il cerchio del video (64% della larghezza) resta dentro l'anello interno
 * della ruota (raggio 218 su 640, cioè ~68% di diametro).
 */
export default function Wheel({ letterStates }: WheelProps) {
  const size = 640
  const cx = size / 2
  const cy = size / 2
  const radius = 262
  const letterRadius = 30

  return (
    <div className="relative w-full max-w-[640px]">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-auto w-full"
        role="img"
        aria-label="Ruota finale di Passaparola"
      >
      <circle cx={cx} cy={cy} r={radius + letterRadius + 8} fill="#18181b" stroke="#3f3f46" strokeWidth="2" />
      <circle cx={cx} cy={cy} r={radius - letterRadius - 14} fill="none" stroke="#27272a" strokeWidth="2" />

      {LETTERS.map((letter, i) => {
        const angle = (i / LETTERS.length) * Math.PI * 2 - Math.PI / 2
        const x = cx + radius * Math.cos(angle)
        const y = cy + radius * Math.sin(angle)
        const status = letterStates[letter] ?? 'pending'
        const style = STATUS_STYLES[status]
        return (
          <g key={letter}>
            {status === 'current' && (
              <circle cx={x} cy={y} r={letterRadius + 7} fill="none" stroke={style.ring} strokeWidth="3" />
            )}
            <circle cx={x} cy={y} r={letterRadius} fill={style.fill} stroke="#0a0a12" strokeWidth="2" />
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="26"
              fontWeight="800"
              fill={style.text}
            >
              {letter}
            </text>
          </g>
        )
      })}

    </svg>

      {/* Centro della ruota: video reale della webcam, ritagliato in cerchio. */}
      <div className="absolute left-1/2 top-1/2 aspect-square w-[64%] -translate-x-1/2 -translate-y-1/2">
        <WebcamView />
      </div>
    </div>
  )
}
