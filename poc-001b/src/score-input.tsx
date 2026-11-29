import { useId, useState } from 'react'
import { parseScoreInput } from './score-input-value'

export function ScoreInput({ value, max, apply, label, form, readOnly }: {
  value: number
  max?: number
  apply: (score: number) => void
  label: string
  form: string
  readOnly?: boolean
}) {
  const errorId = useId()
  const [text, setText] = useState<string | null>(null)
  const [error, setError] = useState('')

  function check(input: HTMLInputElement, commit: boolean) {
    let score: number
    try {
      score = parseScoreInput(input.value, max)
    } catch (cause) {
      const message = (cause as Error).message
      input.setCustomValidity(message)
      setError(message)
      return
    }
    input.setCustomValidity('')
    setError('')
    if (commit) {
      setText(null)
      if (score !== value) apply(score)
    }
  }

  return <label>{label} <input aria-label={label} type="text" inputMode="decimal" form={form}
    readOnly={readOnly} value={readOnly ? String(value) : text ?? String(value)}
    aria-invalid={!readOnly && Boolean(error)} aria-describedby={error && !readOnly ? errorId : undefined}
    onChange={(event) => {
      setText(event.currentTarget.value)
      check(event.currentTarget, false)
    }}
    onBlur={(event) => { if (text !== null && !readOnly) check(event.currentTarget, true) }}
    onKeyDown={(event) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        event.currentTarget.blur()
      }
    }} />
    {error && !readOnly && <span id={errorId} role="alert">{error}</span>}
  </label>
}
