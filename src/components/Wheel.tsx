import { LETTERS, type LetterStatus } from '../game/types'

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
 * Ruota finale: le 21 lettere disposte in cerchio, al centro il riquadro
 * segnaposto per la webcam del concorrente (la webcam vera arriva in fase 4).
 */
export default function Wheel({ letterStates }: WheelProps) {
  const size = 640
  const cx = size / 2
  const cy = size / 2
  const radius = 262
  const letterRadius = 30

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-auto w-full max-w-[640px]"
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

      {/* Riquadro centrale: segnaposto webcam (fase 4) */}
      <g>
        <rect x={cx - 130} y={cy - 92} width={260} height={184} rx={16} fill="#0a0a12" stroke="#52525b" strokeWidth="2" strokeDasharray="8 6" />
        <text x={cx} y={cy - 18} textAnchor="middle" fontSize="34" fill="#71717a">
          &#127909;
        </text>
        <text x={cx} y={cy + 22} textAnchor="middle" fontSize="17" fontWeight="700" fill="#a1a1aa">
          Webcam del concorrente
        </text>
        <text x={cx} y={cy + 48} textAnchor="middle" fontSize="13" fill="#71717a">
          inquadratura fissa — arriva in fase 4
        </text>
      </g>
    </svg>
  )
}
