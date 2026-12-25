import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../src/api/user', () => ({
  cleanName: (name) => (name.trim() && name.trim().length <= 100 ? name.trim() : null),
  updateDisplayName: vi.fn(),
}))

import NameSetting from '../../src/components/NameSetting'
import { updateDisplayName } from '../../src/api/user'

let user
const click = (name) => fireEvent.click(screen.getByRole('button', { name }))
const type = (value) => fireEvent.change(screen.getByLabelText('Full name'), { target: { value } })

beforeEach(() => {
  user = { uid: 'u1', displayName: 'Una Test' }
  vi.mocked(updateDisplayName).mockReset().mockImplementation(async (name) => { user.displayName = name.trim() })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  render(<NameSetting user={user} styleMode="minimal" />)
})
afterEach(() => vi.restoreAllMocks())

describe('NameSetting', () => {
  it('starts from the current name and shows the new one at once', async () => {
    click('[ edit_name ]')
    expect(screen.getByLabelText('Full name')).toHaveValue('Una Test')
    expect(screen.getByLabelText('Full name')).toHaveFocus()
    type('Una Prova')
    click('[ save ]')
    expect(await screen.findByText('Una Prova')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('name updated.')
    expect(screen.queryByLabelText('Full name')).toBeNull()
  })

  it.each(['', '   ', 'x'.repeat(101)])('refuses %j', (name) => {
    click('[ edit_name ]')
    type(name)
    click('[ save ]')
    expect(screen.getByRole('alert')).toHaveTextContent('1 to 100 characters')
    expect(updateDisplayName).not.toHaveBeenCalled()
  })

  it('keeps the old name on screen after a failure, and can save again', async () => {
    vi.mocked(updateDisplayName).mockRejectedValueOnce(new Error('offline'))
    click('[ edit_name ]')
    type('Una Prova')
    click('[ save ]')
    expect(await screen.findByRole('alert')).toHaveTextContent('could not save your name')
    expect(screen.getByText('Una Test')).toBeInTheDocument()
    expect(screen.getByLabelText('Full name')).toHaveValue('Una Prova')
    click('[ save ]')
    expect(await screen.findByText('Una Prova')).toBeInTheDocument()
  })

  it('cannot be sent twice while saving', async () => {
    let finish
    vi.mocked(updateDisplayName).mockImplementation(() => new Promise((resolve) => { finish = resolve }))
    click('[ edit_name ]')
    click('[ save ]')
    expect(screen.getByRole('button', { name: '[ saving... ]' })).toBeDisabled()
    finish()
    await waitFor(() => expect(screen.getByRole('button', { name: '[ edit_name ]' })).toBeInTheDocument())
  })

  it('cancel changes nothing', () => {
    click('[ edit_name ]')
    type('Someone else')
    click('[ cancel ]')
    expect(screen.getByText('Una Test')).toBeInTheDocument()
    expect(updateDisplayName).not.toHaveBeenCalled()
  })
})
