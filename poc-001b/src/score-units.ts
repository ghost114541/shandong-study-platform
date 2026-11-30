import { z } from 'zod'

export const unitsPerPoint = 100
export const maxItemUnits = 100_000
export const maxPaperUnits = 10_000_000
export const maxPaperItems = 500
export const maxLegacyPoints = 0xffffffff

export const itemUnits = z.number().int().min(0).max(maxItemUnits)
const historicalPoints = z.number().int().min(0).max(maxLegacyPoints)
const nonblank = z.string().refine((value) => /\P{White_Space}/u.test(value))

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const date = new Date(value + 'T00:00:00.000Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

const evidence = z.strictObject({
  paper_id: nonblank,
  paper_file_id: nonblank,
  page: z.number().int().min(1).max(maxLegacyPoints),
  basis: nonblank,
  checked_on: z.string().refine(validDate),
  method: nonblank,
})

export const originalScore = z.discriminatedUnion('state', [
  z.strictObject({ state: z.literal('unknown') }),
  z.strictObject({ state: z.literal('known'), score_units: itemUnits.min(1), evidence }),
  z.strictObject({ state: z.literal('known_zero'), evidence }),
  z.strictObject({ state: z.literal('historical_positive'), stored_points: historicalPoints.min(1) }),
  z.strictObject({ state: z.literal('historical_zero') }),
  z.strictObject({ state: z.literal('historical_placeholder'), stored_points: historicalPoints, evidence }),
])

export type OriginalScore = z.infer<typeof originalScore>

export function knownUnits(score: OriginalScore): number | undefined {
  if (score.state === 'known_zero') return 0
  if (score.state === 'known') return score.score_units
}

export function projectLegacyScore(points: number): OriginalScore {
  historicalPoints.parse(points)
  return points === 0 ? { state: 'historical_zero' } : { state: 'historical_positive', stored_points: points }
}

export function parseScoreUnits(input: string): number {
  const trimmed = input.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, '')
  const match = /^([0-9]+)(?:\.([0-9]+))?(?![\s\S])/.exec(trimmed)
  const fraction = (match?.[2] ?? '').replace(/0+$/, '')
  if (!match || fraction.length > 2) throw new Error('请输入非负十进制分值，最多保留两位有效小数。')
  const whole = Number(match[1])
  if (!Number.isSafeInteger(whole) || whole > maxItemUnits / unitsPerPoint) {
    throw new Error('单项分值必须在 0 至 1000 分之间。')
  }
  return itemUnits.parse(whole * unitsPerPoint + Number(fraction.padEnd(2, '0')))
}

export function formatScoreUnits(units: number): string {
  if (!Number.isSafeInteger(units) || units < 0) throw new Error('无效的精确分值单位。')
  const fraction = units % unitsPerPoint
  const whole = (units - fraction) / unitsPerPoint
  return fraction === 0 ? String(whole) : whole + '.' + String(fraction).padStart(2, '0').replace(/0$/, '')
}

export function totalPaperUnits(items: readonly number[]): number {
  if (items.length > maxPaperItems) throw new Error('组卷最多 500 项。')
  const total = items.reduce((sum, units) => sum + itemUnits.parse(units), 0)
  if (total > maxPaperUnits) throw new Error('组卷总分超过 100000 分。')
  return total
}

export function displayScore(score: OriginalScore): string {
  switch (score.state) {
    case 'known': return formatScoreUnits(score.score_units) + ' 分'
    case 'known_zero': return '0 分（原卷已核实）'
    case 'historical_positive': return score.stored_points + ' 分（历史待核）'
    case 'historical_zero': return '历史零值待核'
    case 'historical_placeholder': return '历史占位'
    case 'unknown': return '原卷分值未知'
  }
}
