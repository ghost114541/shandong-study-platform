import { invoke } from '@tauri-apps/api/core'
import { parseExactRevisionContent, parseRevisionContent } from './model'
import type { ExactRevisionContent, RevisionContent } from './model'
import type { RegionLink } from './paper-reader-api'

export interface Subject {
  id: string
  name: string
}

export interface QuestionSummary {
  id: string
  subject_id: string
  current_revision_id: number | null
  stem_preview?: string | null
}

export interface RevisionSummary {
  id: number
  base_revision_id: number | null
  scope: 'public' | 'user'
}

interface Revision extends RevisionSummary {
  question_id: string
  content: RevisionContent
}

export const reviewLabels = {
  unreviewed: '无审核记录', scheduled: '审核尚未生效', passed: '有效通过',
  expired: '已过期', disputed: '争议', failed: '不通过',
} as const

export type ReviewStatus = keyof typeof reviewLabels

export interface RevisionReview {
  latest_review_id: number | null
  review_status: ReviewStatus
  review: {
    verdict: 'passed' | 'disputed' | 'failed'
    reviewer: string
    checked_on: string
    expires_on: string | null
  } | null
}

export function reviewStatusLabel({ review, review_status }: RevisionReview): string {
  const label = reviewLabels[review_status]
  return review
    ? [label, review.reviewer, review.checked_on, review.expires_on && '有效至 ' + review.expires_on].filter(Boolean).join(' · ')
    : label
}

export interface ExactRevisionDetail extends RevisionReview {
  revision: RevisionSummary & { question_id: string; subject_id: string; content: ExactRevisionContent }
}

export interface RevisionDetail extends RevisionReview {
  revision: Revision
}

function validated(revision: Revision): Revision {
  if (!Number.isSafeInteger(revision.id)) throw new Error('修订 ID 超出支持范围。')
  return { ...revision, content: parseRevisionContent(revision.content) }
}

async function read(command: string, args: Record<string, string | number>): Promise<RevisionDetail | null> {
  const detail = await invoke<RevisionDetail | null>(command, args)
  return detail && { ...detail, revision: validated(detail.revision) }
}

import type { DraftToken } from './data-protection-api'

export const sqlite = {
  subjects: () => invoke<Subject[]>('list_subjects'),
  questions: () => invoke<QuestionSummary[]>('list_questions', { limit: 25 }),
  revisions: (questionId: string) => invoke<RevisionSummary[]>('list_revisions', { questionId }),
  current: (questionId: string) => read('current_revision', { questionId }),
  original: (questionId: string) => read('public_original', { questionId }),
  revision: (revisionId: number) => read('read_revision', { revisionId }),
  mixedRevision: (revisionId: number) => mixedRead({ revisionId }),
  mixedCurrent: (questionId: string) => mixedRead({ questionId }),
  review: (revisionId: number) => invoke<RevisionReview>('revision_review', { revisionId }),
  async save(questionId: string, subjectId: string, fresh: boolean, expectedCurrent: number | null, draft: RevisionContent, source?: RegionLink, draftToken?: DraftToken): Promise<Revision> {
    const contentJson = JSON.stringify(parseRevisionContent(draft))
    return validated(await (fresh
      ? invoke<Revision>('create_question', { questionId, subjectId, contentJson, source, draftToken })
      : invoke<Revision>('save_user_revision', { questionId, expectedCurrent, contentJson, draftToken })))
  },
}

export function describeError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    if ('kind' in error && error.kind === 'busy') return '数据库正被占用。修改仍保留，请稍后重试。'
    return error.message
  }
  return String(error)
}

export function isExact(detail: RevisionDetail | ExactRevisionDetail): detail is ExactRevisionDetail {
  return detail.revision.content.schema_version === 3
}

// Only the legacy decoder's version error permits a second decode of the same target.
async function mixedRead(args: { revisionId: number } | { questionId: string }): Promise<RevisionDetail | ExactRevisionDetail | null> {
  const pinned = 'revisionId' in args
  try { return await read(pinned ? 'read_revision' : 'current_revision', args) }
  catch (error) {
    if ((error as { kind?: string })?.kind !== 'unsupported_content') throw error
    let revision
    try {
      revision = await invoke<ExactRevisionDetail['revision'] | null>(
        pinned ? 'read_exact_revision' : 'current_exact_revision', args)
    } catch (cause) {
      if ((cause as { kind?: string })?.kind === 'unsupported_content') throw error
      if ((cause as { kind?: string })?.kind === 'incompatible_database') {
        throw new Error(describeError(error) + ' ' + describeError(cause))
      }
      throw cause
    }
    if (!revision || !Number.isSafeInteger(revision.id)) throw new Error('无法定位精确修订。')
    return { ...await sqlite.review(revision.id), revision: { ...revision, content: parseExactRevisionContent(revision.content) } }
  }
}

export async function resolveQuestion(question: QuestionSummary) {
  const id = question.current_revision_id
  const detail = id === null ? await sqlite.mixedCurrent(question.id) : await sqlite.mixedRevision(id)
  if (id !== null && detail?.revision.id !== id) throw new Error('指定修订不存在。')
  if (detail && detail.revision.question_id !== question.id) throw new Error('该修订属于另一道试题。')
  return detail
}
