import { NextRequest } from 'next/server'
import { subDays, startOfDay, endOfDay } from 'date-fns'
import { fetchUsageFromAPI, aggregateUsage, DateRange } from '@/lib/anthropic-usage'
import { generateMockRecords, getMockCreditInfo, getMockScheduledTasks } from '@/lib/mock-data'
import { generateRecommendations, computeBudgetHealthScore } from '@/lib/recommendations'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const daysParam = searchParams.get('days') ?? '30'
  const useMock = process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true' || !process.env.ANTHROPIC_ADMIN_KEY

  const days = daysParam === 'all' ? 90 : parseInt(daysParam, 10) || 30

  const endDate = endOfDay(new Date())
  const startDate = startOfDay(subDays(endDate, days - 1))
  const range: DateRange = { startDate, endDate }

  try {
    const records = useMock
      ? generateMockRecords(90).filter(r => r.date >= startDate.toISOString().slice(0, 10))
      : await fetchUsageFromAPI(range)

    const summary = aggregateUsage(records, range)
    const creditInfo = getMockCreditInfo()  // credit balance only from mock (no API for this)
    const scheduledTasks = getMockScheduledTasks()
    const recommendations = generateRecommendations(
      summary,
      creditInfo.creditBalanceUSD,
      creditInfo.monthlyBudgetUSD
    )
    const healthScore = computeBudgetHealthScore(
      summary,
      creditInfo.creditBalanceUSD,
      creditInfo.monthlyBudgetUSD
    )

    return Response.json({
      summary,
      records,
      creditInfo,
      scheduledTasks,
      recommendations,
      healthScore,
      isMock: useMock,
      fetchedAt: new Date().toISOString(),
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return Response.json({ error: message }, { status: 500 })
  }
}
