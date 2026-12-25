import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Search, UserPlus } from 'lucide-react'
import { useTheme } from '../ThemeContext'
import { getUiConfig } from '../utils/uiConfig'
import PromptCard from './PromptCard'
import PromptEditorModal from './PromptEditorModal'
import ConfirmModal from './ConfirmModal'
import ShareModal from './ShareModal'
import { useFeatureFlags } from '../FeatureFlagContext'
import { getPromptCurrentContent } from '../lib/db'
import { canWriteItem, isViewOnly, labelFor, moveTarget, unattachedItems } from '../lib/itemLabels'
import { canRestore, offerUndo } from '../lib/undo'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'

export default function PromptsTab({ user, dbApi }) {
  const { styleMode } = useTheme()
  const { isEnabled } = useFeatureFlags()
  const ui = getUiConfig(styleMode)
  const isModern = styleMode === 'modern'

  const [prompts, setPrompts] = useState([])
  const [labels, setLabels] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [editorState, setEditorState] = useState(null) // { isOpen: true, prompt: null | prompt, initialLabel: '' }
  const [pendingDelete, setPendingDelete] = useState(null)
  const [shareModalTarget, setShareModalTarget] = useState(null)
  const [creatingLabelFor, setCreatingLabelFor] = useState(null)
  const [toastMessage, setToastMessage] = useState(null)
  const toastTimerRef = useRef(null)

  // 1. Subscribe to prompts
  useEffect(() => {
    if (!user || !dbApi) return
    const unsub = dbApi.subscribePrompts((snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))
      data.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() ?? (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0)
        const timeB = b.createdAt?.toMillis?.() ?? (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0)
        return timeB - timeA
      })
      setPrompts(data)
    })
    return () => unsub?.()
  }, [user, dbApi])

  // 2. Subscribe to labels for 'prompts' section (for share badges & collaborative syncing)
  useEffect(() => {
    if (!user || !dbApi) return
    const unsub = dbApi.subscribeLabelsForSection('prompts', (snapshot) => {
      setLabels(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    })
    return () => unsub?.()
  }, [user, dbApi])

  // One label per name. The user's own wins over another owner's with the same name.
  const sectionLabels = useMemo(() => {
    const map = {}
    labels.forEach((label) => {
      const key = (label.name || '').toLowerCase()
      if (!map[key] || label.ownerId === user?.uid) map[key] = label
    })
    return map
  }, [labels, user])

  // Before sharing is turned on, the label's prompts are brought in line with what the owner
  // sees: older ones filed under it are attached, and ones renamed away are taken out.
  const alignPrompts = async (label) => {
    const target = { labelId: label.id, memberUids: label.memberUids || [user.uid] }
    const unattached = unattachedItems(prompts, label, user.uid)
    for (const prompt of prompts) {
      const to = unattached.includes(prompt)
        ? target
        : prompt.labelId === label.id && moveTarget({ item: prompt, name: prompt.label, labels, uid: user.uid })
      if (to) await dbApi.movePrompt(prompt.id, to, {})
    }
  }

  // Toast helper
  const showToast = (message) => {
    setToastMessage(message)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null)
    }, 2500)
  }

  // Filter prompts by search query
  const filteredPrompts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return prompts
    return prompts.filter((p) => {
      const activeContent = getPromptCurrentContent(p)
      return (
        (p.title || '').toLowerCase().includes(q) ||
        activeContent.toLowerCase().includes(q) ||
        (p.label || '').toLowerCase().includes(q)
      )
    })
  }, [prompts, searchQuery])

  // Group prompts by label
  const groupedSections = useMemo(() => {
    const groups = {}

    filteredPrompts.forEach((p) => {
      const labelKey = (p.label || '').trim().toLowerCase()
      const key = labelKey || 'ungrouped'
      if (!groups[key]) {
        groups[key] = {
          key,
          label: labelKey,
          items: [],
        }
      }
      groups[key].items.push(p)
    })

    return Object.values(groups).sort((a, b) => {
      if (a.key === 'ungrouped') return 1
      if (b.key === 'ungrouped') return -1
      return a.label.localeCompare(b.label)
    })
  }, [filteredPrompts])

  // Save prompt (create or update, support versioning with explicit isNewVersion parameter)
  const handleSavePrompt = async (data, isNewVersionParam) => {
    if (!dbApi) return

    const isNewVersion = isNewVersionParam ?? data.isNewVersion ?? (data.saveType === 'new_version')
    const labelName = (data.label || '').trim().toLowerCase()
    const parentLabel = labelFor(labels, labelName, user?.uid)
    const existing = data.id ? prompts.find((p) => p.id === data.id) : null

    // Filing under a view-only label would save a private prompt its members never see.
    const filed = existing && (existing.label || '').trim().toLowerCase() === labelName
    if (!filed && isViewOnly(labels, labelName, user?.uid)) {
      showToast(isModern ? 'You can only view that label. Choose another one.' : 'error: view-only label, choose another')
      return
    }

    const payload = {
      title: data.title,
      content: data.content,
      label: labelName,
      ...(data.currentVersionId ? { currentVersionId: data.currentVersionId } : {}),
      ...(data.versions ? { versions: data.versions } : {}),
    }

    try {
      if (data.id) {
        const target = existing && moveTarget({ item: existing, name: labelName, labels, uid: user.uid })
        if (target) {
          await dbApi.movePrompt(data.id, target, payload)
        } else {
          await dbApi.updatePrompt(data.id, payload)
        }
        if (isNewVersion) {
          showToast(isModern ? 'New version saved' : 'new version saved')
        } else if (data.saveType === 'restore_version') {
          showToast(isModern ? 'Version restored' : 'version restored')
        } else {
          showToast(isModern ? 'Prompt updated successfully' : 'prompt updated')
        }
      } else {
        await dbApi.addPrompt({ ...payload, ...(parentLabel ? { labelId: parentLabel.id, memberUids: parentLabel.memberUids || [user.uid] } : {}) })
        showToast(isModern ? 'Prompt created successfully' : 'prompt created')
      }
      setEditorState(null)
    } catch (err) {
      console.error('Failed to save prompt:', err)
      showToast(isModern ? 'Failed to save prompt. Please try again.' : 'error: failed to save prompt')
    }
  }

  // Delete prompt
  const confirmDeletePrompt = async () => {
    if (!pendingDelete || !dbApi) return
    try {
      await dbApi.deletePrompt(pendingDelete.id)
      if (canRestore(pendingDelete, user.uid)) {
        offerUndo({ name: pendingDelete.title, restore: () => dbApi.restorePrompt(pendingDelete) })
      } else {
        showToast(isModern ? 'Prompt deleted' : 'prompt deleted')
      }
    } catch (err) {
      console.error('Failed to delete prompt:', err)
      showToast(isModern ? 'Failed to delete prompt. Please try again.' : 'error: failed to delete prompt')
    } finally {
      setPendingDelete(null)
    }
  }

  // Share label handler
  const handleShareClick = async (sectionLabel) => {
    if (!sectionLabel || !dbApi) return
    const key = sectionLabel.toLowerCase()
    if (sectionLabels[key]) {
      setShareModalTarget(sectionLabels[key])
      return
    }

    setCreatingLabelFor(sectionLabel)
    try {
      const labelId = await dbApi.createOrGetLabel(sectionLabel, 'prompts', {
        displayName: user?.displayName,
        email: user?.email,
      })
      const snap = await getDoc(doc(db, 'labels', labelId))
      if (snap.exists()) {
        setShareModalTarget({ id: snap.id, ...snap.data() })
      }
    } catch (err) {
      console.error('Failed to provision label:', err)
    } finally {
      setCreatingLabelFor(null)
    }
  }

  return (
    <div className="tab-pane prompts-tab" data-testid="prompts-tab">
      {/* Top action & search bar */}
      <div className="prompts-top-bar">
        <div className="prompts-search-wrapper">
          {isModern && <Search size={14} className="prompts-search-icon" />}
          <input
            type="text"
            className="prompts-search-input"
            placeholder={ui.placeholders.search}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search prompts"
          />
        </div>

        <button
          type="button"
          className="prompts-add-btn"
          onClick={() => setEditorState({ isOpen: true, prompt: null, initialLabel: '' })}
          aria-label={ui.addBtn.prompt}
        >
          {isModern && <Plus size={14} strokeWidth={2.5} />}
          <span>{ui.addBtn.prompt}</span>
        </button>
      </div>

      <h2 className="tab-title">{ui.tabs.prompts}</h2>

      {/* Prompts list / sections */}
      {groupedSections.length === 0 ? (
        <div className="prompts-empty" data-testid="prompts-empty">
          <p>
            {searchQuery
              ? (isModern ? 'No prompts matching search.' : 'no matching prompts.')
              : (isModern ? 'No prompts yet. Click "+ Add Prompt" to create your first one.' : '$_ no prompts stored. use [+ add_prompt] to create.')}
          </p>
        </div>
      ) : (
        <div className="prompts-sections-container">
          {groupedSections.map((section) => {
            const hasLabel = Boolean(section.label)
            const labelDoc = hasLabel ? sectionLabels[section.label.toLowerCase()] : null
            const isShared = Boolean(labelDoc?.isShared)
            const memberCount = Object.keys(labelDoc?.members || {}).length

            return (
              <section
                key={section.key}
                className="prompts-section section-block"
                data-testid={`prompt-section-${section.key}`}
              >
                <h3 className="section-title prompts-section-title">
                  <span className="prompts-section-name">
                    {hasLabel ? section.label : (isModern ? 'Ungrouped' : 'ungrouped')}
                  </span>

                  {/* Share badge */}
                  {isShared && (
                    <span className="share-badge">
                      {memberCount > 1
                        ? ui.share.badgeCount.replace('{n}', memberCount)
                        : ui.share.badge}
                    </span>
                  )}

                  {/* Share button */}
                  {isEnabled('shared') && hasLabel && (
                    <button
                      type="button"
                      className="icon-btn share-trigger"
                      title={ui.share.btn}
                      disabled={creatingLabelFor === section.label}
                      onClick={() => handleShareClick(section.label)}
                      style={{
                        padding: isModern ? '4px' : '0 4px',
                        fontSize: '0.75rem',
                        color: isShared ? 'var(--color-text-main)' : 'var(--text-muted)',
                        textTransform: 'var(--text-transform)',
                      }}
                    >
                      {isModern ? <UserPlus size={14} /> : ui.share.btn}
                    </button>
                  )}

                  {/* Add prompt directly to this section */}
                  {!(hasLabel && isViewOnly(labels, section.label, user?.uid)) && <button
                    type="button"
                    className="icon-btn prompts-section-add-btn"
                    title={`Add prompt to ${section.label || 'ungrouped'}`}
                    onClick={() =>
                      setEditorState({
                        isOpen: true,
                        prompt: null,
                        initialLabel: section.label || '',
                      })
                    }
                    style={{
                      padding: isModern ? '4px' : '0 4px',
                      fontSize: '0.75rem',
                      color: 'var(--text-muted)',
                      textTransform: 'var(--text-transform)',
                    }}
                  >
                    {isModern ? <Plus size={14} /> : '[+ add]'}
                  </button>}
                </h3>

                <div className="prompts-grid">
                  {section.items.map((prompt) => {
                    const writable = canWriteItem(prompt, labels, user?.uid)
                    return (
                      <PromptCard
                        key={prompt.id}
                        prompt={prompt}
                        readOnly={!writable}
                        onEdit={(p) => setEditorState({ isOpen: true, prompt: p, initialLabel: p.label || '' })}
                        onDelete={writable ? (p) => setPendingDelete(p) : undefined}
                        onCopySuccess={() => showToast(ui.prompts.copied)}
                      />
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}

      {/* Text Editor Modal */}
      {editorState?.isOpen && (
        <PromptEditorModal
          isOpen={true}
          prompt={editorState.prompt}
          initialLabel={editorState.initialLabel}
          readOnly={Boolean(editorState.prompt) && !canWriteItem(editorState.prompt, labels, user?.uid)}
          labelLocked={Boolean(editorState.prompt?.ownerId) && editorState.prompt.ownerId !== user?.uid}
          onSave={handleSavePrompt}
          onClose={() => setEditorState(null)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <ConfirmModal
          message={`Delete prompt "${pendingDelete.title || 'Untitled'}" permanently?`}
          confirmLabel={ui.confirm.deleteItem.confirm}
          cancelLabel={ui.confirm.deleteItem.cancel}
          onConfirm={confirmDeletePrompt}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {/* Share Modal */}
      {isEnabled('shared') && shareModalTarget && (
        <ShareModal
          label={labels.find((l) => l.id === shareModalTarget.id) || shareModalTarget}
          beforeEnable={alignPrompts}
          currentUser={user}
          onClose={() => setShareModalTarget(null)}
          dbApi={dbApi}
        />
      )}

      {/* Floating Toast Notification */}
      {toastMessage && createPortal(
        <div className="prompts-floating-toast" role="status">
          {toastMessage}
        </div>,
        document.body,
      )}
    </div>
  )
}
