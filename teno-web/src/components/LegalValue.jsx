import React from 'react'

const placeholderStyle = { background: '#fef08a', color: '#854d0e', padding: '2px 4px' }

/** A value from lib/legal, or a visible placeholder while the owner has not supplied it. */
export default function LegalValue({ value, todo, email = false }) {
  if (!value) return <span style={placeholderStyle}>[TODO: {todo}]</span>
  if (!email) return value
  return <a href={`mailto:${value}`} style={{ color: 'var(--text-primary)' }}>{value}</a>
}
