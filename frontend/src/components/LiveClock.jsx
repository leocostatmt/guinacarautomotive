import { useState, useEffect } from 'react'
import { FaClock } from 'react-icons/fa'

const TIME_ZONE = 'America/Sao_Paulo'

function formatClockParts(now) {
  try {
    const weekday = now
      .toLocaleDateString('pt-BR', { timeZone: TIME_ZONE, weekday: 'short' })
      .replace('.', '')
    const date = now.toLocaleDateString('pt-BR', {
      timeZone: TIME_ZONE,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
    const time = now.toLocaleTimeString('pt-BR', {
      timeZone: TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
    return { weekday, date, time }
  } catch {
    return {
      weekday: '',
      date: now.toLocaleDateString('pt-BR'),
      time: now.toLocaleTimeString('pt-BR'),
    }
  }
}

export default function LiveClock({ compact = false }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const { weekday, date, time } = formatClockParts(now)

  return (
    <div
      className="mono"
      title="Data e horário oficial de Brasília (atualizado a cada segundo)"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: compact ? 6 : 8,
        padding: compact ? '4px 10px' : '6px 12px',
        borderRadius: 6,
        border: '1px solid var(--line)',
        background: 'var(--surface-2)',
        fontSize: compact ? '0.72rem' : '0.78rem',
        color: '#e4e4e7',
        whiteSpace: 'nowrap',
      }}
    >
      <FaClock style={{ color: 'var(--red)', flexShrink: 0 }} />
      <span style={{ color: 'var(--gray)', textTransform: 'capitalize' }}>
        {weekday ? `${weekday}, ` : ''}{date}
      </span>
      <strong style={{ color: '#fff', fontSize: compact ? '0.8rem' : '0.88rem', letterSpacing: '0.04em' }}>
        {time}
      </strong>
    </div>
  )
}
