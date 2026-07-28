import { DAY_LETTERS, WEEKDAYS_SHORT } from '../lib/date'

export function DayOfWeekPicker({
  value,
  onChange,
}: {
  value: number[]
  onChange: (days: number[]) => void
}) {
  return (
    <div className="flex" style={{ gap: 4 }}>
      {DAY_LETTERS.map((letter, day) => {
        const on = value.includes(day)
        return (
          <button
            key={day}
            type="button"
            aria-pressed={on}
            aria-label={WEEKDAYS_SHORT[day]}
            onClick={() => onChange(on ? value.filter((d) => d !== day) : [...value, day].sort((a, b) => a - b))}
            className="font-num grid place-items-center font-medium"
            style={{
              width: 20,
              height: 20,
              borderRadius: 6,
              fontSize: 10,
              background: on ? 'var(--ember)' : 'var(--paper)',
              color: on ? '#fff' : 'var(--muted-soft)',
              border: `1px solid ${on ? 'var(--ember)' : 'var(--hairline)'}`,
              transition: 'all 200ms ease-out',
            }}
          >
            {letter}
          </button>
        )
      })}
    </div>
  )
}
