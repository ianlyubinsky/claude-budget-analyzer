import { Recommendation, RecommendationSeverity } from '@/lib/recommendations'

const SEVERITY_STYLES: Record<RecommendationSeverity, { bg: string; color: string; label: string }> = {
  critical: { bg: '#FEF2F2', color: '#DC2626', label: 'Critical' },
  warning:  { bg: '#FFFBEB', color: '#D97706', label: 'Warning'  },
  info:     { bg: 'var(--color-accent-light)', color: 'var(--color-accent)', label: 'Tip' },
}

const CATEGORY_ICON: Record<Recommendation['category'], string> = {
  'model-switch': '⇄',
  'caching':      '⚡',
  'budget':       '💰',
  'batching':     '📦',
  'efficiency':   '📈',
}

type Props = {
  recommendations: Recommendation[]
  loading: boolean
}

export default function RecommendationsPanel({ recommendations, loading }: Props) {
  return (
    <div
      className="rounded p-5 flex flex-col gap-4"
      style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
    >
      <h2 className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
        Budget recommendations
      </h2>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-16 animate-pulse rounded" style={{ background: 'var(--color-border)' }} />
          ))}
        </div>
      ) : recommendations.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
          No recommendations at this time. Your usage looks optimal.
        </p>
      ) : (
        <div className="space-y-3">
          {recommendations.map(rec => {
            const style = SEVERITY_STYLES[rec.severity]
            return (
              <div
                key={rec.id}
                className="rounded p-3"
                style={{ background: style.bg, border: `1px solid ${style.color}22` }}
              >
                <div className="flex items-start gap-2">
                  <span className="text-base mt-0.5 select-none">{CATEGORY_ICON[rec.category]}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                        {rec.title}
                      </span>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded font-medium"
                        style={{ background: style.color + '20', color: style.color }}
                      >
                        {style.label}
                      </span>
                    </div>
                    <p className="text-xs mt-1 leading-5" style={{ color: 'var(--color-muted)' }}>
                      {rec.description}
                    </p>
                    {rec.estimatedSavingsUSD !== undefined && (
                      <p className="text-xs mt-1 font-medium num" style={{ color: 'var(--color-success)' }}>
                        Est. savings: ${rec.estimatedSavingsUSD.toFixed(2)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
