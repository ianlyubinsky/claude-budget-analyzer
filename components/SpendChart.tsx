'use client'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { DailyAggregate, ModelBreakdown } from '@/lib/anthropic-usage'
import { format, parseISO } from 'date-fns'

const MODEL_COLORS: Record<string, string> = {
  'claude-opus-4-8':   '#5B6AF0',
  'claude-opus-4-7':   '#7B88F4',
  'claude-sonnet-4-6': '#22C55E',
  'claude-sonnet-4-5': '#4ADE80',
  'claude-haiku-4-5':  '#F59E0B',
  'claude-fable-5':    '#EF4444',
}

function getColor(model: string, idx: number): string {
  if (MODEL_COLORS[model]) return MODEL_COLORS[model]
  const fallbacks = ['#8B5CF6', '#EC4899', '#14B8A6', '#F97316']
  return fallbacks[idx % fallbacks.length]
}

type Props = {
  byDate: DailyAggregate[]
  byModel: ModelBreakdown[]
}

export default function SpendChart({ byDate, byModel }: Props) {
  const models = byModel.map(m => m.model)

  const chartData = byDate.map(d => {
    const row: Record<string, string | number> = {
      date: format(parseISO(d.date), 'MMM d'),
    }
    for (const m of models) {
      row[m] = parseFloat((d.byModel[m] ?? 0).toFixed(4))
    }
    return row
  })

  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={chartData} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: 'var(--color-muted)', fontFamily: 'var(--font-mono)' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={v => `$${v.toFixed(2)}`}
        />
        <Tooltip
          contentStyle={{
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '4px',
            fontSize: 12,
          }}
          formatter={(value, name) => [
            typeof value === 'number' ? `$${value.toFixed(4)}` : String(value),
            String(name).replace('claude-', '').replace(/-/g, ' '),
          ]}
        />
        <Legend
          wrapperStyle={{ fontSize: 11, color: 'var(--color-muted)', paddingTop: 8 }}
          formatter={name => name.replace('claude-', '').replace(/-/g, ' ')}
        />
        {models.map((m, i) => (
          <Area
            key={m}
            type="monotone"
            dataKey={m}
            stackId="1"
            stroke={getColor(m, i)}
            fill={getColor(m, i)}
            fillOpacity={0.6}
            strokeWidth={1.5}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
