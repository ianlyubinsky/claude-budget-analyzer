'use client'

import { useState } from 'react'
import { ModelBreakdown } from '@/lib/anthropic-usage'

type SortKey = 'costUSD' | 'inputTokens' | 'outputTokens' | 'pct' | 'cacheReadTokens'

function fmtTokens(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return n.toLocaleString()
}

function cacheHitRate(m: ModelBreakdown) {
  const total = m.inputTokens + m.cacheReadTokens + m.cacheWriteTokens
  return total > 0 ? (m.cacheReadTokens / total) * 100 : 0
}

type Props = { byModel: ModelBreakdown[] }

export default function ModelTable({ byModel }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('costUSD')
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')

  const sorted = [...byModel].sort((a, b) => {
    const av = sortKey === 'cacheReadTokens' ? cacheHitRate(a) : a[sortKey]
    const bv = sortKey === 'cacheReadTokens' ? cacheHitRate(b) : b[sortKey]
    return sortDir === 'desc' ? bv - av : av - bv
  })

  function handleSort(k: SortKey) {
    if (k === sortKey) setDir(d => d === 'desc' ? 'asc' : 'desc')
    else { setSortKey(k); setSortDir('desc') }
  }

  function setDir(fn: (d: 'desc' | 'asc') => 'desc' | 'asc') {
    setSortDir(fn(sortDir))
  }

  const colHead = (label: string, key: SortKey) => (
    <th
      className="text-left text-xs font-medium uppercase tracking-wide py-2 pr-4 cursor-pointer select-none whitespace-nowrap"
      style={{ color: sortKey === key ? 'var(--color-accent)' : 'var(--color-muted)' }}
      onClick={() => handleSort(key)}
    >
      {label} {sortKey === key ? (sortDir === 'desc' ? '↓' : '↑') : ''}
    </th>
  )

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
            <th className="text-left text-xs font-medium uppercase tracking-wide py-2 pr-4" style={{ color: 'var(--color-muted)' }}>
              Model
            </th>
            {colHead('Cost', 'costUSD')}
            {colHead('Share', 'pct')}
            {colHead('Input tokens', 'inputTokens')}
            {colHead('Output tokens', 'outputTokens')}
            {colHead('Cache hit %', 'cacheReadTokens')}
          </tr>
        </thead>
        <tbody>
          {sorted.map((m, i) => (
            <tr
              key={m.model}
              style={{ borderBottom: i < sorted.length - 1 ? '1px solid var(--color-border)' : undefined }}
            >
              <td className="py-2 pr-4 font-medium" style={{ color: 'var(--color-text)' }}>
                {m.displayName}
              </td>
              <td className="py-2 pr-4 num" style={{ color: 'var(--color-text)' }}>
                ${m.costUSD.toFixed(2)}
              </td>
              <td className="py-2 pr-4">
                <div className="flex items-center gap-2">
                  <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--color-border)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${m.pct}%`, background: 'var(--color-accent)' }}
                    />
                  </div>
                  <span className="num text-xs" style={{ color: 'var(--color-muted)' }}>
                    {m.pct.toFixed(0)}%
                  </span>
                </div>
              </td>
              <td className="py-2 pr-4 num" style={{ color: 'var(--color-muted)' }}>
                {fmtTokens(m.inputTokens)}
              </td>
              <td className="py-2 pr-4 num" style={{ color: 'var(--color-muted)' }}>
                {fmtTokens(m.outputTokens)}
              </td>
              <td className="py-2 pr-4 num" style={{ color: cacheHitRate(m) > 20 ? 'var(--color-success)' : 'var(--color-muted)' }}>
                {cacheHitRate(m).toFixed(0)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
