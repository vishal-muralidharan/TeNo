import { describe, it, expect } from 'vitest'
import { canWriteItem, isOwnItem, isSharedItem, isViewOnly, labelFor, moveTarget, unattachedItems } from '../../src/lib/itemLabels'

const own = { id: 'L-own', name: 'team', ownerId: 'ann', memberUids: ['ann', 'bob'], members: { ann: { role: 'owner' } } }
const theirs = {
  id: 'L-theirs', name: 'team', ownerId: 'zed', memberUids: ['zed', 'ann'],
  members: { zed: { role: 'owner' }, ann: { role: 'editor' } },
}
const solo = { id: 'L-solo', name: 'solo', ownerId: 'ann', memberUids: ['ann'], members: { ann: { role: 'owner' } } }

const prompt = (extra) => ({ id: 'p', ownerId: 'ann', labelId: 'default_ann', label: 'team', ...extra })
const target = (p, name, labels = [own, solo]) => moveTarget({ item: p, name, labels, uid: 'ann' })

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

describe('unattachedItems', () => {
  it("picks the owner's private prompts filed under the label", () => {
    const prompts = [
      prompt({ id: 'mine' }),
      prompt({ id: 'attached', labelId: 'L-own' }),
      prompt({ id: 'other-name', label: 'solo' }),
      prompt({ id: 'not-mine', ownerId: 'zed', labelId: 'default_zed' }),
      prompt({ id: 'old', labelId: undefined, label: 'Team ' }),
    ]
    expect(unattachedItems(prompts, own, 'ann').map((p) => p.id)).toEqual(['mine', 'old'])
  })
})

describe('canWriteItem', () => {
  const as = (role) => ({ ...theirs, members: { zed: { role: 'owner' }, ann: role } })
  const write = (p, labels) => canWriteItem(p, labels, 'ann')
  const shared = prompt({ ownerId: 'zed', labelId: 'L-theirs' })

  it.each([
    ['an editor', { role: 'editor' }, true],
    ['an editor on an older label', 'editor', true],
    ['a viewer', { role: 'viewer' }, false],
    ['a member with no role', {}, false],
  ])('answers for %s', (_name, entry, expected) => {
    expect(write(shared, [as(entry)])).toBe(expected)
  })

  it('stops an owner of a prompt who was made a viewer of its label', () => {
    expect(write(prompt({ labelId: 'L-theirs' }), [as({ role: 'viewer' })])).toBe(false)
  })

  it('allows private prompts, and leaves a label that is not loaded to the rules', () => {
    expect(write(prompt(), [])).toBe(true)
    expect(write(prompt({ labelId: undefined }), [])).toBe(true)
    expect(write(shared, [])).toBe(true)
  })
})

describe('isViewOnly', () => {
  const viewer = { ...theirs, members: { ann: { role: 'viewer' } } }

  it('is true for a name the user can only view', () => {
    expect(isViewOnly([viewer], 'team', 'ann')).toBe(true)
  })

  it('is false when the user can file under the name', () => {
    expect(isViewOnly([viewer, own], 'team', 'ann')).toBe(false)
    expect(isViewOnly([theirs], 'team', 'ann')).toBe(false)
    expect(isViewOnly([], 'anything', 'ann')).toBe(false)
  })
})

describe('items without an owner field', () => {
  const link = { id: 'x', label: 'team' }

  it('are private and belong to the user', () => {
    expect(isSharedItem(link)).toBe(false)
    expect(isSharedItem({ labelId: null })).toBe(false)
    expect(isSharedItem({ labelId: 'default_ann' })).toBe(false)
    expect(isSharedItem({ labelId: 'L-own' })).toBe(true)
    expect(isOwnItem(link, 'ann')).toBe(true)
    expect(isOwnItem({ ownerId: 'bob' }, 'ann')).toBe(false)
  })

  it('move into a label like any other item', () => {
    expect(moveTarget({ item: { ...link, label: '' }, name: 'team', labels: [own], uid: 'ann' })).toEqual({ labelId: 'L-own', memberUids: ['ann', 'bob'] })
    expect(unattachedItems([link], own, 'ann')).toEqual([link])
  })
})
