export function SegmentedBar({
  total,
  completed,
  color = '#FFFFFF',
  emptyColor = 'rgba(255,255,255,0.32)',
  height = 5,
}: {
  total: number
  completed: number
  color?: string
  emptyColor?: string
  height?: number
}) {
  if (total <= 0) return null
  return (
    <div
      className="flex w-full"
      style={{ gap: 3 }}
      role="img"
      aria-label={`${completed} of ${total} tasks complete`}
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className="flex-1"
          style={{
            height,
            borderRadius: 3,
            background: i < completed ? color : emptyColor,
            transition: 'background 200ms ease-out',
          }}
        />
      ))}
    </div>
  )
}
