export const MAX_SCORE = 0xffffffff

export function parseScoreInput(text: string, max = MAX_SCORE): number {
  const value = text.trim()
  if (!value) throw new Error('请输入分值。真实零分请输入 0。')
  if (/^\d*\.\d*$/.test(value)) throw new Error('当前版本只支持整数分值。小数分值请使用无计分练习模式。')
  if (!/^\d+$/.test(value)) throw new Error('请输入非负整数分值。')
  const score = Number(value)
  if (!Number.isSafeInteger(score) || score > max) throw new Error('分值或整题合计超出允许范围。')
  return score
}
