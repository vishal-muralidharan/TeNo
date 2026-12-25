import React, { useState } from 'react'
import { Copy, Edit2, Eye, Trash2, Check } from 'lucide-react'
import { useTheme } from '../ThemeContext'
import { getUiConfig } from '../utils/uiConfig'
import { getPromptCurrentContent, getPromptCurrentVersion } from '../lib/db'
import { copyText } from '../lib/copyText'
import { findVariables } from '../lib/promptVariables'
import PromptVariablesModal from './PromptVariablesModal'

export default function PromptCard({
  prompt,
  readOnly = false,
  onEdit,
  onDelete,
  onCopySuccess,
}) {
  const { styleMode } = useTheme()
  const ui = getUiConfig(styleMode)
  const isModern = styleMode === 'modern'

  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const [isFilling, setIsFilling] = useState(false)

  const activeContent = getPromptCurrentContent(prompt)
  const variables = findVariables(activeContent)
  const currentVersion = getPromptCurrentVersion(prompt)
  const currentTag = currentVersion?.id || prompt?.currentVersionId || 'v1'

  const versionNum = String(currentTag).match(/^v(\d+)$/i)?.[1]
  const versionBadgeText = isModern
    ? (versionNum ? `${ui.prompts.versionBadgePrefix}${versionNum}` : currentTag)
    : `[${currentTag}]`

  const showCopied = () => {
    setIsFilling(false)
    setCopied(true)
    onCopySuccess?.(prompt)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleCopy = async (e) => {
    if (e) e.stopPropagation()
    if (!activeContent) return
    setCopyFailed(false)
    if (variables.length > 0) {
      setIsFilling(true)
      return
    }

    try {
      await copyText(activeContent)
      showCopied()
    } catch (err) {
      console.error('Failed to copy prompt content:', err)
      setCopyFailed(true)
    }
  }

  const handleEditClick = (e) => {
    e.stopPropagation()
    onEdit?.(prompt)
  }

  const handleDeleteClick = (e) => {
    e.stopPropagation()
    onDelete?.(prompt)
  }

  return (
    <>
      <div
        className={`prompt-card ${isModern ? 'prompt-card--modern' : 'prompt-card--minimal'} ${copied ? 'prompt-card--copied' : ''}`}
        onClick={handleCopy}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleCopy(e)
          }
        }}
        aria-label={`Prompt: ${prompt?.title || 'Untitled'}`}
        data-testid={`prompt-card-${prompt?.id || 'new'}`}
      >
        <div className="prompt-card-header">
          <div className="prompt-card-title-group">
            <h4 className="prompt-card-title">{prompt?.title || 'Untitled Prompt'}</h4>
            <span
              className="prompt-card-version-badge"
              title={`Active Version: ${currentTag}`}
              aria-label={`Active Version: ${currentTag}`}
              data-testid="prompt-version-badge"
            >
              {versionBadgeText}
            </span>
          </div>
          <div className="prompt-card-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="prompt-card-btn prompt-card-btn-copy"
              onClick={handleCopy}
              title={copied ? ui.prompts.copySuccess : ui.prompts.copy}
              aria-label={copied ? ui.prompts.copySuccess : ui.prompts.copy}
            >
              {copied ? (
                isModern ? <Check size={14} /> : ui.prompts.copySuccess
              ) : (
                isModern ? <Copy size={14} /> : ui.prompts.copy
              )}
            </button>
            {onEdit && (
              <button
                type="button"
                className="prompt-card-btn prompt-card-btn-edit"
                onClick={handleEditClick}
                title={readOnly ? ui.prompts.view : ui.prompts.edit}
                aria-label={readOnly ? ui.prompts.view : ui.prompts.edit}
              >
                {isModern
                  ? (readOnly ? <Eye size={14} /> : <Edit2 size={14} />)
                  : (readOnly ? ui.prompts.view : ui.prompts.edit)}
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                className="prompt-card-btn prompt-card-btn-delete"
                onClick={handleDeleteClick}
                title={ui.prompts.delete}
                aria-label={ui.prompts.delete}
              >
                {isModern ? <Trash2 size={14} /> : ui.prompts.delete}
              </button>
            )}
          </div>
        </div>

        <div className="prompt-card-preview">
          {activeContent}
        </div>

        {copyFailed && (
          <div className="prompt-card-toast" role="alert">
            {ui.variables.copyFailed}
          </div>
        )}

        {copied && (
          <div className="prompt-card-toast" role="status">
            {ui.prompts.copied}
          </div>
        )}
      </div>

      {/* Outside the card: a click in the dialog would otherwise reach the card's click handler */}
      {isFilling && (
        <PromptVariablesModal
          title={prompt?.title}
          content={activeContent}
          names={variables}
          onCopied={showCopied}
          onClose={() => setIsFilling(false)}
          styleMode={styleMode}
        />
      )}
    </>
  )
}
