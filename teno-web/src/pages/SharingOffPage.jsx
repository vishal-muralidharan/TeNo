import React from 'react'
import { Link } from 'react-router-dom'

/** Shown for an invite link while the shared labels flag is off. The invite still works when sharing is back on. */
export default function SharingOffPage() {
  return (
    <main style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', padding: '16px', textAlign: 'center' }}>
      <h1 style={{ fontSize: '1.3rem' }}>Sharing is off for now</h1>
      <p>Keep your invite link and try it again later.</p>
      <Link to="/">Back to TeNo</Link>
    </main>
  )
}
