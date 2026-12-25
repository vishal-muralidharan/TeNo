import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('../../src/firebase', () => ({ db: { __db: true }, auth: {} }))

vi.mock('firebase/firestore', () => ({
  serverTimestamp: () => ({ _type: 'serverTimestamp' }),
  doc: (_db, ...segments) => ({ path: segments.join('/') }),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
}))

vi.mock('../../src/ThemeContext', () => ({
  useTheme: () => ({ styleMode: 'minimal' }),
}))

import TermsAgreementModal from '../../src/components/TermsAgreementModal'
import { setDoc, updateDoc } from 'firebase/firestore'

const user = { uid: 'u1', email: 'u1@test.com', displayName: 'Una' }

beforeEach(() => {
  vi.mocked(setDoc).mockReset()
  vi.mocked(updateDoc).mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

const agreeAndContinue = () => {
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: /continue/i }))
}

describe('TermsAgreementModal', () => {
  it('accept calls setDoc with merge true and the uid', async () => {
    vi.mocked(setDoc).mockResolvedValue(undefined)
    const onClose = vi.fn()
    render(<TermsAgreementModal user={user} onClose={onClose} />)

    agreeAndContinue()

    await waitFor(() => expect(setDoc).toHaveBeenCalledTimes(1))
    const [ref, data, options] = vi.mocked(setDoc).mock.calls[0]
    expect(ref.path).toBe('users/u1')
    expect(data).toMatchObject({ uid: 'u1', email: 'u1@test.com', agreed_to_terms: true })
    expect(data.updatedAt).toEqual({ _type: 'serverTimestamp' })
    expect(options).toEqual({ merge: true })
    expect(updateDoc).not.toHaveBeenCalled()
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('a rejected write shows the error text and re-enables the button', async () => {
    vi.mocked(setDoc).mockRejectedValue(new Error('offline'))
    render(<TermsAgreementModal user={user} onClose={vi.fn()} />)

    agreeAndContinue()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('could not save, try again.')
    expect(screen.getByRole('button', { name: /continue/i })).toBeEnabled()
  })

  it('accepting again keeps a name the user edited', async () => {
    vi.mocked(setDoc).mockResolvedValue(undefined)
    render(<TermsAgreementModal user={user} profileName="Una Edited" onClose={vi.fn()} />)
    agreeAndContinue()
    await waitFor(() => expect(setDoc).toHaveBeenCalledTimes(1))
    expect(vi.mocked(setDoc).mock.calls[0][1].name).toBe('Una Edited')
  })
})
