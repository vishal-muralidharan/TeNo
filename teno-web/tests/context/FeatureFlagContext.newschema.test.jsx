import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'

import { FeatureFlagProvider, useFeatureFlags } from '../../src/FeatureFlagContext'
import { onSnapshot } from 'firebase/firestore'

function Consumer() {
  const { flags } = useFeatureFlags()
  return <span data-testid="flag">{String(flags.new_db_schema)}</span>
}

function emit(snapshot) {
  const call = vi.mocked(onSnapshot).mock.calls.at(-1)
  act(() => call[1](snapshot))
}

beforeEach(() => {
  vi.mocked(onSnapshot).mockReset()
  vi.mocked(onSnapshot).mockReturnValue(() => {})
})

describe('new_db_schema flag', () => {
  it('a remote new_db_schema true is merged into flags', () => {
    render(<FeatureFlagProvider><Consumer /></FeatureFlagProvider>)
    emit({ exists: () => true, data: () => ({ new_db_schema: true }) })
    expect(screen.getByTestId('flag')).toHaveTextContent('true')
  })

  it('with no remote document flags.new_db_schema is false', () => {
    render(<FeatureFlagProvider><Consumer /></FeatureFlagProvider>)
    emit({ exists: () => false, data: () => undefined })
    expect(screen.getByTestId('flag')).toHaveTextContent('false')
  })

  it('a non-boolean remote new_db_schema is ignored', () => {
    render(<FeatureFlagProvider><Consumer /></FeatureFlagProvider>)
    emit({ exists: () => true, data: () => ({ new_db_schema: 'yes' }) })
    expect(screen.getByTestId('flag')).toHaveTextContent('false')
  })
})
