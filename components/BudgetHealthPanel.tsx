import { UsageSummary } from '@/lib/anthropic-usage'
import { CreditInfo } from '@/lib/mock-data'

type Props = {
  healthScore: number | null
  creditInfo: CreditInfo | null
  summary: UsageSummary | null
  loading: boolean
}

function scoreColor(score: number) {
  if (score >= 75) return 'var(--color-success)'
  if (score >= 50) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

function scoreLabel(score: number) {
  if (score >= 75) return 'Healthy'
  if (score >= 50) return 'Moderate risk'
  return 'At risk'
}

export default function BudgetHealthPanel({ healthScore, creditInfo, summary, loading }: Props) {
  const runway = summary && creditInfo
    ? summary.avgCostPerDay > 0
      ? Math.round(creditInfo.creditBalanceUSD / summary.avgCostPerDay)
      : null
    : null

  const projected = summary ? summary.avgCostPerDay * 30 : null

  return (
    <div
      className="rounded p-5 flex flex-col gap-4"
      style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
    >
      <h2 className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
        Budget health
      </h2>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-5 animate-pulse rounded" style={{ background: 'var(--color-border)' }} />
          ))}
        </div>
      ) : healthScore !== null ? (
        <>
          {/* Score */}
          <div className="flex items-end gap-3">
            <span className="num" style={{ fontSize: 40, fontWeight: 700, lineHeight: 1, color: scoreColor(healthScore) }}>
              {healthScore}
            </span>
            <div className="pb-1">
              <div className="text-xs font-medium" style={{ color: scoreColor(healthScore) }}>
                {scoreLabel(healthScore)}
              </div>
              <div className="text-xs" style={{ color: 'var(--color-muted)' }}>out of 100</div>
            </div>
          </div>

          {/* Score bar */}
          <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--color-border)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${healthScore}%`, background: scoreColor(healthScore) }}
            />
          </div>

          {/* Metrics */}
          <div className="space-y-2 text-sm">
            {creditInfo && (
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-muted)' }}>Credit balance</span>
                <span className="num font-medium" style={{ color: 'var(--color-text)' }}>
                  ${creditInfo.creditBalanceUSD.toFixed(2)}
                </span>
              </div>
            )}
            {runway !== null && (
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-muted)' }}>Est. runway</span>
                <span className="num font-medium" style={{ color: runway < 14 ? 'var(--color-danger)' : 'var(--color-text)' }}>
                  {runway} days
                </span>
              </div>
            )}
            {projected !== null && creditInfo && (
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-muted)' }}>30-day projection</span>
                <span
                  className="num font-medium"
                  style={{ color: projected > creditInfo.monthlyBudgetUSD ? 'var(--color-danger)' : 'var(--color-text)' }}
                >
                  ${projected.toFixed(2)}
                </span>
              </div>
            )}
            {creditInfo && (
              <div className="flex justify-between">
                <span style={{ color: 'var(--color-muted)' }}>Plan limit</span>
                <span className="num font-medium" style={{ color: 'var(--color-text)' }}>
                  ${creditInfo.monthlyBudgetUSD}
                </span>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  )
}
