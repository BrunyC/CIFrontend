import { describe, expect, it } from 'vitest'
import { isLegalDraft, LEGAL_INFO, LEGAL_LABELS } from './legal-info'

describe('isLegalDraft', () => {
  const complete = {
    ...LEGAL_INFO,
    ...Object.fromEntries(Object.keys(LEGAL_LABELS).map((field) => [field, 'preenchido'])),
  }

  it('é rascunho enquanto faltar qualquer dado da empresa', () => {
    expect(isLegalDraft(complete)).toBe(false)
    for (const field of Object.keys(LEGAL_LABELS)) {
      expect(isLegalDraft({ ...complete, [field]: null })).toBe(true)
    }
  })
})
