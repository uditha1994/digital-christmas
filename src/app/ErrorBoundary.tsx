import { Component, type ReactNode } from 'react'

interface Props {
  fallback: ReactNode
  children: ReactNode
}

/** Keeps a WebGL failure (old GPU, disabled hardware acceleration) from blanking the whole page. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('[wish-tree]', error)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
