import React, { useState, useEffect, useMemo } from 'react'
import { Copy, Check } from 'lucide-react'
import { getPromptCurrentContent, getPromptCurrentVersion } from '../lib/db'
import { copyText } from '../lib/copyText'
import { findVariables } from '../lib/promptVariables'
import PromptVariablesModal from '../../../teno-web/src/components/PromptVariablesModal'

export default function Prompts({ user, dbApi }) {
  const [prompts, setPrompts] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [failedId, setFailedId] = useState(null)
  const [filling, setFilling] = useState(null) // the prompt whose variables are asked for

  useEffect(() => {
    if (!user || !dbApi) return undefined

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

  const showCopied = (prompt) => {
    setFilling(null)
    setCopiedId(prompt.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleCopy = async (prompt) => {
    const activeContent = getPromptCurrentContent(prompt)
    if (!activeContent) return
    setFailedId(null)
    if (findVariables(activeContent).length > 0) {
      setFilling(prompt)
      return
    }
    try {
      await copyText(activeContent)
      showCopied(prompt)
    } catch (err) {
      console.error('Failed to copy prompt in extension:', err)
      setFailedId(prompt.id)
    }
  }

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
      const key = (p.label || '').trim().toLowerCase() || 'ungrouped'
      if (!groups[key]) {
        groups[key] = {
          key,
          label: (p.label || '').trim().toLowerCase(),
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

  return (
    <div className="tab-pane prompts-pane">
      <div className="prompts-search-container">
        <input
          type="text"
          className="prompts-search-field mono-input"
          placeholder="search prompts..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Search prompts"
        />
      </div>

      <div className="prompts-header-row">
        <h2 className="tab-title" style={{ margin: 0 }}>prompts</h2>
        <span className="prompts-readonly-badge">1-click copy · edit in web</span>
      </div>

      {groupedSections.length === 0 ? (
        <div className="prompts-empty-state">
          {searchQuery ? '$_ no matching prompts.' : '$_ no prompts stored. add prompts in web app.'}
        </div>
      ) : (
        <div className="prompts-list-wrapper">
          {groupedSections.map((section) => (
            <div key={section.key} className="prompts-group">
              <h3 className="section-title prompts-group-title">
                {section.label ? section.label : 'ungrouped'}
              </h3>

              <div className="prompts-items">
                {section.items.map((p) => {
                  const isCopied = copiedId === p.id
                  const currentVer = getPromptCurrentVersion(p)
                  const activeContent = getPromptCurrentContent(p)
                  const verBadge = currentVer?.id || null

                  return (
                    <div
                      key={p.id}
                      className={`prompt-item ${isCopied ? 'prompt-item--copied' : ''}`}
                      onClick={() => handleCopy(p)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          handleCopy(p)
                        }
                      }}
                      title="Click to copy prompt"
                    >
                      <div className="prompt-item-header">
                        <div className="prompt-item-title-group">
                          <span className="prompt-item-title">{p.title || 'untitled'}</span>
                          {verBadge && (
                            <span className="prompt-item-version" aria-label={`Version ${currentVer.id}`}>
                              {verBadge}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="icon-btn prompt-copy-btn"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleCopy(p)
                          }}
                          aria-label={`Copy prompt ${p.title || 'untitled'}`}
                        >
                          {isCopied ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      </div>

                      <div className="prompt-item-content">
                        {activeContent}
                      </div>
                      {failedId === p.id && <div className="variables-error" role="alert">could not copy, try again.</div>}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {filling && (
        <PromptVariablesModal
          title={filling.title}
          content={getPromptCurrentContent(filling)}
          names={findVariables(getPromptCurrentContent(filling))}
          onCopied={() => showCopied(filling)}
          onClose={() => setFilling(null)}
        />
      )}
    </div>
  )
}
