'use client'

import { useEffect, useState, useCallback } from 'react'
import { UsageSummary, UsageRecord } from '@/lib/anthropic-usage'
import { Recommendation } from '@/lib/recommendations'
import { ScheduledTask, CreditInfo } from '@/lib/mock-data'
import SpendChart from '@/components/SpendChart'
import ModelTable from '@/components/ModelTable'
import StatCard from '@/components/StatCard'
import SourceChart from '@/components/SourceChart'
import ScheduledTasksPanel from '@/components/ScheduledTasksPanel'
import RecommendationsPanel from '@/components/RecommendationsPanel'
import BudgetHealthPanel from '@/components/BudgetHealthPanel'

type DashboardData = {
  summary: UsageSummary
  records: UsageRecord[]
  creditInfo: CreditInfo
  scheduledTasks: ScheduledTask[]
  recommendations: Recommendation[]
  healthScore: number
  isMock: boolean
  fetchedAt: string
}

type Days = '7' | '30' | '90' | 'all'

const DAY_LABELS: Record<Days, string> = {
  '7': 'Last 7d',
  '30': 'Last 30d',
  '90': 'Last 90d',
  'all': 'All Time',
}

function fmt(n: number, decimals = 2) {
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

function fmtTokens(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return n.toLocaleString()
}

export default function Dashboard() {
  const [days, setDays] = useState<Days>('30')
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (d: Days) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/usage?days=${d}`)
      if (!res.ok) {
        const body = await res.json()
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }
      setData(await res.json())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(days) }, [days, load])

  const summary = data?.summary

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-bg)' }}>

      {/* Top nav */}
      <header
        className="sticky top-0 z-20 flex items-center justify-between px-6 h-14 border-b"
        style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold tracking-tight" style={{ color: 'var(--color-text)' }}>
            Claude Budget Analyzer
          </span>
          {data?.creditInfo && (
            <span
              className="text-xs px-2 py-0.5 rounded font-medium"
              style={{ background: 'var(--color-accent-light)', color: 'var(--color-accent)' }}
            >
              {data.creditInfo.planName}
            </span>
          )}
          {data?.isMock && (
            <span
              className="text-xs px-2 py-0.5 rounded"
              style={{ background: '#F5F5F4', color: 'var(--color-muted)' }}
            >
              Mock data
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {(Object.keys(DAY_LABELS) as Days[]).map(d => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className="text-xs px-3 py-1 rounded transition-colors cursor-pointer"
              style={d === days
                ? { background: 'var(--color-accent)', color: '#fff' }
                : { color: 'var(--color-muted)' }
              }
            >
              {DAY_LABELS[d]}
            </button>
          ))}
        </div>

        <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
          {data
            ? `Updated ${new Date(data.fetchedAt).toLocaleTimeString()}`
            : loading ? 'Loading…' : ''}
        </div>
      </header>

      {/* Error */}
      {error && (
        <div className="mx-6 mt-4 px-4 py-3 rounded text-sm" style={{ background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA' }}>
          {error}
        </div>
      )}

      <main className="px-6 py-6 space-y-6 max-w-screen-xl mx-auto">

        {/* Section 1: Command Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard
            label="Total Spend"
            value={summary ? `$${fmt(summary.totalSpend)}` : '—'}
            sub={`${DAY_LABELS[days]}`}
            loading={loading}
          />
          <StatCard
            label="Credit Balance"
            value={data ? `$${fmt(data.creditInfo.creditBalanceUSD)}` : '—'}
            sub={data?.creditInfo.planName ?? ''}
            loading={loading}
          />
          <StatCard
            label="Tokens Used"
            value={summary ? fmtTokens(summary.totalInputTokens + summary.totalOutputTokens) : '—'}
            sub="input + output"
            loading={loading}
          />
          <StatCard
            label="Plan Limit"
            value={data ? `$${data.creditInfo.monthlyBudgetUSD}` : '—'}
            sub={summary ? `$${fmt(summary.avgCostPerDay * 30)}/mo projected` : ''}
            loading={loading}
            highlight={
              summary && data
                ? summary.avgCostPerDay * 30 > data.creditInfo.monthlyBudgetUSD
                  ? 'danger'
                  : undefined
                : undefined
            }
          />
          <StatCard
            label="Avg Cost / Day"
            value={summary ? `$${fmt(summary.avgCostPerDay)}` : '—'}
            sub={`over ${DAY_LABELS[days]}`}
            loading={loading}
          />
        </section>

        {/* Section 2: Spend Chart + Budget Health */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded p-5" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>
            <h2 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-text)' }}>
              Spend over time
            </h2>
            {loading
              ? <div className="h-48 animate-pulse rounded" style={{ background: 'var(--color-border)' }} />
              : summary
                ? <SpendChart byDate={summary.byDate} byModel={summary.byModel} />
                : null
            }
          </div>
          <BudgetHealthPanel
            healthScore={data?.healthScore ?? null}
            creditInfo={data?.creditInfo ?? null}
            summary={summary ?? null}
            loading={loading}
          />
        </section>

        {/* Section 3: Usage by Project */}
        <section className="rounded p-5" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>
          <h2 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-text)' }}>
            Usage by project
          </h2>
          {loading
            ? <div className="h-40 animate-pulse rounded" style={{ background: 'var(--color-border)' }} />
            : data
              ? <SourceChart records={data.records} />
              : null
          }
        </section>

        {/* Section 4: Model Efficiency Table */}
        <section className="rounded p-5" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>
          <h2 className="text-sm font-semibold mb-4" style={{ color: 'var(--color-text)' }}>
            Model efficiency
          </h2>
          {loading
            ? <div className="h-32 animate-pulse rounded" style={{ background: 'var(--color-border)' }} />
            : summary
              ? <ModelTable byModel={summary.byModel} />
              : null
          }
        </section>

        {/* Sections 5 + 6: Scheduled Tasks + Recommendations */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ScheduledTasksPanel tasks={data?.scheduledTasks ?? []} loading={loading} />
          <RecommendationsPanel recommendations={data?.recommendations ?? []} loading={loading} />
        </section>

      </main>
    </div>
  )
}
