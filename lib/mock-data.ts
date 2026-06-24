import { subDays, format, addDays } from 'date-fns'
import { UsageRecord, computeCostUSD } from './anthropic-usage'

// ─── Deterministic pseudo-random (seed-based) ────────────────────────────────
// Avoids Math.random() so mock data is stable across renders.

function seededRand(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff
    return (s >>> 0) / 0xffffffff
  }
}

// ─── Model configs ────────────────────────────────────────────────────────────

type ModelConfig = {
  model: string
  avgInputPerDay: number    // uncached input tokens/day
  avgOutputPerDay: number
  cacheHitRate: number      // 0-1, fraction that are cache reads
  cacheWriteRate: number    // 0-1, fraction that create new cache entries
  dailyVariance: number     // 0-1 coefficient of variation
  projects: string[]
  activeDaysPerWeek: number // how many days/week this model is used
}

const MODEL_CONFIGS: ModelConfig[] = [
  {
    model: 'claude-opus-4-8',
    avgInputPerDay: 850_000,
    avgOutputPerDay: 45_000,
    cacheHitRate: 0.25,
    cacheWriteRate: 0.08,
    dailyVariance: 0.4,
    projects: ['prod-pipeline', 'research-agent'],
    activeDaysPerWeek: 5,
  },
  {
    model: 'claude-sonnet-4-6',
    avgInputPerDay: 2_200_000,
    avgOutputPerDay: 120_000,
    cacheHitRate: 0.45,
    cacheWriteRate: 0.12,
    dailyVariance: 0.3,
    projects: ['customer-support', 'content-gen', 'code-review'],
    activeDaysPerWeek: 6,
  },
  {
    model: 'claude-haiku-4-5',
    avgInputPerDay: 5_500_000,
    avgOutputPerDay: 350_000,
    cacheHitRate: 0.6,
    cacheWriteRate: 0.05,
    dailyVariance: 0.35,
    projects: ['batch-processing', 'classification', 'embeddings-proxy'],
    activeDaysPerWeek: 7,
  },
]

// ─── Generator ────────────────────────────────────────────────────────────────

export function generateMockRecords(days = 90): UsageRecord[] {
  const records: UsageRecord[] = []
  const endDate = new Date()
  const startDate = subDays(endDate, days - 1)

  for (const cfg of MODEL_CONFIGS) {
    let dayIndex = 0
    let currentDate = startDate

    while (currentDate <= endDate) {
      const rand = seededRand(dayIndex * 7919 + cfg.model.length * 131)

      // Skip some days based on active days / week
      const skipProb = 1 - cfg.activeDaysPerWeek / 7
      const isWeekend = currentDate.getDay() === 0 || currentDate.getDay() === 6
      const skipDay = isWeekend && cfg.model !== 'claude-haiku-4-5'
        ? rand() < 0.5
        : rand() < skipProb

      if (!skipDay) {
        const r = rand()
        const varianceFactor = 1 + (r * 2 - 1) * cfg.dailyVariance
        const r2 = seededRand(dayIndex * 3 + cfg.model.charCodeAt(0))

        const inputTokens = Math.round(cfg.avgInputPerDay * varianceFactor * Math.max(0.1, r2()))
        const outputTokens = Math.round(cfg.avgOutputPerDay * varianceFactor * Math.max(0.1, r2()))
        const cacheReadTokens = Math.round(inputTokens * cfg.cacheHitRate * r2())
        const cacheWriteTokens = Math.round(inputTokens * cfg.cacheWriteRate * r2())

        const project = cfg.projects[Math.floor(r2() * cfg.projects.length)]

        records.push({
          date: format(currentDate, 'yyyy-MM-dd'),
          model: cfg.model,
          inputTokens,
          outputTokens,
          cacheReadTokens,
          cacheWriteTokens,
          costUSD: computeCostUSD(cfg.model, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens),
          source: 'mock',
          project,
        })
      }

      currentDate = addDays(currentDate, 1)
      dayIndex++
    }
  }

  return records.sort((a, b) => a.date.localeCompare(b.date))
}

// ─── Mock credit balance ──────────────────────────────────────────────────────

export type CreditInfo = {
  creditBalanceUSD: number
  monthlyBudgetUSD: number
  planName: string
  tierLevel: number
}

export function getMockCreditInfo(): CreditInfo {
  return {
    creditBalanceUSD: 87.43,
    monthlyBudgetUSD: 500,
    planName: 'Tier 2',
    tierLevel: 2,
  }
}

// ─── Mock scheduled / recurring tasks ────────────────────────────────────────

export type ScheduledTask = {
  id: string
  name: string
  model: string
  schedule: string    // cron-like description
  avgInputTokens: number
  avgOutputTokens: number
  estimatedMonthlyCost: number
  lastRun: string     // ISO date
  project: string
}

export function getMockScheduledTasks(): ScheduledTask[] {
  return [
    {
      id: 'task-1',
      name: 'Nightly document summarizer',
      model: 'claude-haiku-4-5',
      schedule: 'Every day at 02:00 UTC',
      avgInputTokens: 180_000,
      avgOutputTokens: 8_000,
      estimatedMonthlyCost: 6.12,
      lastRun: format(subDays(new Date(), 1), 'yyyy-MM-dd'),
      project: 'batch-processing',
    },
    {
      id: 'task-2',
      name: 'Weekly market analysis report',
      model: 'claude-opus-4-8',
      schedule: 'Every Monday at 06:00 UTC',
      avgInputTokens: 600_000,
      avgOutputTokens: 30_000,
      estimatedMonthlyCost: 18.75,
      lastRun: format(subDays(new Date(), 7), 'yyyy-MM-dd'),
      project: 'research-agent',
    },
    {
      id: 'task-3',
      name: 'Customer ticket classifier',
      model: 'claude-haiku-4-5',
      schedule: 'Every hour',
      avgInputTokens: 12_000,
      avgOutputTokens: 400,
      estimatedMonthlyCost: 4.32,
      lastRun: format(new Date(), 'yyyy-MM-dd'),
      project: 'classification',
    },
    {
      id: 'task-4',
      name: 'Code review pipeline',
      model: 'claude-sonnet-4-6',
      schedule: 'On PR creation (avg 15/day)',
      avgInputTokens: 85_000,
      avgOutputTokens: 5_000,
      estimatedMonthlyCost: 27.90,
      lastRun: format(new Date(), 'yyyy-MM-dd'),
      project: 'code-review',
    },
  ]
}
