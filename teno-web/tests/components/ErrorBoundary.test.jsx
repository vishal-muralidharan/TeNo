import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ErrorBoundary from '../../src/components/ErrorBoundary'

const Bomb = () => {
  throw new Error('boom')
}

describe('ErrorBoundary', () => {
  let errorSpy

  beforeEach(() => {
    // React logs the caught error too, so keep the output quiet and check our own call.
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders children when nothing throws', () => {
    render(
      <ErrorBoundary>
        <p>all good</p>
      </ErrorBoundary>
    )
    expect(screen.getByText('all good')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('renders the fallback with a reload button when a child throws', () => {
    const reload = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, reload })

    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    )

    expect(screen.getByRole('alert')).toHaveTextContent('something went wrong.')
    expect(errorSpy).toHaveBeenCalledWith('render error', expect.any(Error))

    fireEvent.click(screen.getByRole('button', { name: 'reload' }))
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
