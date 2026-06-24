'use client'

import { useState } from 'react'
import { ScheduledTask } from '@/lib/mock-data'
import { getModelDisplayName } from '@/lib/anthropic-usage'

function fmtTokens(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return n.toLocaleString()
}

type Props = {
  tasks: ScheduledTask[]
  loading: boolean
}

export default function ScheduledTasksPanel({ tasks, loading }: Props) {
  const [expanded, setExpanded] = useState(true)

  return (
    <div
      className="rounded"
      style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
    >
      <button
        className="w-full flex items-center justify-between p-5 cursor-pointer"
        onClick={() => setExpanded(e => !e)}
      >
        <h2 className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
          Scheduled & recurring tasks
        </h2>
        <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
          {expanded ? '▲' : '▼'}
        </span>
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-3">
          {loading ? (
            [1, 2, 3].map(i => (
              <div key={i} className="h-12 animate-pulse rounded" style={{ background: 'var(--color-border)' }} />
            ))
          ) : tasks.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>No scheduled tasks found.</p>
          ) : (
            tasks.map(task => (
              <div
                key={task.id}
                className="rounded p-3"
                style={{ border: '1px solid var(--color-border)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                      {task.name}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>
                      {task.schedule} · {getModelDisplayName(task.model)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="num text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                      ${task.estimatedMonthlyCost.toFixed(2)}<span className="text-xs font-normal" style={{ color: 'var(--color-muted)' }}>/mo</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-3 mt-2 text-xs num" style={{ color: 'var(--color-muted)' }}>
                  <span>↑ {fmtTokens(task.avgInputTokens)} in</span>
                  <span>↓ {fmtTokens(task.avgOutputTokens)} out</span>
                  <span className="ml-auto">{task.project}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
