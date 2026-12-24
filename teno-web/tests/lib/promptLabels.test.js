import { describe, it, expect } from 'vitest'
import { labelFor, moveTarget, unattachedPrompts } from '../../src/lib/promptLabels'

const own = { id: 'L-own', name: 'team', ownerId: 'ann', memberUids: ['ann', 'bob'], members: { ann: { role: 'owner' } } }
const theirs = {
  id: 'L-theirs', name: 'team', ownerId: 'zed', memberUids: ['zed', 'ann'],
  members: { zed: { role: 'owner' }, ann: { role: 'editor' } },
}
const solo = { id: 'L-solo', name: 'solo', ownerId: 'ann', memberUids: ['ann'], members: { ann: { role: 'owner' } } }

const prompt = (extra) => ({ id: 'p', ownerId: 'ann', labelId: 'default_ann', label: 'team', ...extra })
const target = (p, name, labels = [own, solo]) => moveTarget({ prompt: p, name, labels, uid: 'ann' })

describe('labelFor', () => {
  it("prefers the user's own label over another owner's with the same name", () => {
    expect(labelFor([theirs, own], 'team', 'ann').id).toBe('L-own')
  })

  it('uses a shared label only when the user can edit it', () => {
    expect(labelFor([theirs], 'team', 'ann').id).toBe('L-theirs')
    const viewer = { ...theirs, members: { ...theirs.members, ann: { role: 'viewer' } } }
    expect(labelFor([viewer], 'team', 'ann')).toBeNull()
  })

  it('finds nothing for an empty name', () => {
    expect(labelFor([{ ...own, name: '' }], '', 'ann')).toBeNull()
  })
})

describe('moveTarget', () => {
  it('detaches a prompt moved out of its shared label', () => {
    expect(target(prompt({ labelId: 'L-own' }), '')).toEqual({ labelId: 'default_ann', memberUids: ['ann'] })
  })

  it('moves a prompt into the label it is renamed to', () => {
    expect(target(prompt({ labelId: 'L-own' }), 'solo')).toEqual({ labelId: 'L-solo', memberUids: ['ann'] })
  })

  it('attaches a private prompt when its label text changes to a shared one', () => {
    expect(target(prompt({ label: '' }), 'team')).toEqual({ labelId: 'L-own', memberUids: ['ann', 'bob'] })
  })

  it('does not share an old private prompt on an ordinary save', () => {
    expect(target(prompt(), 'team')).toBeNull()
  })

  it('detaches a prompt that was already renamed but never moved', () => {
    expect(target(prompt({ labelId: 'L-own', label: 'gone' }), 'gone')).toEqual({
      labelId: 'default_ann', memberUids: ['ann'],
    })
  })

  it('leaves an attached prompt alone while its label text matches', () => {
    expect(target(prompt({ labelId: 'L-own' }), 'team')).toBeNull()
  })

  it('leaves an attached prompt alone while its label is not loaded and the text is unchanged', () => {
    expect(target(prompt({ labelId: 'L-own' }), 'team', [])).toBeNull()
  })

  it("never moves another owner's prompt", () => {
    expect(target(prompt({ ownerId: 'zed', labelId: 'L-theirs' }), '', [theirs])).toBeNull()
  })
})

describe('unattachedPrompts', () => {
  it("picks the owner's private prompts filed under the label", () => {
    const prompts = [
      prompt({ id: 'mine' }),
      prompt({ id: 'attached', labelId: 'L-own' }),
      prompt({ id: 'other-name', label: 'solo' }),
      prompt({ id: 'not-mine', ownerId: 'zed', labelId: 'default_zed' }),
      prompt({ id: 'old', labelId: undefined, label: 'Team ' }),
    ]
    expect(unattachedPrompts(prompts, own, 'ann').map((p) => p.id)).toEqual(['mine', 'old'])
  })
})
