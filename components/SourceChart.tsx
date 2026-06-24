'use client'

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { UsageRecord } from '@/lib/anthropic-usage'

type Props = { records: UsageRecord[] }

export default function SourceChart({ records }: Props) {
  const projectMap = new Map<string, number>()
  for (const r of records) {
    const key = r.project ?? 'default'
    projectMap.set(key, (projectMap.get(key) ?? 0) + r.costUSD)
  }

  const data = Array.from(projectMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, cost]) => ({ name, cost: parseFloat(cost.toFixed(2)) }))

  if (data.length === 0) {
    return (
      <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
        No project data available.
      </p>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={Math.max(120, data.length * 36)}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
        <XAxis
          type="number"
          tick={{ fontSize: 11, fill: 'var(--color-muted)', fontFamily: 'var(--font-mono)' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={v => `$${v.toFixed(2)}`}
        />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fontSize: 11, fill: 'var(--color-text)' }}
          tickLine={false}
          axisLine={false}
          width={130}
        />
        <Tooltip
          contentStyle={{
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '4px',
            fontSize: 12,
          }}
          formatter={(value) => [
            typeof value === 'number' ? `$${value.toFixed(2)}` : String(value),
            'Cost',
          ]}
        />
        <Bar dataKey="cost" fill="var(--color-accent)" radius={2} />
      </BarChart>
    </ResponsiveContainer>
  )
}
