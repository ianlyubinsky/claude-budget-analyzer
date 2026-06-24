import { UsageRecord, UsageSummary, getModelDisplayName, getPricing } from './anthropic-usage'

// ─── Types ────────────────────────────────────────────────────────────────────

export type RecommendationSeverity = 'info' | 'warning' | 'critical'

export type Recommendation = {
  id: string
  title: string
  description: string
  severity: RecommendationSeverity
  estimatedSavingsUSD?: number
  category: 'model-switch' | 'caching' | 'budget' | 'batching' | 'efficiency'
  actionLabel?: string
}

// ─── Individual rule functions ────────────────────────────────────────────────

function checkModelSubstitution(summary: UsageSummary): Recommendation[] {
  const recs: Recommendation[] = []
  const opusModels = summary.byModel.filter(m =>
    m.model.includes('opus') && m.costUSD > 0
  )
  const sonnetPricing = getPricing('claude-sonnet-4-6')
  const opusPricing = getPricing('claude-opus-4-8')

  for (const opus of opusModels) {
    // If Opus avg output per request seems low, suggest Sonnet for some traffic
    const outputRatio = opus.outputTokens / Math.max(1, opus.inputTokens)
    if (opus.costUSD > 20 && outputRatio < 0.08) {
      // Low output ratio suggests many short-output calls - Sonnet may suffice
      const potentialSaving = opus.costUSD * 0.35  // ~35% savings on a 50/50 split
      recs.push({
        id: `model-sub-${opus.model}`,
        title: `Shift some ${getModelDisplayName(opus.model)} traffic to Sonnet`,
        description: `${getModelDisplayName(opus.model)} accounts for $${opus.costUSD.toFixed(2)} in this period. Many of these calls have a low output-to-input ratio, which may indicate tasks suitable for Sonnet 4.6 at 40% lower cost.`,
        severity: potentialSaving > 50 ? 'warning' : 'info',
        estimatedSavingsUSD: potentialSaving,
        category: 'model-switch',
        actionLabel: 'View model breakdown',
      })
    }
  }

  // Check if Haiku could replace Sonnet for classification-heavy traffic
  const sonnetModels = summary.byModel.filter(m =>
    m.model.includes('sonnet') && m.costUSD > 0
  )
  for (const sonnet of sonnetModels) {
    const outputRatio = sonnet.outputTokens / Math.max(1, sonnet.inputTokens)
    if (sonnet.costUSD > 30 && outputRatio < 0.03) {
      const potentialSaving = sonnet.costUSD * 0.55
      recs.push({
        id: `model-sub-haiku-${sonnet.model}`,
        title: `Route classification tasks from ${getModelDisplayName(sonnet.model)} to Haiku`,
        description: `Detected high-volume, low-output traffic on ${getModelDisplayName(sonnet.model)}. For classification, extraction, or simple routing tasks, Haiku 4.5 delivers similar accuracy at 67% lower cost.`,
        severity: 'info',
        estimatedSavingsUSD: potentialSaving,
        category: 'model-switch',
        actionLabel: 'Compare model accuracy',
      })
    }
  }

  return recs
}

function checkCachingOpportunity(summary: UsageSummary): Recommendation[] {
  const recs: Recommendation[] = []

  for (const model of summary.byModel) {
    const totalInput = model.inputTokens + model.cacheReadTokens + model.cacheWriteTokens
    const cacheHitRate = totalInput > 0 ? model.cacheReadTokens / totalInput : 0

    if (model.inputTokens > 500_000 && cacheHitRate < 0.15) {
      const potentialCacheReads = model.inputTokens * 0.4
      const pricing = getPricing(model.model)
      const savings = (potentialCacheReads / 1_000_000) * (pricing.input - pricing.cacheRead)
      recs.push({
        id: `cache-${model.model}`,
        title: `Enable prompt caching on ${getModelDisplayName(model.model)}`,
        description: `Cache hit rate is ${(cacheHitRate * 100).toFixed(0)}% — below the 15% baseline. If your system prompts or context documents repeat across calls, enabling cache breakpoints could save ~$${savings.toFixed(2)} in this period.`,
        severity: savings > 30 ? 'warning' : 'info',
        estimatedSavingsUSD: savings,
        category: 'caching',
        actionLabel: 'Learn about prompt caching',
      })
    }
  }

  return recs
}

function checkBudgetHealth(
  summary: UsageSummary,
  creditBalanceUSD: number,
  monthlyBudgetUSD: number
): Recommendation[] {
  const recs: Recommendation[] = []

  // Burn rate check
  const runwayDays = summary.avgCostPerDay > 0
    ? creditBalanceUSD / summary.avgCostPerDay
    : Infinity

  if (runwayDays < 14 && runwayDays !== Infinity) {
    recs.push({
      id: 'budget-runway',
      title: 'Credit balance running low',
      description: `At your current burn rate of $${summary.avgCostPerDay.toFixed(2)}/day, your $${creditBalanceUSD.toFixed(2)} credit balance will last approximately ${Math.round(runwayDays)} days. Consider topping up or setting a spend alert.`,
      severity: runwayDays < 7 ? 'critical' : 'warning',
      category: 'budget',
      actionLabel: 'Add credits',
    })
  }

  // Monthly budget pacing
  const daysInMonth = 30
  const projectedMonthlySpend = summary.avgCostPerDay * daysInMonth
  if (monthlyBudgetUSD > 0 && projectedMonthlySpend > monthlyBudgetUSD * 0.9) {
    recs.push({
      id: 'budget-pace',
      title: 'Projected to exceed monthly budget',
      description: `At $${summary.avgCostPerDay.toFixed(2)}/day, projected monthly spend is $${projectedMonthlySpend.toFixed(2)} — ${Math.round((projectedMonthlySpend / monthlyBudgetUSD - 1) * 100)}% over your $${monthlyBudgetUSD} budget.`,
      severity: projectedMonthlySpend > monthlyBudgetUSD * 1.2 ? 'critical' : 'warning',
      category: 'budget',
      actionLabel: 'Set spend limit',
    })
  }

  return recs
}

function checkBatchingOpportunity(summary: UsageSummary): Recommendation[] {
  const recs: Recommendation[] = []

  // If there's significant Opus or Sonnet usage with no obvious real-time requirement
  const highCostModels = summary.byModel.filter(m =>
    (m.model.includes('opus') || m.model.includes('sonnet')) && m.costUSD > 40
  )

  if (highCostModels.length > 0) {
    const totalBatchableCost = highCostModels.reduce((s, m) => s + m.costUSD, 0)
    const savings = totalBatchableCost * 0.5 * 0.3 // assume 30% of traffic could be batched
    if (savings > 5) {
      recs.push({
        id: 'batching',
        title: 'Use the Message Batches API for non-real-time tasks',
        description: `The Message Batches API offers a 50% discount on token costs. If ~30% of your ${highCostModels.map(m => getModelDisplayName(m.model)).join(' / ')} traffic is non-latency-sensitive (nightly reports, bulk processing), you could save ~$${savings.toFixed(2)}/period.`,
        severity: 'info',
        estimatedSavingsUSD: savings,
        category: 'batching',
        actionLabel: 'Learn about batch processing',
      })
    }
  }

  return recs
}

// ─── Main entrypoint ──────────────────────────────────────────────────────────

export function generateRecommendations(
  summary: UsageSummary,
  creditBalanceUSD: number,
  monthlyBudgetUSD: number,
): Recommendation[] {
  const recs = [
    ...checkBudgetHealth(summary, creditBalanceUSD, monthlyBudgetUSD),
    ...checkModelSubstitution(summary),
    ...checkCachingOpportunity(summary),
    ...checkBatchingOpportunity(summary),
  ]

  // Sort: critical > warning > info, then by estimated savings desc
  const severityOrder: Record<RecommendationSeverity, number> = { critical: 0, warning: 1, info: 2 }
  return recs.sort((a, b) => {
    const severityDiff = severityOrder[a.severity] - severityOrder[b.severity]
    if (severityDiff !== 0) return severityDiff
    return (b.estimatedSavingsUSD ?? 0) - (a.estimatedSavingsUSD ?? 0)
  })
}

// ─── Budget health score (0-100) ──────────────────────────────────────────────

export function computeBudgetHealthScore(
  summary: UsageSummary,
  creditBalanceUSD: number,
  monthlyBudgetUSD: number,
): number {
  let score = 100

  // Runway < 7 days: -40
  const runwayDays = summary.avgCostPerDay > 0 ? creditBalanceUSD / summary.avgCostPerDay : 999
  if (runwayDays < 7) score -= 40
  else if (runwayDays < 14) score -= 20

  // Over monthly budget pace: -25
  const projectedMonthly = summary.avgCostPerDay * 30
  if (monthlyBudgetUSD > 0 && projectedMonthly > monthlyBudgetUSD) score -= 25
  else if (monthlyBudgetUSD > 0 && projectedMonthly > monthlyBudgetUSD * 0.8) score -= 10

  // Cache efficiency: penalty for < 10% hit rate on any high-volume model
  for (const model of summary.byModel) {
    const total = model.inputTokens + model.cacheReadTokens + model.cacheWriteTokens
    const hitRate = total > 0 ? model.cacheReadTokens / total : 0
    if (model.inputTokens > 1_000_000 && hitRate < 0.1) score -= 10
  }

  return Math.max(0, Math.min(100, score))
}
