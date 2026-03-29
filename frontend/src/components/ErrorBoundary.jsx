import { Component } from 'react'
import { Btn } from './ui.jsx'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '16px', padding: '24px', textAlign: 'center' }}>
          <div style={{ fontSize: '36px' }}>⚠️</div>
          <div style={{ fontSize: '18px', fontWeight: 700 }}>Something went wrong</div>
          <code style={{ background: 'var(--surface)', padding: '8px 14px', borderRadius: 'var(--r-md)', fontFamily: 'var(--font-mono)', fontSize: '12px', border: '1px solid var(--border)', maxWidth: '480px', wordBreak: 'break-word', color: 'var(--text-muted)' }}>
            {this.state.error?.message || 'Unknown error'}
          </code>
          <Btn variant="primary" onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload() }}>
            Reload page
          </Btn>
        </div>
      )
    }
    return this.props.children
  }
}
