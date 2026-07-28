import type { Quote } from '../types'
import { Icon } from './Icon'

export function QuoteCard({ quote }: { quote: Quote }) {
  return (
    <figure
      className="border bg-card"
      style={{ borderRadius: 20, borderColor: 'var(--hairline)', padding: '14px 15px' }}
    >
      <Icon name="quote" size={15} className="text-[color:var(--ember-lift)]" />
      <blockquote
        className="font-num"
        style={{ fontWeight: 500, fontSize: 14, lineHeight: 1.45, letterSpacing: '-0.01em', marginTop: 7 }}
      >
        {quote.text}
      </blockquote>
      <figcaption style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8 }}>
        {quote.author} <span style={{ color: 'var(--muted-soft)' }}>· {quote.source}</span>
      </figcaption>
    </figure>
  )
}
