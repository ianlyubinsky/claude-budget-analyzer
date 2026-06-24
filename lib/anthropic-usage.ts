import { format } from 'date-fns'
import { z } from 'zod'

// ─── Core Types ──────────────────────────────────────────────────────────────

export type UsageRecord = {
  date: string            // YYYY-MM-DD
  model: string
  inputTokens: number     // uncached input tokens
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  costUSD: number
  source: 'api' | 'mock' | 'csv'
  project?: string        // workspace name
}

export type DateRange = {
  startDate: Date
  endDate: Date
}

export type UsageSummary = {
  totalSpend: number
  totalInputTokens: number
  totalOutputTokens: number
  avgCostPerDay: number
  byModel: ModelBreakdown[]
  byDate: DailyAggregate[]
  dateRange: DateRange
}

export type ModelBreakdown = {
  model: string
  displayName: string
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  costUSD: number
  pct: number
  avgInputTokensPerDay: number
}

export type DailyAggregate = {
  date: string
  totalCostUSD: number
  byModel: Record<string, number>  // model -> cost
  totalInputTokens: number
  totalOutputTokens: number
}

// ─── Pricing Table (USD per 1M tokens) ───────────────────────────────────────

type Pricing = { input: number; output: number; cacheRead: number; cacheWrite: number }

const MODEL_PRICING: Record<string, Pricing> = {
  'claude-fable-5':    { input: 10.0, output: 50.0, cacheRead: 1.0,  cacheWrite: 10.0 },
  'claude-opus-4-8':   { input: 5.0,  output: 25.0, cacheRead: 0.5,  cacheWrite: 5.0  },
  'claude-opus-4-7':   { input: 5.0,  output: 25.0, cacheRead: 0.5,  cacheWrite: 5.0  },
  'claude-opus-4-6':   { input: 5.0,  output: 25.0, cacheRead: 0.5,  cacheWrite: 5.0  },
  'claude-sonnet-4-6': { input: 3.0,  output: 15.0, cacheRead: 0.3,  cacheWrite: 3.0  },
  'claude-sonnet-4-5': { input: 3.0,  output: 15.0, cacheRead: 0.3,  cacheWrite: 3.0  },
  'claude-haiku-4-5':  { input: 1.0,  output: 5.0,  cacheRead: 0.1,  cacheWrite: 1.0  },
}

const MODEL_DISPLAY: Record<string, string> = {
  'claude-fable-5':    'Claude Fable 5',
  'claude-opus-4-8':   'Claude Opus 4.8',
  'claude-opus-4-7':   'Claude Opus 4.7',
  'claude-opus-4-6':   'Claude Opus 4.6',
  'claude-sonnet-4-6': 'Claude Sonnet 4.6',
  'claude-sonnet-4-5': 'Claude Sonnet 4.5',
  'claude-haiku-4-5':  'Claude Haiku 4.5',
}

export function getModelDisplayName(model: string): string {
  if (MODEL_DISPLAY[model]) return MODEL_DISPLAY[model]
  for (const [key, name] of Object.entries(MODEL_DISPLAY)) {
    if (model.startsWith(key)) return name
  }
  return model
}

export function getPricing(model: string): Pricing {
  if (MODEL_PRICING[model]) return MODEL_PRICING[model]
  for (const [key, pricing] of Object.entries(MODEL_PRICING)) {
    if (model.startsWith(key)) return pricing
  }
  // Default to Sonnet pricing for unknown models
  return { input: 3.0, output: 15.0, cacheRead: 0.3, cacheWrite: 3.0 }
}

export function computeCostUSD(
  model: string,
  inputTokens: number,
  outputTokens: number,
  cacheReadTokens = 0,
  cacheWriteTokens = 0,
): number {
  const p = getPricing(model)
  return (
    (inputTokens     / 1_000_000) * p.input      +
    (outputTokens    / 1_000_000) * p.output      +
    (cacheReadTokens / 1_000_000) * p.cacheRead   +
    (cacheWriteTokens/ 1_000_000) * p.cacheWrite
  )
}

// ─── Anthropic Admin API types ────────────────────────────────────────────────

const UsageResultSchema = z.object({
  model: z.string().nullable().optional(),
  uncached_input_tokens: z.number().default(0),
  output_tokens: z.number().default(0),
  cache_read_input_tokens: z.number().default(0),
  cache_creation: z.object({
    ephemeral_1h_input_tokens: z.number().default(0),
    ephemeral_5m_input_tokens: z.number().default(0),
  }).optional().default({ ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 0 }),
  workspace_id: z.string().nullable().optional(),
})

const UsageBucketSchema = z.object({
  starting_at: z.string(),
  ending_at: z.string(),
  results: z.array(UsageResultSchema),
})

const UsageResponseSchema = z.object({
  data: z.array(UsageBucketSchema),
  has_more: z.boolean(),
  next_page: z.string().nullable(),
})

// ─── Fetch from Anthropic Admin API (server-side only) ──────────────────────

export async function fetchUsageFromAPI(range: DateRange): Promise<UsageRecord[]> {
  const adminKey = process.env.ANTHROPIC_ADMIN_KEY
  if (!adminKey) {
    throw new Error('ANTHROPIC_ADMIN_KEY is not set')
  }

  const records: UsageRecord[] = []
  let page: string | null = null

  const startingAt = range.startDate.toISOString()
  const endingAt = range.endDate.toISOString()

  do {
    const params = new URLSearchParams({
      starting_at: startingAt,
      ending_at: endingAt,
      bucket_width: '1d',
    })
    params.append('group_by[]', 'model')
    if (page) params.set('page', page)

    const res = await fetch(
      `https://api.anthropic.com/v1/organizations/usage_report/messages?${params}`,
      {
        headers: {
          'x-api-key': adminKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        // No caching - always fresh data
        cache: 'no-store',
      }
    )

    if (!res.ok) {
      const body = await res.text()
      throw new Error(`Usage API ${res.status}: ${body}`)
    }

    const json = await res.json()
    const parsed = UsageResponseSchema.parse(json)

    for (const bucket of parsed.data) {
      const date = format(new Date(bucket.starting_at), 'yyyy-MM-dd')

      for (const result of bucket.results) {
        const model = result.model ?? 'unknown'
        const inputTokens = result.uncached_input_tokens
        const outputTokens = result.output_tokens
        const cacheReadTokens = result.cache_read_input_tokens
        const cacheWriteTokens =
          (result.cache_creation?.ephemeral_1h_input_tokens ?? 0) +
          (result.cache_creation?.ephemeral_5m_input_tokens ?? 0)

        records.push({
          date,
          model,
          inputTokens,
          outputTokens,
          cacheReadTokens,
          cacheWriteTokens,
          costUSD: computeCostUSD(model, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens),
          source: 'api',
        })
      }
    }

    page = parsed.has_more ? parsed.next_page : null
  } while (page)

  return records
}

// ─── Aggregate helpers ────────────────────────────────────────────────────────

export function aggregateUsage(records: UsageRecord[], range: DateRange): UsageSummary {
  const totalSpend = records.reduce((s, r) => s + r.costUSD, 0)
  const totalInputTokens = records.reduce((s, r) => s + r.inputTokens + r.cacheReadTokens + r.cacheWriteTokens, 0)
  const totalOutputTokens = records.reduce((s, r) => s + r.outputTokens, 0)

  // Days in range
  const ms = range.endDate.getTime() - range.startDate.getTime()
  const days = Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)))
  const avgCostPerDay = totalSpend / days

  // By model
  const modelMap = new Map<string, ModelBreakdown>()
  for (const r of records) {
    const existing = modelMap.get(r.model) ?? {
      model: r.model,
      displayName: getModelDisplayName(r.model),
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      costUSD: 0,
      pct: 0,
      avgInputTokensPerDay: 0,
    }
    existing.inputTokens     += r.inputTokens
    existing.outputTokens    += r.outputTokens
    existing.cacheReadTokens += r.cacheReadTokens
    existing.cacheWriteTokens+= r.cacheWriteTokens
    existing.costUSD         += r.costUSD
    modelMap.set(r.model, existing)
  }
  const byModel = Array.from(modelMap.values())
    .sort((a, b) => b.costUSD - a.costUSD)
    .map(m => ({
      ...m,
      pct: totalSpend > 0 ? (m.costUSD / totalSpend) * 100 : 0,
      avgInputTokensPerDay: m.inputTokens / days,
    }))

  // By date
  const dateMap = new Map<string, DailyAggregate>()
  for (const r of records) {
    const existing = dateMap.get(r.date) ?? {
      date: r.date,
      totalCostUSD: 0,
      byModel: {},
      totalInputTokens: 0,
      totalOutputTokens: 0,
    }
    existing.totalCostUSD     += r.costUSD
    existing.totalInputTokens += r.inputTokens
    existing.totalOutputTokens+= r.outputTokens
    existing.byModel[r.model]  = (existing.byModel[r.model] ?? 0) + r.costUSD
    dateMap.set(r.date, existing)
  }
  const byDate = Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date))

  return { totalSpend, totalInputTokens, totalOutputTokens, avgCostPerDay, byModel, byDate, dateRange: range }
}
