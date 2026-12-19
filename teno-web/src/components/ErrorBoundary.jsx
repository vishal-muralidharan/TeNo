import React from 'react'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    console.error("render error", error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert">
          <p>something went wrong.</p>
          <button type="button" onClick={() => window.location.reload()}>
            reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default ErrorBoundary
