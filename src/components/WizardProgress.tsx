export function WizardProgress({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex" style={{ gap: 4 }} role="img" aria-label={`Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className="flex-1"
          style={{
            height: 3,
            borderRadius: 999,
            background: i < step ? 'var(--ember)' : 'var(--hairline)',
            transition: 'background 200ms ease-out',
          }}
        />
      ))}
    </div>
  )
}
