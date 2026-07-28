export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative shrink-0"
      style={{
        width: 38,
        height: 22,
        borderRadius: 999,
        background: checked ? 'var(--ember)' : 'var(--hairline-strong)',
        transition: 'background 200ms ease-out',
      }}
    >
      <span
        className="absolute bg-white"
        style={{
          width: 18,
          height: 18,
          borderRadius: 999,
          top: 2,
          left: checked ? 18 : 2,
          transition: 'left 200ms ease-out',
        }}
      />
    </button>
  )
}
